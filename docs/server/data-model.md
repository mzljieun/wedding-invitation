# 데이터 모델

상태: server/migrations/0001_initial.sql과 로컬 D1 가짜 데이터를 구현했습니다. 원격 DB·실제 정보·R2 사진 파일은 아직 없습니다.

## 데이터 배치

| 항목 | 계획 위치 | 비고 |
| --- | --- | --- |
| 가든 표지 사진·크롭·인트로 | 기존 프런트 파일 | GitHub Pages에서 제공, API와 무관 |
| 두 사람 이름·일시·장소·공유 주소·양가 소개·문구 | 기존 src/data/wedding.js 및 컴포넌트 | 기본 안내는 서버 장애에도 표시 |
| 공식 약도·ICS·지도 링크·좌표 | 우선 프런트 파일·환경 설정 유지 | 다운로드 일정과 표시 날짜 일치 검증 유지 |
| 연락하기 패널의 표시 이름·전화번호 | D1 contacts | 공개 항목만 조회 |
| 마음 전하실 곳 | D1 accounts | 계좌번호는 문자열 |
| 갤러리 사진 파일 약 20장 | 비공개 R2 | 원본은 로컬에 보관, 웹용 복사본만 업로드 |
| 갤러리 목록·설명·순서 | D1 photos / photo_files | 표지 항목 없음 |
| 서버 데이터의 공개 상태 | D1 publication_settings | 기본 안내·정적 표지의 공개 상태와 별개 |
| 브라우저용 지도 키 | 프런트 환경 설정 | 노출 가능, 제공자의 도메인·쿼터로 제한 |
| 서버용 비밀 키 | Workers Secrets | D1이나 API 응답에 넣지 않음 |

src/data/wedding.js 전체를 없애지 않습니다. 연락처·계좌만 API로 전환하고 정적 기본 정보는 유지합니다. src/data/gallery.js는 연결 단계에서 API 결과로 교체합니다. 실제 연락처·계좌를 seed SQL·문서·로그·테스트에 기록하지 않습니다.

## D1 테이블

단일 청첩장의 서버 데이터만 관리합니다. 예식 기본 정보 테이블이나 invitation API는 만들지 않습니다. 공통으로 id·updated_at을 두고, migration에 공개 값·역할·전화 문자·미디어 variant·크기·외래 키 제약과 조회 인덱스를 명시했습니다.

### publication_settings

| 필드 | 의미 |
| --- | --- |
| id | 단일 설정 main |
| status | draft / published / closed, 기본 draft |
| version | 서버 데이터 수정 시 증가하는 정수 |

이 상태는 연락처·계좌·갤러리 API의 공개 여부만 제어합니다. closed여도 정적 표지와 기본 안내는 유지됩니다. 상태만 제공하는 별도 bootstrap API도 만들지 않습니다. 준비 중 검토는 로컬 가짜 데이터로 하며, 실제 서버 데이터 공개는 별도 요청으로 전환합니다.

### contacts

id, side(groom/bride), role(groom/bride/father/mother), name, phone(nullable), is_public, sort_order를 둡니다. is_public 기본 false. phone은 +와 숫자로 정규화한 문자열이며 null은 전화·문자 버튼 비활성화로 처리합니다. (side, role)은 유일합니다.

초대 문구의 소개 이름과 연락처 패널의 표시 이름은 용도가 다른 데이터로 관리합니다. 수정할 때 정적 소개와 표시 이름의 일치를 관리자가 확인합니다. 정적 소개에서 연락처 API를 호출하지 않습니다.

### accounts

id, side, holder, bank_name, account_number, is_public, sort_order를 둡니다. 기본 공개 false. account_number는 하이픈·선행 0을 보존하는 문자열입니다. 복사 시 공백·하이픈만 제거합니다. 실제 공개 응답에는 예시 계좌를 섞지 않습니다.

### photos

id, alt, sort_order, is_public, revision을 둡니다. 약 20장의 갤러리만 저장하며 cover 역할은 없습니다. 공개·정렬 조회에 (is_public, sort_order) 인덱스를 사용합니다.

### photo_files

photo_id, variant(thumbnail/full), object_key, content_type, width, height, byte_size를 둡니다. (photo_id, variant)는 기본 키이며 객체 키도 중복되지 않게 합니다. API에는 object_key 대신 Workers의 미디어 URL을 반환합니다.

## R2 파일 준비

R2 Standard를 사용하고 r2.dev·직접 공개 도메인은 활성화하지 않습니다. Workers binding으로만 파일을 읽습니다. 하객에게 업로드·객체 목록 API를 제공하지 않습니다.

```text
media/
  gallery-01/v1/thumbnail.webp
  gallery-01/v1/full.webp
  gallery-02/v1/thumbnail.webp
  gallery-02/v1/full.webp
```

JPEG 또는 WebP 웹용 파일을 사전 최적화하고 EXIF/GPS를 제거합니다. 런타임 이미지 변환 서비스는 사용하지 않습니다. 초기 목표는 썸네일 약 50KB, 확대용 최대 약 1MB이며 품질을 보며 조정합니다. 실제 크기·비율을 metadata에 기록합니다. 표지의 기존 정적 파일과 3:4 CSS 크롭은 유지합니다.

사진 교체는 새 revision 업로드 → 열림·크기 확인 → D1 metadata·version 갱신 → 이전 파일 정리 순서입니다. 계좌·연락처 수정과 version 증가는 같은 DB 트랜잭션에서 처리합니다.

## 아직 등록하지 않은 정보

실제 연락처·계좌, 갤러리 20장과 순서는 해당 단계에서 확인합니다. 이번 단계에 실제 번호·사진 업로드·비밀 키는 필요하지 않습니다.

## 로컬 fixture

fixtures/seed.sql은 공개 가능한 예시 연락처 2개와 비공개 가족 1개, 송금 금지 예시 계좌 1개와 비공개 계좌 1개, 완전한 예시 사진 metadata 2개·비공개 사진 1개·확대본 없는 사진 1개를 넣습니다. 모든 전화는 null입니다. db:seed만 실행하면 실제 파일은 없으며 incomplete 사진도 목록에서 제외되는지 확인하기 위한 데이터입니다. INSERT OR IGNORE로 재실행 시 기존 행·공개 상태를 덮어쓰지 않습니다. migration 초기 상태는 draft입니다.

후속 로컬 R2 단계의 media:seed는 fixtures/media/manifest.json에 맞춰 공개 예시 2장의 파일 metadata만 실제 가짜 JPEG 정보로 갱신합니다. 공개 상태·version은 유지합니다. 실제 등록 흐름과 구분하며 [로컬 R2 안내](local-r2.md)에 실행 순서를 기록했습니다.
