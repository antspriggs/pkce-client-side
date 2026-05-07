const express = require('express');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

const ENVIRONMENTS = {
  production: 'https://api.id.me',
  sandbox: 'https://api.idmelabs.com',
};

// Proxy token exchange to avoid CORS issues in the browser
app.post('/api/token', async (req, res) => {
  const env = req.query.env || 'sandbox';
  const baseUrl = ENVIRONMENTS[env] || ENVIRONMENTS.sandbox;

  try {
    const response = await fetch(`${baseUrl}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(req.body).toString(),
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('json') ? await response.json() : await response.text();

    res.status(response.status).json(
      typeof data === 'string' ? { raw: data } : data
    );
  } catch (err) {
    const cause = err.cause?.message || err.cause?.code || null;
    console.error('[token proxy]', err.message, cause ? `(${cause})` : '');
    res.status(500).json({
      error: 'proxy_error',
      error_description: cause ? `${err.message}: ${cause}` : err.message,
    });
  }
});

// Proxy userinfo to avoid CORS issues.
// ?oidc=true  → /api/public/v3/userinfo.json   (openid scope)
// ?oidc=false → /api/public/v3/attributes.json  (non-openid scopes)
app.get('/api/userinfo', async (req, res) => {
  const env     = req.query.env  || 'sandbox';
  const useOIDC = req.query.oidc === 'true';
  const baseUrl = ENVIRONMENTS[env] || ENVIRONMENTS.sandbox;
  const token   = req.headers.authorization;

  if (!token) {
    return res.status(401).json({ error: 'missing_token' });
  }

  const path = useOIDC
    ? '/api/public/v3/userinfo.json'
    : '/api/public/v3/attributes.json';

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      headers: { Authorization: token },
    });

    const data = await response.json();
    res.status(response.status).json(data);
  } catch (err) {
    const cause = err.cause?.message || err.cause?.code || null;
    console.error('[userinfo proxy]', err.message, cause ? `(${cause})` : '');
    res.status(500).json({
      error: 'proxy_error',
      error_description: cause ? `${err.message}: ${cause}` : err.message,
    });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\nID.me PKCE Demo → http://localhost:${PORT}\n`);
});
