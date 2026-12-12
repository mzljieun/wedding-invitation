# 승훈 · 지은 모바일 청첩장

GitHub Pages에 공개할 모바일 청첩장입니다.

- [설계문서 목차](docs/design.md)
- [프로젝트 작업 규칙](AGENTS.md)

React + Vite로 만든 가든 시안의 모바일 청첩장입니다. 개발은 `develop`에서 진행하며, 기본 주소에는 준비 화면을 유지합니다. 커밋·배포는 요청할 때 진행합니다.

## 로컬 실행

Node.js 24와 npm을 사용할 수 있는 터미널에서 실행합니다.

```sh
npm ci
npm run dev
```

`npm ci`는 `package-lock.json`에 기록된 버전으로 설치합니다. `npm run dev`를 실행한 뒤 터미널에 표시되는 `/wedding-invitation/` 주소를 엽니다. `npm run build`는 배포 파일을 `dist/`에 만들고, `npm run preview`는 그 결과를 로컬에서 제공합니다.

개발 서버 주소 뒤에 `?preview=garden`을 붙이면 가든 청첩장을 볼 수 있습니다. 기존 `?preview=cover`도 같은 가든 화면으로 연결합니다. 일반 주소에는 준비 화면이 표시됩니다. 현재 일반 빌드에도 쿼리 미리보기가 포함됩니다. 이전 비교 배포 주소는 이번 리팩터링으로 변경하지 않았습니다.

## 프로젝트 구조

- `src/app`: 화면 선택과 지연 로딩
- `src/pages`: 준비 화면과 청첩장 페이지
- `src/components/wedding`: 영역별 JSX와 CSS
- `src/data`: 예식 정보·가족 연락처·예시 계좌·사진 목록
- `src/hooks`: 스크롤 등장 효과
- `src/styles`: 공통 스타일과 청첩장 테마
- `src/assets`: 이미지·공식 약도·일정 파일

[구조와 수정 위치](docs/architecture.md)를 참고하세요. 예식 정보는 `src/data/wedding.js`, 갤러리 목록은 설정한 API에서 받습니다. 이전 `src/data/gallery.js`는 현재 갤러리에서 사용하지 않습니다. 날짜를 바꿀 때는 표시 문구와 `src/assets/calendar/wedding.ics`도 함께 갱신합니다.

## 로컬 API 서버

표지·이름·일시·장소 등 기본 안내는 정적으로 유지합니다. 서버는 연락처·계좌·갤러리 분리를 위한 별도 폴더이며 현재 로컬 D1의 가짜 데이터·R2 이미지 조회와 health를 구현했습니다. 갤러리·연락처·계좌를 프런트에 연결했습니다. 연락처·계좌는 처음 열 때 조회합니다.

```sh
npm --prefix server ci
npm --prefix server run db:migrate
npm --prefix server run db:seed
npm --prefix server run media:seed
npm --prefix server run dev
```

[로컬 health](http://127.0.0.1:8787/api/v1/health) · [서버 실행 안내](server/README.md) · [서버 설계](docs/server/README.md)

프런트와 API는 별도 터미널에서 실행합니다. 로컬 API 설정은 Cloudflare 원격 리소스나 프런트 배포를 변경하지 않습니다.

Cloudflare 검증 API를 사용하는 로컬 화면은 `npm run dev:staging`으로 실행합니다. 공개 API 주소를 프로세스에만 지정하며 새 비밀 설정 파일을 만들지 않습니다. 기존 5173 서버가 실행 중이면 먼저 종료합니다. [원격 통합 확인](docs/server/cloudflare-staging.md)에 결과를 기록했습니다. 현재 원격 데이터는 draft이므로 준비 안내가 정상입니다.

프런트의 VITE_ 설정은 공개 가능한 값만 사용합니다. 빌드는 검토된 공개 설정 이름과 URL을 검사하며, Cloudflare 배포 토큰은 프런트에 넣지 않습니다. [인증값과 배포 규칙](docs/server/secrets.md)을 참고하세요.

프런트 API 공통 코드와 갤러리·연락처·계좌 연결을 완료했습니다. 서버 주소 미설정·draft에서는 갤러리 준비 안내가 정상입니다. [갤러리 실행·검증](docs/server/gallery-client.md)을 참고하세요. 설정·오류·단계별 범위는 [프런트 API 안내](docs/server/frontend-client.md)를 참고하세요. [연락처·계좌 연결](docs/server/details-client.md)에 현재 동작과 검증 한계를 기록했습니다. `npm test`로 공통 코드와 React 영역 검사를 실행합니다. jsdom은 개발용이며 배포 파일에는 포함하지 않습니다. 서버 테스트는 별도 `npm --prefix server test`입니다.


Pages 연결 검토용 빌드는 `npm run build:staging`, 로컬 결과 확인은 `npm run preview:staging`입니다. 결과는 Git에서 제외한 dist-staging에 생성하며 자동 배포하지 않습니다. 추가 CORS 출처는 검증 Worker에 반영하고 원격 응답을 확인했습니다. 데이터는 draft이며 Pages 자체 배포는 아직 하지 않았습니다. [검증 빌드 안내](docs/deployment.md)를 참고하세요.


기존 비교 시안까지 보존한 전체 배포 후보는 `npm run build:pages-staging`으로 생성하고 `npm run preview:pages-staging`으로 확인합니다. 결과는 dist-pages-staging이며 자동 배포되지 않습니다. 새 검증 경로와 기존 주소 보존 방식은 [배포 안내](docs/deployment.md)의 5-10단계에 기록했습니다.


2026-12-03: [가든 API 검증 화면](https://mzljieun.github.io/wedding-invitation/preview/garden-api/?preview=garden) 배포 완료. 기존 준비/비교 경로는 보존했고 API는 draft입니다. 이후 빌드는 갱신된 gh-pages 스냅샷 검토가 필요합니다. [배포 결과](docs/deployment.md)의 5-11단계를 참고하세요.


2026-12-04: 운영 API를 연결할 후보는 `npm run build:pages-production`으로 dist-pages-production에 생성합니다. 기존 staging 빌드/출력과 분리하며 아직 실제 Pages에 반영하지 않았습니다. [배포 안내](docs/deployment.md)의 6-8단계를 참고하세요.


2026-12-04: [검증 경로](https://mzljieun.github.io/wedding-invitation/preview/garden-api/?preview=garden&v=a891828)를 운영 API로 연결해 배포했습니다. 실제 데이터는 draft/개별비공개로 준비 안내를 유지합니다. 기존 준비/비교 경로는 그대로입니다. [배포 기록](docs/deployment.md)의 6-9단계를 참고하세요.


운영 공개 없이 실제 갤러리 사진을 검수하려면 [로컬 사진 검수 안내](docs/server/local-gallery-review.md)를 사용합니다. 전용명령 review:photos/dev:gallery-review는 컴퓨터의127.0.0.1에서만 실행하며 Pages/운영DB는 바꾸지 않습니다.
