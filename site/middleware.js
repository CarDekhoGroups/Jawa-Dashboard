// Gate for the whole Jawa site (deployed from GitHub Actions into Vercel project jawa-dashboard): every page and data
// file needs a signed session cookie issued by /api/session after Google sign-in (Firebase bd-ldr-dashboards) and an
// approved role in Firestore jawa_users.
// Only the sign-in page and the session API are public.
export const config = { matcher: ['/((?!login|login\\.html|api/|favicon\\.ico).*)'] };

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function validSession(cookie, secret) {
  if (!cookie || !secret) return false;
  const [body, sig] = cookie.split('.');
  if (!body || !sig) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  if (b64u(await crypto.subtle.sign('HMAC', key, enc.encode(body))) !== sig) return false;
  try {
    const s = JSON.parse(atob(body.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof s.exp === 'number' && s.exp > Date.now() / 1000;
  } catch { return false; }
}

export default async function middleware(request) {
  const m = /(?:^|;\s*)jawa_session=([^;]+)/.exec(request.headers.get('cookie') || '');
  if (await validSession(m && m[1], process.env.SESSION_SECRET)) return; // continue to the page
  const url = new URL(request.url);
  const login = new URL('/login', url);
  login.searchParams.set('next', url.pathname + url.search);
  return Response.redirect(login, 302);
}
