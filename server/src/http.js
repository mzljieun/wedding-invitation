export function json(body, status = 200, headers = {}) {
  return Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
}

export function error(code, message, status, headers = {}) {
  return json({ error: { code, message } }, status, headers);
}
