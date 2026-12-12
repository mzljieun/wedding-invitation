export class ApiError extends Error {
  constructor(code, status = null) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

function apiOrigin(value) {
  if (!value?.trim()) throw new ApiError('NOT_CONFIGURED');
  try {
    const url = new URL(value.trim());
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
        url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new Error('Invalid API origin');
    }
    return url.origin;
  } catch {
    throw new ApiError('INVALID_CONFIG');
  }
}

// Configuration is checked on request, never while importing a static page.
export function createApiClient({ baseUrl, fetchImpl = globalThis.fetch } = {}) {
  return {
    async get(resource, parse, { signal } = {}) {
      if (!['contacts', 'accounts', 'photos'].includes(resource)) throw new ApiError('INVALID_CONFIG');
      const origin = apiOrigin(baseUrl);
      if (signal?.aborted) throw new ApiError('ABORTED');

      const controller = new AbortController();
      let timedOut = false;
      const cancel = () => controller.abort();
      signal?.addEventListener('abort', cancel, { once: true });
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 8000);

      try {
        const response = await fetchImpl(`${origin}/api/v1/${resource}`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          signal: controller.signal,
        });
        if (!response.ok) {
          let body;
          try { body = await response.json(); } catch { /* HTTP status remains useful without JSON. */ }
          const code = response.status === 404 && body?.error?.code === 'INVITATION_UNAVAILABLE'
            ? 'INVITATION_UNAVAILABLE' : 'HTTP_ERROR';
          throw new ApiError(code, response.status);
        }
        if (response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
          throw new ApiError('INVALID_RESPONSE');
        }
        let body;
        try { body = await response.json(); }
        catch { throw new ApiError('INVALID_RESPONSE'); }
        if (controller.signal.aborted) throw new ApiError('ABORTED');
        return parse(body, origin);
      } catch (error) {
        if (controller.signal.aborted) throw new ApiError(timedOut ? 'TIMEOUT' : 'ABORTED');
        if (error instanceof ApiError) throw error;
        // Do not expose response bodies, personal data, or native error messages to UI/logs.
        throw new ApiError('NETWORK_ERROR');
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', cancel);
      }
    },
  };
}
