import { ApiError } from './client.js';

function requireValid(condition) {
  if (!condition) throw new ApiError('INVALID_RESPONSE');
}

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value, max = 80) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const positive = value => Number.isSafeInteger(value) && value > 0;
const token = (value, max) => text(value, max) && /^[a-zA-Z0-9_-]+$/.test(value);

function envelope(body, key) {
  requireValid(record(body) && positive(body.version) && record(body.data) && Array.isArray(body.data[key]));
  return body.data[key];
}

function groups(body, key, itemsKey, parseItem) {
  const values = envelope(body, key);
  requireValid(values.length === 2);
  const sides = new Set();
  const ids = new Set();
  const result = values.map(group => {
    requireValid(record(group) && ['groom', 'bride'].includes(group.side) && !sides.has(group.side) && Array.isArray(group[itemsKey]));
    sides.add(group.side);
    return {
      side: group.side,
      [itemsKey]: group[itemsKey].map(item => {
        requireValid(record(item) && text(item.id) && !ids.has(item.id));
        ids.add(item.id);
        return parseItem(item, group.side);
      }),
    };
  });
  return { version: body.version, data: { [key]: result } };
}

export function parseContacts(body) {
  return groups(body, 'families', 'members', (item, side) => {
    requireValid(text(item.name) && ['groom', 'bride', 'father', 'mother'].includes(item.role));
    requireValid(!['groom', 'bride'].includes(item.role) || item.role === side);
    requireValid(item.phone === null || (typeof item.phone === 'string' && /^\+?[0-9]{3,20}$/.test(item.phone) && item.phone.length <= 20));
    return { id: item.id, role: item.role, name: item.name, phone: item.phone };
  });
}

export function parseAccounts(body) {
  return groups(body, 'groups', 'accounts', item => {
    requireValid(text(item.holder) && text(item.bank) && text(item.number));
    return { id: item.id, holder: item.holder, bank: item.bank, number: item.number };
  });
}

export function parsePhotos(body, origin) {
  const values = envelope(body, 'photos');
  requireValid(values.length <= 30);
  const ids = new Set();
  const photos = values.map(photo => {
    requireValid(record(photo) && token(photo.id, 80) && token(photo.revision, 32) && text(photo.alt, 300) && !ids.has(photo.id));
    ids.add(photo.id);
    const image = variant => {
      const file = photo[variant];
      const expected = `/api/v1/media/${photo.id}/${photo.revision}/${variant}`;
      requireValid(record(file) && file.url === expected && positive(file.width) && positive(file.height));
      return { url: new URL(file.url, origin).href, width: file.width, height: file.height };
    };
    return { id: photo.id, revision: photo.revision, alt: photo.alt, thumbnail: image('thumbnail'), full: image('full') };
  });
  return { version: body.version, data: { photos } };
}
