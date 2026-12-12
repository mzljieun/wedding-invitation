import assert from 'node:assert/strict';
import test from 'node:test';
import { createReviewApi } from '../../src/review/api.js';
import { createInvitationApi } from '../../src/services/api/invitation-api.js';

test('only private review requests use same-origin cookies; public API keeps omit', async () => {
  const calls = [];
  const fetchImpl = async (url,options) => {
    calls.push({url,options});
    return Response.json({version:1,data:{photos:[]}});
  };
  await createReviewApi('https://review.example.test',fetchImpl).getPhotos();
  await createInvitationApi({baseUrl:'https://api.example.test',fetchImpl}).getPhotos();
  assert.equal(calls[0].url,'https://review.example.test/api/v1/photos');
  assert.equal(calls[0].options.credentials,'same-origin');
  assert.equal(calls[1].options.credentials,'omit');
  for (const {options} of calls) {
    assert.equal(options.redirect,'error');
    assert.equal(options.cache,'no-store');
    assert.equal(new Headers(options.headers).get('Authorization'),null);
    assert.equal(new Headers(options.headers).get('Cookie'),null);
  }
});

test('private contacts and accounts use the review origin with same-origin cookies', async () => {
  const calls=[];
  const api=createReviewApi('https://review.example.test',async (url,options)=>{
    calls.push({url,options});
    return Response.json({version:1,data:url.endsWith('/contacts')
      ? {families:[{side:'groom',members:[]},{side:'bride',members:[]}]}
      : {groups:[{side:'groom',accounts:[]},{side:'bride',accounts:[]}]}});
  });
  await api.getContacts();await api.getAccounts();
  assert.deepEqual(calls.map(c=>c.url),['https://review.example.test/api/v1/contacts','https://review.example.test/api/v1/accounts']);
  for(const {options} of calls){assert.equal(options.credentials,'same-origin');assert.equal(options.cache,'no-store');assert.equal(options.redirect,'error');}
});
