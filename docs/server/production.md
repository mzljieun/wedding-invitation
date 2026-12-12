# 운영 환경 준비

최신 상태: 6-5단계 운영 Worker 배포·HTTPS/비공개 검사 완료(2026-12-03). API는 draft/version2이며 사진별 공개도0입니다. 아래 초기 준비 표/결과는 6-3 당시 기록이며 최신 배포는 문서 하단을 참고합니다.

## 요구사항과 범위

실제 데이터는 가짜 staging과 별도 자원에 등록합니다. 이번에는 실제 사진·연락처·계좌를 넣지 않고 공개 URL이나 공개 상태를 활성화하지 않습니다.

| 항목 | 운영 자원/상태 |
| --- | --- |
| 설정 | server/wrangler.production.jsonc |
| Worker 이름 | wedding-invitation-api-production, 아직 미배포 |
| D1 | wedding-invitation-production, APAC |
| R2 | wedding-invitation-production-photos, Standard·APAC 위치 힌트 |
| D1/MEDIA binding | DB / MEDIA, 기존 서버 코드 계약 유지 |
| 공개 Worker URL | workers_dev=false, preview_urls=false |
| 향후 허용 출처 | https://mzljieun.github.io만 설정, 아직 서버 미배포 |
| API 프런트 연결 | 기존 staging 주소 그대로. 운영 주소로 전환하지 않음 |

database_id는 자원 식별자로 설정에 기록하며 관리 토큰이 아닙니다. 기존 Wrangler OAuth로 관리 작업을 수행했고 인증값을 코드·문서에 복사하지 않았습니다.

## 결정과 기존 환경 보호

기존 로컬/검증 설정을 수정하는 대신 별도 설정 파일을 추가했습니다. 로컬·staging·production의 Worker/DB/버킷 이름은 모두 다르고 staging과 production database_id도 다릅니다. 기본 npm 명령은 기존 로컬 설정을 계속 사용합니다. 운영 명령에는 반드시 --config wrangler.production.jsonc와 원격 작업의 --remote를 명시합니다. 기존 가짜 fixtures/seed.sql·staging-seed.sql·media:seed는 운영에서 실행하지 않습니다.

운영 D1에는 기존 migrations/0001_initial.sql만 적용했습니다. 기본 설정 main/draft/version1 외 업무 행은 없습니다. R2는 객체0·직접 공개 비활성·도메인 없음입니다. 실제 등록과 공개는 후속 단계입니다.

## 실행과 검증 이력

server 폴더에서 기존 설치된 Wrangler 4.168.0으로 진행했습니다. 다음은 완료 이력이며 재실행용 일괄 스크립트가 아닙니다.

1. 기존 D1/R2 목록에서 검증 자원만 있고 운영 이름이 없음을 확인.
2. d1 create wedding-invitation-production --location apac 실행. 설정 자동 추가는 하지 않고 명시적 운영 파일 작성.
3. r2 bucket create wedding-invitation-production-photos --location apac --storage-class Standard 실행.
4. 운영 D1 식별자·migration 대기 확인 후 migrations apply DB --remote --config wrangler.production.jsonc --force로 초기 구조 적용.
5. 운영 DB 조회·R2 info/dev-url/domain 읽기와 기존 staging 상태 확인.
6. 운영 dry-run과 기존 서버 테스트·설정 분리 검사 수행.

조회 방법 예시(모두 server 폴더 기준):

```sh
npx wrangler d1 info DB --config wrangler.production.jsonc
npx wrangler d1 migrations list DB --remote --config wrangler.production.jsonc
npx wrangler r2 bucket info wedding-invitation-production-photos --json --config wrangler.production.jsonc
npx wrangler r2 bucket dev-url get wedding-invitation-production-photos --config wrangler.production.jsonc
npx wrangler r2 bucket domain list wedding-invitation-production-photos --config wrangler.production.jsonc
```

초기 다중 SQL --file 실행은 결과 행 대신 실행 요약을 반환했습니다. 이후 --command의 JSON 응답을 직접 받아 아래 결과를 검증했습니다. 검사 SQL은 SELECT/PRAGMA foreign_key_check뿐이며 업무 데이터 쓰기는 없었습니다. migrations list가 사용하는 관리용 d1_migrations는 업무 테이블과 구분합니다.

## 검증 결과

| 검사 | 결과 |
| --- | --- |
| production 기본 상태 | draft·버전1 |
| contacts/accounts/photos/photo_files | 각각 0건 |
| 업무 테이블·공개 조회 인덱스 | 5개·3개 |
| 외래 키 검사 | 문제0건 |
| migration 적용 | 0001_initial.sql 적용, 대기 없음 |
| 운영 R2 | 객체0·용량0·Standard·APAC |
| R2 r2.dev / 사용자 도메인 | 비활성 / 없음 |
| 운영 Worker dry-run | DB/MEDIA binding 번들9.51KiB 확인, 배포 없음 |
| 기존 서버 테스트 | 23개 통과 |
| 로컬/검증/운영 설정 분리 | 이름·식별자·binding 계약 검사 통과 |
| staging 공개 상태 | 기존 draft·버전5 유지 |

청구 상세/실제 비용과 운영 Worker 런타임·실제 데이터/이미지 전송·운영 URL의 CORS/휴대폰은 이번에 검사하지 않았습니다. 새 자원 생성 자체와 운영 서비스 배포 완료를 혼동하지 않습니다. 기존 Pages 검증 화면은 그대로입니다.

## 다음 단계

