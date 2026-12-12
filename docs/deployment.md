# 미리보기와 배포

## 서버 분리 계획

2026-11-25에 GitHub Pages 프런트 + Workers Free API + D1 + 비공개 R2 Standard 구성을 설계했습니다. [서버 설계](server/README.md)는 계획이며 이번 단계에서 배포나 원격 리소스를 변경하지 않았습니다. 정적 표지·기본 안내는 유지하고, 연락처·계좌·갤러리 API는 draft에서 실제 정보를 반환하지 않으며, published 전환은 별도 공개 요청 때 진행합니다. 로컬은 가짜 데이터로 검토합니다.

기존 쿼리·비교 미리보기 URL은 접근 제어가 아닙니다. 과거에 배포한 정적 사진은 새 API의 draft 설정으로 숨겨지지 않습니다. 실제 서버 배포와 프런트 전환 전에 기존 배포물의 유지·정리 범위를 따로 확인합니다.

## 현재 개발 상태 (2026-11-25)

- 공개용 기본 주소: https://mzljieun.github.io/wedding-invitation/
- develop은 가든 단일 시안으로 개발하며 기본 화면은 준비 페이지입니다.
- 로컬에서는 `?preview=garden` 또는 기존 별칭 `?preview=cover`로 청첩장을 확인합니다. 일반 빌드에도 이 쿼리 미리보기가 포함됩니다.
- 과거 비교 배포 구성은 design/pearl-blue에 보존되어 있습니다. 이번 리팩터링은 기존 공개 경로와 Pages 설정을 변경하지 않았습니다.
- develop의 `npm run deploy`는 predeploy의 공개 환경변수 검사·새 빌드를 거쳐 dist를 gh-pages에 올립니다. 요청 없이 실행하지 않습니다. 다음 배포 전에는 기존 비교 주소를 유지할지와 배포 구성을 함께 확인합니다.

## 권장 방식: 공개 주소와 테스트 주소 분리

React 프로젝트 안에 준비 화면과 청첩장 화면을 별도 컴포넌트로 둡니다. 배포마다 공개할 화면을 명시합니다. 구체적인 빌드 설정은 배포 단계에서 결정합니다.

| 용도 | 화면 | 주소 |
| --- | --- | --- |
| 하객용 | 공개 전 준비 화면, 공개일 이후 청첩장 | 기존 GitHub Pages 주소 |
| 작업 중 확인 | 개발 중인 청첩장 | 로컬, 필요하면 별도 테스트 URL |

별도 테스트 배포는 하객용 화면을 바꾸지 않고 휴대폰에서 확인할 수 있습니다. 실제 사진이나 연락처가 포함되면 접근 제한이 있는 미리보기를 우선합니다. URL을 알기 어렵게 만드는 것만으로는 비공개가 되지 않습니다.

## 대안: 같은 주소에 잠깐 테스트 배포

사용자가 원할 때 테스트 버전을 배포하고, 확인이 끝나면 검증된 준비 버전을 다시 배포합니다. 테스트 중에는 하객도 청첩장을 볼 수 있고, 다시 배포해도 이미 열어 둔 탭이나 공유 미리보기가 즉시 바뀌지는 않을 수 있습니다. 같은 주소로 테스트해야 한다면 임시 데이터로 먼저 확인합니다.

현재는 Vite로 빌드한 정적 결과물을 사용합니다. 구조 리팩터링 단계에서는 배포와 Pages 설정을 변경하지 않습니다.


## 검증 API 연결용 빌드 준비 (2026-12-03)

현재 검증 Worker는 배포되어 있고, Pages 허용 출처는 저장소 설정에만 추가했습니다. 이번에 외부 배포·Pages 설정은 변경하지 않았습니다.

```sh
npm run build:staging
npm run preview:staging
```

첫 명령은 공개 검증 API 주소를 빌드 프로세스에 지정해 `dist-staging/`을 만듭니다. 두 번째는 그 결과를 `http://127.0.0.1:4173/wedding-invitation/?preview=garden`에서 제공합니다. 생성물은 Git에서 제외합니다. 비밀 토큰·새 환경 파일은 사용하지 않습니다. 기존 `npm run build`/`npm run deploy`는 이 폴더를 사용하지 않습니다. 검증 빌드 명령만으로 배포되지 않습니다.

`server/wrangler.staging.jsonc`의 허용 출처는 기존 로컬 5173 두 주소와 빌드 미리보기 `http://127.0.0.1:4173`, Pages `https://mzljieun.github.io`입니다. **Worker 재배포 전까지 추가 출처는 원격에서 허용되지 않습니다.** 원격 draft에서는 설정 적용 후에도 데이터가 404인 것이 정상입니다.

