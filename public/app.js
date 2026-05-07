// ── Storage keys ───────────────────────────────────────────────────────────────
const S = {
  VERIFIER:     'pkce_verifier',
  CHALLENGE:    'pkce_challenge',
  STATE:        'pkce_state',
  CLIENT_ID:    'pkce_client_id',
  REDIRECT_URI: 'pkce_redirect_uri',
  SCOPES:       'pkce_scopes',
  ENV:          'pkce_env',
  METHOD:       'pkce_method',   // 'proxy' | 'direct'
  TOKENS:       'pkce_tokens',
};

// ── App state ──────────────────────────────────────────────────────────────────
let appState = {
  env:    sessionStorage.getItem(S.ENV)    || 'sandbox',
  method: sessionStorage.getItem(S.METHOD) || 'proxy',
};

// ── Helpers ────────────────────────────────────────────────────────────────────
function $(id) { return document.getElementById(id); }

function copyToClipboard(text, btn) {
  navigator.clipboard.writeText(text).then(() => {
    btn.textContent = 'Copied!';
    btn.classList.add('copied');
    setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('copied'); }, 1500);
  });
}

function setStep(n) {
  document.querySelectorAll('.step-item').forEach((el, i) => {
    el.classList.toggle('active', i + 1 === n);
    el.classList.toggle('complete', i + 1 < n);
  });
  document.querySelectorAll('.step-connector').forEach((el, i) => {
    el.classList.toggle('complete', i + 1 < n);
  });
}

function setEnv(env) {
  appState.env = env;
  sessionStorage.setItem(S.ENV, env);
  document.querySelectorAll('.env-btn').forEach(b => b.classList.toggle('active', b.dataset.env === env));
  $('env-label').textContent = env === 'sandbox' ? 'Sandbox' : 'Production';
}

// ── Context block ──────────────────────────────────────────────────────────────
function contextBlock(title, html) {
  return `
    <div class="context-block">
      <div class="context-block-title">${title}</div>
      <div class="context-block-body">${html}</div>
    </div>`;
}

// ── Value block ────────────────────────────────────────────────────────────────
function valueBlock({ name, description, value, color }) {
  const borderColors = { blue: '#1D68A7', green: '#2D8C4E', purple: '#7C3AED', orange: '#D97706' };
  const border = borderColors[color] || borderColors.blue;
  const id = `val-${name.replace(/\s+/g, '-').toLowerCase()}`;
  return `
    <div class="value-block" style="border-left-color:${border}">
      <div class="value-name">${name}</div>
      <div class="value-desc">${description}</div>
      <div class="value-content">
        <div class="value-text" id="${id}">${value}</div>
        <button class="copy-btn" onclick="copyToClipboard('${value.replace(/'/g, "\\'")}', this)">Copy</button>
      </div>
    </div>`;
}

// ── Inspector panel ────────────────────────────────────────────────────────────
function inspectorEmpty(msg = 'Complete each step to see HTTP details here.') {
  $('inspector-content').innerHTML = `<p class="inspector-empty">${msg}</p>`;
}

function inspectorAddSection({ label, method, url, params, statusCode, responseBody }) {
  const container = $('inspector-content');
  const empty = container.querySelector('.inspector-empty');
  if (empty) empty.remove();

  const section = document.createElement('div');
  section.className = 'http-section';
  const methodClass = `http-method-${(method || 'GET').toLowerCase()}`;

  const paramsHtml = params ? `<div class="http-params">${
    Object.entries(params).map(([k, v]) =>
      `<div class="http-param"><span class="param-key">${k}</span><span class="param-value">${v}</span></div>`
    ).join('')
  }</div>` : '';

  const responseHtml = responseBody !== undefined ? `
    <div class="http-section-label" style="margin-top:10px">Response</div>
    <span class="status-chip ${statusCode >= 400 ? 'status-4xx' : 'status-200'}">${statusCode} ${statusCode === 200 ? 'OK' : 'Error'}</span>
    <div class="http-response">${JSON.stringify(responseBody, null, 2)}</div>` : '';

  section.innerHTML = `
    <div class="http-section-label">${label}</div>
    <div>
      <span class="http-method-badge ${methodClass}">${method}</span>
      <span class="http-url">${url}</span>
    </div>
    ${paramsHtml}${responseHtml}`;

  container.appendChild(section);
}

