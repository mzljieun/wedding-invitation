const allowed = new Set([
  'VITE_API_BASE_URL',
  'VITE_NAVER_MAP_CLIENT_ID',
  'VITE_VENUE_LATITUDE',
  'VITE_VENUE_LONGITUDE',
  'VITE_TMAP_DESTINATION_URL',
  'VITE_KAKAO_NAVI_DESTINATION_URL',
]);

function invalid(name) {
  // Never include a rejected value: build output may be saved in CI logs.
  throw new Error(`공개 설정을 확인해 주세요: ${name}. 비밀값은 VITE_ 설정에 넣지 않습니다.`);
}

export function assertPublicClientEnv(env) {
  for (const name of Object.keys(env)) {
    if (name.startsWith('VITE_') && !allowed.has(name)) invalid(name);
  }
  for (const name of ['VITE_API_BASE_URL', 'VITE_TMAP_DESTINATION_URL', 'VITE_KAKAO_NAVI_DESTINATION_URL']) {
    const value = env[name]?.trim();
    if (!value) continue;
    let url;
    try { url = new URL(value); } catch { invalid(name); }
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.username || url.password || (url.protocol !== 'https:' && !(name === 'VITE_API_BASE_URL' && local && url.protocol === 'http:'))) invalid(name);
    if (name === 'VITE_API_BASE_URL' && (url.pathname !== '/' || url.search || url.hash)) invalid(name);
    for (const key of url.searchParams.keys()) {
      if (/token|secret|api[_-]?key|authorization|signature/i.test(key)) invalid(name);
    }
  }
}
