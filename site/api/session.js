// POST {idToken}: verify the Firebase ID token (RS256, Google's securetoken keys), read the user's role from
// Firestore jawa_users/{uid} using the user's own token (security rules apply), and if approved set a signed
// HttpOnly session cookie (12 h). GET: who is signed in ({email, role}) for the page's user chip.
// DELETE: sign out (clear the cookie). Any verified Google account may sign in; only approved roles get a session.
const PROJECT = 'bd-ldr-dashboards';
const APPROVED = ['viewer', 'full', 'admin'];
const SESSION_HOURS = 12;
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const enc = new TextEncoder();
const b64u = (buf) => Buffer.from(buf).toString('base64url');
const fromB64u = (s) => Buffer.from(s, 'base64url');
const json = (status, obj, headers = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });

let jwksCache = { at: 0, keys: [] };
async function jwks() {
  if (Date.now() - jwksCache.at < 3600e3 && jwksCache.keys.length) return jwksCache.keys;
  const r = await fetch(JWKS_URL);
  jwksCache = { at: Date.now(), keys: (await r.json()).keys || [] };
  return jwksCache.keys;
}

async function verifyIdToken(tok) {
  const [h, p, s] = String(tok || '').split('.');
  if (!h || !p || !s) throw new Error('malformed token');
  const head = JSON.parse(fromB64u(h)), claims = JSON.parse(fromB64u(p));
  if (head.alg !== 'RS256') throw new Error('bad alg');
  const jwk = (await jwks()).find((k) => k.kid === head.kid);
  if (!jwk) throw new Error('unknown key');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, fromB64u(s), enc.encode(h + '.' + p)))) throw new Error('bad signature');
  const now = Date.now() / 1000;
  if (claims.aud !== PROJECT || claims.iss !== 'https://securetoken.google.com/' + PROJECT) throw new Error('wrong project');
  if (!(claims.exp > now) || !(claims.iat <= now + 300) || !claims.sub) throw new Error('expired');
  if (!claims.email_verified || !claims.email) throw new Error('verified Google account required');
  return claims;
}

async function sign(payload) {
  const body = b64u(enc.encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey('raw', enc.encode(process.env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return body + '.' + b64u(await crypto.subtle.sign('HMAC', key, enc.encode(body)));
}

export async function POST(request) {
  if (!process.env.SESSION_SECRET) return json(500, { error: 'server not configured' });
  let claims, idToken;
  try { idToken = (await request.json()).idToken; claims = await verifyIdToken(idToken); }
  catch (e) { return json(401, { error: e.message }); }
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/jawa_users/${claims.sub}`,
    { headers: { Authorization: 'Bearer ' + idToken } });
  const role = r.ok ? (((await r.json()).fields || {}).role || {}).stringValue : null;
  if (!APPROVED.includes(role)) return json(403, { status: role || 'none' });
  const exp = Math.floor(Date.now() / 1000) + SESSION_HOURS * 3600;
  const cookie = await sign({ uid: claims.sub, email: claims.email, role, exp });
  return json(200, { ok: true, role }, {
    'set-cookie': `jawa_session=${cookie}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_HOURS * 3600}`,
  });
}

export async function GET(request) {
  const m = /(?:^|;\s*)jawa_session=([^;]+)/.exec(request.headers.get('cookie') || '');
  const [body, sig] = ((m && m[1]) || '').split('.');
  if (!body || !sig || !process.env.SESSION_SECRET) return json(401, {});
  const key = await crypto.subtle.importKey('raw', enc.encode(process.env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  if (b64u(await crypto.subtle.sign('HMAC', key, enc.encode(body))) !== sig) return json(401, {});
  const s = JSON.parse(fromB64u(body));
  if (!(s.exp > Date.now() / 1000)) return json(401, {});
  return json(200, { email: s.email, role: s.role });
}

export async function DELETE() {
  return json(200, { ok: true }, { 'set-cookie': 'jawa_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' });
}
