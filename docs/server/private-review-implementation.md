# 비공개 검수 로컬 구현

상태: 6-12단계 로컬 구현·검증 완료(2026-12-05). 외부 Worker/Access/계정 설정·사진 업로드·배포·공개·커밋은 하지 않았습니다.

## 구현 파일과 역할

| 파일 | 역할 |
| --- | --- |
| server/src/review/access.js | Cloudflare Access RS256 서명·issuer/audience·필수 claims·만료/유효 시작/최대24시간·사용자 app 토큰 검증 |
| server/src/review/index.js | 모든 HTML/JS/API/사진에 선행 인증, 인증 실패시 파일 바인딩 호출 전 거부 |
| server/wrangler.review.jsonc | 별도 검수 Worker·ASSETS/run_worker_first=true, DB/R2 binding 없음, 설정값 공란/공개URL 비활성 |
| scripts/build-private-review.mjs | Git 밖 manifest·웹용 JPEG52개 검증 후 전용 로컬 bundle 조립 |
| vite.review.config.js / review.html | 검수 전용 빌드 진입점·루트 base |
| src/review/main.jsx / api.js | 같은 origin의 검수 갤러리만 세션 쿠키 사용 |
| src/pages/WeddingPage.jsx | 선택적 galleryApi 주입. 기존 화면 기본 동작은 유지 |
| server/tests/review.test.js | 실제 암호키/서명 토큰으로 실패/성공·asset 차단 검사 |
| tests/api/review-api.test.js | 검수 same-origin과 공개 omit 분리 검사 |

서버에 jose6.2.19를 exact 버전으로 설치했습니다. Cloudflare 공식 JWT 예제의 검증 라이브러리이며 클라이언트에 포함하지 않습니다. 서버 package/lock만 변경했습니다. 암호서명 검증을 직접 구현하는 대안은 채택하지 않았습니다.

## 인증 계약

ACCESS_TEAM_DOMAIN은 https://팀이름.cloudflareaccess.com 형태, ACCESS_AUD는 앱 식별자입니다. 임의 호스트/포트/경로/쿼리/사용자정보를 허용하지 않습니다. 실제 팀/앱이 아직 없어 두 값은 공란입니다. 공란/잘못된 설정은503 REVIEW_NOT_CONFIGURED, 유효 설정에서 토큰이 없거나 잘못되면401 REVIEW_AUTH_REQUIRED입니다. 오류에 토큰/이메일/내부 실패 원인을 포함하지 않습니다.

Cf-Access-Jwt-Assertion 서명을 계정의 고정 issuer 공개키로 검증합니다. 토큰이 주장하는 issuer URL을 공개키 조회 대상으로 사용하지 않습니다. 키 조회는5초 제한과 jose 키 캐시를 사용하며 실패시 거부합니다. RS256만 허용하고 iss/aud/sub/iat/exp 필수, exp/nbf/iat 및 최대24시간을 확인합니다. 이메일이 있는 app 토큰만 허용합니다. 실제 소유자 허용 범위는 다음 Access 앱의 이메일 Allow 정책으로 제한해야 합니다. 현재 정책이 이미 설정됐다는 의미는 아닙니다.

쿠키나 이메일 헤더만으로는 서버가 인증하지 않습니다. 검수 브라우저는 Access 세션 쿠키를 같은 origin 요청에 보내고, Access가 Worker에 제공하는 서명 헤더를 Worker가 검증하는 구조입니다. 테스트는 공개키만 주입하며 항상허용 인증 플래그는 없습니다.

인증 후 GET/HEAD만 허용합니다. contacts/accounts는 비공개 준비 응답이며 D1 조회를 하지 않습니다. 갤러리 JSON과 미디어 경로는 정제된 assets로 연결합니다. 모든 응답은no-store/nosniff/noindex이며 CORS를 추가로 열지 않습니다. 일반 정적 파일의 직접 URL도 같은 인증 경로를 통과합니다.

## 로컬 빌드·검사 명령

```sh
npm run build:private-review -- /absolute/private/manifest.json
npm test
npm --prefix server test
```

사진/원본 대응표는 저장소 밖에 두고 결과 dist-private-review는 Git 제외입니다. 이 출력은 **기본/운영 Pages 배포에 사용하지 않습니다.** 내부에는 index.html·UI assets·정제된 __review/photos.json·JPEG52개만 포함합니다. sourceFile·원본해시·objectKey 대응표·실제 manifest는 포함하지 않습니다.

server 폴더에서 배포 없는 번들 검사:

```sh
npx wrangler deploy --dry-run --config wrangler.review.jsonc --outdir .wrangler/private-review-dry-run
```

