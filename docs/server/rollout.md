# 구현 순서와 검증

0단계는 문서 설계입니다. 정적 표지·기본 안내 유지 결정으로 범위를 줄였으며, 이어지는 요청에서 1단계 로컬 Workers 기본 설정을 진행합니다. 각 단계는 별도 검증합니다.

| 단계 | 작업 | 완료 기준 | 상태 |
| --- | --- | --- | --- |
| 0 | 저장 위치·API·관리자 수정·키·비용 설계 | 요구사항·대안·공개 한계·계약·운영·검증 구분 | 문서 완료 |
| 1 | 로컬 Workers 기본 설정 | npm 기반 server 폴더, Wrangler 설치·로컬 실행, health 응답, 원격 배포 분리 | 완료 |
| 2 | 로컬 D1 모델·조회 API | migrations, 가짜 seed, status·is_public 필터, 조회 전용, 오류 계약 | 완료 |
| 3 | 로컬 R2·미디어 API | 가짜 사진, 공개 metadata 대조, variant·경로 제한, 캐시·오류·메서드 검증 | 예정 |
| 4 | React 데이터 연결 | API 어댑터, 기존 UI·모달·복사·전환 유지, 부분 실패·타임아웃·재시도 | 예정 |
| 5 | Cloudflare 리소스 준비 | 사용자 계정·구독 절차, Free/Standard·환경 분리·bindings·Secrets·사용량 확인 | 예정 |
| 6 | 실제 데이터와 사진 등록 | 공개 동의 정보와 선택 사진 약 20장, 메타데이터 제거·최적화·정렬, 기본 draft | 예정 |
| 7 | 요청받은 범위로 API·프런트 배포 | 실제 휴대폰·도메인·공개 상태·비용 지표 확인, 기존 준비 화면 유지 | 예정 |
| 8 | 별도 공개 요청 | published 전환 및 하객용 페이지 전환, 기존 미리보기 정리 범위 확인 | 예정 |

staging 검증에는 가짜 정보만 사용합니다. 실제 데이터의 공개 검증은 8단계의 공개 승인과 연계하며, 카드·약관·인증 입력은 사용자가 처리합니다. 원격 리소스 생성과 배포를 로컬 단계에 섞지 않습니다.

## 파일 구조 — 기본 파일만 생성, 나머지는 후속 계획

```text
server/
  package.json                 # npm, 서버 실행·검증·명시적 배포 명령
  wrangler.jsonc               # 개발 설정·환경별 binding 이름, 비밀값 제외
  src/index.js                 # 조회 요청 진입
  src/routes/                  # 후속 계획: contacts, accounts, photos, media
  src/repositories/            # D1 매개변수 쿼리
  migrations/                  # 테이블·제약·인덱스
  fixtures/                    # 가짜 데이터·가짜 이미지
  tests/                       # API 계약·공개 상태·오류·미디어 경계
src/
  services/                    # 프런트 API 클라이언트·변환
  hooks/                       # 연락처·계좌·갤러리의 독립적인 데이터 상태
```

기존 JavaScript와 npm을 유지합니다. Hono·ORM·인증 프레임워크는 우선 도입하지 않습니다. 서버를 시작할 때는 Workers 공식 개발 도구 Wrangler를 사용하되, 실제 도구·버전과 지원 Node 조건은 1단계에서 확인합니다.

## 구현 단계의 검증 기준

