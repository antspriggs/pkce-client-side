// ID.me OAuth 2.0 client — thin wrapper around fetch

const IDme = (() => {
  const ENDPOINTS = {
    production: {
      auth:       'https://api.id.me/oauth/authorize',
      token:      'https://api.id.me/oauth/token',
      userinfo:   'https://api.id.me/api/public/v3/userinfo.json',    // openid scope
      attributes: 'https://api.id.me/api/public/v3/attributes.json',  // non-openid scopes
    },
    sandbox: {
      auth:       'https://api.idmelabs.com/oauth/authorize',
      token:      'https://api.idmelabs.com/oauth/token',
      userinfo:   'https://api.idmelabs.com/api/public/v3/userinfo.json',
      attributes: 'https://api.idmelabs.com/api/public/v3/attributes.json',
    },
  };

  function userinfoEndpoint(env, scopes) {
    const e = ENDPOINTS[env] || ENDPOINTS.sandbox;
    return scopes.includes('openid') ? e.userinfo : e.attributes;
  }

  const SCOPES = [
    { id: 'openid', label: 'OpenID', description: 'Basic identity via OIDC' },
    { id: 'military', label: 'Military', description: 'Active duty, veteran, or dependent status' },
    { id: 'government', label: 'Government', description: 'Federal, state, or local employee' },
    { id: 'student', label: 'Student', description: 'Enrolled student status' },
    { id: 'responder', label: 'First Responder', description: 'Police, fire, EMS' },
    { id: 'nurse', label: 'Nurse', description: 'Licensed nurse credential' },
    { id: 'teacher', label: 'Teacher', description: 'K-12 educator status' },
  ];

  function buildAuthUrl({ clientId, redirectUri, scopes, state, codeChallenge, env = 'sandbox' }) {
    const url = new URL(ENDPOINTS[env].auth);
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', scopes.join(' '));
    url.searchParams.set('state', state);
    url.searchParams.set('code_challenge', codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
    return url.toString();
  }

  // Posts to the local proxy (/api/token) which forwards to ID.me
  async function exchangeCode({ code, codeVerifier, clientId, redirectUri }, env = 'sandbox') {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      code_verifier: codeVerifier,
      client_id: clientId,
      redirect_uri: redirectUri,
    });

    const res = await fetch(`/api/token?env=${env}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    const data = await res.json();
    if (!res.ok) throw Object.assign(new Error(data.error_description || data.error || 'Token exchange failed'), { data });
    return { data, requestBody: Object.fromEntries(body) };
  }

  // Direct browser → ID.me (no proxy). Will throw a TypeError on CORS failure.
  async function exchangeCodeDirect({ code, codeVerifier, clientId, redirectUri }, env = 'sandbox') {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      code_verifier: codeVerifier,
      client_id: clientId,
      redirect_uri: redirectUri,
    });

    const res = await fetch(ENDPOINTS[env].token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    const data = await res.json();
    if (!res.ok) throw Object.assign(new Error(data.error_description || data.error || 'Token exchange failed'), { data });
    return { data, requestBody: Object.fromEntries(body) };
  }

  async function getUserInfo(accessToken, env = 'sandbox', scopes = []) {
    const oidc = scopes.includes('openid');
    const res = await fetch(`/api/userinfo?env=${env}&oidc=${oidc}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const data = await res.json();
    if (!res.ok) throw Object.assign(new Error('UserInfo request failed'), { data });
    return { data, endpoint: userinfoEndpoint(env, scopes) };
  }

  return { ENDPOINTS, SCOPES, buildAuthUrl, exchangeCode, exchangeCodeDirect, getUserInfo, userinfoEndpoint };
})();