실제 배포 명령이 아닙니다. 이번에 완성본을 원격 배포하는 명령은 제공/실행하지 않았습니다. Access 적용 전에 실제 사진을 업로드하지 않는 기존 순서를 유지합니다.

로컬 기본 거부 상태 확인:

```sh
npx wrangler dev --local --ip 127.0.0.1 --port 8790 --config wrangler.review.jsonc
```

현재 설정은 빈 값이라 사진이 아니라503 오류가 나오는 것이 정상입니다. 이번 실제 workerd 검사 서버는 종료했습니다. 기존 컴퓨터용 갤러리 검수 서버와는 별도입니다.

## 검증 결과

- 서버29개·프런트27개 검사 통과. 마지막 HS256 혼동 공격 검사 추가 후 검수 인증6개도 재실행해 통과.
- 서명 위조·alg none/HS256·만료·미래nbf/iat·오래된iat·다른issuer/audience·필수claim 없음·서비스/조직 토큰·키조회 실패·공란/잘못된 설정 차단, asset fetch 미호출 확인.
- 진짜 테스트 RSA 서명 토큰은 HTML/JS/API/직접사진/HEAD 접근 성공. asset binding은 단위검사 대역이며 실제 Cloudflare 로그인 검사는 아님.
- private 빌드와 일반 빌드 성공. 전용 JSON의 실제 프런트 계약26장·JPEG52개 해시/크기 일치, 원본 이름/대응표 제외, 일반 dist에 검수 API/사진/전용클라이언트 없음 확인.
- 실제 workerd에서 설정공란으로 HTML/JS/CSS/API·모든52개 사진 직접URL의 GET/HEAD가503·HEAD빈본문·no-store인 것을 확인. run_worker_first의 인증 전 파일 차단 확인.
- dry-run 번들39.06KiB·ASSETS binding만 사용 확인. DB/R2 binding 없음. 사진은 로컬 파일만 읽었고 업로드하지 않음.
- 문서 링크·git diff --check·출력 Git 제외 확인. Access 실제 공개키 서비스/로그인·iPhone 인증은 미검증.

## npm 감사 결과와 다음 순서

새 jose를 포함한 runtime 의존성 npm audit --omit=dev는0건입니다. 전체 감사는 기존 Wrangler4.168.0→miniflare→ws의 high3건을 보고했습니다. 권고는 GHSA-37g9-w4hg-h9qr이며 ws의 자동pong 응답으로 인한 메모리 고갈 문제입니다. npm 결과는 Wrangler4.171.0을 수정 가능 버전으로 제시했습니다. 이 경고를 jose 문제로 분류하거나 자동 force 업그레이드하지 않았습니다. 검사 서버는 loopback으로만 실행했고 종료했습니다. 현재 배포된 운영 API 코드는 이 개발용 ws를 사용하지 않습니다.

다음 한 단계는 기존 Wrangler 개발 도구의 보안 패치 적용/검증입니다. 이후 실제 사진이 없는 stub Worker 준비·Access Free 계정/이메일 정책 설정·차단 선확인·보호된 검수본 배포 순서로 진행합니다. 실제 Access 권한 부여·허용 이메일·요금 조건·사진 업로드는 이번에 진행하지 않았습니다.

## 근거