// ── Screen: Config ─────────────────────────────────────────────────────────────
function renderConfig() {
  setStep(1);
  const savedClientId  = sessionStorage.getItem(S.CLIENT_ID)  || '';
  const savedScopes    = JSON.parse(sessionStorage.getItem(S.SCOPES) || '["openid"]');
  const savedRedirect  = sessionStorage.getItem(S.REDIRECT_URI) || window.location.origin;
  const savedMethod    = sessionStorage.getItem(S.METHOD) || 'proxy';

  $('main-panel').innerHTML = `
    <div class="card">
      <div class="card-title">Configure your ID.me App</div>
      <div class="card-subtitle">
        Register your app at <a href="https://developer.id.me" target="_blank">developer.id.me</a>
        and add <code class="inline-code">${window.location.origin}</code> as an allowed redirect URI.
      </div>

      ${contextBlock('Why no client_secret?', `
        SPAs can't safely store secrets — anyone can view source. PKCE replaces the secret with a
        cryptographic proof: your app generates a random <code>code_verifier</code>, hashes it
        (SHA-256) to produce a <code>code_challenge</code>, and sends only the hash to ID.me.
        At token exchange time you send the original verifier — ID.me rehashes it and checks for a
        match. A stolen authorization code is useless without the verifier.
      `)}

      <div class="form-group">
        <label class="form-label" for="input-client-id">Client ID <span class="required">*</span></label>
        <input id="input-client-id" class="form-input" type="text" placeholder="your_client_id" value="${savedClientId}" autocomplete="off" />
        <div class="form-hint">Found in your ID.me developer portal app settings.</div>
      </div>

      <div class="form-group">
        <label class="form-label" for="input-redirect-uri">Redirect URI</label>
        <input id="input-redirect-uri" class="form-input" type="text" value="${savedRedirect}" />
        <div class="form-hint">Must be registered in your ID.me app. The page handles its own callback.</div>
      </div>

      <div class="form-group">
        <label class="form-label" for="input-scopes">Scopes</label>
        <input id="input-scopes" class="form-input" type="text" value="${savedScopes.join(' ')}" placeholder="openid military" />
        <div class="form-hint">Space-separated (e.g. <code class="inline-code">openid military</code>).</div>
      </div>

      <div class="form-group">
        <label class="form-label">Token Exchange Method</label>
        <div class="method-toggle">
          <label class="method-option">
            <input type="radio" name="method" value="proxy" ${savedMethod === 'proxy' ? 'checked' : ''}>
            <div>
              <div class="method-option-title">Via proxy <span class="badge-recommended">Recommended</span></div>
              <div class="method-option-desc">browser → server.js → ${appState.env === 'sandbox' ? 'api.idmelabs.com' : 'api.id.me'}</div>
            </div>
          </label>
          <label class="method-option">
            <input type="radio" name="method" value="direct" ${savedMethod === 'direct' ? 'checked' : ''}>
            <div>
              <div class="method-option-title">Direct <span class="badge-experimental">Demonstrates CORS</span></div>
              <div class="method-option-desc">browser → ${appState.env === 'sandbox' ? 'api.idmelabs.com' : 'api.id.me'} (no proxy)</div>
            </div>
          </label>
        </div>
        <div class="form-hint">Choose "Direct" to see exactly what happens when a SPA calls the token endpoint without a proxy.</div>
      </div>

      <div id="config-error" class="alert alert-error hidden"></div>

      <button class="btn btn-primary btn-lg btn-full" id="start-btn">
        Generate PKCE &amp; Continue →
      </button>
    </div>`;

  $('start-btn').addEventListener('click', onStartPKCE);
  inspectorEmpty('Authorization request details will appear here after you click "Generate PKCE".');
}

