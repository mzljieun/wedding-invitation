# 조회 API 계약

상태: health·contacts·accounts·photos·미디어를 로컬 구현하고 검증 Worker를 배포했습니다. [원격 health](https://wedding-invitation-api-staging.wedding-invitation-api.workers.dev/api/v1/health)는 200이며 데이터는 draft로 404입니다. 현재 로컬 화면은 npm run dev:staging으로 원격 검증 API를 사용하며, 검사 후 원격은 draft·버전 5로 복구했습니다.

## 경로

| 메서드·경로 | 용도 | 호출 시점 |
| --- | --- | --- |
| GET /api/v1/health | 서비스 생존 확인, 개인정보 없음 | 개발·운영 확인 |
| GET /api/v1/contacts | 공개 대상으로 지정한 연락처 | 연락하기를 처음 열 때 |
| GET /api/v1/accounts | 공개 계좌, 신랑·신부측 목록 | 마음 전하실 곳을 처음 열 때 |
| GET /api/v1/photos | 공개된 사진 목록·순서, 초기 약 20장 | 페이지 표시 후 비동기로 1회 |
| GET 또는 HEAD /api/v1/media/:photoId/:revision/:variant | 공개 사진의 허용된 크기만 전달 | 썸네일 진입·확대 클릭 |
| OPTIONS /api/v1/* | 필요한 CORS 사전 요청 | 브라우저 |

health는 GET만 허용하고 그 외는 405·Allow: GET입니다. 데이터 세 경로는 GET/OPTIONS를 지원하며 나머지는 405·Allow: GET, OPTIONS입니다. 미디어 파일 경로는 GET/HEAD/OPTIONS를 지원하며 나머지는 405·Allow: GET, HEAD, OPTIONS입니다. /api/v1/media처럼 파일 경로가 없는 주소와 그 외 없는 경로는 404 ROUTE_NOT_FOUND입니다.

건강 확인을 제외한 모든 데이터·미디어 요청은 publication_settings.status=published를 확인합니다. draft·closed이면 데이터 없이 404 INVITATION_UNAVAILABLE로 응답합니다. GET/HEAD/OPTIONS 외 요청은 405이며 public POST·PUT·PATCH·DELETE나 관리자 우회 경로를 만들지 않습니다. 조회 권한은 하객 인증을 의미하지 않습니다.

photos에는 전체 목록만 내려주고 이미지 20장 전체를 미리 다운로드하지 않습니다. 썸네일은 lazy loading, full은 확대할 때와 필요한 인접 사진만 요청합니다. 목록 응답 상한은 초기 30장으로 정하며 요청으로 임의 증가시킬 수 없게 합니다.

## 응답 규칙

JSON 성공 응답은 version과 data를 포함합니다. id와 role·side는 표시 문구와 별개의 안정적인 값입니다. 전화·좌표·미설정 링크는 빈 문자열 대신 null로 통일합니다. URL은 서버가 생성·검증하며 임의의 외부 URL을 대신 조회하는 기능은 없습니다.

아래는 가짜 데이터 예시입니다. 실제 데이터 등록은 설계·테스트와 분리합니다.

```json
{
  "version": 1,
  "data": {
    "families": [
      {
        "side": "bride",
        "members": [
          {"id": "bride", "role": "bride", "name": "예시 신부", "phone": null}
        ]
      }
    ]
  }
}
```

예식 기본 정보와 정적 표지를 위한 API는 제공하지 않습니다. 응답의 version은 서버 데이터 버전으로, 정적 안내 버전과 비교하지 않습니다.

계좌 응답은 groups 아래 side와 accounts를 둡니다. 항목은 id·holder·bank·number이며 목록이 없으면 빈 배열입니다. 사진 metadata는 아래와 같습니다.

```json
{
  "version": 1,
  "data": {
    "photos": [
      {
        "id": "gallery-01",
        "revision": "v1",
        "alt": "예시 웨딩 사진",
        "thumbnail": {"url": "/api/v1/media/gallery-01/v1/thumbnail", "width": 800, "height": 1200},
        "full": {"url": "/api/v1/media/gallery-01/v1/full", "width": 1200, "height": 1800}
      }
    ]
  }
}
```

이 계약의 URL은 API 호스트 기준 상대 경로입니다. GitHub Pages 호스트에 잘못 연결하지 않도록 프런트 API 어댑터에서 API base URL을 기준으로 해석합니다.

## 오류 규칙

| 상태 | code | 처리 |
| --- | --- | --- |
| 404 | INVITATION_UNAVAILABLE | 서버 정보 공개 전·종료 상태. 해당 영역에 준비 안내 |
| 404 | MEDIA_NOT_FOUND | 비공개·없는 사진·이전 revision·허용하지 않은 variant |
| 404 | ROUTE_NOT_FOUND | 없는 경로 또는 아직 구현하지 않은 경로 |
| 405 | METHOD_NOT_ALLOWED | 쓰기 메서드 거부, Allow 헤더 포함 |
| 403 | ORIGIN_NOT_ALLOWED | 명시한 브라우저 origin이 허용 목록에 없거나 유효하지 않은 preflight |
| 429 | TOO_MANY_REQUESTS | 요청 제한을 구현한 경우, Retry-After 포함 |
| 503 | SERVICE_UNAVAILABLE | DB·스토리지 장애, 내부 오류와 자격 증명 미노출 |

오류 형태는 {"error":{"code":"SERVICE_UNAVAILABLE","message":"잠시 후 다시 시도해 주세요."}}로 통일합니다. 예외 스택·SQL·DB row·계좌·비밀값을 응답하지 않습니다. 데이터가 부분적으로 비어 있는 정상 상태와 장애를 구분합니다.

## 미디어 접근

photoId·revision·variant를 D1의 공개 metadata와 대조한 뒤 지정된 object_key만 조회합니다. 클라이언트가 R2 객체 경로·파일 목록·외부 URL을 넘길 수 없게 합니다. 모든 query string과 미지원 variant를 404로 거부합니다. 임의 변환 파라미터와 원본 파일 다운로드는 제공하지 않습니다. thumbnail·full metadata가 모두 있어야 직접 파일 조회도 허용합니다. Content-Type, Content-Length, nosniff를 명시하고 MIME을 JPEG/WebP로 제한합니다. 실제 R2 크기가 D1 byte_size와 다르면 503입니다. R2 파일 누락은 404입니다. HEAD는 본문 없이 파일 정보를 응답합니다. ETag와 If-None-Match를 지원하며 매번 공개 상태를 먼저 확인한 뒤 일치하면 304를 반환합니다. 304에는 본문·Content-Length가 없습니다. Range는 전체 파일 200으로 응답하며 Accept-Ranges: none입니다.

JSON은 Cache-Control: no-store로 시작합니다. 이미지도 Worker/CDN 공유 캐시는 초기에는 사용하지 않고, 브라우저 캐시만 private, max-age=300으로 둡니다. 공개 중단 뒤 새 네트워크 요청은 차단되지만 이미 받은 사진이나 최대 5분의 브라우저 캐시는 회수할 수 없습니다. 200명 규모에서는 즉시 제어를 우선하고 캐시는 측정 뒤 확장합니다.

## 프런트 연결과 실패 처리

- 기본 표지·이름·일시·장소·초대 문구는 서버 요청 없이 즉시 렌더링합니다. 인트로는 기존 정적 표지 load/decode만 기다리며, 표지 오류 때도 기본 안내로 넘어갑니다.
- API base URL만 VITE_API_BASE_URL로 관리합니다. 이 URL은 비밀이 아닙니다.
- 한 API 어댑터에서 응답 검증·상대 URL 변환·8초 타임아웃·AbortController를 관리합니다. 날짜·기본 안내를 API로 변환하지 않습니다.
- 갤러리는 페이지 표시 후 목록을 1회 요청하고 실제 이미지는 필요할 때만 내려받습니다. 이 요청을 인트로 완료 조건에 넣지 않습니다.
- 연락처·계좌는 해당 영역을 처음 열 때 조회합니다. 자동 재시도는 초기에는 사용하지 않고 영역별 사용자 재시도 버튼을 제공합니다. 404 공개 전 상태와 503 장애를 구분합니다.
- 장애 안내는 해당 모달/영역 안에만 표시하며 기본 안내를 가리지 않습니다. 숨겨 둔 실제 static 연락처·계좌로 대체하지 않습니다.
- 사진 한 장의 실패가 다른 사진·전체 청첩장을 막지 않게 합니다. API 데이터는 세션 메모리에서만 유지하고 개인정보를 localStorage에 저장하지 않습니다.
- 서로 다른 응답의 version이 다르더라도 각 영역을 독립적으로 표시합니다. 같은 version을 맞추기 위한 전역 재조회·자동 반복은 하지 않습니다. 사용자가 재시도하면 해당 영역만 갱신합니다.

기본 준비 화면과 정적 표지·기본 안내는 서버 요청 없이 유지합니다. 현재 갤러리·연락처·계좌를 API에 연결했습니다. 연락처·계좌는 처음 열 때 조회하고 마운트 동안 성공 결과를 보관합니다. [연락처·계좌 연결](details-client.md)에 취소·재시도와 기존 기능 검증을 기록했습니다. [갤러리 연결](gallery-client.md)에 상태·실행·검증 한계를 기록했습니다.

4-1단계에서 src/services/api의 공통 조회·응답 검사·8초 제한·취소를 구현했습니다. 이후 갤러리가 공통 클라이언트를 호출하며 세부 설정과 ApiError 계약은 [프런트 API 안내](frontend-client.md)에 구분해 기록했습니다.

## 로컬 D1 단계의 구현 세부사항

데이터 응답은 publication_settings와 데이터 SELECT를 한 번의 D1 batch 트랜잭션에서 읽습니다. SQL에도 published·is_public 조건을 적용합니다. 공개 설정 행이 없으면 404, DB binding·테이블이 없거나 쿼리가 실패하면 내부 정보 없는 503입니다.

연락처·계좌는 groom, bride 순으로 두 그룹을 항상 반환하며 비어 있으면 배열이 비어 있습니다. 각 그룹은 sort_order, id 순입니다. 사진은 sort_order, id 순이고 thumbnail·full metadata가 모두 있어야 목록에 포함합니다. object_key 등 내부 필드는 SQL 선택 단계부터 제외합니다. limit·is_public 등 요청 query로 서버 제한을 변경할 수 없습니다.

CORS는 wrangler.jsonc의 ALLOWED_ORIGINS 정확 일치를 사용합니다. 허용 Origin에는 오류 응답에도 Access-Control-Allow-Origin과 Vary: Origin을 적용하고 Credentials는 사용하지 않습니다. 데이터 OPTIONS는 허용 Origin·요청 메서드 GET이면 204, 그 외 메서드는 405입니다. 데이터 요청 헤더는 Accept만 허용합니다. 미디어 OPTIONS는 GET/HEAD와 Accept·If-None-Match를 허용하고 성공 이미지 응답에서 ETag를 노출합니다. Origin 없는 직접 요청은 공개 상태 검사 뒤 조회할 수 있으며 인증을 의미하지 않습니다.


## 운영 endpoint 검증 (2026-12-03, 6-5)

운영 origin https://wedding-invitation-api-production.wedding-invitation-api.workers.dev 첫 배포 완료. health200, 데이터3종/등록 이미지52개 GET·HEAD 차단과 Pages CORS·OPTIONS·쓰기 거부를 확인했습니다. DB draft/version2·사진별 공개0 유지. 공개200 응답/모바일 운영 연결은 미검증이고 프런트는 기존 staging 주소를 유지합니다. 상세는 [운영 기록](production.md) 참조.
