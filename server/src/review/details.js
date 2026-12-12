// Private review only. Call after Access signature verification; never from public routes.
const queries = {
  contacts: 'SELECT id, side, role, name, phone FROM contacts ORDER BY side, sort_order, id',
  accounts: 'SELECT id, side, holder, bank_name AS bank, account_number AS number FROM accounts ORDER BY side, sort_order, id LIMIT 100',
};

export async function reviewDetails(db, resource) {
  try {
    const [settings, rows] = await db.batch([
      db.prepare("SELECT version FROM publication_settings WHERE id = 'main'"),
      db.prepare(queries[resource]),
    ]);
    const version = settings.results[0]?.version;
    if (!Number.isSafeInteger(version) || version < 1) throw new Error('Missing version');
    const key = resource === 'contacts' ? 'families' : 'groups';
    const itemsKey = resource === 'contacts' ? 'members' : 'accounts';
    const data = ['groom', 'bride'].map(side => ({
      side,
      [itemsKey]: rows.results.filter(row => row.side === side).map(row => resource === 'contacts'
        ? { id: row.id, role: row.role, name: row.name, phone: row.phone }
        : { id: row.id, holder: row.holder, bank: row.bank, number: row.number }),
    }));
    return Response.json({ version, data: { [key]: data } });
  } catch {
    return Response.json({ error: { code: 'SERVICE_UNAVAILABLE' } }, { status: 503 });
  }
}