async function onStartPKCE() {
  const clientId    = $('input-client-id').value.trim();
  const redirectUri = $('input-redirect-uri').value.trim();
  const scopeInput  = $('input-scopes').value.trim();
  const method      = document.querySelector('input[name="method"]:checked')?.value || 'proxy';
  const scopes      = scopeInput ? scopeInput.split(/\s+/) : ['openid'];

  if (!clientId) {
    const err = $('config-error');
    err.innerHTML = '⚠ Client ID is required.';
    err.classList.remove('hidden');
    return;
  }

  sessionStorage.setItem(S.CLIENT_ID,    clientId);
  sessionStorage.setItem(S.REDIRECT_URI, redirectUri);
  sessionStorage.setItem(S.SCOPES,       JSON.stringify(scopes));
  sessionStorage.setItem(S.METHOD,       method);
  appState.method = method;

  const verifier   = PKCE.generateVerifier();
  const state      = PKCE.generateState();
  const challenge  = await PKCE.generateChallenge(verifier);

  sessionStorage.setItem(S.VERIFIER,  verifier);
  sessionStorage.setItem(S.STATE,     state);
  sessionStorage.setItem(S.CHALLENGE, challenge);

  const authUrl = IDme.buildAuthUrl({
    clientId, redirectUri, scopes, state, codeChallenge: challenge, env: appState.env,
  });

  renderPKCE(authUrl, { verifier, challenge, state });
}

// ── Screen: PKCE values + redirect ────────────────────────────────────────────
function renderPKCE(authUrl, { verifier, challenge, state }) {
  setStep(2);

  $('main-panel').innerHTML = `
    <div class="card">
      <div class="card-title">PKCE Values Generated</div>
      <div class="card-subtitle">Stored in <code class="inline-code">sessionStorage</code> — they survive the redirect back to this page.</div>

      ${contextBlock('What each value does', `
        <ul>
          <li><strong>code_verifier</strong> — stays in your app only, never sent to ID.me directly</li>
          <li><strong>code_challenge</strong> — <code>BASE64URL(SHA256(verifier))</code>, sent in the authorization URL now</li>
          <li><strong>state</strong> — random nonce that ties this callback to this browser session, prevents CSRF</li>
        </ul>
        <br>ID.me stores the challenge when you redirect. During token exchange it rehashes your verifier
        and checks for a match — so intercepting the auth code alone isn't enough to get tokens.
      `)}

      ${valueBlock({ name: 'Code Verifier', color: 'blue',
        description: 'Random 32-byte string (base64url-encoded). Never transmitted to ID.me.',
        value: verifier })}
      ${valueBlock({ name: 'Code Challenge (SHA-256)', color: 'purple',
        description: 'BASE64URL( SHA256( code_verifier ) ) — included in the authorization redirect below.',
        value: challenge })}
      ${valueBlock({ name: 'State', color: 'orange',
        description: 'Random nonce for CSRF protection. ID.me echoes it back in the callback.',
        value: state })}

      <div class="divider"></div>

      <div class="form-group">
        <label class="form-label">Authorization URL</label>
        <div class="value-text url-display">${authUrl}</div>
      </div>

      <div class="actions-row">
        <button class="btn btn-secondary" id="back-btn">← Back</button>
        <button class="btn btn-primary btn-lg" id="redirect-btn">Redirect to ID.me →</button>
      </div>
    </div>`;

  $('back-btn').addEventListener('click', renderConfig);
  $('redirect-btn').addEventListener('click', () => { window.location.href = authUrl; });

  const urlObj = new URL(authUrl);
  inspectorEmpty();
  inspectorAddSection({
    label: 'Step 1 — Authorization Request (browser redirect)',
    method: 'GET',
    url: `${urlObj.origin}${urlObj.pathname}`,
    params: Object.fromEntries(urlObj.searchParams.entries()),
  });
}

