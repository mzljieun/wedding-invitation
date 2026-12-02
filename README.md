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

[구조와 수정 위치](docs/architecture.md)를 참고하세요. 예식 정보는 `src/data/wedding.js`, 사진 목록은 `src/data/gallery.js`에서 관리합니다. 날짜를 바꿀 때는 표시 문구와 `src/assets/calendar/wedding.ics`도 함께 갱신합니다.

## 로컬 API 서버

표지·이름·일시·장소 등 기본 안내는 정적으로 유지합니다. 서버는 연락처·계좌·갤러리 분리를 위한 별도 폴더이며 현재 로컬 D1의 가짜 데이터 조회와 health를 구현했습니다.

```sh
npm --prefix server ci
npm --prefix server run db:migrate
npm --prefix server run db:seed
npm --prefix server run dev
```

[로컬 health](http://127.0.0.1:8787/api/v1/health) · [서버 실행 안내](server/README.md) · [서버 설계](docs/server/README.md)

프런트와 API는 별도 터미널에서 실행합니다. 로컬 API 설정은 Cloudflare 원격 리소스나 프런트 배포를 변경하지 않습니다.
