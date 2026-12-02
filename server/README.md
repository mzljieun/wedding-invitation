# 청첩장 API — 로컬 D1 단계

health와 로컬 D1 기반 contacts·accounts·photos 조회를 구현했습니다. R2 파일·실제 정보·프런트 연결·원격 환경은 아직 없습니다. 프런트는 기존 정적 데이터로 계속 동작합니다.

## 도구와 설치 범위

Wrangler는 Cloudflare 공식 Workers 개발 도구입니다. 별도 Express 서버 대신 실제 Workers와 같은 workerd 실행 환경을 로컬에서 사용합니다. npm으로 이 폴더에만 설치하며 프런트 의존성과 분리합니다. 설치 버전은 package-lock.json에 고정합니다. Wrangler 자체의 최소 조건은 Node 22.12.0이며, 이 프로젝트는 Node 내장 SQLite 테스트를 포함해 Node 24 이상을 기준으로 합니다. 현재 Node 26.13.1에서 검증했습니다.

프로젝트 루트에서 실행합니다.

```sh
npm --prefix server ci
npm --prefix server run db:migrate
npm --prefix server run db:seed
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

- 로컬 dev는 --local과 loopback 주소를 명시합니다. DB binding은 remote:false인 로컬 D1만 사용합니다. 원격 DB id·R2 binding·계정 식별자는 없습니다.
- 배포 npm script는 없습니다. workers_dev와 preview_urls도 false로 두었습니다. 이것이 모든 종류의 수동 배포를 막는 권한 장치는 아닙니다.
- .wrangler의 임시 파일과 .dev.vars·.env 비밀 파일은 Git에서 제외합니다. 현재 비밀값은 필요하지 않습니다.
- 프런트 개발 서버는 별도 터미널에서 기존 npm run dev로 실행합니다.

조회 API의 상세 사용법은 [로컬 D1 안내](../docs/server/local-d1.md)를 참고합니다. 다음 단계는 [서버 구현 순서](../docs/server/rollout.md)의 로컬 R2·미디어 API입니다. 원격 자원이나 실제 데이터는 그 단계에도 추가하지 않습니다.

## 현재 데이터 API

- GET /api/v1/contacts: 공개 연락처. families 안에 신랑·신부측 members.
- GET /api/v1/accounts: 공개 계좌. groups 안에 양측 accounts.
- GET /api/v1/photos: 공개·완전한 파일 metadata가 있는 갤러리 목록. 최대 30장.

기본 publication_settings.status는 draft이므로 정상적으로 404 INVITATION_UNAVAILABLE를 반환합니다. seed를 다시 실행해도 공개 상태는 바꾸지 않습니다. 파일 metadata는 가짜이며 반환된 /media 주소는 아직 404입니다. 실제 개인정보나 실제 사진을 넣지 않았습니다.
