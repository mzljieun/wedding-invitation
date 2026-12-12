# 휴대폰 비공개 사진 검수 설계

상태: 6-11단계 설계 완료(2026-12-04). 구현·Access 설정·배포·사진 재업로드는 아직 하지 않았습니다.

## 요구사항·범위

아이폰 Safari와 카카오톡에서 실제 갤러리26장을 검수하되 하객용 API의 draft/사진 is_public=0을 유지합니다. 검수용 주소에만 소유자 인증을 붙입니다. 하객용 청첩장에 로그인 기능을 추가하거나 GitHub Pages를 이전하지 않습니다. 실제 계좌/연락처의 비공개 검수는 이번 설계 범위에서 제외합니다.

현재 컴퓨터 전용 로컬 검수는 계속 사용할 수 있습니다. 이 설계가 반드시 지금 필요한 것은 아니며, 휴대폰 실사진 검수가 필요할 때 후속 단계로 적용합니다.

## 대안과 결정

| 대안 | 검토 |
| --- | --- |
| 운영 published를 잠깐 켜기 | 미채택. 로그인 없는 운영 API에서 외부 조회 가능해짐 |
| 추측하기 어려운 URL·쿼리 토큰 | 미채택. 주소 유출과 브라우저 코드의 공유 비밀값 문제 |
| 같은 Wi-Fi에 로컬 서버 공개 | 보류. 현재 loopback 한정이며 LAN 접근 범위 변경이 필요하고 컴퓨터가 켜져 있어야 함 |
| GitHub Pages 화면 + Access 보호된 별도 API | 보류. 현재 credentials omit·서로 다른 origin의 로그인/쿠키·CORS 처리 필요 |
| 별도 검수 Worker에 화면·사진을 함께 제공하고 Access 보호 | 제안 채택. 소유자만 로그인, 같은 origin, 공개 서비스 변경 없이 제거 가능 |

검수 대상은 이미 최적화한 로컬 사진52개 사본입니다. 운영 D1/R2 binding을 검수 Worker에 주지 않는 방향을 선택합니다. production의 draft를 무시하는 조회 코드를 만들거나 실제 계좌를 복제하지 않습니다. 검수용 asset bundle에는 정적 UI·정제된 갤러리 목록·선택한 JPEG만 넣고 원본/원본명 대응표/비밀 설정은 넣지 않습니다.

## 제안 구조 — 아직 미생성

```mermaid
flowchart LR
  Phone[아이폰 Safari 또는 카카오톡] --> Access[Cloudflare Access · 소유자 이메일 PIN]
  Access --> Review[별도 검수 Worker · JWT 검증]
  Review --> Bundle[검수용 UI · 갤러리 목록 · JPEG52개]
  Guest[하객] --> Pages[기존 GitHub Pages]
  Pages --> API[기존 운영 API · draft 유지]
```

검수 Worker 이름은 wedding-invitation-review를 제안합니다. URL은 실제 생성 후 확정하며 기존 garden-api 주소를 교체하지 않습니다. Workers Static Assets로 같은 Worker의 별도 빌드만 제공합니다. 서버가 assets보다 먼저 실행되도록 run_worker_first=true를 설정합니다.

## 인증과 접근 경계

- Access는 검수 Worker 전체와 모든 연결 주소를 보호하도록 설정합니다. 운영 Worker나 계정 전체 보호 정책은 변경하지 않습니다.
- 이메일 One-time PIN, 소유자가 지정한 이메일만 Allow. Everyone/전체 이메일 도메인 허용·Bypass 정책은 사용하지 않습니다. 세션은 검수용으로 짧게 설정합니다.
- Worker도 Cf-Access-Jwt-Assertion의 실제 서명·issuer·audience·만료를 검증하고 인증값 없음/위조/다른 앱/만료·설정 누락이면 HTML·JS·사진·API 모두 거부합니다. 헤더 존재 여부나 이메일 문자열만으로 허용하지 않습니다.
- Static Assets 사용 시 ctx.access 신원 정보가 사용자 Worker까지 전달되지 않는다는 공식 제한이 있으므로 그것만 신뢰하는 구현은 하지 않습니다. JWT 검증 라이브러리 선택과 설치는 실제 구현 단계에서 역할·대안을 설명하고 진행합니다. 이번에 패키지를 추가하지 않았습니다.
- assets.run_worker_first=true와 인증 게이트로 /assets·사진 직접 URL도 보호합니다. 존재하지 않는 경로가 SPA fallback으로 인증을 우회하지 못하도록 검사합니다.
- 환경별 Access team domain과 audience는 검증용 서버 설정이며 서명 토큰·이메일 PIN·관리 API 키를 프런트나 Git에 넣지 않습니다. 허용 이메일은 소유자가 Access 정책 화면에만 입력합니다.
- 검수 전용 클라이언트만 같은 origin API를 사용하고 credentials same-origin으로 인증 쿠키를 전달합니다. 기존 공개 클라이언트의 credentials omit은 유지합니다. HttpOnly 인증 쿠키를 JS에서 읽거나 localStorage에 토큰을 보관하지 않습니다.
- 사진·검수 목록 응답은 no-store로 설계합니다. 이미 인증받아 다운로드한 사진까지 회수할 수 있다는 의미는 아닙니다.

