# 청첩장 API — 로컬·원격 검증 환경

health와 로컬 D1 기반 contacts·accounts·photos 조회를 구현했습니다. 로컬 R2의 가짜 JPEG 조회까지 구현했으며 실제 정보는 없으며 가짜 데이터만 사용하는 원격 검증 Worker를 배포했습니다. 원격 데이터는 draft로 차단합니다. 프런트 갤러리·연락처·계좌를 API에 연결했으며 연락처·계좌는 처음 열 때 조회합니다.

## 도구와 설치 범위

Wrangler는 Cloudflare 공식 Workers 개발 도구입니다. 별도 Express 서버 대신 실제 Workers와 같은 workerd 실행 환경을 로컬에서 사용합니다. npm으로 이 폴더에만 설치하며 프런트 의존성과 분리합니다. 설치 버전은 package-lock.json에 고정합니다. Wrangler 자체의 최소 조건은 Node 22.12.0이며, 이 프로젝트는 Node 내장 SQLite 테스트를 포함해 Node 24 이상을 기준으로 합니다. 현재 Node 26.13.1에서 검증했습니다.

프로젝트 루트에서 실행합니다.

```sh
npm --prefix server ci
npm --prefix server run db:migrate
npm --prefix server run db:seed
npm --prefix server run media:seed
npm --prefix server run dev
```

로컬 주소: http://127.0.0.1:8787/api/v1/health

```json
{
  "version": 1,
  "data": {
    "status": "ok",
    "service": "wedding-invitation-api"
  }
}
```

이 응답은 프로세스가 요청을 처리한다는 뜻이며, DB·사진·외부 API가 정상이라는 뜻은 아닙니다. GET만 지원하고 다른 메서드는 405·Allow: GET, 없는 경로는 404로 응답합니다. 캐시는 no-store입니다. health는 GET만 지원합니다. 데이터 경로에는 GET/OPTIONS와 설정된 로컬 origin의 CORS를 구현했습니다. Origin 없는 직접 조회도 published이면 허용되므로 CORS는 인증이 아닙니다.

## 검증 명령

```sh
npm --prefix server test
npm --prefix server run check
```

test는 Node 내장 테스트와 메모리 SQLite로 실제 migration·조회 SQL·공개 필터·CORS·오류·30장 상한을 검증합니다. 실제 D1 런타임 검증과는 구분합니다. check는 Wrangler의 deploy --dry-run으로 로컬 번들만 만들며 배포하지 않습니다. 실제 실행 검증은 dev 서버와 HTTP 요청으로 별도 확인합니다.

## 외부 서비스와 파일

- 로컬 dev는 --local과 loopback 주소를 명시합니다. DB binding은 remote:false인 로컬 D1만 사용합니다. MEDIA binding도 remote:false인 로컬 R2입니다. 원격 DB id·계정 식별자는 없습니다.
- 배포 npm script는 없습니다. workers_dev와 preview_urls도 false로 두었습니다. 이것이 모든 종류의 수동 배포를 막는 권한 장치는 아닙니다.
- .wrangler의 임시 파일과 .dev.vars·.env 비밀 파일은 Git에서 제외합니다. 현재 비밀값은 필요하지 않습니다.
- 프런트 개발 서버는 별도 터미널에서 기존 npm run dev로 실행합니다.

조회 API의 상세 사용법은 [로컬 D1 안내](../docs/server/local-d1.md)를 참고합니다. 이미지 등록·조회는 [로컬 R2 안내](../docs/server/local-r2.md)를 참고합니다. 다음 단계는 [서버 구현 순서](../docs/server/rollout.md)의 React API 연결입니다. 원격 자원이나 실제 데이터는 그 단계에도 추가하지 않습니다.

## 현재 데이터 API

- GET /api/v1/contacts: 공개 연락처. families 안에 신랑·신부측 members.
- GET /api/v1/accounts: 공개 계좌. groups 안에 양측 accounts.
- GET /api/v1/photos: 공개·완전한 파일 metadata가 있는 갤러리 목록. 최대 30장.

기본 publication_settings.status는 draft이므로 정상적으로 404 INVITATION_UNAVAILABLE를 반환합니다. seed를 다시 실행해도 공개 상태는 바꾸지 않습니다. media:seed 후 published 상태에서 반환된 /media 주소는 가짜 JPEG로 연결됩니다. 이미지 경로는 GET/HEAD/OPTIONS를 지원합니다. 실제 개인정보나 실제 사진을 넣지 않았습니다.

## Cloudflare 검증 환경

검증용 D1과 별도 wrangler.staging.jsonc를 준비하고 원격 테이블 구조를 적용했습니다. 원격 기본 설정은 draft이며 가짜 연락처·계좌·사진 정보를 등록했습니다. 기존 npm 명령은 기본 로컬 설정을 유지합니다. 비공개 R2의 MEDIA에 도형 JPEG 4개를 등록·검증했습니다. 검증 Worker를 처음 배포해 HTTPS health·draft 차단을 확인했습니다. npm run dev:staging의 로컬 React 페이지로 원격 JSON·이미지·기존 동작을 확인했습니다. 현재 원격 데이터는 draft·버전 5로 복구했습니다. [검증 환경 준비](../docs/server/cloudflare-staging.md)에 명령·파일 책임·검증 결과를 기록했습니다.

사용자 직접 확인을 위해 로컬 가짜 DB만 published·버전 5로 유지합니다. [연락처](http://127.0.0.1:8787/api/v1/contacts)·[계좌](http://127.0.0.1:8787/api/v1/accounts)·[사진](http://127.0.0.1:8787/api/v1/photos)을 GET으로 조회할 수 있습니다. 원격 draft와는 별도이며 [응답·로컬 복구 방법](../docs/server/local-d1.md)에 기록했습니다.


운영 환경은 별도 wrangler.production.jsonc로 준비했습니다. 빈 D1 초기 구조·비공개 R2 생성과 dry-run만 완료했고 운영 Worker는 미배포입니다. 기본 명령의 로컬/검증 동작은 유지합니다. [운영 자원·검증 기록](../docs/server/production.md)을 참고하며 가짜 seed를 운영에서 실행하지 않습니다.


6-5단계에서 운영 Worker를 처음 배포하고 HTTPS health·데이터/미디어 비공개·CORS 검사를 마쳤습니다. 현재 운영 DB는 draft/version2·사진26/파일52·개별공개0이며 Pages는 staging API입니다. 위 미배포 안내는 이전 단계 기록입니다. 최신 상태는 [운영 기록](../docs/server/production.md) 하단을 참고합니다.