운영 R2에 검수한 웹용 사진 52개를 등록하고 D1 photos/photo_files의 metadata·순서·해시/크기 대응을 확인합니다. 다음 요청에서만 진행하며 draft를 유지합니다. 연락처·계좌는 이후 사용자가 D1 관리 화면에서 입력하고 실제 값을 저장소·seed·채팅 로그에 남기지 않습니다. 운영 Worker 배포·프런트 연결·공개 전환도 별도 단계입니다.


## 6-4 후속 상태 (2026-12-03)

운영 R2 파일52개의 업로드·다운로드 해시 일치와 D1 사진26/파일정보52 등록·전체 필드 대조를 완료했습니다. 현재 운영 DB는 draft/version2, 사진 공개표시0, contacts/accounts0입니다. R2 직접공개/도메인 비활성 유지. bucket info 집계는 아직0으로 표시됐으나 개별52개 다운로드로 실재를 확인했습니다. 이전 빈 상태는 6-3 당시 결과입니다. [등록 기록](gallery-registration.md)에 파싱 실패 후 재등록 없는 조회 검증과 도구를 기록했습니다. 운영 Worker는 여전히 미배포입니다.


## 운영 Worker 첫 배포 (6-5단계, 2026-12-03)

운영 API: https://wedding-invitation-api-production.wedding-invitation-api.workers.dev

배포 버전: `2d601424-85ee-472c-aeaa-554e469f0676`. 사전 deployments 조회는 Worker 없음(code10007)을 반환했고 이어 첫 배포를 수행했습니다. 기존 검증 Worker와 별도 이름/DB/R2 binding을 유지합니다. workers_dev=true로 접속 주소를 만들고 preview_urls=false를 유지했습니다. 운영 데이터 공개 설정은 변경하지 않았습니다.

server 폴더에서 실제 실행한 순서:

```sh
npx wrangler deploy --dry-run --config wrangler.production.jsonc --outdir .wrangler/production-dry-run
npx wrangler deploy --config wrangler.production.jsonc
```

첫 명령은 배포가 없는 검사이고 두 번째는 외부 배포입니다. 기존 Wrangler OAuth를 사용했으며 토큰을 소스/프런트에 추가하지 않았습니다. 운영 D1/R2가 준비된 뒤에만 명시적으로 사용합니다.

검증 결과:

- 기존 서버 테스트23개·dry-run 번들9.51KiB와 운영 DB/MEDIA binding 확인.
- 실제 HTTPS health200. photos/contacts/accounts의 GET은 Pages Origin 유무 모두404 INVITATION_UNAVAILABLE·no-store, Pages CORS/OPTIONS204·credentials 헤더 없음 확인.
- 실제 등록된 이미지52개의 각각 GET/HEAD가 모두404, HEAD 빈 본문·no-store·Pages CORS 확인. JPEG를 반환하지 않았습니다. 미디어 HEAD preflight204 확인.
- API3종 POST/PUT/DELETE405, 비허용 origin3개(유사 도메인·다른 사용자·로컬)의 GET/OPTIONS403, 없는 경로404 확인.
- 등록 도구 verify로 배포 후 사진26/파일52 metadata 전체·순서·FK·draft/version2·is_public0·연락처/계좌0을 재확인했습니다. 도구는 이제 배포 여부와 데이터 공개를 구분해 workers_dev의 boolean 형식을 검증하고 preview_urls=false를 유지합니다.

Pages/API 프런트 주소는 여전히 staging이며 이번에 바꾸지 않았습니다. 실제 운영 JPEG200/캐시·모바일 갤러리·공개 전환은 미검증입니다. 공개 차단 검사 통과가 모든 사진의 사용자 화면 품질 검증을 의미하지 않습니다.

다음은 연락처·계좌의 운영 D1 입력 준비입니다. 실제 값은 사용자 관리 화면에만 입력하고, 이후 별도 요청으로 운영 API 프런트 연결·검증/공개 범위를 결정합니다. 이번에는 사진별 is_public=1이나 status=published를 실행하지 않았습니다.


## 연락처·계좌 입력 준비 (6-6단계)

[직접 입력 안내](contact-account-entry.md)를 작성하고 문서 SQL6개를 가짜 값으로 로컬 검사했습니다. 원격 PRAGMA/건수는 draft/version2·연락처/계좌0·사진26/파일52로 확인했습니다. 이번에 실제 값 쓰기는 하지 않았습니다. 다음은 사용자가 Console에서 필요한 행만 입력하고 is_public0/draft를 유지한 뒤, 실제 값 없이 완료 사실만 알려주는 단계입니다. 최초 입력 묶음을 마치면 안내의 조건부 UPDATE로 version3을 한 번 적용합니다.


## 프런트 연결 후보 준비 (6-8단계, 2026-12-04)

사용자가 신부 계좌를 입력한 후 현재 알려진 운영 상태는 draft/version3·accounts1(public0)·contacts0입니다. build:pages-production과 별도 dist-pages-production 후보를 준비해 실제 React/운영 HTTPS의 준비 안내를 검사했습니다. DB 쓰기는 하지 않았고 실제 Pages는 여전히 staging API입니다. [배포 후보 사용법](../deployment.md)에 명령/검증 한계·다음 배포를 기록했습니다.


## Pages 운영 API 연결 (6-9단계, 2026-12-04)

preview/garden-api를 운영 API에 연결해 배포했습니다. 기존 준비/비교 경로 보존. 실제 IAB 준비 안내와 API3종 CORS/비공개404, 운영 draft/version3·연락처0·계좌1/공개0·사진26/공개0을 확인했습니다. DB/Worker는 변경하지 않았고 실제 계좌값을 조회하지 않았습니다. 상세 [배포 기록](../deployment.md) 참고. 실제 아이폰 Safari/카카오톡 확인은 다음 단계입니다.
