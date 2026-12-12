import { createApiClient } from './client.js';
import { parseAccounts, parseContacts, parsePhotos } from './contracts.js';

export function createInvitationApi(options) {
  const client = createApiClient(options);
  return {
    getContacts: options => client.get('contacts', parseContacts, options),
    getAccounts: options => client.get('accounts', parseAccounts, options),
    getPhotos: options => client.get('photos', parsePhotos, options),
  };
}

// Importing this module does not start a request. Components will opt in in later steps.
export const invitationApi = createInvitationApi({ baseUrl: import.meta.env?.VITE_API_BASE_URL });