// ── Screen: Callback ───────────────────────────────────────────────────────────
function renderCallback(code, stateParam) {
  setStep(3);

  const storedState = sessionStorage.getItem(S.STATE);
  const stateValid  = storedState && storedState === stateParam;
  const method      = sessionStorage.getItem(S.METHOD) || 'proxy';
  const isDirect    = method === 'direct';

  $('main-panel').innerHTML = `
    <div class="card">
      <div class="card-title">Authorization Code Received</div>
      <div class="card-subtitle">ID.me redirected back with a short-lived, one-time authorization code.</div>

      ${stateValid
        ? '<div class="alert alert-success"><span>✓</span><span>State parameter validated — no CSRF detected.</span></div>'
        : '<div class="alert alert-error"><span>⚠</span><span>State mismatch — this response may be forged. Do not proceed.</span></div>'
      }

      ${contextBlock('The CORS problem — and why it matters for your customers', `
        Browsers enforce CORS: before your JS can <code>POST</code> to
        <code>https://api.id.me/oauth/token</code>, the browser sends a preflight
        <code>OPTIONS</code> request. If ID.me's token endpoint doesn't respond with
        <code>Access-Control-Allow-Origin</code>, the browser silently blocks the response.<br><br>
        The proxy in <code>server.js</code> forwards the exchange server-to-server — no CORS
        restriction applies there. Any customer building a SPA integration will need this same
        pattern, or ID.me will need to add CORS headers to the token endpoint.<br><br>
        ${isDirect
          ? '<strong>You selected Direct mode.</strong> Click "Exchange for Tokens" to see exactly what the browser receives.'
          : 'You selected Proxy mode. Switch to "Direct" on the config screen to observe the CORS failure live.'
        }
      `)}

      ${valueBlock({ name: 'Authorization Code', color: 'green',
        description: 'One-time code, valid ~10 min. Only useful paired with the code_verifier stored in sessionStorage.',
        value: code })}

      <div id="exchange-error" class="hidden"></div>

      <div class="actions-row">
        <button class="btn btn-secondary" id="restart-btn">Start Over</button>
        <button class="btn btn-primary btn-lg" id="exchange-btn" ${stateValid ? '' : 'disabled'}>
          Exchange for Tokens →
        </button>
      </div>
    </div>`;

  $('restart-btn').addEventListener('click', () => {
    Object.values(S).forEach(k => sessionStorage.removeItem(k));
    window.history.replaceState({}, '', window.location.pathname);
    renderConfig();
  });

  $('exchange-btn').addEventListener('click', () => onExchangeCode(code, isDirect));

  const urlParams = new URLSearchParams(window.location.search);
  inspectorAddSection({
    label: 'Step 2 — Authorization Callback',
    method: 'GET',
    url: window.location.pathname,
    params: Object.fromEntries(urlParams.entries()),
  });
}

