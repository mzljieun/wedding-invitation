# Cloudflare 검증 환경 준비

## 목표·이번 범위

staging은 공개 전에 가짜 정보로 원격 동작을 확인하는 검증 환경입니다. production과 분리할 계획이며, 5-2단계에서 빈 D1을 생성했고, 이후 5-3단계에서 업무 테이블 5개와 기본 draft 설정을 적용했습니다. 5-4단계에 비공개 R2를 생성했고 5-5단계에 가짜 데이터·도형 JPEG를 등록했습니다. Cloudflare 공개 설정은 draft입니다. 아래 D1 생성 범위·결과는 5-2단계 기록이며 이후 적용 결과는 단계별로 구분합니다. 기존 로컬 DB·R2·앱 실행은 유지합니다.

5-2단계에서는 테이블·migration·seed·R2 버킷·실제 정보·배포를 제외했습니다. 현재 D1/R2에는 가짜 정보·파일만 등록했고 검증 Worker를 배포했습니다. 실제 정보·원격 데이터 공개 전환·GitHub Pages 배포·커밋은 진행하지 않았습니다.

## 대안과 설정 분리

| 파일 | 용도 |
| --- | --- |
| server/wrangler.jsonc | 기존 npm run dev·db:migrate·db:seed용 로컬 설정. DB·MEDIA는 remote:false |
| server/wrangler.staging.jsonc | 검증용 원격 DB 식별자·향후 Worker 설정. --config를 명시해서 사용 |

기본 설정을 원격 DB로 바꾸거나 환경별 설정을 한 파일에 중첩하는 대신 별도 파일을 선택했습니다. 기존 로컬 명령을 유지하고 원격 작업의 대상을 구분하기 위해서입니다. 새 패키지는 설치하지 않았습니다.

database_id는 DB를 구분하는 식별자이며 인증 권한을 주는 값이 아닙니다. 식별자는 검증 설정에 기록하고 인증 토큰은 저장소 밖 Wrangler 설정에 유지합니다. binding 이름 DB는 서버 코드의 env.DB에 대응합니다.

검증 설정의 workers_dev는 5-6단계에 true로 바꿨으며 preview_urls는 false를 유지합니다. 5-4단계에 MEDIA binding을 추가했으며 D1/R2 설정 등록과 실제 API 런타임 검증 완료를 구분합니다. 이 파일을 추가하는 것만으로 Worker가 배포되거나 테이블이 만들어지지 않습니다.

## 생성 결과 (2026-12-02)

- 이름: wedding-invitation-staging
- 용도·binding: 가짜 데이터 검증용 D1 / DB
- 위치 힌트: apac / 원격 조회 지역: APAC
- 원격 테이블 수: 0
- 로그인 계정 하나와 기존 D1 목록이 비어 있음을 먼저 확인했습니다.

APAC은 아시아·태평양 위치 힌트이며 특정 국가나 서울 리전을 보장하는 설정은 아닙니다. 생성된 식별자는 server/wrangler.staging.jsonc에 기록했습니다.

## 실행 순서와 명령

server 폴더에서 기존 Wrangler 4.168.0으로 실행했습니다.

1. whoami --json과 d1 list --json으로 계정·중복 여부 확인.
2. 검증 설정 파일 준비 후 원격 생성. 자동 설정 수정은 비활성화.

```sh
npm exec -- wrangler d1 create wedding-invitation-staging --location apac --update-config=false --config wrangler.staging.jsonc
```

3. 생성 결과의 식별자를 검증 설정의 DB binding에 기록.
4. 원격 정보와 배포 없는 설정 검사.

```sh
npm exec -- wrangler d1 info wedding-invitation-staging --json --config wrangler.staging.jsonc
npm exec -- wrangler deploy --dry-run --config wrangler.staging.jsonc --outdir .wrangler/dry-run-staging
```

create는 외부 계정에 자원을 생성하고 info는 원격 상태를 읽습니다. dry-run은 로컬 번들·설정 검사이며 배포하지 않습니다. 이번에는 원격 SQL·migration 명령을 실행하지 않았습니다. 생성 명령은 재실행용 초기화 스크립트가 아닙니다.

## 완료 기준·검증 결과

