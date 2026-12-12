# 로컬 R2와 이미지 조회

## 목표와 범위

로컬 D1의 공개 사진 metadata와 로컬 R2 파일을 연결했습니다. 실제 웨딩사진 대신 직접 만든 색상·도형 JPEG 4개로 사진 2장의 썸네일·확대본을 검증합니다. 정적 표지·예식 안내·프런트 코드는 유지합니다. Cloudflare 계정·원격 버킷·키·실제 사진·배포는 이번 범위가 아닙니다.

R2는 이미지 파일을 보관하고 D1은 공개 여부·순서·파일 위치를 관리합니다. 공개 버킷 주소를 전달하는 대신 Workers가 매 요청에서 D1 공개 상태를 확인하고 허용 파일만 전달합니다. 새 패키지 없이 기존 Wrangler와 R2 binding을 사용합니다.

## 로컬 실행 순서

프로젝트 루트에서 실행합니다. 설치가 되어 있으면 ci는 생략합니다.

```sh
npm --prefix server ci
npm --prefix server run db:migrate
npm --prefix server run db:seed
npm --prefix server run media:seed
npm --prefix server run dev
```

- DB·MEDIA binding은 remote:false입니다. 명령은 --local을 사용하며 파일은 Git에서 제외한 server/.wrangler/state에 저장됩니다. 원격 버킷을 만들거나 업로드하지 않습니다.
- media:seed는 fixtures/media/manifest.json과 JPEG의 크기·형식을 확인한 뒤 demo/01·02/v1 아래 4개 파일만 등록합니다. 이어 D1 예시 파일의 객체 키·MIME·가로세로·바이트 크기를 실제 JPEG에 맞춥니다.
- 기존 db:seed의 파일 metadata는 파일 없는 WebP 예시입니다. media:seed가 공개 예시 2장만 JPEG 정보로 갱신합니다. 비공개·불완전 예시는 유지합니다.
- 가짜 예시 행과 v1 여부를 먼저 확인하므로 migration·db:seed를 먼저 실행해야 합니다. 실제 사진이나 변경한 예시 행을 관리하는 스크립트로 사용하지 않습니다.
- 재실행해도 공개 상태·version은 변경하지 않습니다. 로컬 저장소를 초기화하면 같은 순서로 등록합니다.

## 이미지 확인

