const publicOnly = `is_public = 1 AND EXISTS (
  SELECT 1 FROM publication_settings WHERE id = 'main' AND status = 'published'
)`;

const queries = {
  contacts: `SELECT id, side, role, name, phone FROM contacts
    WHERE ${publicOnly} ORDER BY side, sort_order, id`,
  accounts: `SELECT id, side, holder, bank_name AS bank, account_number AS number FROM accounts
    WHERE ${publicOnly} ORDER BY side, sort_order, id`,
  photos: `SELECT p.id, p.alt, p.revision,
    t.width AS thumbnail_width, t.height AS thumbnail_height,
    f.width AS full_width, f.height AS full_height
    FROM photos p
    JOIN photo_files t ON t.photo_id = p.id AND t.variant = 'thumbnail'
    JOIN photo_files f ON f.photo_id = p.id AND f.variant = 'full'
    WHERE p.${publicOnly} ORDER BY p.sort_order, p.id LIMIT ?`,
};

export async function readPublished(db, resource) {
  const query = db.prepare(queries[resource]);
  // One batch keeps status/version and rows in the same D1 transaction.
  const [settings, rows] = await db.batch([
    db.prepare('SELECT status, version FROM publication_settings WHERE id = ?').bind('main'),
    resource === 'photos' ? query.bind(30) : query,
  ]);
  const publication = settings.results[0];
  if (!publication || publication.status !== 'published') return null;
  return { version: publication.version, rows: rows.results };
}
