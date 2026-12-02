import { readPublished } from '../repositories/published-data.js';
import { error, json } from '../http.js';

function groupBySide(rows, key) {
  return ['groom', 'bride'].map(side => ({
    side,
    [key]: rows.filter(row => row.side === side).map(({ side: _, ...item }) => item),
  }));
}

function mediaUrl(photo, variant) {
  return `/api/v1/media/${encodeURIComponent(photo.id)}/${encodeURIComponent(photo.revision)}/${variant}`;
}

export async function getData(resource, env) {
  try {
    const result = await readPublished(env.DB, resource);
    if (!result) return error('INVITATION_UNAVAILABLE', '서버 정보는 아직 공개되지 않았습니다.', 404);

    let data;
    if (resource === 'contacts') data = { families: groupBySide(result.rows, 'members') };
    else if (resource === 'accounts') data = { groups: groupBySide(result.rows, 'accounts') };
    else data = { photos: result.rows.map(photo => ({
      id: photo.id,
      revision: photo.revision,
      alt: photo.alt,
      thumbnail: { url: mediaUrl(photo, 'thumbnail'), width: photo.thumbnail_width, height: photo.thumbnail_height },
      full: { url: mediaUrl(photo, 'full'), width: photo.full_width, height: photo.full_height },
    })) };

    return json({ version: result.version, data });
  } catch {
    // Do not return SQL errors, bindings, private data, or credentials.
    return error('SERVICE_UNAVAILABLE', '잠시 후 다시 시도해 주세요.', 503);
  }
}
