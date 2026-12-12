# 프로젝트 구조

## 서버 확장 계획

현재 React 폴더 구조는 유지합니다. [서버 설계](server/README.md)에 별도 server 폴더, D1·R2, 프런트 API 어댑터 도입 순서를 정리했습니다. 별도 server 폴더에 Wrangler·로컬 D1·R2와 조회 API를 구현했습니다. 갤러리·연락처·계좌를 API에 연결했습니다. 연락처·계좌는 처음 열 때 조회합니다. 표지·기본 안내는 계속 정적입니다. 실행·검증은 [로컬 R2 안내](server/local-r2.md)를 참고합니다.

## 목표와 범위

가든 시안 한 가지를 유지하면서 화면 코드, 변경할 데이터, 공통 동작과 자산의 위치를 쉽게 찾을 수 있도록 정리합니다. 화면 디자인과 기존 기능을 유지하는 리팩터링입니다. 라이브러리 추가, 화면 재설계, 배포와 외부 서비스 설정은 제외합니다.

## 폴더 트리

```text
src/
├── main.jsx                   # React 실행과 전역 CSS
├── app/
│   ├── App.jsx                # 쿼리 판별
│   ├── WeddingExperience.jsx  # 표지와 로딩 덮개 조합
│   └── experience.css         # 페이지 페이드
├── pages/
│   ├── ComingSoonPage.jsx
│   ├── coming-soon.css
│   └── WeddingPage.jsx        # 영역 순서 조합, 스크롤 훅 연결
├── components/wedding/
│   ├── loading/               # WeddingLoading + loading.css
│   ├── cover/                 # Cover.jsx + cover.css
│   ├── invitation/            # Invitation, ContactsDialog + CSS
│   ├── schedule/              # WeddingSchedule + CSS
│   ├── gallery/               # WeddingGallery·GalleryImage + CSS
│   ├── location/              # WeddingLocation, VenueNaverMap + CSS
│   ├── gifts/                 # WeddingGifts + CSS
│   └── footer/                # WeddingFooter + CSS
├── data/
│   ├── wedding.js             # 예식·초대 문구의 정적 양가 소개
│   └── gallery.js             # 이전 정적 사진 목록, 현재 미사용
├── services/api/
│   ├── client.js              # GET·주소·8초 제한·취소·오류
│   ├── contracts.js           # 응답 검사·공개 필드·사진 주소
│   └── invitation-api.js      # 세 조회 함수, 갤러리 연결 완료
├── hooks/
│   ├── useScrollReveal.js
│   ├── useIntroTransition.js
│   ├── useGalleryPhotos.js     # API 목록·상태·취소·재시도
│   └── useDeferredApiData.js   # 연락처·계좌의 지연 조회·메모리 보관
├── styles/
│   ├── global.css             # 리셋, body 기본값
│   └── wedding.css            # 청첩장 테마와 모션
└── assets/
    ├── images/                # 가든 표지와 갤러리
    ├── maps/                  # 예식장 제공 공식 약도
    └── calendar/              # wedding.ics
```

## 책임과 의존 방향

main → App → pages → 영역 컴포넌트 순서로 조립합니다. 컴포넌트는 data를 읽고, data는 컴포넌트를 import하지 않습니다. 화면 순서는 WeddingPage가 결정하며, 각 영역의 상태와 모달은 해당 영역 내부에 둡니다. ContactsDialog를 다른 화면에서 데이터 저장소처럼 import하던 의존을 제거했습니다.

services/api는 React와 무관한 통신·응답 검사 계층입니다. 갤러리는 useGalleryPhotos를 통해 공통 코드를 호출합니다. 연락처·계좌는 useDeferredApiData로 열림 조건에 따라 조회하고 독립 상태를 유지합니다. 표지·예식 기본 안내는 정적으로 유지합니다. 설정과 오류 계약은 [프런트 API 안내](server/frontend-client.md)를 참고합니다.

여러 페이지에 쓸 근거가 없는 모달·아이콘·작은 함수를 억지로 공통화하지 않습니다. CSS Modules, TypeScript, 라우터와 상태관리 도구도 이번에 도입하지 않습니다. CSS는 기존 클래스 이름을 유지해 이동으로 생길 시각적 변경을 줄입니다.

## 가든 선택 후 정리

