import { error, json } from './http.js';
import { getData } from './routes/data.js';
import { getCorsHeaders, preflight } from './cors.js';
import { getMedia } from './routes/media.js';

const dataRoutes = new Map([
  ['/api/v1/contacts', 'contacts'],
  ['/api/v1/accounts', 'accounts'],
  ['/api/v1/photos', 'photos'],
]);

export default {
  fetch(request, env = {}) {
    const { pathname } = new URL(request.url);
    const resource = dataRoutes.get(pathname);
    const media = pathname.startsWith('/api/v1/media/');
    if (resource || media) {
      const headers = getCorsHeaders(request, env);
      const methods = media ? ['GET', 'HEAD'] : ['GET'];
      if (request.method === 'OPTIONS') return preflight(request, headers, methods);
      if (!methods.includes(request.method)) {
        return error('METHOD_NOT_ALLOWED', '지원하지 않는 요청 방식입니다.', 405, { ...headers, Allow: [...methods, 'OPTIONS'].join(', ') });
      }
      if (request.headers.has('Origin') && !headers['Access-Control-Allow-Origin']) {
        const response = error('ORIGIN_NOT_ALLOWED', '허용되지 않은 브라우저 출처입니다.', 403, { Vary: 'Origin' });
        return request.method === 'HEAD' ? new Response(null, response) : response;
      }
      const response = media ? getMedia(request, env) : getData(resource, env);
      return response.then(response => {
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
        return request.method === 'HEAD' ? new Response(null, response) : response;
      });
    }
    if (pathname !== '/api/v1/health') return error('ROUTE_NOT_FOUND', '요청한 경로가 없습니다.', 404);
    if (request.method !== 'GET') {
      return json({ error: { code: 'METHOD_NOT_ALLOWED', message: '지원하지 않는 요청 방식입니다.' } },
        405, { Allow: 'GET' });
    }

    // Liveness only: no database, storage, credentials, or external requests.
    return json({ version: 1, data: { status: 'ok', service: 'wedding-invitation-api' } });
  },
};
