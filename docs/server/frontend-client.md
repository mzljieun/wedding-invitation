# 프런트 API 공통 코드

## 현재 단계와 범위

이 문서는 4-1단계 공통 코드의 설계·검증 기록입니다. 후속 4-2단계에서 [갤러리](gallery-client.md)를 연결했고 4-3단계에서 [연락처·계좌](details-client.md)도 연결했습니다. 4-1단계에서는 표지·예식 안내·준비 화면·정적 갤러리와 기존 모달을 유지했습니다. 새 패키지·실제 정보·키·원격 설정·커밋·배포는 이번 범위가 아닙니다.

전체 순서는 공통 통신 → 갤러리 연결 → 연락처·계좌 연결입니다. 갤러리 상태·재시도는 4-2단계, 연락처·계좌는 4-3단계에서 구현했습니다.

## 파일 책임

| 파일 | 역할 |
| --- | --- |
| src/services/api/client.js | GET 요청·8초 제한·AbortController·오류 구분·정리 |
| src/services/api/contracts.js | version·그룹·항목·사진 URL 검사와 공개 필드 추출 |
| src/services/api/invitation-api.js | getContacts·getAccounts·getPhotos 제공 |
| .env.example | 공개 API 주소의 설정 예시 |
| tests/api/invitation-api.test.js | 실제 서버 응답 계약·오류·시간·취소 검사 |

추가 통신 패키지 대신 기본 fetch를 사용합니다. 공통 코드는 React와 독립적이며, 갤러리 뷰 변환·상태는 별도 useGalleryPhotos에서 처리합니다. 세 함수는 기존 서버 계약인 { version, data }를 유지합니다. 사진 URL만 API 호스트 기준 절대 주소로 변환하며 입력 응답을 변경하지 않습니다.

## 서버 주소 설정

설정 이름은 VITE_API_BASE_URL입니다. **API 서버의 origin만** 입력합니다. /api/v1이나 GitHub Pages의 /wedding-invitation/을 붙이지 않습니다.

```dotenv
VITE_API_BASE_URL=http://127.0.0.1:8787
```

향후 로컬 연결 시 프로젝트 루트의 .env.local에 위 값을 설정하고 Vite를 다시 시작합니다. .env.local은 Git에서 제외합니다. .env.example에는 빈 값과 설명만 두었습니다. 이번 단계에는 개인 환경 파일을 생성하거나 수정하지 않았습니다.

원격 서버는 HTTPS, 로컬은 localhost·127.0.0.1·[::1]의 HTTP도 허용합니다. 사용자 정보·비밀번호·경로·query·hash가 있는 주소는 거부합니다. 미설정 상태에서 모듈을 import해도 오류나 요청이 발생하지 않고, 조회 함수를 호출할 때 NOT_CONFIGURED를 반환합니다. GitHub Pages 주소로 자동 대체하지 않습니다.

VITE_ 값은 빌드 결과에서 브라우저에 공개됩니다. 서버 주소는 비밀이 아니며 DB·R2 접근 키·Cloudflare 토큰은 여기에 넣지 않습니다. 원격 주소를 설정하는 배포 절차는 후속 단계입니다.

## 요청과 취소

화면 연결 단계에서 다음과 같이 호출합니다. 갤러리 전용 훅은 getPhotos를 사용하고 연락처·계좌 지연 조회 훅은 getContacts/getAccounts를 호출합니다.

```js
import { invitationApi } from '../../services/api/invitation-api.js';

const controller = new AbortController();
const result = await invitationApi.getPhotos({ signal: controller.signal });
// 해당 화면의 정리 시 controller.abort() 호출
```

GET만 제공하며 Accept: application/json, credentials: omit, cache: no-store, redirect: error를 지정합니다. 자동 재시도·인증·쿠키·localStorage·사진 선로딩은 추가하지 않습니다. 모듈을 가져오는 것만으로 통신하지 않으며 표지 로딩 조건에도 연결하지 않았습니다.

요청 시작부터 JSON 본문 수신까지 8초를 제한합니다. 완료·오류·취소 시 타이머와 외부 signal의 리스너를 정리합니다. 외부 취소는 ABORTED이며 UI 연결 때 안내 없이 무시할 수 있습니다. timeout은 TIMEOUT으로 별도 구분합니다. 이미지 파일 자체의 다운로드 실패·시간 관리는 갤러리의 GalleryImage가 담당합니다.

## 응답 검사

- 양수 정수 version과 영역별 배열을 확인합니다. 연락처·계좌는 서로 다른 groom·bride 두 그룹과 고유 id를 요구하고 빈 목록을 허용합니다.
- 연락처 이름·역할·전화 형식을 확인하고 null을 보존합니다. 계좌는 문자열로 받아 선행 0·하이픈을 유지합니다. 알 수 없는 필드는 반환값에서 제외합니다.
- 사진은 최대 30장, id·revision 형식, alt·양수 가로세로와 thumbnail/full을 확인합니다.
- 사진 URL은 해당 id·revision의 정확한 /api/v1/media/.../thumbnail 또는 full 상대 경로만 허용합니다. 외부 주소·query·임의 경로는 거부하고 지정한 API 호스트로만 변환합니다.
- 응답 형식이 틀리면 해당 요청 전체를 INVALID_RESPONSE로 거부합니다. 임의로 일부 행을 누락시켜 정상인 것처럼 보이지 않게 합니다. 다른 영역이나 정적 안내에는 영향을 주지 않도록 UI를 후속 연결합니다.

## 오류 계약

ApiError의 code와 status만 UI가 판단에 사용합니다. 서버 본문·native 오류 문구·개인정보는 오류 메시지에 복사하거나 기록하지 않습니다. 아래 문구는 UI 연결 시의 처리 방향이며 이번에 화면을 추가한 것은 아닙니다.

| code | 의미·후속 UI 처리 |
| --- | --- |
| NOT_CONFIGURED | 서버 주소 미설정, 해당 영역 준비 안내 |
| INVALID_CONFIG | 주소 형식 오류, 개발 설정 확인 |
| INVITATION_UNAVAILABLE | 404이면서 서버 code도 일치, 공개 전·종료 안내 |
| HTTP_ERROR | 그 외 HTTP 실패, status로 403·429·503 등을 구분 |
| INVALID_RESPONSE | JSON·응답 계약 불일치 |
| NETWORK_ERROR | 네트워크·CORS·리다이렉트 차단 등 fetch 실패. 브라우저에서 상세 원인을 항상 구분할 수는 없음 |
| TIMEOUT | 8초 제한 초과 |
| ABORTED | 화면 종료 등 호출자 취소, 오류 안내 생략 예정 |

## 완료 기준과 검증 결과

서버 응답 계약을 읽고 상대 이미지 URL을 정확한 호스트로 바꾸며, 오류·8초 제한·취소를 구분하고 정적 화면에 요청을 추가하지 않는 것이 이번 완료 기준입니다. npm test 8개·npm run build·git diff --check가 통과했습니다. 실제 서버 응답을 가짜 SQLite와 직접 호출해 세 계약을 확인했고, 가상 시간으로 7999ms 유지·8000ms 중단·본문 수신 중 timeout과 정리 동작을 확인했습니다.

브라우저 CORS·실제 네트워크·React 상태·영역별 오류 UI·실기기는 이후 연결 단계에서 확인합니다. Node의 서버 응답 직접 호출은 실제 HTTP 통신 검사와 구분합니다.

참고: [Vite 환경 설정](https://vite.dev/guide/env-and-mode), [fetch 사용](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch), [AbortController](https://developer.mozilla.org/en-US/docs/Web/API/AbortController/abort).