async function onExchangeCode(code, isDirect) {
  const btn = $('exchange-btn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Exchanging…';

  const clientId    = sessionStorage.getItem(S.CLIENT_ID);
  const redirectUri = sessionStorage.getItem(S.REDIRECT_URI);
  const codeVerifier = sessionStorage.getItem(S.VERIFIER);
  const params = { code, codeVerifier, clientId, redirectUri };

  try {
    let tokens, requestBody;

    if (isDirect) {
      ({ data: tokens, requestBody } = await IDme.exchangeCodeDirect(params, appState.env));
      inspectorAddSection({
        label: 'Step 3 — Token Exchange (direct, no proxy)',
        method: 'POST',
        url: IDme.ENDPOINTS[appState.env].token,
        params: requestBody,
        statusCode: 200,
        responseBody: tokens,
      });
    } else {
      ({ data: tokens, requestBody } = await IDme.exchangeCode(params, appState.env));
      inspectorAddSection({
        label: 'Step 3 — Token Exchange (via proxy)',
        method: 'POST',
        url: `/api/token?env=${appState.env}  →  ${IDme.ENDPOINTS[appState.env].token}`,
        params: requestBody,
        statusCode: 200,
        responseBody: tokens,
      });
    }

    sessionStorage.setItem(S.TOKENS, JSON.stringify(tokens));
    appState.tokens = tokens;
    renderTokens(tokens);

  } catch (err) {
    const isCORS = isDirect && err instanceof TypeError;
    const errEl  = $('exchange-error');

    if (isCORS) {
      errEl.className = 'context-block';
      errEl.innerHTML = `
        <div class="context-block-title">CORS blocked — exactly what your customers will see</div>
        <div class="context-block-body">
          The browser sent a preflight <code>OPTIONS</code> to
          <code>${IDme.ENDPOINTS[appState.env].token}</code> and didn't get back an
          <code>Access-Control-Allow-Origin</code> header, so it blocked the <code>POST</code>
          entirely. Your JS only sees a generic <code>TypeError: Failed to fetch</code> — the
          browser hides the details for security.<br><br>
          <strong>This is why the proxy exists.</strong> Re-run the flow with "Via proxy" selected
          to see it succeed.
        </div>`;
    } else {
      errEl.className = 'alert alert-error';
      errEl.innerHTML = `<span>⚠</span><span>Exchange failed: ${err.message}${err.data ? ' — ' + JSON.stringify(err.data) : ''}</span>`;
    }

    errEl.classList.remove('hidden');
    btn.disabled = false;
    btn.textContent = 'Exchange for Tokens →';

    if (isCORS) {
      inspectorAddSection({
        label: 'Step 3 — Token Exchange (direct) — CORS BLOCKED',
        method: 'POST',
        url: IDme.ENDPOINTS[appState.env].token,
        params: {
          'Blocked by': 'CORS preflight — no Access-Control-Allow-Origin header',
          grant_type: 'authorization_code',
          client_id: clientId,
          '…': '(request never sent)',
        },
      });
    }
  }
}

// ── Screen: Tokens ─────────────────────────────────────────────────────────────
function renderTokens(tokens) {
  setStep(3);

  const idClaims = tokens.id_token    ? PKCE.decodeJWT(tokens.id_token)    : null;
  const atClaims = tokens.access_token ? PKCE.decodeJWT(tokens.access_token) : null;

  function claimsTable(claims) {
    if (!claims) return '<p class="text-muted text-sm">Not a JWT or could not decode.</p>';
    return `<div class="claims-table">${
      Object.entries(claims).map(([k, v]) =>
        `<div class="jwt-claim"><span class="claim-key">${k}</span><span class="claim-value">${JSON.stringify(v)}</span></div>`
      ).join('')
    }</div>`;
  }

  $('main-panel').innerHTML = `
    <div class="card">
      <div class="card-title">Tokens Received</div>
      <div class="card-subtitle">Exchange succeeded. Tokens are held in memory only for this demo.</div>

      ${contextBlock('access_token vs id_token — and where to store them', `
        <ul>
          <li><strong>access_token</strong> — bearer credential for API calls (e.g. the userinfo endpoint below)</li>
          <li><strong>id_token</strong> — JWT with verified identity claims; always validate the signature
            against <a href="https://api.id.me/oidc/v3/certs" target="_blank">ID.me's JWKS</a> before trusting</li>
        </ul>
        <br>Never persist tokens in <code>localStorage</code> — it's readable by any script on the page.
        Prefer in-memory or <code>sessionStorage</code>. For high-security apps, store tokens in an
        <code>HttpOnly</code> cookie on your backend.
      `)}

      <div class="token-tabs">
        <div class="token-tab active" data-tab="access">Access Token</div>
        ${tokens.id_token ? '<div class="token-tab" data-tab="id">ID Token</div>' : ''}
        <div class="token-tab" data-tab="raw">Raw Response</div>
      </div>

      <div id="tab-access" class="token-content active">
        ${valueBlock({ name: 'Access Token', color: 'green',
          description: 'Pass as Authorization: Bearer <token> when calling ID.me APIs.',
          value: tokens.access_token || '(none)' })}
        <div class="subsection-label">Decoded Claims</div>
        ${claimsTable(atClaims)}
      </div>

      ${tokens.id_token ? `
      <div id="tab-id" class="token-content">
        ${valueBlock({ name: 'ID Token (JWT)', color: 'purple',
          description: 'OIDC identity assertion. Verify signature with JWKS before trusting any claim.',
          value: tokens.id_token })}
        <div class="subsection-label">Decoded Claims (unverified)</div>
        ${claimsTable(idClaims)}
      </div>` : ''}

      <div id="tab-raw" class="token-content">
        <pre class="raw-json">${JSON.stringify(tokens, null, 2)}</pre>
      </div>

      <div id="userinfo-error" class="alert alert-error hidden"></div>

      <div class="actions-row">
        <button class="btn btn-secondary" id="restart-btn2">Start Over</button>
        <button class="btn btn-primary btn-lg" id="userinfo-btn">Fetch User Profile →</button>
      </div>
    </div>`;

  document.querySelectorAll('.token-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.token-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.token-content').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      $(`tab-${tab.dataset.tab}`).classList.add('active');
    });
  });

  $('restart-btn2').addEventListener('click', () => {
    Object.values(S).forEach(k => sessionStorage.removeItem(k));
    window.history.replaceState({}, '', window.location.pathname);
    inspectorEmpty();
    renderConfig();
  });

  $('userinfo-btn').addEventListener('click', () => onFetchProfile(tokens.access_token));
}

