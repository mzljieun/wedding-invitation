import { accessSettings, createAccessVerifier } from './access.js';
import { reviewDetails } from './details.js';

const headers = { 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'X-Robots-Tag':'noindex, nofollow' };
function denied(code, status) {
  return Response.json({error:{code}}, {status, headers});
}
function protect(response, method) {
  const next = new Response(method === 'HEAD' ? null : response.body, response);
  for (const [key,value] of Object.entries(headers)) next.headers.set(key,value);
  return next;
}

// The test seam supplies verification keys, never a fake "authenticated" boolean.
export function createReviewWorker(options) {
  const verify = createAccessVerifier(options);
  return { async fetch(request, env = {}) {
    const settings = accessSettings(env);
    if (!settings) return protect(denied('REVIEW_NOT_CONFIGURED',503),request.method);
    if (!await verify(request.headers.get('Cf-Access-Jwt-Assertion'),settings)) {
      return protect(denied('REVIEW_AUTH_REQUIRED',401),request.method);
    }
    if (!['GET','HEAD'].includes(request.method)) return protect(denied('METHOD_NOT_ALLOWED',405),request.method);
    const url = new URL(request.url);
    const resource = new Map([
      ['/api/v1/contacts', 'contacts'], ['/api/v1/accounts', 'accounts'],
    ]).get(url.pathname);
    if (resource && !url.search) {
      if (!env.REVIEW_DB) return protect(denied('INVITATION_UNAVAILABLE',404),request.method);
      return protect(await reviewDetails(env.REVIEW_DB,resource),request.method);
    }
    if (!env.ASSETS) return protect(denied('REVIEW_NOT_READY',503),request.method);
    let asset = url.pathname;
    if (asset === '/api/v1/photos' && !url.search) asset = '/__review/photos.json';
    else if (asset.startsWith('/api/')) {
      const match = asset.match(/^\/api\/v1\/media\/(gallery-[0-9]{2})\/v1\/(thumbnail|full)$/);
      if (match && !url.search) asset = `/__review/${match[1]}/v1/${match[2]}.jpg`;
      else return protect(denied('INVITATION_UNAVAILABLE',404),request.method);
    }
    try {
      const target = new URL(asset,url.origin);
      const response = await env.ASSETS.fetch(new Request(target,{method:request.method}));
      return protect(response,request.method);
    } catch { return protect(denied('REVIEW_NOT_READY',503),request.method); }
  } };
}

export default createReviewWorker();
