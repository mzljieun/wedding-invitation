# 공개·차단 관리 CLI

상태: 6-35단계 로컬 구현·검증 완료(2026-12-06). 실제 운영 연결·DB 변경·배포는 이번 단계에서 하지 않았습니다.

## 목적과 권한

승인한 연락처 5개·계좌 5개·사진 26장만 공개하거나 전체 공개 조회를 차단하는 관리 도구입니다. 브라우저나 Worker의 HTTP 경로에 쓰기 기능을 추가하지 않습니다. Pages 업로드도 하지 않습니다.

인증은 저장소 밖의 기존 Wrangler 로그인을 사용합니다. CLI는 OAuth 파일/토큰 값을 직접 읽거나 출력하지 않습니다. 비밀값을 명령 인수·VITE_·JS·JSON 설정에 넣지 않습니다. 고정 D1 database_id는 자원 식별자로, 인증키가 아닙니다.

새 패키지를 설치하지 않고 기존 Wrangler의 getPlatformProxy로 관리용 D1 binding을 얻습니다. 전용 wrangler.publication.jsonc에는 운영 D1 remote binding만 있습니다. 공개/검토 Worker 배포 설정은 변경하지 않습니다. 이 설정을 Worker로 배포하지 않습니다. 연결 시 Wrangler가 인증된 원격 프록시 세션과 로컬 binding 프록시를 만들 수 있으며, 종료 시 dispose합니다. 신규 공개 관리자 URL은 만들지 않습니다. 작업자에게 DB 관리 권한은 필요합니다.

