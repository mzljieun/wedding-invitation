import { error } from './http.js';

export function getCorsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);
  return origin && allowed.includes(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {};
}

export function preflight(request, headers) {
  if (!headers['Access-Control-Allow-Origin']) {
    return error('ORIGIN_NOT_ALLOWED', '허용되지 않은 브라우저 출처입니다.', 403);
  }
  if (request.headers.get('Access-Control-Request-Method') !== 'GET') {
    return error('METHOD_NOT_ALLOWED', '지원하지 않는 요청 방식입니다.', 405, { ...headers, Allow: 'GET, OPTIONS' });
  }
  return new Response(null, { status: 204, headers: {
    ...headers,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Accept',
    'Access-Control-Max-Age': '600',
    'Cache-Control': 'no-store',
  } });
}
