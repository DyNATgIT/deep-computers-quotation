import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { createClient as createAdminClient } from '@supabase/supabase-js';

/**
 * Server client that respects the logged-in user's session (RLS applies).
 *
 * IMPORTANT — Next 14 vs Next 15:
 *  - In Next 14, `cookies()` returns a ReadonlyRequestCookies SYNC.
 *  - In Next 15, `cookies()` returns a Promise<...> that must be awaited.
 *
 * We support both by `await`-ing inside each cookie handler. In Next 14 the
 * `await` is a no-op; in Next 15 it resolves the promise.
 */
export async function createSupabaseServerClient() {
  // Touch cookies() once up-front so handlers below have a resolved store too.
  // (We still await inside each handler for safety.)
  const cookieStorePromise = Promise.resolve(cookies() as any);

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        async get(name: string) {
          const store = await cookieStorePromise;
          return store.get(name)?.value;
        },
        async set(name: string, value: string, options: CookieOptions) {
          try {
            const store = await cookieStorePromise;
            store.set({ name, value, ...options });
          } catch {
            /* Server Component context — ignore */
          }
        },
        async remove(name: string, options: CookieOptions) {
          try {
            const store = await cookieStorePromise;
            store.set({ name, value: '', ...options });
          } catch {
            /* ignore */
          }
        },
      },
    },
  );
}

/**
 * SERVICE-ROLE client. Bypasses RLS — only use server-side and only when
 * you have already verified the caller is allowed (e.g. admin upload).
 */
export function createSupabaseAdminClient() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