- [Cloudflare 공식 JWT 검증 예제](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)
- [jose jwtVerify 옵션](https://github.com/panva/jose/blob/main/docs/jwt/verify/interfaces/JWTVerifyOptions.md)
- [jose 공개키 캐시/조회](https://github.com/panva/jose/blob/main/docs/jwks/remote/functions/createRemoteJWKSet.md)
- [개발 의존성 감사 권고](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)


## 후속 보안 업데이트 완료 (6-13, 2026-12-05)

앞 절의 high3건은 당시 결과입니다. 이번 단계에서 server/package.json·package-lock.json의 Wrangler를4.171.0 exact로 업데이트했고, 실제 ws8.23.1을 확인했습니다. 서버 전체 npm audit는0건입니다. 강제 fix나 ws override는 사용하지 않았습니다.

서버29개·프런트27개 테스트, 일반/검수 빌드, 일반/검수 Worker dry-run을 통과했습니다. 새 workerd에서60경로×GET/HEAD(직접 JPEG52개 포함)의 인증 설정 공란 거부503/no-store·HEAD 빈 본문을 확인하고 검사용 서버를 종료했습니다. 기본 로그 경로/포트의 sandbox 제한은 명령 단위 /tmp 로그 지정·권한 승인 후 재실행했습니다. 설치 스크립트 안내가 있었으나 Wrangler/workerd의 실제 실행은 성공했습니다.

외부 배포·계정 설정·사진 업로드·운영 데이터 변경·커밋은 하지 않았습니다. 실제 Access/아이폰 인증은 미검증입니다. 다음은 사진 없는 stub Worker 준비와 차단 검사입니다. 공식 업데이트 근거는 위 [설계 기록](../design.md)의6-13단계를 참조합니다.


## 사진 없는 초기 설정용 Worker (6-14, 2026-12-05)

`src/review/bootstrap.js`와 `wrangler.review-bootstrap.jsonc`는 원격 인증 설정 전 사용할 별도 진입점/설정입니다. `wrangler.review.jsonc`와 같은 검수 Worker 이름을 사용하되 **assets·D1·R2·vars 연결이 전혀 없습니다.** 실제 검수 화면/사진을 빌드할 필요가 없으며, 어떤 메서드·경로·인증 헤더에도503 REVIEW_NOT_READY를 반환합니다. HEAD는 빈 본문이며 no-store/nosniff/noindex를 적용합니다. 정책 확인용 인증 성공 화면은 아닙니다.

server 폴더에서 배포 없는 검사:

```sh
npx wrangler deploy --dry-run --config wrangler.review-bootstrap.jsonc --outdir .wrangler/review-bootstrap-dry-run
npx wrangler dev --local --ip 127.0.0.1 --port 8790 --config wrangler.review-bootstrap.jsonc
```

두 명령은 준비/로컬 검사 용도이며 실제 배포는 이번에 하지 않았습니다. 서버31개 검사·dry-run0.54 KiB/No bindings found·로컬58경로×4메서드 거부 응답·생성 JS의 개인사진/asset 참조 제외 검사를 통과했습니다. 테스트 파일은 tests/review-bootstrap.test.js입니다. 임시 서버를 종료했습니다. 기존 사진 포함 검수 config를 초기 배포에 사용하면 안 됩니다.

현재 workers_dev/preview_urls는 false입니다. 다음 단계에서 실제 계정의 Access 적용 경로와 외부 URL 노출 방법을 확인하고 bootstrap만 배포합니다. 원격 배포·Access 앱 생성·이메일 정책·실기기 검증은 아직 미진행이며, 실제 사진 bundle 배포는 보호 검증 이후 별도 단계입니다.


## 초기 Worker 원격 상태 (6-15, 2026-12-05)

`wedding-invitation-review` bootstrap을 배포했습니다. 버전은 `5c16b694-7ab9-4f2d-9ec1-b7e465e14e97`, 배포 목록에서100% 확인했습니다. 사진/ASSETS/D1/R2 없는0.54 KiB 코드이며 workers_dev/preview_urls false 유지, 배포 출력은 No targets deployed입니다. 아직 휴대폰 접속 URL을 안내할 상태가 아닙니다.

Wrangler의 기존 OAuth는 확인했지만 Access 관리 권한이 없고, Chrome 제어가 승인되지 않아 대시보드 상태 확인은 못 했습니다. 소유자가 Zero Trust 초기 설정 여부를 확인하는 단계입니다. Free/팀 이름 설정이 필요한지는 실제 화면에서 확인해야 합니다. Worker별 보호·본인 이메일 Allow/OTP를 설정한 뒤 익명 차단을 검증해야 하며, 계정 전체 보호/Everyone/Bypass는 사용하지 않습니다. 실제 Access/원격HTTP/아이폰 검증은 미진행입니다. PIN/인증 토큰/비밀번호는 채팅이나 저장소에 기록하지 않습니다.


## 사진 없는 실제 인증 검증 배포 (6-16, 2026-12-05)

`wrangler.review-auth.jsonc`는 src/review/index.js를 사용하되 ASSETS/D1/R2 연결이 없는 인증 검증 설정입니다. 공개 팀 주소/AUD만 vars로 지정했고 workers_dev true/preview_urls false입니다. API 토큰·JWT·쿠키는 저장하지 않았습니다. 기존 사진 포함 wrangler.review.jsonc는 수정하지 않았습니다.

검수 URL: https://wedding-invitation-review.wedding-invitation-api.workers.dev

원격 version309f8bde-bf63-47c8-b403-aac94bb0debe. 서버31개·dry-run 통과 후39.06 KiB 인증 코드만 배포했습니다. 익명59경로와 위조 헤더/쿠키가 제공 팀/AUD(kid 쿼리) 로그인으로302 이동함을 확인했고 팀RSA 공개키도 조회했습니다. 로그인 토큰을 수집하지 않았습니다. 실제 소유자 로그인/이메일 단독 허용/만료/실기기는 아직 미검증입니다.

본인 OTP 로그인 후503 REVIEW_NOT_READY가 나오는 것이 현재 기대 결과입니다. 이는 Worker 서명 검증을 통과했으나 파일 연결이 없음을 의미합니다.401 REVIEW_AUTH_REQUIRED면 검증 실패이며 원인을 확인해야 합니다. 실제 사진은 아직 없으므로 다음 사진 배포는 별도 단계입니다.


## 보호된 실제 사진 검수 배포 (6-17, 2026-12-05)

사용자 OTP 로그인 후 REVIEW_NOT_READY 성공 보고를 받고 wrangler.review.jsonc에 확인된 팀/AUD·workers_dev true를 적용했습니다. preview_urls false/run_worker_first true를 유지하고 ASSETS만 연결했습니다. 실제 연락처/계좌·운영DB/R2는 연결하지 않습니다.

검수 URL: https://wedding-invitation-review.wedding-invitation-api.workers.dev

배포 version892df329-a51f-4f19-bc31-2bca191ca807. 갤러리26장·웹 JPEG52개(15,266,170bytes)와UI/목록, 총58파일 업로드 완료. 원본 파일명/대응표/원본해시 제외·52개해시/크기·서버31/프런트27·dry-run 통과. 익명114경로와 위조헤더 차단302·운영API3종비공개404 유지 확인. 로그인한 기존 IAB에서 새화면/26목록/확대1·2로드(1200×1800)/다음/닫기 확인. 쿠키/토큰을 읽거나 저장하지 않았습니다.

아이폰에서는 같은 URL을 새로고침하고 이메일 OTP를 요구하면 본인이 입력합니다. 갤러리의 순서·스와이프·확대·회전 구도를 확인해야 합니다. 전체26개 확대·아이폰·세션만료·비허용이메일은 아직 미검증입니다. 연락처/계좌/내비 일부는 준비 중으로 나오는 검수 구성입니다. 하객용Pages나운영공개전환은 하지 않았습니다.


## 연락처·계좌 검수 연결 (6-18, 2026-12-05)

사용자 요청으로 검수 범위를 확장했습니다. wrangler.review.jsonc의 REVIEW_DB는 운영 D1 연결이며 D1 자체 읽기전용 권한은 아닙니다. src/review/details.js에는 SELECT만 있고, review/index.js가 Access JWT 확인·GET/HEAD 제한 뒤 정확한 contacts/accounts 경로에서만 호출합니다. status/is_public와 관계없이 등록된 행을 검수하며 public index/routes/repository에는 이 조회를 연결하지 않습니다. 버전과행은batch로 읽고 필요한필드만 반환/no-store/noindex, 빈양측그룹·오류503·HEAD빈본문을 처리합니다. 계좌목록은100개 상한입니다.

WeddingPage.detailsApi→Invitation→ContactsDialog, WeddingGifts에 검수 같은originAPI를 전달했습니다. 일반 페이지는 기본 공개API 그대로입니다. 연락처/계좌를 열 때 요청하며 정적 개인정보를 추가하지 않습니다. 초대문 부모님 정적표기는 별개입니다.

검수 배포 versione517bc6f-7df8-4ba7-9964-2020f05e91fe. 서버34/프런트28·두빌드/dry-run·인증전DB미접근/비공개조회/쓰기 없음/공개API유지 검사 통과. 원격 로그인UI 계좌1행/복사버튼1개 및 연락처0개 미등록안내 확인, 값은 출력/캡처/문서화하지 않았습니다. 익명·위조요청 Access302, 운영API3종404, 실제D1 전후draft/version3·contacts0/accounts1·모두is_public0 유지. UI2파일업로드·56파일재사용.

다음은 소유자의 실제 연락처 비공개 등록입니다. 실제번호/아이폰통화·문자/계좌정확성/실기기복사는 아직 미검증이며 발신·실번호복사를 실행하지 않았습니다. 이전 단계의 DB미연결/계좌준비중 안내는 당시 상태이며 이 절이 최신입니다.


## 신부 연락처 등록 확인 (6-19, 2026-12-05)

D1 집계로 contacts1/bride_contacts1/with_phone1/public_contacts0와draft/version3 유지 확인. 실제 값은 조회 출력하지 않았습니다. 로그인 IAB 연락처1행·tel/sms 형식/동일번호 지향 확인 후 닫았습니다. 실번호/쿠키/토큰 로그·캡처·발신 없음. 익명 검수API302·하객용API404 유지. 코드/DB쓰기/배포 변경 없이 문서만 갱신했습니다. 다음은 사용자의 아이폰 Safari/카카오톡에서 시스템 통화창·메시지 작성창 전환 확인입니다. 번호 정확성/실제 발신/실기기 동작은 아직 미검증입니다.
