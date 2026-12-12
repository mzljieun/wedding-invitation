import { createInvitationApi } from '../services/api/invitation-api.js';

// Only the private review entry imports this module. Public requests still omit cookies.
export function createReviewApi(origin, fetchImpl = globalThis.fetch) {
  return createInvitationApi({ baseUrl:origin, fetchImpl:(url,options) => {
    if (new URL(url).origin !== new URL(origin).origin) throw new Error('Review origin mismatch');
    return fetchImpl(url,{...options,credentials:'same-origin'});
  } });
}
