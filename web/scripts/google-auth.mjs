// One-off, local-only: authorises the site to manage events on the business Google Calendar.
// Prints a refresh token to the terminal (it is NOT written to any file).
// Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env. Run: npm run google:auth
import http from 'node:http';
import { randomBytes } from 'node:crypto';

const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = process.env;
if (!clientId || !clientSecret) {
  console.error('Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET in .env');
  process.exit(1);
}

const PORT = 53682;
const redirectUri = `http://127.0.0.1:${PORT}/callback`;
const state = randomBytes(16).toString('hex'); // protects against forged callbacks

const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
authUrl.search = new URLSearchParams({
  client_id: clientId,
  redirect_uri: redirectUri,
  response_type: 'code',
  scope: 'https://www.googleapis.com/auth/calendar.events', // events only: no e-mail, no other Google data
  access_type: 'offline',
  prompt: 'consent',
  state,
}).toString();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', redirectUri);
  if (url.pathname !== '/callback') { res.writeHead(404).end(); return; }
  if (url.searchParams.get('state') !== state || !url.searchParams.get('code')) {
    res.writeHead(400).end('Invalid request.');
    return;
  }
  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: url.searchParams.get('code'),
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    const tokens = await tokenRes.json();
    if (!tokens.refresh_token) throw new Error(tokens.error_description ?? 'No refresh token returned');
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Done! You can close this tab and go back to the terminal.');
    console.log('\nSuccess. Add this line to your .env (and later to Netlify). Keep it secret:\n');
    console.log(`GOOGLE_REFRESH_TOKEN="${tokens.refresh_token}"\n`);
  } catch (error) {
    res.writeHead(500).end('Something went wrong. Check the terminal.');
    console.error('Authorisation failed:', error.message);
  } finally {
    server.close();
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('Open this link in your browser and sign in with the BUSINESS Google account:\n');
  console.log(authUrl.toString() + '\n');
});
