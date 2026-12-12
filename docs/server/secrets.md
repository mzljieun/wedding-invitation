# 인증값과 프런트 배포

## 결정과 범위

GitHub Pages의 React 코드는 공개 API 주소로 조회합니다. 하객용 API는 로그인 없는 읽기 전용이며 브라우저에 공유 비밀 토큰을 넣지 않습니다. 서버 배포·관리 권한과 하객 조회를 구분합니다.

현재 단계에서는 GitHub 자동 배포·새 API 토큰 발급·외부 SDK 키 등록을 하지 않습니다. 기존 Wrangler OAuth로 검증 Worker만 배포합니다. GitHub Pages 배포와 원격 데이터 공개 전환은 별도 단계입니다.

## 값별 저장 위치

| 값 | 위치·노출 범위 |
| --- | --- |
| VITE_API_BASE_URL | 공개 Worker origin. 프런트 빌드에 포함해도 되는 주소 |
| 네이버 지도 브라우저 Client ID | 공개 브라우저 식별자. 제공자의 등록 도메인 제한 적용 |
| Cloudflare 배포 인증 | 현재는 저장소 밖 Wrangler 사용자 설정. 프런트·서버 소스에 복사하지 않음 |
| 미래 CI의 CLOUDFLARE_API_TOKEN | GitHub Actions Secrets 등 배포 전용 secret. VITE_로 이름을 바꾸거나 프런트에 전달하지 않음 |
| D1 database_id·R2 bucket_name | 자원을 구분하는 설정값. 인증 권한을 부여하는 토큰이 아님 |
| DB·MEDIA binding | Cloudflare가 Worker에 연결하는 서버 자원 접근. 브라우저에 DB/R2 자격 증명을 전달하지 않음 |
| 미래 외부 서비스 서버 비밀키 | 필요한 경우 Workers Secrets. 키 대신 필요한 처리 결과만 응답 |

현재 프런트는 Accept 헤더만 사용하며 Authorization·Bearer·API 키를 보내는 경로가 없습니다. 주소를 알면 published 데이터에 접근할 수 있다는 기존 공개 한계는 유지됩니다. CORS와 API 주소는 인증 수단이 아닙니다.

## GitHub Pages와 Workers 배포 구분

프런트 빌드는 VITE_API_BASE_URL 같은 공개 설정만 사용합니다. GitHub Pages 업로드 권한과 Cloudflare Worker 배포 권한은 별개입니다. 현재는 수동 Wrangler 로그인으로 Worker를 배포하므로 프런트에 Cloudflare 배포 토큰이 필요하지 않습니다.

나중에 GitHub Actions로 Worker 자동 배포를 구성하면 배포 단계가 Secrets의 Cloudflare 토큰을 읽습니다. 토큰 값을 workflow 파일·.env.example·VITE_ 변수·JS 소스에 직접 적지 않습니다. 해당 CI는 이번에 만들지 않았습니다.

## 공개 설정 빌드 검사

config/public-client-env.js와 vite.config.js의 build 전용 플러그인이 실제 Vite가 해석한 공개 환경변수를 검사합니다. 별도 패키지는 추가하지 않았습니다.

package.json의 predeploy는 npm run build입니다. 향후 npm run deploy를 요청해 실행하면 공개 설정을 검사한 새 빌드를 만든 뒤 Pages 업로드 단계로 진행합니다. 이번에는 predeploy의 로컬 빌드만 검사하고 GitHub Pages 업로드는 실행하지 않았습니다.

- 현재 검토한 VITE_API_BASE_URL·VITE_NAVER_MAP_CLIENT_ID·예식장 위도/경도·내비 목적지 URL 여섯 이름만 허용합니다.
- 모르는 VITE_ 이름은 비어 있어도 빌드를 중단합니다. 새 공개 설정을 추가할 때는 공개 가능 여부를 확인한 뒤 목록을 수정합니다.
- API 주소는 HTTPS origin 또는 로컬 HTTP origin만 허용하고, 사용자/비밀번호·query·hash·경로를 거부합니다.
- 내비 URL은 HTTPS이며 사용자/비밀번호와 token/secret/api_key/authorization/signature 형태의 query를 거부합니다.
- 오류에는 변수 이름만 표시하고 값은 출력하지 않습니다.

VITE_ 변수는 GitHub Actions Secrets에서 가져오더라도 프런트에 쓰면 빌드 결과에 포함될 수 있습니다. Git에서 파일을 제외하는 것만으로 프런트 노출을 막지는 못합니다.

루트 .gitignore에 .env·.env.*·.dev.vars 계열을 제외하고 빈 예제만 허용했습니다. 서버에도 별도 제외 규칙이 있습니다. 이미 추적된 파일은 제외 규칙만으로 추적이 해제되지 않으므로 Git 대상과 빌드를 별도로 검사했습니다.

## 검증 결과 (2026-12-02)

- 공개 설정 검사 3개를 추가해 프런트 검사 총 26개 통과, 정상 빌드 통과.
- 테스트용 VITE_ADMIN_TOKEN을 넣어 실제 빌드가 실패하는 것을 확인했고 값이 오류 출력이나 기존 dist에 나타나지 않음을 확인했습니다. 실제 비밀 토큰을 넣어 검사하지 않았습니다.
- Git 대상과 dist에서 알려진 Cloudflare/OAuth/비밀키 리터럴 패턴 검출 0건. 프런트 JS에 Cloudflare 배포 토큰 참조 없음 확인.
- 루트·서버 비밀 설정 파일의 Git 제외 확인. Wrangler 인증값을 소스·빌드·문서에 복사하지 않았습니다.
- 알려진 패턴 검사·공개 설정 목록은 모든 임의 문자열이나 인코딩된 비밀값을 탐지하는 보장은 아닙니다. 비밀값을 프런트로 전달하는 경로를 만들지 않는 설계와 함께 사용합니다.

참고: [Vite 환경변수](https://vite.dev/guide/env-and-mode), [Workers Secrets](https://developers.cloudflare.com/workers/configuration/secrets/), [Cloudflare GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/).
