import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: (name: string) => req.cookies.get(name)?.value,
        set: (name: string, value: string, options: CookieOptions) => {
          res.cookies.set({ name, value, ...options });
        },
        remove: (name: string, options: CookieOptions) => {
          res.cookies.set({ name, value: '', ...options });
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();

  const path = req.nextUrl.pathname;
  const isAuthRoute = path.startsWith('/login') || path.startsWith('/signup');
  const isApiRoute = path.startsWith('/api/');

  if (!user && !isAuthRoute) {
    // For API routes, return JSON 401 instead of redirecting to HTML login page.
    // (Otherwise fetch() follows the redirect and tries to JSON.parse the HTML.)
    if (isApiRoute) {
      return NextResponse.json(
        { error: 'Not authenticated. Please sign in.' },
        { status: 401 },
      );
    }
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', path);
    return NextResponse.redirect(url);
  }

  if (user && isAuthRoute) {
    return NextResponse.redirect(new URL('/inventory', req.url));
  }

  return res;
}

export const config = {
  matcher: [
    /*
     * Match everything except:
     *  - _next/static (static files)
     *  - _next/image  (image optimization)
     *  - favicon, robots, etc.
     *  - sw.js (service worker MUST be served from origin, even when logged out)
     *  - manifest.webmanifest + icons/* (PWA assets)
     */
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sw.js|manifest.webmanifest|icons/.*|.*\\\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)',
  ],
};