- Cover는 가든 사진만 import합니다. pearl 여부를 판단하던 JSX·CSS 분기를 제거했습니다.
- pearl·retro 표지와 미사용 venue-overview.svg는 현재 소스에서 제거했습니다. 이전 시안은 design/pearl-blue 및 기존 커밋에 보존되어 있습니다.
- 기본 주소는 준비 화면입니다. `?preview=garden`과 기존 별칭 `?preview=cover` 모두 가든 청첩장을 표시합니다.
- root의 style.css를 제거하고 공통 기본값은 global.css, 준비 화면 스타일은 coming-soon.css로 옮겼습니다. 준비 화면의 h1·footer는 해당 페이지 안으로 선택자 범위를 제한했습니다. 청첩장 푸터의 기존 글꼴 크기와 자간은 컴포넌트 CSS에 명시했습니다.

## 어디를 수정할까요?

| 변경할 내용 | 위치 |
| --- | --- |
| 이름·예식·공유 주소·초대 문구의 양가 소개 | src/data/wedding.js |
| 연락처·계좌 목록 | D1 contacts/accounts, [연결 안내](server/details-client.md) |
| 갤러리 순서·설명·파일 | D1 photos/photo_files와 R2, [로컬 실행](server/gallery-client.md) |
| 날짜 변경 시 일정 파일 | src/assets/calendar/wedding.ics |
| 표지 문구·구도 | components/wedding/cover |
| 화면 영역 순서 | pages/WeddingPage.jsx |
| 등장 시점 | hooks/useScrollReveal.js |
| 등장 속도·테마 | styles/wedding.css |
| 준비 화면과 미리보기 진입 | app/App.jsx |

날짜의 원본 값과 화면 표시 문구는 wedding.js에서 함께 관리합니다. 캘린더는 원본 날짜에서 계산하지만, 다운로드용 ICS는 별도 정적 파일이므로 날짜를 바꿀 때 함께 수정해야 합니다. 연락처·계좌는 API에서 받으며 현재 로컬에는 가짜 정보만 있습니다. 정적 예시 계좌 export는 제거했습니다.

## 작업 순서와 완료 기준

선행 작업을 eb88765로 커밋한 뒤, 파일 이동·import 갱신 → 단일 표지 정리 → 데이터 추출 → 스타일 분리 → 기능 검증 순서로 진행했습니다. 다음을 완료 기준으로 삼습니다.

- 깨진 import 없이 프로덕션 빌드가 성공합니다.
- 기본 준비 화면과 두 로컬 쿼리 주소의 동작을 유지합니다.
- 사진·달력·연락처·약도·계좌 펼침·공유창·모션이 동작합니다.
- 이전 시안의 표지 자산이 빌드에 포함되지 않습니다.

## 검증 결과와 제한

브라우저에서 가든 표지, 연락처 모달, 갤러리 확대·다음 사진·닫기, 약도 모달, 공유창 열기·닫기, 예시 계좌 펼침과 준비 화면을 확인했습니다. 로드된 이미지 누락이 없고, 각 본문의 모션 시간이 0.9초임을 확인했습니다. 검사 중 발견한 훅의 남은 enabled 참조는 제거했습니다.

최종 npm run build와 git diff --check가 통과했습니다. 모든 상대 import의 대상 파일이 존재하고, 예식 날짜·UTC 시각·ICS 일정·가족 데이터 참조·예시 계좌 표시가 일치하는 것을 검사했습니다. 빌드 결과에 가든 표지만 포함되고 pearl·retro 표지는 제외됨을 확인했습니다. 실제 휴대폰 스와이프, 전화·문자·지도 앱 전환, 실제 공유 전송은 이번 검증에서 실행하지 않습니다. 리팩터링은 미커밋 상태로 검토할 수 있게 남기며 공개 배포는 하지 않습니다.

## 페이지 로딩 인트로

App은 미리보기일 때 WeddingExperience를 표시합니다. 이 컴포넌트는 실제 WeddingPage를 지연 로딩하고, 그 위에 WeddingLoading을 별도 덮개로 표시합니다. 전환 상태는 useIntroTransition이 관리하며, Cover의 표지 load·decode 준비 콜백으로 시작합니다. 모듈 반환을 강제로 늦추던 loadWeddingPage.js는 제거했습니다. 구체적인 상태와 시간은 [인트로 설계](intro.md)를 참고합니다.

선행 구조 리팩터링과 이전 로딩 시간 조정은 20e0bc6에 저장되었습니다. 이후 크로스페이드 변경은 별도로 검토할 수 있게 미커밋으로 남깁니다.

## 공개 설정과 빌드 경계

config/public-client-env.js는 검토한 공개 VITE_ 이름·URL만 허용하고 vite.config.js가 build 시점에 검사합니다. package.json의 predeploy는 새 빌드를 수행합니다. .env·.dev.vars 계열은 Git에서 제외하며 실제 배포 인증은 저장소 밖 Wrangler 로그인 또는 후속 CI Secrets에서 처리합니다. [인증값 관리](server/secrets.md)에 역할과 한계를 기록했습니다.