CORS origin에는 경로가 들어가지 않으므로 `/wedding-invitation/`로 제한할 수 없고 같은 origin의 다른 프로젝트에도 적용됩니다. CORS는 하객 인증이나 비공개 보장이 아닙니다. [MDN CORS 안내](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)를 참고합니다.

서버 23개 테스트와 검증 빌드·출력 검사를 통과했습니다. 실제 Pages 통신·휴대폰 확인은 미검증입니다. 다음은 검증 Worker 설정 재배포·원격 CORS 확인이며, Pages 배포는 별도 단계입니다. 기존 비교 배포 경로의 보존 범위도 Pages 배포 전에 확인합니다.


## 검증 Worker 설정 반영 완료 (2026-12-03, 5-9단계)

위 5-8단계의 원격 미반영 상태는 해소됐습니다. 검증 Worker 재배포와 원격 HTTPS 검사로 Pages origin·로컬 4173/5173 허용을 확인했습니다. 데이터는 draft·버전 5를 유지합니다. 자세한 배포 버전·검사 결과는 [검증 환경 기록](server/cloudflare-staging.md)의 5-9단계를 참고합니다.

GitHub Pages 자체는 배포하지 않았으므로 실제 Pages 브라우저 연결은 아직 미검증입니다. 다음은 기존 비교 경로 보존 범위를 확인하고 Pages 검증 배포 구성을 준비하는 단계입니다.


## 기존 비교 시안을 보존하는 Pages 검증 빌드 (5-10단계, 2026-12-03)

```sh
npm run build:pages-staging
npm run preview:pages-staging
```

새 패키지 없이 Node·Git·tar와 기존 Vite를 사용합니다. 빌드는 검토한 gh-pages 스냅샷(a4e5a6b2ee30e21558ea1bfc371977378daea192)을 임시 폴더에 풀고 최신 가든만 별도 base로 빌드한 뒤 dist-pages-staging에 조립합니다. 기존 배포 파일 39개의 Git blob 해시가 모두 동일해야 성공합니다. 로컬 origin/gh-pages가 스냅샷과 다르면 중단합니다. 빌드 자체는 네트워크 조회나 배포를 하지 않습니다.

| 경로 (/wedding-invitation 기준) | 구성 |
| --- | --- |
| / | 기존 준비 화면 그대로 |
| /preview/retro/ | 기존 retro 그대로 |
| /preview/pearl/ | 기존 pearl 그대로 |
| /preview/garden/ | 기존 garden 그대로 |
| /preview/garden-api/?preview=garden | 최신 가든 + 검증 Worker API |

로컬 결과는 `http://127.0.0.1:4173/wedding-invitation/preview/garden-api/?preview=garden`에서 확인합니다. 4173 서버가 이미 실행 중이면 먼저 종료한 뒤 preview:pages-staging을 실행합니다. 쿼리가 없으면 새 경로에서도 준비 화면이 표시됩니다. 새 화면에는 noindex를 추가했지만 비공개 접근 제어는 아닙니다. API 데이터는 draft로 준비 안내가 정상이며 정적 표지는 빌드에 포함됩니다. 과거 시안의 정적 사진/정보는 원본 그대로 보존합니다.

**이번 단계에서 배포하지 않았습니다.** 기존 npm run deploy는 dist만 올리므로 이 조립 결과를 배포하는 명령으로 사용하지 않습니다. 이후 배포 시 원격 gh-pages SHA를 다시 읽어 위 스냅샷과 일치하는지 확인해야 합니다. 다르면 빌드를 폐기하고 보존 구성을 재검토합니다. 배포 대상은 dist-pages-staging이며 기본 준비 화면·기존 비교 경로를 함께 포함합니다.

빌드와 39개 기존 파일 동일성, 5개 HTML의 자산 경로, 새 원격 API URL 포함·로컬 API URL 미포함, noindex, Git 제외 검사를 통과했습니다. 실제 Pages/모바일 확인은 아직 미검증입니다.


## Pages 검증 배포 완료 (5-11단계, 2026-12-03)

