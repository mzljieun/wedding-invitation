# 운영 갤러리 등록

상태: 6-4단계 완료(2026-12-03). 운영 R2 파일52개·D1 사진26장/파일정보52개 등록·대조 완료, 비공개 유지.

## 요구사항과 범위

최적화한 사진26장·thumbnail/full 52개를 운영 R2에 등록하고 D1 photos/photo_files에 연결합니다. 표지·연락처·계좌·공개 상태·Worker/Pages 배포는 변경하지 않습니다. 원본/검토 이미지/contact-sheet.jpg·원본 대응 manifest는 업로드하지 않습니다.

대상은 server/wrangler.production.jsonc의 wedding-invitation-production D1, wedding-invitation-production-photos 비공개 R2입니다. 실제 사진은 Git에 추가하지 않습니다.

## 도구와 단계 분리

server/scripts/register-gallery.mjs를 추가했습니다. 기존 Wrangler 로그인만 사용하며 키·새 패키지를 추가하지 않습니다. 입력은 저장소 밖의 manifest.json 절대 경로입니다. sourceFile 같은 원본 파일명 필드는 읽어 등록하지 않습니다. 출력 alt는 식별 가능한 개인정보 없이 '함께한 순간 N'으로 만듭니다.

server 폴더 기준 명령 형식:

```sh
node scripts/register-gallery.mjs check /absolute/private/manifest.json
node scripts/register-gallery.mjs upload /absolute/private/manifest.json
node scripts/register-gallery.mjs register /absolute/private/manifest.json
node scripts/register-gallery.mjs verify /absolute/private/manifest.json
```

각 명령은 별도 단계입니다. check는 로컬 검사/SQL 준비만 합니다. upload/register는 실제 원격 자원을 변경하므로 읽기 검사로 오해하면 안 됩니다. 최초 등록용 도구이며 기존 목록 수정·삭제 도구가 아닙니다.

1. **check:** production 이름·DB 식별자·R2 이름·preview_urls=false와 workers_dev boolean 설정을 확인. 사진1~30장·순차 id/순서·variant 2개·중복 없음·v1·경로 규칙·JPEG·바이트/해시를 확인합니다. 기존 초기 migration으로 만든 메모리 SQLite에 생성 SQL을 실제 실행해 구조·외래 키·draft/version2를 검사합니다.
2. **upload:** 원격 D1의 draft/version1·업무 데이터0·R2 빈 상태를 확인한 뒤 순차 업로드/다운로드 비교. 52개 모두 검증돼야 Git 제외된 .wrangler/production-registration/upload-proof.json에 manifest 해시·검증 건수/용량을 기록합니다. 검증 다운로드 파일은 /tmp에 보관합니다. D1은 아직 갱신하지 않습니다.
3. **register:** 같은 manifest의 업로드 증명·현재 D1 빈 draft/version1 재확인 후 생성 SQL을 적용합니다. 실제 원본명/개인정보는 SQL에 포함하지 않습니다. 사진26·variant52·정렬/크기/경로/MIME 등의 필드 전체를 원격 SELECT와 비교하고 FK·연락처/계좌 무변경을 확인합니다.

SQL과 증명은 .wrangler/production-registration 아래 생성되며 Git에서 제외합니다. 현재 실제 사진 대응 manifest와 로컬 JPEG는 저장소 밖에 유지합니다. DB는 draft이며 사진 is_public도0으로 넣습니다. 등록 버전만1→2로 증가합니다.

## 실패·재실행

초기 업로드는 버킷이 비어 있어야 합니다. 일부 업로드 후 실패하면 남은 파일과 해시를 점검하기 전 임의로 전체 재실행하거나 삭제하지 않습니다. register는 기존 사진/연락처/계좌가 있으면 중단합니다. 실제 데이터 갱신은 별도 설계로 진행합니다.

이 도구는 D1/R2 사이의 분산 트랜잭션을 제공하지 않습니다. 파일을 먼저 검증해 미완성 목록 노출을 줄이고 draft와 is_public=0을 함께 유지합니다. 예외 중단 시 원격 상태를 다시 읽고 불완전 등록 여부를 확인해야 합니다.

## 검증 범위

업로드 전: 운영 draft/version1·photos/photo_files/contacts/accounts0·R2 객체0 확인. 로컬 check 모드에서 실제52개 해시·schema/SQL 검사를 통과했습니다.

원격 Worker를 배포하지 않으므로 실제 운영 미디어 API 응답 MIME/캐시/브라우저·모바일 사진 표시 검사는 후속 단계입니다. R2 객체의 JPEG 바이트와 D1 metadata 검증을 API 런타임 검사와 구분합니다.


## 최종 검증 결과 (2026-12-03)

- 운영 R2에 JPEG52개 총15,266,170바이트를 순차 업로드했습니다. 각 파일을 별도로 다운로드해 로컬 SHA-256·byteSize와 모두 일치함을 확인했습니다. 다운로드 파일과 대응 manifest/원본은 Git 밖, SQL/증명은 Git 제외된 .wrangler에 있습니다.
- D1 사진26·파일metadata52, id/alt/revision/순서·object_key/MIME/width/height/byte_size 전체를 로컬 manifest와 대조했습니다. 외래 키 문제0, 연락처/계좌0 유지입니다. 사진 is_public=0, main/draft/version2입니다.
- register의 D1 --file 명령은 성공했지만 Wrangler가 JSON 앞에 진행 메시지를 출력해 파싱이 실패했습니다. register를 반복하지 않고 verify 모드를 추가해 SELECT만으로 등록 결과를 검증했습니다. file-import JSON 파서는 진행 메시지와 JSON 배열을 분리하도록 수정했으며 전체 등록을 다시 실행하지 않았습니다.
- R2의 r2.dev 비활성·도메인없음 유지. 마지막 bucket info의 집계 수치는 아직 객체0·0B로 표시됐습니다. 집계 수치가 실제 파일 검증을 대체하지 않으며 이 단계의 등록 근거는 개별52개 업로드/다운로드 해시 비교입니다. 집계 갱신 시점은 확인하지 못했습니다.
- 기존 staging은 draft/version5 유지. Worker/Pages 배포·프런트 API 주소·정적 표지 변경 없음입니다.
- 실제 운영 API의 이미지 전송·모바일 갤러리·집계 반영은 아직 미검증입니다. DB/R2 등록 검증과 공개 화면 검증을 구분합니다. 기존 서버 코드가 바뀌지 않아 서버 테스트를 반복하지 않고 로컬 schema/실제 입력 검사와 원격 파일/DB 검증을 수행했습니다.

## 후속 단계

다음은 운영 Worker를 draft 상태로 배포하고 health·데이터/미디어 차단·CORS를 확인하는 단계입니다. 공개 URL 생성과 사진 공개는 다릅니다. 사진 is_public=1과 status=published 전환은 별도 공개 요청에서 진행합니다. 연락처/계좌 실제 값 입력은 사용자 관리 화면에서 별도로 진행합니다.


## 6-5 이후 도구 호환

운영 Worker를 배포해 workers_dev=true가 됐으므로 등록 도구는 이 값을 boolean으로 검사합니다. 이는 DB draft·is_public0 보호와 별개입니다. verify를 실제 실행해 기존26/52 데이터와 비공개 상태가 유지됨을 확인했습니다. [운영 배포 기록](production.md)을 참고합니다.
