# 로컬 Workers 기본 환경

이 문서는 1단계 기록입니다. 현재 구현은 [로컬 D1 단계](local-d1.md)까지 완료했습니다.

## 목표와 범위

정적 표지·기본 안내 설계를 c6a5324에 커밋한 후, 별도 server 폴더에 health만 구현합니다. DB·R2·계정 로그인·실제 정보·원격 리소스·프런트 연결·배포는 이번 단계에서 진행하지 않습니다.

## 도구와 결정

Wrangler는 Cloudflare 공식 CLI이며 workerd라는 Workers 런타임으로 코드를 로컬 실행합니다. npm과 JavaScript를 유지하고 Express·Hono·ORM은 추가하지 않습니다. 로컬 Node HTTP 서버만으로도 간단한 응답은 만들 수 있지만, 이후 D1·R2와 연결할 실제 실행 환경을 미리 검증하기 위해 Wrangler를 선택합니다.

Wrangler 4.168.0을 server의 개발 의존성으로 고정합니다. 확인한 engines 조건은 Node >=22.12.0이며 현재 Node 26.13.1·npm 11.20.0을 사용합니다. 프런트 package.json·package-lock.json은 변경하지 않습니다.

- [Wrangler 설치와 시스템 요구사항](https://developers.cloudflare.com/workers/wrangler/install-and-update/)
- [Workers CLI 시작](https://developers.cloudflare.com/workers/get-started/guide/)

## 파일 역할

| 파일 | 역할 |
| --- | --- |
| server/package.json·package-lock.json | 로컬 실행·테스트·번들 검증 및 의존성 고정 |
| server/wrangler.jsonc | 실행 진입점·호환 날짜, 공개 workers.dev/preview URL 비활성 설정 |
| server/src/index.js | health GET, 404·405 JSON·no-store·nosniff |
| server/tests/health.test.js | 응답 계약·지원 메서드·없는 경로 검사 |
| server/.gitignore | 실행 임시 파일·설치 폴더·비밀 파일 제외 |
| server/README.md | 개발자가 사용할 명령과 범위 |

이 단계에는 원격 계정 id, D1·R2 binding, 비밀 환경변수가 없습니다. 배포 npm script도 없습니다. 공개 URL 비활성 설정은 수동 배포 자체를 막는 권한 정책은 아니므로 원격 명령은 요청 전 실행하지 않습니다.

## 실행 순서

프로젝트 루트에서:

```sh
npm --prefix server ci
npm --prefix server test
npm --prefix server run check
npm --prefix server run dev
```

dev는 --local, 127.0.0.1, 8787을 명시합니다. 다른 터미널이나 브라우저에서 http://127.0.0.1:8787/api/v1/health를 확인합니다. 서버 종료는 Ctrl+C입니다. check의 내부 명령은 wrangler deploy --dry-run이며 로컬 번들 검증만 수행합니다. 프런트 실행은 기존 터미널의 npm run dev로 분리합니다.

## health 계약

GET 성공은 HTTP 200, JSON {"version":1,"data":{"status":"ok","service":"wedding-invitation-api"}}입니다. 프로세스 생존만 확인하며 DB·R2·지도 키까지 정상이라는 뜻은 아닙니다. 다른 메서드는 405·Allow: GET, 없는 경로·미구현 데이터 API는 404 ROUTE_NOT_FOUND입니다.

현재 프런트가 호출하는 API는 아니므로 CORS/OPTIONS는 아직 구현하지 않습니다. 실제 데이터 조회를 연결하는 단계에서 허용 origin과 사전 요청 처리를 추가합니다.

## 완료 기준과 검증 구분

1. Node 테스트로 Worker fetch의 JSON·헤더·상태 코드를 검증합니다.
2. Wrangler dry-run으로 설정과 번들이 유효한지 확인합니다.
3. 실제 workerd 로컬 서버에 HTTP 요청을 보내 GET 200·POST 405·없는 경로 404를 확인합니다. Node 테스트만으로 실제 런타임 실행까지 확인했다고 표시하지 않습니다.
4. .wrangler·node_modules·비밀 파일의 Git 제외와 프런트 파일 미변경을 확인합니다.

검증 결과: Node 테스트 3개, Wrangler dry-run, 실제 workerd HTTP GET 200·POST 405·없는 경로 404, JSON·no-store·nosniff 검사와 Git 제외 규칙 확인이 통과했습니다. Wrangler 기본 로그 기록에는 제한된 환경 밖의 파일 접근 허용이 필요했으며, 실제 배포·로그인은 실행하지 않았습니다. 세부 결과를 rollout.md와 작업 기록에 반영했습니다. 다음 단계는 실제 값 없이 로컬 D1 테이블·가짜 데이터·조회 API를 만드는 작업입니다.