- health가 DB·사진·개인정보 없이 응답하고 GET 이외 메서드를 일관되게 처리.
- draft·closed 및 비공개 개별 항목이 JSON·미디어 어느 경로로도 반환되지 않음.
- 공개 응답에 비밀 키·R2 객체 경로·내부 필드가 없고 빈 목록·null 계약이 맞음.
- public 쓰기·파일 목록·임의 URL·경로 순회·미지원 variant 거부.
- DB·R2 장애·갤러리 타임아웃에도 정적 표지·기본 안내·인트로 전환 유지, 해당 영역만 재시도 가능.
- 키보드·동작 줄이기·기존 모달·갤러리·복사 동작 유지.
- CORS가 origin과 OPTIONS를 올바르게 처리하되 이를 인증으로 오해하지 않음.
- 데이터 수정·version 증가·사진 revision 교체가 프런트 재배포 없이 반영.
- published에서 closed로 바꾸면 JSON과 갤러리 이미지 새 요청이 중단되고 정적 표지·기본 안내는 유지됨. 기존 브라우저 캐시의 최대 5분 지연은 문서화.
- D1 쿼리의 인덱스·row read와 CPU 시간을 측정하고 이미지 일괄 선로딩·무제한 재시도 없음 확인.
- 실제 iOS·Android와 앱 내장 브라우저에서 사진 확대·전화·문자·선택한 지도 연결 확인.

## 이번 단계에서 확인한 것

기존 wedding.js·gallery.js·지도 컴포넌트와 설계문서를 읽어 이동 대상을 대응시켰습니다. 공식 요금·Secrets·D1 조회·R2 binding 문서를 확인했습니다. 로컬 문서 링크, API 예시 JSON과 문서 공백 검사를 수행합니다. 최종 결과는 roadmap.md에 남깁니다.

## 아직 검증하지 않은 것

원격 DB·버킷·Secret, 미디어 파일 API·프런트 연결, 실제 무료 사용량·결제 차단, 실제 지도 키·앱 실행, 실제 사진·개인정보 공개는 미진행입니다. 설계가 완료된 것과 구현이 완료된 것을 구분합니다.

## 1단계 검증 결과

- Wrangler 4.168.0을 server에만 설치하고 package-lock.json으로 고정했습니다. Node 내장 테스트 3개가 통과했습니다.
- Wrangler deploy --dry-run 번들 검증 통과. No bindings found와 dry-run 종료를 확인했으며 배포하지 않았습니다.
- workerd 로컬 실행과 실제 HTTP 검증: GET health 200, POST health 405 및 Allow: GET, 없는 경로·미구현 photos 404. JSON·no-store·nosniff도 확인했습니다.
- node_modules·.wrangler·.dev.vars·.env.local 제외 규칙을 확인했습니다. 프런트 코드·package.json·루트 lock은 변경하지 않았습니다.
- 로컬 문서 링크 26개·JSON 예시 3개·git diff --check가 통과했습니다. 프런트 파일 변경이 없어 프런트 빌드·브라우저 검증은 반복하지 않습니다.
- 다음 단계는 로컬 D1 모델과 가짜 데이터 조회 API입니다. 원격 리소스·실제 데이터·배포는 아직 진행하지 않습니다.

## 2단계 검증 결과

- 실제 migration과 seed SQL을 사용하는 Node SQLite 테스트 포함 총 12개 통과. 공개 상태, 필드·항목 필터, null·선행 0, 정렬·30장 상한·불완전 metadata 제외, 제약·seed 재실행, 쓰기 거부, DB 장애, CORS 검증.
- Wrangler 로컬 migration 0001 적용과 가짜 seed 입력, DB binding을 포함한 dry-run 통과.
- 실제 workerd + 로컬 D1 HTTP: draft 차단 → 잠시 published에서 세 경로 200·필터·형식 확인 → closed 차단 → draft 복구. health 200 유지. OPTIONS 204·비허용 origin 403·POST 405도 확인.
- 미디어 경로는 아직 404이며 R2 파일을 업로드하지 않음. 프런트 파일·원격 자원·실제 개인정보는 변경하지 않음.
- CPU·실제 무료 사용량·실기기 앱 전환은 미검증. 다음은 로컬 R2·미디어 파일 API 단계.

2단계 최종 문서 검사: 관련 로컬 링크·JSON 예시·git diff --check 통과. server package와 lock의 Node engines 조건 일치 확인. 프런트 코드 변경이 없어 프런트 빌드·브라우저 검증은 반복하지 않았습니다.
