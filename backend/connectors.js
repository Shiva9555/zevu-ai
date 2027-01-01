// Connectors: OAuth scaffolding for Gmail/Drive/Calendar/Instagram/LinkedIn/
// WhatsApp/GitHub. Client ids/secrets ONLY from env. No fake connected state:
// status is not_configured until Siva creates each provider app + pastes keys
// in Render Environment. Callback exchanges code -> token, stores it only
// AES-encrypted (TOKEN_ENCRYPTION_KEY), never returns token values to clients.
const crypto = require('crypto');
const CONNECTORS = [
  { id: 'gmail', name: 'Gmail', provider: 'google', env: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: 'openid email https://www.googleapis.com/auth/gmail.readonly',
    setup: 'Google Cloud Console > APIs & Services > Credentials > OAuth client (Web). Enable Gmail API. Add redirect URI below.' },
  { id: 'drive', name: 'Google Drive', provider: 'google', env: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: 'openid email https://www.googleapis.com/auth/drive.readonly',
    setup: 'Same Google OAuth client. Enable Drive API.' },
  { id: 'calendar', name: 'Google Calendar', provider: 'google', env: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: 'openid email https://www.googleapis.com/auth/calendar.readonly',
    setup: 'Same Google OAuth client. Enable Calendar API.' },
  { id: 'instagram', name: 'Instagram', provider: 'meta', env: ['META_APP_ID', 'META_APP_SECRET'],
    authUrl: 'https://www.facebook.com/v21.0/dialog/oauth', tokenUrl: 'https://graph.facebook.com/v21.0/oauth/access_token',
    scope: 'instagram_basic,pages_show_list',
    setup: 'Meta for Developers > create app > Facebook Login + Instagram. App review needed for public users.' },
  { id: 'linkedin', name: 'LinkedIn', provider: 'linkedin', env: ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'],
    // Aliases Siva actually saved in Render (2027-01-01 screenshot).
    envAliases: [['client_id', 'linkedin_client_id'], ['Primary_Client_Secret', 'primary_client_secret', 'linkedin_client_secret']],
    authUrl: 'https://www.linkedin.com/oauth/v2/authorization', tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken',
    scope: 'openid profile email w_member_social',
    setup: 'LinkedIn Developer Portal > create app > Auth: add redirect URI. Posting needs w_member_social approval.' },
  { id: 'whatsapp', name: 'WhatsApp', provider: 'whatsapp', env: ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_ID'],
    authUrl: null, tokenUrl: null, scope: null,
    setup: 'Meta WhatsApp Business Platform: permanent token + phone number id in Render Environment. No user OAuth.' },
  { id: 'github', name: 'GitHub', provider: 'github', env: ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'],
    authUrl: 'https://github.com/login/oauth/authorize', tokenUrl: 'https://github.com/login/oauth/access_token',
    scope: 'read:user repo',
    setup: 'GitHub Settings > Developer settings > OAuth Apps. Add callback URL below.' },
];
const byId = id => CONNECTORS.find(c => c.id === id) || null;
// Value for env[i]: canonical name first, then any aliases.
const envValue = (c, i) => process.env[c.env[i]] ||
  ((c.envAliases && c.envAliases[i]) || []).map(k => process.env[k]).find(Boolean);
const configured = c => c.env.every((k, i) => !!envValue(c, i));
const callbackPath = id => `/api/connectors/${id}/callback`;
function list(accounts = []) {
  return CONNECTORS.map(c => {
    const account = accounts.find(a => a.connectorId === c.id) || null;
    return { id: c.id, name: c.name, provider: c.provider,
      status: account ? account.status : configured(c) ? 'configured_not_connected' : 'not_configured',
      configured: configured(c), needsEnv: c.env, scope: c.scope,
      callbackPath: callbackPath(c.id), setup: c.setup, account };
  });
}
// Signed, expiring OAuth state (CSRF protection). Secret from env, else an
// ephemeral per-process secret (states die on restart — set the env in prod).
const ephemeralSecret = crypto.randomBytes(32).toString('hex');
const stateSecret = () => process.env.CONNECTOR_STATE_SECRET || ephemeralSecret;
function signState(connectorId, userId) {
  const payload = Buffer.from(JSON.stringify({ c: connectorId, u: userId || 'guest', exp: Date.now() + 10 * 60 * 1000,
    n: crypto.randomBytes(8).toString('hex') })).toString('base64url');
  const sig = crypto.createHmac('sha256', stateSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}
function verifyState(state, connectorId) {
  try {
    const [payload, sig] = String(state || '').split('.');
    const expected = crypto.createHmac('sha256', stateSecret()).update(payload).digest('base64url');
    const a = Buffer.from(sig || ''), b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data.c !== connectorId || data.exp < Date.now()) return null;
    return data;
  } catch { return null; }
}
function authLink(id, redirectUri, userId) {
  const c = byId(id);
  if (!c) return { status: 'unknown_connector' };
  if (!c.authUrl) return { status: configured(c) ? 'configured_token_based' : 'not_configured', needsEnv: c.env, setup: c.setup };
  if (!configured(c)) return { status: 'not_configured', needsEnv: c.env, setup: c.setup, callbackPath: callbackPath(id) };
  const p = new URLSearchParams({ client_id: envValue(c, 0), redirect_uri: redirectUri,
    response_type: 'code', scope: c.scope || '', state: signState(id, userId) });
  if (c.provider === 'google') { p.set('access_type', 'offline'); p.set('prompt', 'consent'); }
  return { status: 'ready', authUrl: `${c.authUrl}?${p}`, callbackPath: callbackPath(id) };
}
async function exchangeCode(id, code, redirectUri, fetchImpl = fetch) {
  const c = byId(id);
  if (!c || !c.tokenUrl) throw new Error('connector has no OAuth token endpoint');
  if (!configured(c)) throw new Error('connector not_configured: missing ' + c.env.join(', '));
  const body = new URLSearchParams({ code, client_id: envValue(c, 0),
    client_secret: process.env[c.env[1]], redirect_uri: redirectUri, grant_type: 'authorization_code' });
  const r = await fetchImpl(c.tokenUrl, { method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.access_token) throw new Error('token exchange failed (' + r.status + ')');
  return data; // contains access_token — caller stores encrypted, never returns it
}
module.exports = { CONNECTORS, byId, configured, envValue, callbackPath, list, authLink, signState, verifyState, exchangeCode };