검수용 contacts/accounts는 준비 안내로 유지합니다. 공개 목록은 기존 포맷의 id/revision/alt/thumbnail/full만 사용하고 원본 파일명/objectKey/해시는 반환하지 않습니다.

## 비용과 사용자 준비

2026-12-04 공식 가격 페이지에서 Free plan 제공을 확인했습니다. 구체적 Access 사용자 한도·이 계정에 표시되는 플랜/청구 조건은 아직 확인하지 않았으므로 무료 사용을 보장하거나 임의 수치를 확정하지 않습니다. 소유자1명 사진 검수·월0원 목표로 Free를 확인하고, 유료 구독/도메인 구매는 자동으로 진행하지 않습니다. Worker 실행/저장 및 이메일 인증의 계정 조건도 설정 단계에서 확인합니다.

실제 설정 때 사용자가 할 일:

1. Cloudflare에서 필요한 Zero Trust 조직/팀 이름과 Free 플랜 상태를 확인합니다. 약관·결제·로그인/PIN 입력은 사용자가 처리하며 채팅에 전달하지 않습니다.
2. 실제 생성된 검수 Worker에 Access 정책을 연결하고 본인 이메일만 허용합니다. 정책 입력 전에는 공개되면 안 되는 사진을 올리지 않습니다.
3. 설정 결과에서 필요한 team domain·앱 audience 같은 공개 검증 식별자만 확인합니다. 인증 토큰 자체나 PIN을 공유하지 않습니다.

이번 단계에서는 Cloudflare 설정 화면에 접속하거나 권한/플랜/리소스를 바꾸지 않았습니다.

## 후속 작업 순서

1. **6-12 로컬 구현·검증:** 검수 Worker의 fail-closed 인증 게이트, 정제된 사진52개 asset build, 검수 전용 같은-origin API 요청을 준비합니다. 로컬 테스트만 수행하고 외부에 사진을 올리지 않습니다.
2. **인증 환경 준비:** 실제 사진이 없는 거부 응답 전용 stub Worker를 요청된 범위에서 배포하고, 소유자가 Access/이메일 정책을 설정합니다. 정책 적용 전 개인 파일 배포는 금지합니다.
3. **차단 선확인:** 미인증·잘못된 대상·JWT 검증·모든 asset 경로 거부를 확인하고 설정 누락이면 거부되는지 확인합니다.
4. **검수본 배포:** 보호가 확인된 검수 Worker에 한해서 허가된 사진52개·검수 UI를 배포합니다. D1/R2·Pages·공개 상태는 유지합니다.
5. **휴대폰 검수:** 소유자 PIN 로그인→목록26장·순서·스와이프·확대·회전·로그아웃/인증 만료 뒤 차단을 확인합니다. Safari와 카카오톡의 인증 세션은 각각 확인합니다.
6. **종료:** 검수 Worker/Access 앱·배포 사진 정리 범위를 별도 결정합니다. 하객용 API 공개/청첩장 전환은 이 작업과 분리합니다.

각 단계는 별도 요청에서 진행합니다. Access 계정/이메일 정책이 확정되기 전 임의로 실제 사진을 공개 가능한 서버에 올리지 않습니다.

## 완료 기준과 이번 검증

실제 휴대폰 검수의 완료 기준은 익명 요청의 HTML/API/직접 사진 거부, 소유자 인증 성공·사진26장 표시, 위조/만료/다른 audience/설정 누락 거부, 기존 공개 API draft 유지입니다. 이 기준은 계획이며 아직 통과한 결과가 아닙니다.

이번에는 저장소의 공개 API credentials omit·현재 데이터 경계·정적 빌드 구조를 확인하고 공식 Worker Access/OTP/Static Assets/가격 자료와 설계를 대조했습니다. 문서 링크·git diff --check만 검사합니다. 앱 코드·패키지·계정 설정이 바뀌지 않아 빌드/런타임 테스트는 반복하지 않습니다. 아이폰 인증·현재 계정 요금/기능·JWT/asset 구현은 미검증입니다.

## 공식 근거

- [Workers와 Cloudflare Access, ctx.access 제한](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)
- [이메일 One-time PIN](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/)
- [Static Assets 기본 라우팅](https://developers.cloudflare.com/workers/static-assets/)
- [Worker를 asset보다 먼저 실행](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/)
- [Cloudflare Zero Trust 가격·Free 옵션](https://www.cloudflare.com/plans/zero-trust-services/)


## 6-12 로컬 구현 결과 (2026-12-05)

별도 Worker/서명 검증·검수 entry·같은origin 세션·정제asset 빌드를 구현했습니다. 서버29/프런트27, 빌드·실제workerd 기본거부·52개파일 해시와 공개빌드분리 검사를 통과했습니다. [구현 기록](private-review-implementation.md)에 파일/명령·검증 한계·기존 개발도구 audit경고를 기록했습니다. 위 '미구현' 표기는6-11 당시 상태이며 원격Access/배포는 여전히미진행입니다. 다음은 Wrangler 보안패치 후 인증 환경 준비입니다.