async function onFetchProfile(accessToken) {
  const btn = $('userinfo-btn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Fetching…';

  const scopes = JSON.parse(sessionStorage.getItem(S.SCOPES) || '[]');

  try {
    const { data: profile, endpoint } = await IDme.getUserInfo(accessToken, appState.env, scopes);

    inspectorAddSection({
      label: 'Step 4 — UserInfo',
      method: 'GET',
      url: `/api/userinfo?env=${appState.env}&oidc=${scopes.includes('openid')}  →  ${endpoint}`,
      params: { Authorization: 'Bearer <access_token>' },
      statusCode: 200,
      responseBody: profile,
    });

    renderProfile(profile, scopes);
  } catch (err) {
    const errEl = $('userinfo-error');
    errEl.innerHTML = `<span>⚠</span><span>UserInfo failed: ${err.message}</span>`;
    errEl.classList.remove('hidden');
    btn.disabled = false;
    btn.textContent = 'Fetch User Profile →';
  }
}

// ── Screen: Profile ────────────────────────────────────────────────────────────
function isJWT(value) {
  return typeof value === 'string' && /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(value);
}

function renderProfile(profile, scopes = []) {
  setStep(4);

  // Userinfo can return a JWT string directly (OIDC JWS) or a plain JSON object
  const profileJWT = isJWT(profile) ? profile : null;

  const attributes  = !profileJWT ? (profile.attributes || []) : [];
  const affiliation = !profileJWT ? (profile.affiliation || profile.group || 'Verified') : null;

  function renderAttr({ handle, value, name }) {
    return `
      <div class="profile-item">
        <div class="profile-key">${name || handle}</div>
        <div class="profile-value">${Array.isArray(value) ? value.join(', ') : value ?? '—'}</div>
      </div>`;
  }

  const bodyHtml = profileJWT
    ? `<pre class="raw-json">${profileJWT}</pre>`
    : attributes.length > 0
      ? `<div class="profile-grid">${attributes.map(renderAttr).join('')}</div>`
      : `<pre class="raw-json">${JSON.stringify(profile, null, 2)}</pre>`;

  $('main-panel').innerHTML = `
    <div class="card">
      <div class="card-title">UserInfo Response</div>
      <div class="card-subtitle">
        Endpoint: <code class="inline-code">${IDme.userinfoEndpoint(appState.env, scopes)}</code>
      </div>

      ${contextBlock('About these attributes', `
        These attributes were <strong>verified by ID.me</strong>, not self-reported — email,
        status, and other claims were confirmed through ID.me's identity proofing process.<br><br>
        ${scopes.includes('openid')
          ? 'Because <code>openid</code> is in your scopes, the OIDC-compliant <code>userinfo.json</code> endpoint was called. The response is a <strong>signed JWT</strong> — decode it in the next step.'
          : 'Because <code>openid</code> is not in your scopes, the <code>attributes.json</code> endpoint was called, which returns plain JSON.'
        }
      `)}

      ${affiliation ? `<div class="alert alert-success"><span>✓</span><span>Affiliation: <strong>${affiliation}</strong></span></div>` : ''}

      <div class="subsection-label">Raw Response</div>
      ${bodyHtml}

      <div class="actions-row mt-4">
        <button class="btn btn-secondary" id="restart-final">Start Over</button>
        ${profileJWT
          ? `<button class="btn btn-primary btn-lg" id="decode-btn">Decode JWT →</button>`
          : ''
        }
      </div>
    </div>`;

  $('restart-final').addEventListener('click', () => {
    Object.values(S).forEach(k => sessionStorage.removeItem(k));
    window.history.replaceState({}, '', window.location.pathname);
    inspectorEmpty();
    renderConfig();
  });

  if (profileJWT) {
    $('decode-btn').addEventListener('click', () => renderJWTDecode(profileJWT));
  }
}

// ── Screen: JWT Decode ─────────────────────────────────────────────────────────
function renderJWTDecode(jwt) {
  setStep(5);

  const [headerB64, payloadB64, sig] = jwt.split('.');

  function safeDecode(b64) {
    try {
      return JSON.parse(atob(b64.replace(/-/g, '+').replace(/_/g, '/')));
    } catch {
      return null;
    }
  }

  const header  = safeDecode(headerB64);
  const payload = safeDecode(payloadB64);

  function claimsTable(obj) {
    if (!obj) return '<p class="text-muted text-sm">Could not decode.</p>';
    return `<div class="claims-table">${
      Object.entries(obj).map(([k, v]) => {
        let display = JSON.stringify(v);
        // Render epoch timestamps as readable dates
        if ((k === 'exp' || k === 'iat' || k === 'nbf') && typeof v === 'number') {
          display = `${v}  <span style="color:var(--gray-400,#9CA3AF)">(${new Date(v * 1000).toUTCString()})</span>`;
        }
        return `<div class="jwt-claim"><span class="claim-key">${k}</span><span class="claim-value">${display}</span></div>`;
      }).join('')
    }</div>`;
  }

  $('main-panel').innerHTML = `
    <div class="card">
      <div class="card-title">Decoded JWT</div>
      <div class="card-subtitle">The userinfo response is a signed JWT (JWS). Here's what's inside.</div>

      ${contextBlock('Structure of a JWT', `
        A JWT has three base64url-encoded parts separated by dots:<br><br>
        <span style="color:#D4506A;font-weight:700">HEADER</span> — algorithm and token type<br>
        <span style="color:#7C3AED;font-weight:700">PAYLOAD</span> — the claims (the data you care about)<br>
        <span style="color:#0284C7;font-weight:700">SIGNATURE</span> — proves the token wasn't tampered with<br><br>
        <strong>Never trust the payload without verifying the signature.</strong>
        Fetch ID.me's public keys from
        <code><a href="https://api.idmelabs.com/oidc/v3/certs" target="_blank">…/oidc/v3/certs</a></code>
        (JWKS) and verify using the <code>kid</code> from the header.
      `)}

      <div class="subsection-label">Visual breakdown</div>
      <div class="jwt-visual">
        <span class="jwt-part-header">${headerB64}</span><span class="jwt-dot">.</span><span class="jwt-part-payload">${payloadB64}</span><span class="jwt-dot">.</span><span class="jwt-part-sig">${sig || '(unsigned)'}</span>
      </div>

      <div class="jwt-section">
        <div class="jwt-section-label">
          <span class="jwt-section-dot dot-header"></span> Header
        </div>
        ${claimsTable(header)}
      </div>

      <div class="jwt-section">
        <div class="jwt-section-label">
          <span class="jwt-section-dot dot-payload"></span> Payload (Claims)
        </div>
        ${claimsTable(payload)}
      </div>

      <div class="jwt-section">
        <div class="jwt-section-label">
          <span class="jwt-section-dot dot-sig"></span> Signature
        </div>
        <div class="value-block" style="border-left-color:#0284C7">
          <div class="value-desc">Base64url-encoded signature bytes. Verify using the JWKS endpoint and the <code>kid</code> from the header above.</div>
          <div class="value-content">
            <div class="value-text">${sig || '(none — unsigned token)'}</div>
            <button class="copy-btn" onclick="copyToClipboard('${sig}', this)">Copy</button>
          </div>
        </div>
      </div>

      <div class="actions-row mt-4">
        <button class="btn btn-secondary btn-full" id="restart-decode">Start Over</button>
      </div>
    </div>`;

  $('restart-decode').addEventListener('click', () => {
    Object.values(S).forEach(k => sessionStorage.removeItem(k));
    window.history.replaceState({}, '', window.location.pathname);
    inspectorEmpty();
    renderConfig();
  });
}

// ── Screen: Auth error ─────────────────────────────────────────────────────────
function renderAuthError(error, description) {
  setStep(2);
  $('main-panel').innerHTML = `
    <div class="card">
      <div class="card-title">Authorization Error</div>
      <div class="alert alert-error">
        <span>⚠</span>
        <span><strong>${error}</strong>${description ? ': ' + description : ''}</span>
      </div>
      <button class="btn btn-secondary mt-4" id="restart-err">← Try Again</button>
    </div>`;
  $('restart-err').addEventListener('click', () => {
    window.history.replaceState({}, '', window.location.pathname);
    renderConfig();
  });
}

// ── Bootstrap ─────────────────────────────────────────────────────────────────
function init() {
  document.querySelectorAll('.env-btn').forEach(btn => {
    btn.addEventListener('click', () => setEnv(btn.dataset.env));
  });
  setEnv(appState.env);

  const params = new URLSearchParams(window.location.search);
  const code   = params.get('code');
  const state  = params.get('state');
  const error  = params.get('error');

  if (error) {
    renderAuthError(error, params.get('error_description'));
  } else if (code && state) {
    window.history.replaceState({}, '', window.location.pathname);
    renderCallback(code, state);
  } else {
    const savedTokens = sessionStorage.getItem(S.TOKENS);
    if (savedTokens) {
      try { renderTokens(JSON.parse(savedTokens)); return; } catch { /* fall through */ }
    }
    renderConfig();
  }
}

document.addEventListener('DOMContentLoaded', init);
