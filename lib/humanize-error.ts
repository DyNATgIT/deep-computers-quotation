/**
 * Convert raw error messages / API failures into plain-English messages
 * that a shop owner (not a developer) can understand.
 *
 * Every message follows this shape:
 *
 *   ❌ <what failed>
 *
 *   What went wrong: <one-line human explanation>
 *   Why this may have happened: <likely cause + suggested fix>
 *
 * If we can't recognize the error pattern, we fall back to a generic
 * "something went wrong" message and (in dev only) log the raw error.
 */

export interface HumanError {
  title: string;
  whatWentWrong: string;
  whyItHappened: string;
  /** Raw error for developer debugging (shown in a collapsible section). */
  raw?: string;
}

/** Render a HumanError as a multi-line string for the UI to display. */
export function formatHumanError(e: HumanError): string {
  return [
    `❌ ${e.title}`,
    '',
    `What went wrong: ${e.whatWentWrong}`,
    `Why this may have happened: ${e.whyItHappened}`,
  ].join('\n');
}

/**
 * Turn any thrown error / caught exception into a HumanError.
 * @param context  What the user was trying to do — used as the title (e.g. "Save failed", "Couldn't generate PDF")
 * @param err      The original error (Error, string, or any object with .message)
 */
export function humanize(context: string, err: unknown): HumanError {
  const raw = extractMessage(err);
  const lower = raw.toLowerCase();

  // ---------- Network / connectivity ----------
  if (lower.includes('failed to fetch') || lower.includes('network') || lower.includes('networkerror')) {
    return {
      title: context,
      whatWentWrong: "The app couldn't reach the server.",
      whyItHappened: 'Your internet may be down, or the site is briefly unreachable. Check your connection and try again in a few seconds.',
      raw,
    };
  }

  // ---------- Missing fields / validation ----------
  if (lower.includes('customer name is required') || lower.includes('customer_name')) {
    return {
      title: context,
      whatWentWrong: 'The customer name is empty.',
      whyItHappened: 'Every quotation needs a customer name at the top. Please fill it in before saving or printing.',
      raw,
    };
  }
  if (lower.includes('at least one line item') || lower.includes('items.min') || lower.includes('items must')) {
    return {
      title: context,
      whatWentWrong: 'No items were added to the quotation.',
      whyItHappened: 'A quotation needs at least one item. Please add a row with an item name before saving.',
      raw,
    };
  }
  if (lower.includes('gstin')) {
    return {
      title: context,
      whatWentWrong: 'The GSTIN format looks invalid.',
      whyItHappened: 'GSTINs are 15 characters (e.g. 23AAFPW3448R1ZZ). Please double-check what you typed.',
      raw,
    };
  }

  // ---------- Auth ----------
  if (lower.includes('not authenticated') || raw.includes('401')) {
    return {
      title: context,
      whatWentWrong: 'Your login session has expired.',
      whyItHappened: 'You were signed out due to inactivity. Please sign in again to continue.',
      raw,
    };
  }
  if (lower.includes('admin') && (lower.includes('required') || raw.includes('403'))) {
    return {
      title: context,
      whatWentWrong: 'This action needs admin permission.',
      whyItHappened: 'Only shop owners (admins) can do this. Ask an admin to sign in and try again.',
      raw,
    };
  }

  // ---------- DB constraints ----------
  if (lower.includes('duplicate key') || lower.includes('unique constraint') || lower.includes('already exists')) {
    return {
      title: context,
      whatWentWrong: 'This entry already exists.',
      whyItHappened: 'Something with the same identifier is already in the system. Try a different name/number, or edit the existing entry instead.',
      raw,
    };
  }
  if (lower.includes('foreign key') || lower.includes('violates')) {
    return {
      title: context,
      whatWentWrong: 'The data is linked to something else and cannot be changed this way.',
      whyItHappened: 'A related record depends on this. If you\'re trying to delete, remove the linked items first. Otherwise, try refreshing the page.',
      raw,
    };
  }
  if (lower.includes('not found') || raw.includes('404')) {
    return {
      title: context,
      whatWentWrong: "Couldn't find that record.",
      whyItHappened: 'It may have been deleted, or someone else moved it. Try refreshing the page.',
      raw,
    };
  }

  // ---------- Inventory / stock ----------
  if (lower.includes('out of stock') || lower.includes('insufficient stock') || lower.includes('quantity')) {
    return {
      title: context,
      whatWentWrong: 'One or more items are out of stock.',
      whyItHappened: 'The quantity you\'re trying to sell is more than what\'s in inventory. Check current stock or reduce the quantity.',
      raw,
    };
  }

  // ---------- AI ----------
  if (lower.includes('gemini') || lower.includes('generative') || lower.includes('ai failed') || lower.includes('rate limit') || lower.includes('quota')) {
    return {
      title: context,
      whatWentWrong: 'The AI service is temporarily unavailable.',
      whyItHappened: 'Gemini (the AI) may be over its free-tier limit for the day, or briefly down. Try again in a minute, or build the quote manually.',
      raw,
    };
  }

  // ---------- PDF ----------
  if (lower.includes('addimage') || lower.includes('pdf') || lower.includes('jspdf')) {
    return {
      title: context,
      whatWentWrong: "Couldn't generate the PDF.",
      whyItHappened: "The PDF library ran into a problem — often a missing logo or bad character. Try reloading the page. If it keeps happening, tell your developer the exact steps you took.",
      raw,
    };
  }

  // ---------- Supabase / server-side crash ----------
  if (raw.includes('HTTP 500') || lower.includes('unexpected server error') || lower.includes('internal server error')) {
    return {
      title: context,
      whatWentWrong: 'The server hit an unexpected problem.',
      whyItHappened: 'This is usually a temporary glitch. Please wait a moment and try again. If it keeps happening, refresh the page and sign in again.',
      raw,
    };
  }
  if (raw.includes('HTTP 400') || lower.includes('invalid request') || lower.includes('validation')) {
    // Try to extract the specific field name from a Zod error blob like
    // '... — [{"path":["header","customer_name"],"message":"Required"}]'
    let fieldHint = '';
    try {
      // Match a JSON array of Zod issues embedded in the raw text
      const match = raw.match(/\[\s*\{[\s\S]*?\}\s*\]/);
      if (match) {
        const issues = JSON.parse(match[0]);
        if (Array.isArray(issues) && issues.length > 0) {
          const firstFew = issues.slice(0, 3).map((i) => {
            const path = Array.isArray(i.path) && i.path.length > 0 ? i.path.join(' → ') : '(root)';
            return `• ${path}: ${i.message ?? 'invalid'}`;
          }).join('\n');
          fieldHint = `\n\nSpecifically, these fields failed:\n${firstFew}`;
        }
      }
    } catch { /* ignore parse errors */ }

    return {
      title: context,
      whatWentWrong: 'The information sent to the server was rejected.' + fieldHint,
      whyItHappened: 'One of the fields has an unexpected value — a number that\'s too big, text that\'s too long, or a wrong format. Please review the highlighted fields and try again.',
      raw,
    };
  }

  // ---------- Server returned HTML (dev-server crash) ----------
  if (raw.trim().startsWith('<') || lower.includes('server returned html')) {
    return {
      title: context,
      whatWentWrong: "The server sent back something the app couldn't understand.",
      whyItHappened: 'This usually means the server briefly crashed or is being redeployed. Wait a minute and try again. If it keeps happening, contact support.',
      raw,
    };
  }

  // ---------- Fallback ----------
  return {
    title: context,
    whatWentWrong: "Something didn't work as expected.",
    whyItHappened: 'This might be a temporary glitch. Please try again. If it keeps happening, note down exactly what you clicked and share with support.',
    raw,
  };
}

/** Extract a readable message from any thrown value. */
function extractMessage(err: unknown): string {
  if (!err) return '';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyErr = err as any;
  if (anyErr?.message) return String(anyErr.message);
  if (anyErr?.error) return String(anyErr.error);
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}
