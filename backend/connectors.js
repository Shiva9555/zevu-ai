// Connector config: OAuth client ids/secrets come ONLY from env vars.
// No fake tokens: status is "not_configured" until Siva creates each app.
const CONNECTORS = [
  { id: 'gmail', name: 'Gmail', env: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'], authUrl: 'https://accounts.google.com/o/oauth2/v2/auth', scope: 'https://www.googleapis.com/auth/gmail.readonly' },
  { id: 'drive', name: 'Google Drive', env: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'], authUrl: 'https://accounts.google.com/o/oauth2/v2/auth', scope: 'https://www.googleapis.com/auth/drive.readonly' },
  { id: 'calendar', name: 'Google Calendar', env: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'], authUrl: 'https://accounts.google.com/o/oauth2/v2/auth', scope: 'https://www.googleapis.com/auth/calendar.readonly' },
  { id: 'instagram', name: 'Instagram', env: ['META_APP_ID', 'META_APP_SECRET'], authUrl: 'https://www.facebook.com/dialog/oauth', scope: 'instagram_basic' },
  { id: 'whatsapp', name: 'WhatsApp', env: ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_ID'], authUrl: null, scope: null },
  { id: 'github', name: 'GitHub', env: ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'], authUrl: 'https://github.com/login/oauth/authorize', scope: 'repo' },
];
function list() {
  return CONNECTORS.map(c => ({
    id: c.id, name: c.name,
    status: c.env.every(k => process.env[k]) ? 'configured' : 'not_configured',
    needsEnv: c.env,
  }));
}
function authLink(id, redirectUri) {
  const c = CONNECTORS.find(x => x.id === id);
  if (!c || !c.authUrl) return null;
  const clientId = process.env[c.env[0]];
  if (!clientId) return null;
  const p = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: c.scope || '' });
  return `${c.authUrl}?${p}`;
}
module.exports = { list, authLink };
