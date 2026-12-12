// Initial Access setup must never package or serve invitation files.
// This entry deliberately has no imports, bindings, or authentication bypass.
export default {
  fetch(request) {
    return new Response(
      request.method === 'HEAD' ? null : JSON.stringify({ error: { code: 'REVIEW_NOT_READY' } }),
      {
        status: 503,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      },
    );
  },
};