기본 draft에서는 [이미지 주소](http://127.0.0.1:8787/api/v1/media/demo-photo-01/v1/thumbnail)도 404가 정상입니다. 가짜 데이터만 있는 로컬 DB에서 확인할 때 [로컬 D1 안내](local-d1.md)의 published 전환 명령을 사용합니다. 확인 후 반드시 draft로 복구합니다.

공개 상태에서는 GET /api/v1/photos의 thumbnail.url·full.url이 실제 JPEG로 연결됩니다. URL은 API 호스트 기준 상대 경로입니다. 프런트 연결은 다음 단계이므로 현재 화면에서 자동 사용하지 않습니다.

| 요청 | 응답 |
| --- | --- |
| GET /api/v1/media/demo-photo-01/v1/thumbnail | 800×1200 JPEG |
| GET /api/v1/media/demo-photo-01/v1/full | 1200×1800 JPEG |
| HEAD 위 주소 | 이미지 본문 없이 상태·크기·ETag |
| If-None-Match가 현재 ETag와 일치 | 공개 상태를 먼저 확인한 뒤 304 |
| draft·closed·설정 누락 | 404 INVITATION_UNAVAILABLE |
| 비공개·없는 사진·이전 revision·불완전 metadata | 404 MEDIA_NOT_FOUND |
| original·임의 variant·query string·잘못된 경로 | 404 MEDIA_NOT_FOUND |
| R2 파일 누락 | 404 MEDIA_NOT_FOUND |
| DB·R2 장애·파일 크기 불일치·미지원 MIME | 내부 정보 없는 503 |
| POST·PUT·PATCH·DELETE | 405, Allow: GET, HEAD, OPTIONS |

photoId·revision은 정해진 영문/숫자/_/- 형식만 허용하고 쿼리는 bind로 전달합니다. thumbnail·full 모두 등록되어야 직접 이미지 조회도 허용합니다. 파일 경로·업로드·목록 API는 공개하지 않습니다. Range·런타임 리사이징은 구현하지 않으며 Range 요청도 전체 파일 200으로 응답합니다.

## 헤더와 공개 중단의 한계

성공 응답은 image/jpeg 또는 image/webp, 실제 Content-Length, nosniff와 R2의 인용된 ETag를 전달합니다. MIME은 D1 허용 목록으로 제한하며 R2의 임의 HTTP metadata를 그대로 복사하지 않습니다. HEAD에는 본문이 없고 304에는 본문·Content-Length가 없습니다.

이미지는 Cache-Control: private, max-age=300이며 Worker/CDN 공유 캐시는 사용하지 않습니다. 오류는 no-store입니다. closed 전환 뒤 새 네트워크 요청과 조건부 요청은 차단하지만 이미 내려받은 파일·최대 5분의 브라우저 캐시는 회수할 수 없습니다. 원본 저장 방지나 하객 인증 기능은 아닙니다.

허용 Origin에는 CORS를 적용하고 ETag를 노출합니다. 미디어 OPTIONS는 GET/HEAD와 Accept·If-None-Match를 허용합니다. 쿠키·Credentials는 사용하지 않습니다. Origin 없는 직접 요청도 공개 상태에서는 가능하므로 CORS는 인증 수단이 아닙니다.

## 파일 책임

| 파일 | 역할 |
| --- | --- |
| server/wrangler.jsonc | 로컬 MEDIA binding |
| server/src/routes/media.js | 경로·공개 metadata·R2·헤더·ETag·오류 |
| server/src/repositories/published-data.js | 공개 설정과 파일 정보의 batch 조회 |
| server/src/index.js·cors.js | GET/HEAD/OPTIONS와 출처 검사 |
| server/fixtures/media | 개인정보 없는 JPEG와 manifest |
| server/scripts/seed-media.mjs | 로컬 가짜 파일 등록·D1 파일 정보 동기화 |
| server/tests/media.test.js·support/media.js | 실제 SQL·JPEG와 R2 테스트 대역 검증 |

## 완료 기준과 검증 결과 (2026-12-02)

- 공개 metadata에 해당하는 파일만 반환하고, 공개 종료·이전 revision·잘못된 경로는 차단: 테스트와 실제 로컬 HTTP 통과.
- Node 테스트 총 20개 통과. 기존 12개에 미디어 8개를 추가했습니다. 실제 migration SQL과 JPEG를 사용하며 R2 장애·크기 불일치·MIME 헤더 제한도 검사합니다.
- Wrangler dry-run 통과: DB·MEDIA binding을 확인했으며 배포하지 않았습니다.
- 실제 workerd + 로컬 D1 + R2에서 JPEG 4개의 바이트·헤더·HEAD·ETag 304, 비공개/불완전/이전 revision/variant/query 차단, POST 405, CORS를 확인했습니다.
- draft → published → closed → draft 검증 후 현재 draft로 복구했습니다. media:seed 재실행도 통과했습니다.
- 원격 서비스·실제 비용·실제 웨딩사진·React 연결·실기기는 미검증입니다. 화면 변경이 없어 프런트 빌드·브라우저 검증은 반복하지 않았습니다.
- 최종 문서 검사: 로컬 링크 44개·JSON 예시 3개·가짜 파일 4개 크기·git diff --check 통과. .wrangler·node_modules·.dev.vars의 Git 제외도 확인했습니다.

다음 한 단계는 React의 연락처·계좌·갤러리를 로컬 API에 연결하고, 서버가 응답하지 않아도 정적 안내를 유지하는 것입니다.

참고: [R2 Workers API](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/), [Workers binding 사용](https://developers.cloudflare.com/r2/api/workers/workers-api-usage/).