- 생성 성공 뒤 info의 uuid·name과 설정 일치, num_tables=0·APAC 확인 통과.
- 기본 로컬 설정에 원격 ID를 넣지 않고 검증 파일을 분리했습니다. JSON·binding 분리 검사, 문서 링크 68개·JSON 예시·git diff --check가 통과했습니다.
- staging dry-run 통과: env.DB가 wedding-invitation-staging으로 표시되고 --dry-run 종료 확인.
- 서버·프런트 코드 변경이 없어 앱 테스트·프런트 빌드·로컬 서버 검사는 반복하지 않았습니다.
- 원격 테이블·가짜 데이터·R2·실제 Worker 런타임 연결·공개 API·사용량/비용은 미검증입니다. 실제 정보·사진·배포는 없습니다.

## 5-3단계: 원격 테이블 구조 적용 (2026-12-02)

5-2단계의 빈 DB 생성 이후, 같은 DB 식별자와 테이블 0개를 재확인했습니다. 기존 migration 파일을 검토하고 실제 SQL 기반 서버 테스트 20개를 통과한 뒤 대기 파일 0001_initial.sql 하나만 적용했습니다. 이번에는 seed를 실행하지 않았습니다.

server 폴더에서 실행한 명령입니다.

```sh
npm exec -- wrangler d1 migrations list DB --remote --config wrangler.staging.jsonc
npm exec -- wrangler d1 migrations apply DB --remote --config wrangler.staging.jsonc --force
```

--force는 확인된 migration에 대한 Wrangler 확인 질문을 생략합니다. 다른 DB를 초기화하거나 기존 자료를 삭제하는 옵션이 아닙니다. 원격 자원 변경은 검증용 DB에만 수행했습니다.

| 확인 대상 | 실제 결과 |
| --- | --- |
| 업무 테이블 | publication_settings·contacts·accounts·photos·photo_files, 5개 |
| 공개 조회용 인덱스 | contacts_public_order·accounts_public_order·photos_public_order, 3개 |
| 공개 기본값 | id=main, status=draft, version=1, 설정 1행 |
| 업무 데이터 | contacts·accounts·photos·photo_files 모두 0건 |
| migration 이력 | 0001_initial.sql 1개 |
| 적용 대기 목록 | 없음 |
| PRAGMA foreign_key_check | 문제 0건 |

테이블·인덱스는 sqlite_schema SELECT, 설정과 건수는 읽기 전용 SELECT, 이력은 d1_migrations 조회로 확인했습니다. Wrangler 관리용 테이블은 위 업무 테이블 5개와 별개입니다. 공개 기본 설정 1행은 migration이 만드는 초기값이며 연락처·계좌·사진 데이터 입력과 구분합니다.

인증 점검에서는 Git 대상 파일의 알려진 토큰/비밀키 리터럴 패턴 검출 0건, 저장소 밖 Wrangler 인증 파일 존재와 서버 비밀/임시 파일의 Git 제외를 확인했습니다. 토큰 내용은 읽거나 출력하지 않았습니다. 이 검사는 모든 종류의 비밀을 탐지하는 보장으로 해석하지 않습니다. 앱·SQL·설정 파일을 새로 수정하지 않아 프런트 빌드·브라우저 검사는 반복하지 않았습니다.

## 5-4단계: 검증용 비공개 R2 생성 (2026-12-02)

R2 목록 조회가 성공하고 기존 버킷이 없는 것을 확인한 뒤 새 검증 버킷 하나를 만들었습니다. Standard 등급은 자주 읽는 웹 사진에 맞춘 기존 선택이며 APAC은 위치 힌트입니다. 특정 국가를 보장하는 설정은 아닙니다. 기존 Wrangler OAuth를 사용했고 별도 S3 접근 키를 발급하지 않았습니다.

server 폴더에서 실행했습니다. 설정 자동 수정은 끄고 MEDIA 이름으로 수동 연결했습니다.

```sh
npm exec -- wrangler r2 bucket list --config wrangler.staging.jsonc
npm exec -- wrangler r2 bucket create wedding-invitation-staging-photos --location apac --storage-class Standard --update-config=false --config wrangler.staging.jsonc
npm exec -- wrangler r2 bucket info wedding-invitation-staging-photos --json --config wrangler.staging.jsonc
npm exec -- wrangler r2 bucket dev-url get wedding-invitation-staging-photos --config wrangler.staging.jsonc
npm exec -- wrangler r2 bucket domain list wedding-invitation-staging-photos --config wrangler.staging.jsonc
npm exec -- wrangler deploy --dry-run --config wrangler.staging.jsonc --outdir .wrangler/dry-run-staging
```