[최신 가든 API 검증 화면](https://mzljieun.github.io/wedding-invitation/preview/garden-api/?preview=garden)을 배포했습니다. API는 draft이므로 갤러리·연락처·계좌의 준비 안내가 정상입니다. 표지·예식 기본 정보는 정적 화면으로 제공합니다.

기본 준비 화면과 preview/retro, preview/pearl, preview/garden은 그대로 보존했습니다. gh-pages 커밋은 `4858f9216af6e110a2e26c7a4fedf56b96f545a6`이며 새 경로 파일 8개 추가만 있습니다. develop/main 소스는 커밋·push하지 않았습니다. Worker 재배포·DB 공개 전환도 하지 않았습니다.

배포 후 HTML 5개와 새 자산 6개의 HTTPS 200·바이트 일치, API 3종의 Pages CORS·draft 차단을 확인했습니다. 전파 중 잠시 404였으나 정상 반영을 확인했습니다. 실제 브라우저 렌더링·모바일 동작은 미검증입니다.

**다음 빌드 전 주의:** 고정 스냅샷 빌드는 origin/gh-pages 변경을 감지해 현재 중단하도록 되어 있습니다. 다음 배포 시 새 커밋을 포함한 보존 구성을 검토하고 스냅샷 정책을 갱신한 뒤 빌드합니다. 과거 스냅샷으로 되돌려 새 검증 경로를 누락하는 배포는 하지 않습니다.


## 모바일 검사 진행 (5-12단계, 2026-12-03)

배포 후 임시 프로필 Chrome으로 320/390/430px 실제 레이아웃·터치·API 통신을 검사했습니다. 준비 안내와 모달 동작·가로 넘침·실제 브라우저 CORS 검사를 통과했습니다. 앱 코드 수정이나 재배포는 하지 않았습니다. [모바일 검증 기록](qa/mobile-staging.md)에 결과와 아이폰 Safari에서 남은 확인 항목을 구분했습니다. Safari 실기기 완료는 아직 아닙니다.


## 포커스 수정본 검증 재배포 (5-14단계, 2026-12-03)

[수정된 검증 화면](https://mzljieun.github.io/wedding-invitation/preview/garden-api/?preview=garden&v=9e029f9)을 배포했습니다. v는 실기기 재확인 링크의 갱신 표시이며 앱 화면 선택은 preview=garden이 담당합니다. 기본 검증 경로는 같습니다.

커밋 `9e029f9aeb908d2cdcf314bf879084bf021440a2`로 garden-api 내부만 갱신했습니다. 기존 준비·비교 파일 39개는 보존했고 API는 draft입니다. develop/main 소스는 커밋하지 않았습니다. 현재 빌드 스크립트의 검토 스냅샷은 직전 4858f92이며 이후 재배포 시 최신 tree를 다시 검토해야 합니다.

원격 HTML 5개·새 자산 6개의 바이트 일치와 API CORS/비공개 응답을 확인했습니다. 실제 Pages 화면의 Chrome 모바일 터치·키보드 포커스 검사를 통과했습니다. 아이폰 Safari 및 제보 브라우저에서의 최종 재확인은 남아 있습니다.


## 운영 API 연결 후보 준비 (6-8단계, 2026-12-04)

이번에는 로컬 배포 후보만 만들었고 실제 Pages는 여전히 staging API입니다. 기존 검증 경로 preview/garden-api를 운영 API로 연결할 준비입니다. 기본 준비 화면과 기존 retro/pearl/garden은 현재 배포 스냅샷9e029f9에서 그대로 보존합니다.

| 명령 | 연결 API | 출력 |
| --- | --- | --- |
| npm run build:pages-staging | staging | dist-pages-staging |
| npm run build:pages-production | production | dist-pages-production |

역사적인 파일명 scripts/build-pages-staging.mjs를 공통 조립기로 사용하고 production 인수만 명시적으로 지원합니다. 다른 인수는 거부합니다. build-info.json에 snapshot/base/api/environment를 기록합니다. 기본 dev:staging·build:staging은 기존대로 유지합니다. 두 출력 폴더는 Git에서 제외합니다.

```sh
npm run build:pages-production
```

이 명령은 배포하지 않습니다. 운영 API origin은 https://wedding-invitation-api-production.wedding-invitation-api.workers.dev이며 브라우저 공유 토큰은 넣지 않습니다. 운영 API는 Pages origin만 허용하므로 localhost/127.0.0.1의 미리보기에서는 실제 데이터 조회가 CORS로 거부될 수 있습니다. 검사를 위해 운영 허용 출처를 넓히지 않았습니다.

검증 결과: 두 빌드 통과·각각 기존 파일39개 해시 일치, API 주소 분리·다른 환경/로컬 API 미포함·HTML5개 자산 경로·알려진 인증값 패턴 검사·생성물 Git 제외 확인. 실제 React 기본 API를 production으로 설정한 jsdom 검사에서 화면 mount의 photos와 모달/계좌 첫 열기의 contacts/accounts를 실제 HTTPS로 조회했고 draft 준비 안내·정적 일시/장소 유지·실제 계좌행 미표시를 확인했습니다. 이 임시 검사에서는 Origin을 Pages로 지정해 헤더 일치를 확인했고 dialog/matchMedia는 대역이므로 실제 브라우저 CORS 강제 적용·레이아웃·모바일 검증과 구분합니다.

다음은 사용자 요청에 따른 dist-pages-production의 검증 배포입니다. 직전 원격 gh-pages SHA가9e029f9aeb908d2cdcf314bf879084bf021440a2인지 재확인하고 변경됐다면 보존 구성을 재검토합니다. 기존 npm run deploy는 기본 dist를 사용하므로 이 후보용 명령이 아닙니다. 데이터 공개는 별도 요청으로 진행합니다.


## 운영 API 연결 검증 배포 완료 (6-9단계, 2026-12-04)

[운영 API 연결 검증 화면](https://mzljieun.github.io/wedding-invitation/preview/garden-api/?preview=garden&v=a891828) 배포 완료. 기존 경로를 유지하고 API origin만 production으로 전환했습니다. 이전 staging API 안내는 당시 기록이며 현재 garden-api는 운영 API입니다. dev:staging/build:pages-staging 명령 자체는 기존 용도를 유지합니다.

배포 커밋 a8918282a7e9e09461a7f16d602cb7d3585baea6. 배포 전 원격9e029f9 일치·새 빌드·기존39개 동일성·API 주소/알려진 인증값 패턴 검사 통과. 원격 diff는 garden-api 안에만 있고 기본/retro/pearl/garden은 변경하지 않았습니다. 실제 HTML5개·새 자산6개의 HTTP200/바이트 일치 확인.

실제 IAB에서 갤러리·연락처·계좌 준비 안내와 모달 열기/닫기·실제 계좌행 미노출을 확인했습니다. 임시 viewport 요청과 측정 폭은 [모바일 기록](qa/mobile-staging.md)에 구분했고 설정은 원복했습니다. 실제 아이폰 검증은 남아 있습니다. API3종의 Pages CORS/404 및 DB draft/version3·사진/계좌 공개0 유지 확인. 이 상태에서는 사진/계좌가 안 나오는 것이 정상입니다.

운영 Worker/DB·공개 설정·소스 커밋은 변경하지 않았습니다. 다음은 아이폰 Safari/카카오톡 확인입니다. 다음 빌드 전에 고정 스냅샷을 현재 배포와 대조해야 하며 변경 감지로 중단하면 보존 구성을 검토한 뒤 갱신합니다.


## 공유 미리보기 준비 (6-26, 2026-12-05)

[공유 미리보기 설계](sharing.md)에 준비/최종공개/비공개검수의메타·대표사진접근범위를구분했습니다. 사용자는가든표지를선택했고제목/설명은제안입니다. 이번은설계만으로기존준비HTML/배포/이미지공개를변경하지않았습니다. 로컬크롭/메타구현후공개요청시별도반영합니다. Pages스냅샷확인/기존경로보존검사는배포전에다시수행합니다.


## 준비/공개용 로컬 빌드 분리 (6-28, 2026-12-05)

npm run build는기존준비화면dist를유지합니다. npm run build:invitation은invitation모드로dist-invitation을생성하고기본청첩장/정적공유태그/socialJPEG를포함합니다. 두명령은빌드뿐이며배포/DB공개전환을하지않습니다. 검수build는별도유지합니다. [공유메타구현/검증](sharing.md)참조.

기존npm run deploy는기본build를다시실행하므로최종공개용출력배포명령이아닙니다. 최종공개명령/절차는별도검토후준비합니다. production API주소명시·DB행별공개/최신gh-pages스냅샷/비교경로정리·대표이미지URL과캐시확인이남아있습니다. 이번에는로컬산출물과IAB만검증했고원격배포/Access/DB/Pages는변경하지않았습니다.


## 최종 공개/복귀 계획 (6-29, 2026-12-05)

[최종 공개 배포 계획](release-plan.md)을기준으로진행합니다. 사용자는최종배포에서옛retro/pearl/garden/garden-api비교경로를정리하기로선택했습니다. 계좌추가/최종공개는보류입니다. 이번은실제원격SHA a891828과준비화면/DBdraft상태를읽고계획만정리했으며삭제/배포/공개전환은하지않았습니다. 다음은별도최종/준비복귀산출물의로컬조립·검사구현입니다.


## 최종/복귀 로컬 조립 명령 (6-30, 2026-12-05)

`npm run build:release`는네트워크없이공개후보/준비복귀두묶음을dist-release에조립합니다. `npm run check:release`는파일해시와git ls-remote읽기전용원격SHA를대조합니다. 둘다배포/DB공개전환은하지않습니다. 배포대상후보는dist-release/invitation또는rollback이며상위폴더/manifest를올리면안됩니다. [사용법/검증/제한](release-plan.md)에기록했습니다.

최종후보9파일·복귀4파일/사진없음·미리보기쿼리비활성·프런트37검사·원격a891828대조통과. 실제공개/복귀배포와명령은별도단계입니다. 기존npm run deploy는여전히준비빌드dist를사용하므로새조립물배포에사용하지않습니다.