공식 근거: [Wrangler getPlatformProxy](https://developers.cloudflare.com/workers/wrangler/api/#getplatformproxy), [D1 batch 트랜잭션](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch), [D1 SQL·JSON 지원](https://developers.cloudflare.com/d1/sql-api/sql-statements/).

## 명령과 영향 범위

아래 명령은 저장소의 server 디렉터리에서 실행합니다. **현재 단계에서 실행한 것은 로컬 plan과 합성 데이터 테스트뿐입니다.**

```sh
npm run publication -- plan publish --expected-version 3
npm run publication -- plan close --expected-version 4
```

plan은 인증 모듈을 불러오지 않는 로컬 계획 출력입니다. DB·네트워크에 연결하지 않습니다. 실제 개인정보나 SQL을 출력하지 않습니다.

```sh
npm run publication -- check publish --expected-version 3
```

check는 운영 연결을 사용하지만 SELECT만 실행합니다. 승인 ID/역할/개수, 필수값, 비공개 플래그, 사진 revision·파일 메타·객체 키, draft/기대 버전을 검사합니다. 예시 문구 일부도 거부합니다. 번호/계좌값을 출력하거나 실제 존재 여부를 은행·통신사에 조회하지 않습니다. 전체 R2 객체 다운로드 검사는 별도입니다.

### 실제 변경 명령 (별도 공개 요청 전 실행하지 않음)

```sh
npm run publication -- apply publish --expected-version 3 --execute
```

계획·check와 달리 실제 운영 DB를 씁니다. 숫자 3은 점검 당시 버전이며 실행 전 최신 상태를 다시 확인해야 합니다. 공개 요청과 Pages 배포 결과 확인 후 사용합니다. Pages가 준비됐는지 이 CLI가 대신 검사하지 않습니다.

최초 공개는 draft/version3 → published/version4를 예상합니다. 고정 승인 목록은 server/scripts/publication-plan.mjs에 개인정보 없이 ID/side/role만 보관합니다. 추가·누락·대체 ID나 역할, 기존 공개 플래그, 버전/상태 불일치가 있으면 중단합니다. 현재 승인 36행만 is_public=1로 바꾼 뒤 설정 상태/버전을 갱신합니다.

검사 → 행 변경 → 설정 변경 → 최종 검사까지 **한 번의 db.batch** 안에서 처리합니다. SQL BEGIN/COMMIT이나 별도 선조회에 의존하지 않습니다. 조건 불일치 시 JSON 파싱 오류로 batch를 실패시켜 부분 변경을 취소합니다. 임시 테이블/트리거나 신규 DB 스키마를 만들지 않습니다. 검사 이후 다른 관리자가 상태를 바꿔도 실제 쓰기 batch 내부에서 다시 검사합니다.

```sh
npm run publication -- check close --expected-version 4
npm run publication -- apply close --expected-version 4 --execute
```

close는 published/기대 버전이 맞을 때 closed로 바꾸고 버전을 증가시킵니다. 사진 누락이나 불완전한 연락처 때문에 긴급 차단이 막히지 않도록 공개 때의 내용 검사에는 의존하지 않습니다. 콘텐츠나 개별 is_public 플래그는 보존하지만 공통 publication gate가 닫혀 새 공개 API·사진 요청이 차단됩니다. 이후 별도로 준비 화면 복귀본을 Pages에 배포합니다. 이미 다운로드한 데이터/이미지/공유 카드는 즉시 회수되지 않을 수 있습니다.

close는 데이터를 지우거나 과거 DB 내용을 복원하는 명령이 아닙니다. closed 이후 재공개는 이 최초 공개 도구에서 허용하지 않으므로 현재 데이터를 검토하고 별도 절차를 정합니다.

## 실패와 출력 정책

- plan/check/apply, publish/close, 양의 안전한 정수 버전만 허용합니다. apply는 마지막 --execute가 필수입니다. 임의 SQL·DB 이름·토큰 인수는 받지 않습니다.
- SDK 오류 객체·stack·HTTP 응답 원문은 CLI에서 다시 출력하지 않습니다. 알려진 비밀 리터럴 패턴 검사와 함께, 애초에 비밀값을 앱 코드로 전달하지 않는 구조를 유지합니다.
- 타임아웃·연결 종료처럼 응답이 불확실하면 자동 재시도하지 않습니다. 성공 응답을 못 받았다고 DB 변경 취소를 가정하지 말고 현재 상태부터 읽기 전용으로 확인합니다.
- SDK 자체 로그까지 모든 임의 문자열을 완벽히 탐지·차단한다고 보장하지 않습니다. 인증 문제가 나면 토큰을 채팅에 붙이지 않고 기존 Wrangler 로그인 상태를 점검합니다.

## 검증 결과와 남은 항목

신규 9개를 포함해 서버 테스트 43개 통과했습니다. Node SQLite에서 상태/버전·승인 대상·필수값 오류, 선점 변경, 변경 도중 오류, 최종 검사 오류의 전체 롤백을 확인했습니다. 로컬 workerd의 실제 D1 binding에서도 batch 실패 후 플래그·설정이 보존되고 공개·차단이 정상 처리됨을 확인했습니다. 테스트 설정은 합성 DB와 remote:false/remoteBindings:false/persist:false이며 운영 ID나 자격 증명은 필요하지 않습니다.

CLI plan은 최소 환경변수만 전달한 별도 프로세스에서도 성공했습니다. 잘못된 인수의 가짜 비밀 문자열은 오류 출력에 나타나지 않습니다. 일반 서버 API가 close 후 JSON·사진을 404로 차단하는 테스트도 통과했습니다.

실제 원격 getPlatformProxy 연결과 운영 batch는 아직 실행하지 않았습니다. 원격 연결 실패 시 임의로 토큰을 읽거나 쓰기 API를 추가하지 말고 연결 방식부터 점검합니다. Pages 배포·복귀 자동화도 아직 별도 준비가 필요합니다.

### 원격 읽기 전용 연결 확인 (6-36, 2026-12-06)

위 6-35 구현 당시의 미검증 항목 중 원격 연결은 이번에 확인했습니다. `npm run publication -- check publish --expected-version 3`을 기존 Wrangler 로그인으로 실행했고 종료 코드 0, `Read-only preconditions passed`를 확인했습니다. getPlatformProxy 원격 D1 binding을 통한 SELECT 조건 검사가 성공했습니다.

조건은 draft/version3, 승인한 연락처 5개·계좌 5개·사진 26장의 ID/역할·비공개 플래그·필수값 및 파일 등록 완전성입니다. 명령의 target published/version4 출력은 계획이며 실제 변경이 아닙니다. check 경로는 SELECT 한 개만 batch로 실행하고 apply 경로는 호출하지 않았습니다. 실제 번호·계좌·토큰은 출력하지 않았으며 인증값을 소스/프런트로 복사하지 않았습니다.

소스 변경이 없는 연결 검증 단계이므로 로컬 테스트/빌드는 반복하지 않았습니다. 실제 운영 쓰기 batch, Pages 배포·복귀와 공개 후 화면은 여전히 미검증입니다. 다음은 Pages 공개·복귀 배포 명령을 별도 실행 없이 준비하는 단계입니다.

### 최초 운영 공개 실행 (6-37, 2026-12-06)

사용자의 기본 주소 공개 요청에 따라 실행 직전 check publish/version3를 다시 통과하고 Pages 배포 결과를 확인한 뒤 `apply publish --expected-version 3 --execute`를 실행했습니다. 실제 원격 batch 성공 응답은 published/version4입니다. 익명 API에서 연락처 5개·계좌 5개·사진 26장의 계약/버전/CORS와 사진 JPEG 52개의 크기·해시 일치를 확인했습니다.

실제 공개 취소는 실행하지 않았습니다. 복귀가 필요하면 현재 상태를 재조회한 뒤 published/version4 기준 close를 사용합니다. 최초 공개용 publish/version3를 다시 실행하지 않습니다. Cloudflare 인증은 기존 Wrangler 로그인으로만 사용했고 개인정보·토큰 출력이나 소스 저장은 하지 않았습니다.
