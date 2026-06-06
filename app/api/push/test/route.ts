/**
 * POST /api/push/test
 * Send a test push notification to the currently signed-in user's subscribed devices.
 * Used by the "Send test" button on the Settings page.
 */
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { sendTestPushToUser } from '@/lib/push-server';

export const runtime = 'nodejs';

export async function POST() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const result = await sendTestPushToUser(userData.user.id);
    return NextResponse.json({ ok: true, ...result });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (e: any) {
    return NextResponse.json(
      { error: String(e?.message ?? e) },
      { status: 500 },
    );
  }
}
