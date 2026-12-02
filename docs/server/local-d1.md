# 로컬 D1과 가짜 데이터 조회

## 목표와 범위

DB에 저장한 가짜 연락처·계좌·갤러리 목록을 읽는 단계입니다. 기본 예식 안내·표지·인트로는 여전히 정적이며 프런트 연결은 하지 않습니다. Cloudflare 계정·원격 DB·실제 번호·R2 사진 업로드·배포는 필요하지 않습니다.

## migration과 seed

- migrations/0001_initial.sql: 테이블·기본 draft 설정·제약·인덱스. 스키마 변경 이력은 이후 migration 파일로 추가합니다.
- fixtures/seed.sql: 실제 사람이 아닌 예시 데이터. 전화번호는 모두 null이고 계좌는 송금 금지 예시입니다. 사진도 파일 없는 metadata입니다.
- wrangler.jsonc: DB binding과 wedding-invitation-local이라는 로컬 이름, remote:false. 원격 database_id는 등록하지 않았습니다.
- 로컬 DB 파일은 server/.wrangler/state 안에 있으며 Git에서 제외합니다.

프로젝트 루트에서:

```sh
npm --prefix server ci
npm --prefix server run db:migrate
npm --prefix server run db:seed
npm --prefix server run dev
```

migrate·seed 모두 --local을 명시합니다. migration 재실행은 Wrangler의 적용 기록으로 중복 생성하지 않고, seed는 INSERT OR IGNORE로 기존 데이터나 공개 상태를 덮어쓰지 않습니다. DB 파일을 삭제하면 로컬 내용도 사라지므로 다시 migrate·seed를 실행합니다. 원격 리소스는 이번에 생성하지 않았습니다.

## 정상 응답 확인

초기 상태는 draft이므로 다음 세 경로의 **404 INVITATION_UNAVAILABLE가 정상**입니다. DB 연결 실패는 같은 404가 아닌 503 SERVICE_UNAVAILABLE로 구분합니다.

- http://127.0.0.1:8787/api/v1/contacts
- http://127.0.0.1:8787/api/v1/accounts
- http://127.0.0.1:8787/api/v1/photos

로컬 가짜 데이터를 실제로 조회하려면 별도 터미널에서 server 폴더로 이동해 다음을 실행합니다. 실제 정보가 들어 있는 DB에는 데모 공개 명령을 사용하지 않습니다.

```sh
cd server
npx --no-install wrangler d1 execute DB --local --command "UPDATE publication_settings SET status='published', version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id='main'"
```

이후 위 세 URL은 200이 됩니다. contacts는 두 그룹에 예시 인물 한 명씩, accounts는 신랑측 빈 배열과 신부측 예시 계좌, photos는 정렬된 예시 목록 2개를 반환합니다. 비공개 항목과 확대본 없는 사진은 제외합니다. 객체 키·공개 플래그 등 내부 필드는 반환하지 않습니다. /media 파일 주소는 아직 구현하지 않았으므로 404입니다.

확인 후에는 같은 터미널에서 반드시 draft로 되돌립니다.

```sh
npx --no-install wrangler d1 execute DB --local --command "UPDATE publication_settings SET status='draft', version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id='main'"
```

closed도 조회를 차단합니다. 이 상태는 서버 정보에만 적용되며 표지·기본 안내는 바꾸지 않습니다. 현재 검증 후 로컬 상태는 draft로 복구했습니다.

## 코드 책임

| 위치 | 역할 |
| --- | --- |
| src/index.js | 경로·메서드·브라우저 origin 검사, health 유지 |
| src/http.js | JSON·오류·캐시 금지·nosniff 헤더 |
| src/cors.js | 정확한 origin 허용, GET preflight |
| src/repositories/published-data.js | D1 batch·공개 필터·정렬·30장 상한 |
| src/routes/data.js | 공개 API 형태로 변환, 내부 오류를 503으로 제한 |
| tests/support/database.js | 메모리 SQLite로 실제 SQL 실행, D1 메서드 형태만 변환 |

공개 설정·version과 데이터를 같은 D1 batch 트랜잭션에서 읽고 SQL 자체에도 공개 조건을 넣습니다. 쿼리는 고정된 경로가 선택하며 동적 값은 bind로 전달합니다. query string으로 비공개 조회나 목록 상한을 바꿀 수 없습니다.

## CORS와 쓰기 차단

설정의 ALLOWED_ORIGINS는 현재 로컬 프런트 origin의 정확한 목록입니다. 허용한 origin의 성공·오류 응답에 CORS 헤더를 붙이고, OPTIONS에서 요청 메서드 GET이면 204를 반환합니다. Accept만 요청 헤더로 허용하며 쿠키·Credentials는 사용하지 않습니다.

Origin 없는 직접 요청도 published이면 조회할 수 있습니다. CORS는 하객 인증이나 복사 방지 장치가 아닙니다. 데이터 API의 POST·PUT·PATCH·DELETE·HEAD는 405이며 DB를 수정하지 않습니다. health의 기존 GET 전용 계약은 유지합니다.

## 검증 방법과 결과

```sh
npm --prefix server test
npm --prefix server run check
```

새 테스트 패키지는 없습니다. Node 내장 SQLite를 쓰는 테스트까지 포함해 프로젝트의 Node 기준을 24 이상으로 두고 현재 Node 26.13.1에서 검증했습니다. Node 24/26의 SQLite 클래스 이름 차이를 테스트 어댑터 안에서 처리합니다. 프런트 의존성은 변경하지 않았습니다.

- Node 테스트 12개 통과: 공개 상태, 설정 누락, 항목·필드 필터, null·계좌 문자열, 정렬·완전한 사진·30장 상한, SQL 제약·seed 재실행, DB 오류·메서드·CORS.
- Wrangler 로컬 migration과 seed 입력, D1 binding을 포함한 dry-run 통과.
- 실제 workerd + 로컬 D1에서 draft 404 → published의 200 형식·필터 → closed 404 → draft 복구를 확인했습니다. health는 200을 유지했습니다.
- 실제 HTTP로 허용 Origin 응답·OPTIONS 204·비허용 Origin 403·POST 405와 미구현 media 404를 확인했습니다.
- 이미지 파일 전송, 원격 D1·R2, 프런트 연결, 실기기 지도 앱·실제 비용은 미검증입니다.

## 다음 단계

로컬 R2에 가짜 이미지 파일을 넣고 /media를 구현합니다. 반환된 사진 URL이 실제 파일로 연결되는지 확인하는 단계이며 실제 웨딩사진·Cloudflare 계정·원격 버킷은 아직 사용하지 않습니다.

참고: [D1 로컬 개발](https://developers.cloudflare.com/d1/best-practices/local-development/), [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/), [Node SQLite](https://nodejs.org/api/sqlite.html).