| 확인 대상 | 실제 결과 |
| --- | --- |
| 이름 | wedding-invitation-staging-photos |
| binding | MEDIA / 서버 코드의 env.MEDIA |
| 지역·기본 저장 등급 | APAC·Standard |
| 객체 수·용량 | 0개·0 B |
| r2.dev 직접 공개 | 비활성화 |
| 연결된 사용자 도메인 | 없음 |
| dry-run | 기존 검증 DB와 새 MEDIA 확인, 배포 없이 종료 |

버킷은 비공개로 유지하며 향후 Worker가 D1 공개 상태·metadata를 확인한 이미지만 전달합니다. 비공개 버킷이라는 사실이 공개 API로 내려받은 이미지의 저장·복사를 막는다는 뜻은 아닙니다.

이번에는 원격 R2 이용·생성·상태 조회 가능 여부를 확인했습니다. 카드 정보나 구독/청구 상세를 조회하지 않았고 사용량·과금 상한도 검증하지 않았습니다. 파일·실제 정보·D1 데이터는 입력하지 않았으며 기존 로컬 설정은 유지합니다. 앱 코드 변경이 없어 앱 테스트·프런트 빌드는 반복하지 않았습니다. 실제 Worker 런타임의 파일 접근·프런트 화면은 파일 등록·배포 후 검증할 예정입니다.

