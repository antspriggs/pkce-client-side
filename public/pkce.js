// PKCE (RFC 7636) utilities — all pure functions, no side effects

const PKCE = (() => {
  function base64URLEncode(buffer) {
    return btoa(String.fromCharCode(...new Uint8Array(buffer)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  }

  function generateVerifier() {
    const bytes = new Uint8Array(32); // 32 bytes → 43-char base64url string
    crypto.getRandomValues(bytes);
    return base64URLEncode(bytes);
  }

  async function generateChallenge(verifier) {
    const encoded = new TextEncoder().encode(verifier);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return base64URLEncode(digest);
  }

  function generateState() {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return base64URLEncode(bytes);
  }

  // Decode a JWT payload without verification (display only)
  function decodeJWT(token) {
    try {
      const [, payload] = token.split('.');
      const padded = payload.replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(padded));
    } catch {
      return null;
    }
  }

  return { generateVerifier, generateChallenge, generateState, decodeJWT };
})();
