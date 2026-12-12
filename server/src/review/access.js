import { createRemoteJWKSet, jwtVerify } from 'jose';

export function accessSettings(env) {
  try {
    const url = new URL(env.ACCESS_TEAM_DOMAIN);
    if (url.protocol !== 'https:' || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.cloudflareaccess\.com$/.test(url.hostname) ||
        url.port || url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
        typeof env.ACCESS_AUD !== 'string' || !/^[a-zA-Z0-9_-]{16,256}$/.test(env.ACCESS_AUD)) return null;
    return { issuer: url.origin, audience: env.ACCESS_AUD };
  } catch { return null; }
}

export function createAccessVerifier({ keyResolver } = {}) {
  let cachedIssuer, remoteKeys;
  return async (token, settings) => {
    if (!token || token.length > 16384) return false;
    try {
      if (!keyResolver && cachedIssuer !== settings.issuer) {
        remoteKeys = createRemoteJWKSet(new URL(`${settings.issuer}/cdn-cgi/access/certs`), { timeoutDuration:5000 });
        cachedIssuer = settings.issuer;
      }
      const { payload } = await jwtVerify(token, keyResolver || remoteKeys, {
        issuer: settings.issuer, audience: settings.audience, algorithms:['RS256'],
        requiredClaims:['iss','aud','sub','iat','exp'], maxTokenAge:'24h',
      });
      return payload.type === 'app' && typeof payload.sub === 'string' && payload.sub.length > 0 &&
        typeof payload.email === 'string' && payload.email.includes('@');
    } catch { return false; }
  };
}
