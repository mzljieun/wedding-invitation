import { readPublishedMedia } from '../repositories/published-data.js';
import { error } from '../http.js';

function notFound() {
  return error('MEDIA_NOT_FOUND', '요청한 사진을 찾을 수 없습니다.', 404);
}

function matchesEtag(value, etag) {
  return value?.split(',').some(tag => tag.trim() === '*' || tag.trim().replace(/^W\//, '') === etag);
}

export async function getMedia(request, env) {
  const url = new URL(request.url);
  // IDs match the database contract. Encoded separators and arbitrary keys are not accepted.
  const match = url.pathname.match(/^\/api\/v1\/media\/([a-zA-Z0-9_-]{1,80})\/([a-zA-Z0-9_-]{1,32})\/(thumbnail|full)$/);
  if (!match || url.search) return notFound();

  try {
    const [, id, revision, variant] = match;
    const result = await readPublishedMedia(env.DB, { id, revision, variant });
    if (!result) return error('INVITATION_UNAVAILABLE', '서버 정보는 아직 공개되지 않았습니다.', 404);
    const file = result.rows[0];
    if (!file) return notFound();
    if (!['image/jpeg', 'image/webp'].includes(file.content_type)) throw new Error('Unsupported image metadata');

    const object = request.method === 'HEAD'
      ? await env.MEDIA.head(file.object_key)
      : await env.MEDIA.get(file.object_key);
    if (!object) return notFound();
    if (object.size !== file.byte_size) {
      await object.body?.cancel();
      throw new Error('Image size does not match database metadata');
    }

    // Construct headers from the allowlisted database values, not arbitrary R2 metadata.
    const headers = {
      'Content-Type': file.content_type,
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff',
      'Accept-Ranges': 'none',
      'Access-Control-Expose-Headers': 'ETag',
    };
    if (object.httpEtag) headers.ETag = object.httpEtag;
    if (object.httpEtag && matchesEtag(request.headers.get('If-None-Match'), object.httpEtag)) {
      await object.body?.cancel();
      return new Response(null, { status: 304, headers });
    }
    headers['Content-Length'] = String(object.size);
    if (request.method === 'HEAD') return new Response(null, { headers });
    if (!object.body) throw new Error('Image body unavailable');
    return new Response(object.body, { headers });
  } catch {
    return error('SERVICE_UNAVAILABLE', '잠시 후 다시 시도해 주세요.', 503);
  }
}