참고: [R2 Wrangler 명령](https://developers.cloudflare.com/r2/reference/wrangler-commands/), [R2 공개 설정](https://developers.cloudflare.com/r2/buckets/public-buckets/), [저장 등급](https://developers.cloudflare.com/r2/buckets/storage-classes/).

## 5-5단계: 가짜 데이터·파일 등록 (2026-12-02)

원격 D1의 draft·버전 1·업무 데이터 0건과 R2의 빈 상태를 확인했습니다. 실제 정보 대신 예시 연락처·송금 금지 계좌와 도형 JPEG만 사용합니다.

- server/fixtures/staging-seed.sql: 기존 로컬 fixture를 바탕으로 공개 후보 사진 2장의 파일 정보만 실제 JPEG manifest에 맞춘 원격 검증 전용 SQL입니다. INSERT OR IGNORE이며 공개 설정을 수정하지 않습니다.
- server/tests/staging-fixture.test.js: 실제 SQL·JPEG 정보·draft·공개 후보 필터·재실행 시 기존 행/공개 상태 보존을 검사합니다. 테스트 helper는 fixture 파일 선택만 지원하도록 확장했습니다.
- 기존 로컬 media:seed 스크립트와 앱 코드는 바꾸지 않았습니다. 새 패키지·인증 키는 추가하지 않았습니다.

파일 등록 순서는 버킷의 demo/01·02/v1에 각각 thumbnail/full JPEG 업로드 → Git 제외 경로에 다시 다운로드 → 원본과 바이트·SHA-256 비교 → D1 예시 SQL 입력입니다. 총 4개 파일·123866바이트가 정확히 일치했습니다. 업로드는 --remote·image/jpeg·Standard·검증 설정을 명시했습니다.

server 폴더에서 사용한 명령의 예시입니다. 아래 put/get은 실제로 각 파일에 대해 실행했고 이후 SQL을 한 번 입력했습니다. 새로 등록하거나 재실행할 때는 대상·draft·기존 데이터 검토가 먼저 필요합니다.

```sh
npm exec -- wrangler r2 object put wedding-invitation-staging-photos/demo/01/v1/thumbnail.jpg --remote --file fixtures/media/demo-01-thumbnail.jpg --content-type image/jpeg --storage-class Standard --config wrangler.staging.jsonc
npm exec -- wrangler r2 object get wedding-invitation-staging-photos/demo/01/v1/thumbnail.jpg --remote --file .wrangler/verification/staging/demo-01-thumbnail.jpg --config wrangler.staging.jsonc
npm exec -- wrangler d1 execute DB --remote --config wrangler.staging.jsonc --file fixtures/staging-seed.sql --yes
```

| 확인 대상 | 원격 검증 결과 |
| --- | --- |
| 공개 설정 | main/draft/version=1 유지 |
| 연락처 | 총 3개, 공개 후보 2개·비공개 1개, 전화 모두 null |
| 계좌 | 총 2개, 공개 후보 1개·비공개 1개, 예시은행·000 계좌만 사용 |
| 사진 | 총 4개, 완전한 공개 후보 2개·비공개/불완전 검사 항목 각 1개 |
| 파일 metadata | 총 7개. 실제 R2 JPEG 4개와 의도적인 비공개/불완전 예시 metadata 3개 |
| JPEG metadata | 경로·MIME·가로세로·바이트 크기 4개 모두 manifest와 일치 |
| 외래 키 검사 | 문제 0건 |
| R2 직접 공개 | r2.dev 비활성화·연결 도메인 없음 유지 |

서버 테스트는 기존 20개와 staging fixture 2개를 합쳐 22개 통과했습니다. 원격 검증은 관리용 CLI의 직접 파일·DB 조회이며 아직 Worker HTTP 응답 검증은 아닙니다. 최상위 draft가 유지되므로 is_public=1인 후보도 원격 API 공개를 승인한 상태는 아닙니다. 실제 정보·브라우저·실기기·원격 API 런타임은 미검증이며 앱 코드 변경이 없어 프런트 검사는 반복하지 않았습니다.

## 로컬 API 직접 확인 — 원격과 별도 상태

사용자가 직접 JSON 응답을 보기 위해 로컬 DB만 가짜 정보 확인 후 published·버전 5로 두었습니다. 로컬 contacts/accounts/photos가 각각 후보 2/1/2개와 HTTP 200을 반환하고 썸네일도 200임을 확인했습니다. Cloudflare 검증 DB는 draft·버전 1 그대로입니다. 상세 URL과 로컬 복구 명령은 [로컬 D1 안내](local-d1.md)에 기록합니다.

## 5-6단계: 검증 Worker 첫 배포 (2026-12-02)

사용자가 다음 작업을 요청하며 비밀값의 정적 코드 노출 금지를 명시했습니다. [인증값 관리](secrets.md)에 공개 API 주소·배포 토큰·서버 Secrets를 구분하고 루트 비밀 설정 제외·Vite 공개 설정 검사·predeploy 빌드를 추가했습니다. 실제 비밀 토큰은 소스·빌드·문서에 추가하지 않았습니다. GitHub Actions나 새 토큰도 만들지 않았습니다.

동일 이름 Worker가 아직 없음을 관리 API 오류 10007로 확인했고, 원격 D1은 draft·버전 1임을 확인했습니다. staging의 workers_dev만 true로 바꾸고 preview_urls는 false로 유지했습니다. 첫 배포 과정에서 계정 workers.dev 하위 도메인도 자동 등록됐습니다. R2 직접 공개·GitHub Pages 설정은 변경하지 않았습니다.

server 폴더에서 dry-run 후 실제 배포했습니다.

```sh
npm exec -- wrangler deploy --dry-run --config wrangler.staging.jsonc --outdir .wrangler/dry-run-staging --no-autoconfig --strict
npm exec -- wrangler deploy --config wrangler.staging.jsonc --no-autoconfig --strict
```

| 항목 | 결과 |
| --- | --- |
| Worker | wedding-invitation-api-staging |
| 공개 API origin | https://wedding-invitation-api-staging.wedding-invitation-api.workers.dev |
| 배포 버전 | 2467b1fd-0e33-4864-9394-8c1265dbb25e |
| DB·MEDIA | 기존 검증용 D1·비공개 R2 binding 확인 |
| 원격 공개 설정 | draft·버전 1 유지 |
| 프런트 API 주소 | 이번 단계에 변경하지 않음 |

실제 [health 응답](https://wedding-invitation-api-staging.wedding-invitation-api.workers.dev/api/v1/health)을 HTTPS로 확인했습니다. 처음에는 Node와 curl의 TLS 연결이 실패했으나, 추가 설정 변경·인증서 검증 해제 없이 이후 정상 200을 받았습니다. 당시 DNS와 첫 배포 이력은 확인됐습니다. 최초 실패의 원인을 단정하지 않습니다.

- health: 200 JSON, no-store·nosniff.
- contacts/accounts/photos와 이미지 GET: 404 INVITATION_UNAVAILABLE, 하객 정보 없음.
- 이미지 HEAD: 404, 본문 없음.
- 허용된 로컬 Origin의 오류 CORS 헤더와 OPTIONS 204, 비허용 Origin 403.
- 연락처 POST 405, 없는 경로 404.
- 배포 이력의 첫 버전 100%와 이후 D1 draft·버전 1 재확인.
- 프런트 검사 26개·서버 22개·정상 빌드·predeploy 빌드·가짜 공개 토큰 변수의 실제 차단 검사 통과. 소스/생성물의 알려진 비밀값 패턴 검출 0건.

공개 주소의 활성화와 하객 데이터의 published 전환은 다릅니다. 5-6단계에는 health와 draft 차단까지만 확인했고 이후 5-7단계에서 가짜 정보의 일시 공개/복구와 원격 이미지 전송을 확인했습니다. 현재 데이터는 다시 draft로 차단합니다. CORS는 현재 로컬 origin만 허용하며, 향후 GitHub Pages 연결 시 해당 origin 허용을 별도 설정해야 합니다. 현재 로컬 프런트는 5-7단계의 dev:staging으로 원격 검증 API를 사용합니다.

## 5-7단계: 로컬 화면·원격 API 통합 확인 (2026-12-02)

package.json에 npm run dev:staging을 추가했습니다. 공개 VITE_API_BASE_URL을 해당 프로세스에만 지정해 로컬 화면은 127.0.0.1:5173, 데이터·이미지는 검증 Worker/D1/R2를 사용합니다. 앱 코드·.env.local·인증 정보는 바꾸지 않았습니다. 기존 npm run dev와 로컬 API 서버도 유지합니다.

```sh
npm run dev:staging
```

macOS/Linux의 기존 npm 실행 방식으로 사용합니다. 5173 서버가 이미 실행 중이면 종료한 뒤 실행하며, 이번에는 이 프로젝트의 기존 Vite 프로세스임을 경로로 확인하고 재시작했습니다. 실제 제공된 invitation-api.js 모듈에 원격 origin이 포함되고 기존 로컬 API 주소가 없는 것을 확인했습니다.

### 상태 구분

| 대상 | 확인 후 상태 |
| --- | --- |
| 현재 로컬 화면 127.0.0.1:5173 | dev:staging, 원격 검증 API 사용 |
| 원격 Cloudflare 검증 D1 | draft·버전 5, 가짜 데이터만 유지 |
| 기존 로컬 API 127.0.0.1:8787 | 이전 사용자 확인용 published·버전 5 유지, 이번에 변경하지 않음 |
| GitHub Pages | 이번에 설정/배포하지 않음 |

검증용 D1의 예시 ID·null 전화·예시은행/000 계좌·예시 사진만 있음을 확인했습니다. try/finally로 공개 상태 복구를 묶어 가짜 데이터만 일시 published로 두었습니다. 최초 버전 1에서 검사/복구로 2→3, 임시 React 검사 하네스의 달력 타이머 act 경고를 보정한 재검사로 4→5가 됐습니다. 최종 상태는 draft입니다. 실제 하객 데이터는 사용하지 않았습니다.

### 검증 결과

- 실제 기본 WeddingPage와 invitationApi를 로드해 React DOM → 공통 클라이언트 → 원격 HTTPS를 확인했습니다. 별도 가짜 API 객체로 대체하지 않았습니다.
- 처음에는 photos만 조회되고 연락처·계좌는 열 때 조회됩니다. 각 1회 응답으로 후보 2/1개·null 전화 버튼·가짜 계좌 복사를 확인했습니다. Authorization 없이 credentials:omit을 사용하는 것도 확인했습니다.
- 갤러리 JSON 2장과 R2 썸네일/확대본 4개를 Worker HTTPS로 읽었습니다. 로컬 manifest의 JPEG와 바이트·크기·MIME이 일치하고 private max-age=300·허용 Origin 헤더를 확인했습니다.
- 확대 전 full img 없음, 선택 시 로드·다음 사진·닫기와 ETag 조건부 304를 확인했습니다. 기본 이름·장소는 유지됐습니다.
- finally에서 원격 draft로 복구했습니다. 이후 데이터/이미지 직접 GET은 404 INVITATION_UNAVAILABLE, 새 React 페이지의 갤러리·연락처·계좌는 준비 안내로 돌아갔고 기본 예식 정보는 유지됐습니다.
- 실제 개발 서버가 제공한 모듈의 원격 주소와 별도로, Node+jsdom에서 실제 HTTPS 응답을 사용한 검사입니다. 이미지 load 이벤트·dialog·클립보드는 대역이고 CORS는 헤더 일치를 확인했습니다. 실제 브라우저의 시각 배치·CORS 강제 적용·터치·OS 앱/권한은 미검증입니다.
- 테스트 후 [로컬 가든](http://127.0.0.1:5173/wedding-invitation/?preview=garden)은 원격 draft에 따른 준비 안내가 정상입니다. 이전 창에 성공 데이터를 보관했다면 새로고침해 새 상태를 확인합니다.

새 패키지·비밀키·원격 Worker 재배포·GitHub Pages 배포·커밋은 없습니다. 공개 주소를 개발 프로세스에 지정한 것이며 다른 환경에 적용하려면 해당 환경의 명시적 설정이 필요합니다.

## 이후 작업 — 아직 미진행

1. GitHub Pages 검증 연결용 API 주소·허용 출처 설정 준비. 다음 한 단계이며 Pages 배포는 별도입니다.
2. 실제 정보·production·하객 공개는 별도 요청 단계에서 진행.

참고: [D1 Wrangler 명령](https://developers.cloudflare.com/d1/wrangler-commands/), [D1 시작·binding](https://developers.cloudflare.com/d1/get-started/).


## 5-8단계: Pages 허용 출처·빌드 준비 (2026-12-03)

저장소의 검증 설정에 `https://mzljieun.github.io`와 빌드 미리보기 `http://127.0.0.1:4173`를 추가했습니다. 원격 Worker 재배포는 하지 않아 원격 허용 출처는 이전 로컬 5173 설정 그대로입니다. 기존 5-7단계 결과와 이번 로컬 설정 변경을 구분합니다.

루트의 `npm run build:staging`은 공개 API URL로 dist-staging을 만들고, `npm run preview:staging`은 이를 4173에서 제공합니다. 원격 설정 적용 전에는 4173에서 API 조회가 CORS로 거부될 수 있습니다. 비밀 인증값과 자동 배포는 추가하지 않았습니다. 서버 23개 검사·빌드/출력 검사 통과, 원격/실기기 검증은 미진행입니다. [빌드·배포 안내](../deployment.md)에 사용법과 경계를 기록했습니다.

다음 단계는 검증 Worker 설정 재배포·원격 CORS 확인입니다. 위의 이전 단계별 '다음 작업'은 당시 기록이며 이 항목을 최신 순서로 사용합니다. Pages 배포·실제 정보 공개는 별도 단계입니다.


## 5-9단계: CORS 설정 원격 반영 완료 (2026-12-03)

검증 Worker `wedding-invitation-api-staging`을 wrangler.staging.jsonc로 재배포했습니다. 버전은 `1d08e5c4-0de6-4e25-b693-44ecf3e1b849`입니다. 기존 Worker 주소와 DB/R2 binding은 유지했습니다. 5-8단계의 미반영 안내는 당시 상태이며, 현재는 Pages origin과 127.0.0.1:4173도 원격에서 허용됩니다.

실제 HTTPS에서 허용 origin 4개의 JSON 3종/미디어 GET·OPTIONS, 비허용 origin 3개의 거부, HEAD/HEAD preflight·POST 거부·health를 확인했습니다. 허용 출처에서도 draft 데이터는 404 INVITATION_UNAVAILABLE이며 DB는 배포 전후 draft·버전 5 그대로입니다. 인증값을 파일에 추가하지 않았고 데이터 쓰기·공개 전환은 없었습니다.

실제 Pages 브라우저/모바일 검증은 남았습니다. 다음은 기존 비교 배포 경로 보존 범위 확인과 Pages 검증 배포 구성 준비입니다. Pages·Git 커밋/push는 이번에 실행하지 않았습니다.
