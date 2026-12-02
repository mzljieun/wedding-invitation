# 청첩장 서버 설계

상태: **설계 작성 완료 / 로컬 D1 조회 구현·검증 완료 / 원격 리소스·배포 전**. 기준일: 2026-11-25.

## 요구사항과 범위

가든 청첩장은 GitHub Pages의 React + Vite를 유지합니다. 표지 사진·이름·일시·장소·초대 문구·양가 소개는 정적으로 유지합니다. 연락처·계좌·갤러리 사진 약 20장과 목록만 서버로 분리해 재배포 없이 관리합니다. 서버 장애 시에도 기본 예식 안내와 표지는 볼 수 있어야 합니다. 예상 하객은 약 200명이며, 카드 등록은 가능하되 예상 사용량에서 월 0원을 목표로 합니다.

하객 로그인은 도입하지 않습니다. 브라우저에 전달된 데이터·사진의 저장과 복사를 막을 수는 없습니다. 서버 분리의 목적은 소스·Git 이력에 실제 데이터를 추가하지 않고, 수정·공개 상태·서버 비밀값을 관리하는 것입니다.

## 문서 트리

| 문서 | 내용 |
| --- | --- |
| [데이터 모델](data-model.md) | D1 테이블, R2 사진, 현재 데이터의 이동 위치 |
| [API 계약](api.md) | 조회 경로, 응답, 오류, 프런트 연결 |
| [운영·키·비용](operations.md) | 관리자 수정, 공개 상태, 키 구분, 무료 범위와 제한 |
| [구현 순서와 검증](rollout.md) | 한 단계씩 진행할 순서, 완료 기준, 미검증 항목 |
| [로컬 개발](local-development.md) | Wrangler 역할, 실행 명령, health 검증 |
| [로컬 D1](local-d1.md) | migration·가짜 데이터·조회·공개 상태·검증 |

## 대안과 결정 이유

| 대안 | 판단 |
| --- | --- |
| 현재처럼 정적 데이터 유지 | 간단하지만 변경할 때 재배포가 필요하고 실제 데이터를 Git에 남기기 쉬움 |
| Supabase | 관리가 간단하고 방명록 확장에 좋지만 무료 프로젝트의 저활동 중지와 사진 전송량을 고려해야 함 |
| **Workers Free + D1 + R2 Standard** | 선택한 구성. API·데이터·사진을 분리하고 현재 규모에서 무료 운영을 목표로 하기 적합 |
| 별도 상시 서버·관리자 웹앱 | 이번 규모에 비해 운영할 항목이 많아 제외 |

## 구성

```mermaid
flowchart LR
  Guest[하객 브라우저] --> Pages[GitHub Pages · React]
  Pages --> Static[정적 표지·이름·예식 안내]
  Pages --> API[Workers Free · 연락처·계좌·갤러리 API]
  API --> DB[D1 · 데이터와 공개 상태]
  API --> Photos[R2 Standard · 비공개 사진 저장소]
  Owner[관리자 · Cloudflare 로그인] --> DB
  Owner --> Photos
  API --- Secrets[Workers Secrets · 서버용 비밀값]
```

D1·R2는 Workers binding으로 연결합니다. 프런트엔드에 DB 접속 정보·R2 접근 키·Cloudflare 관리 토큰을 내려주지 않습니다. 서버용 비밀 키가 필요한 외부 API를 선택한 경우에만 Secrets를 추가하며, 서버를 만들었다는 이유로 불필요한 키를 생성하지 않습니다.

## 정적 안내와 서버의 경계

GET /api/v1/invitation은 만들지 않습니다. 갤러리 목록은 GET /api/v1/photos로 통일합니다. 서버 응답은 인트로 종료나 기본 안내 표시 조건이 아닙니다. 정적 표지가 실패해도 이름·일시·장소를 표시하며, 서버 오류는 연락처·계좌·갤러리 영역에만 표시합니다.

## 제외 범위

- 계정 가입, 카드 등록, 원격 리소스 생성·실제 데이터 입력·push·배포. 설계는 c6a5324에 커밋했고 로컬 기본 구현은 후속 검토 대상으로 분리합니다.
- 하객 인증, 독자적인 관리자 로그인·관리 화면, 공개 쓰기 API, 방명록.
- 지도 경로 계산 서버, 결제·송금 기능, 원본 고해상도 사진 제공.
- 기존 Git 이력 삭제·강제 push. 과거 배포·커밋에 있는 사진은 자동으로 비공개가 되지 않습니다.

## 계획과 완료 상태

설계는 c6a5324로 저장했고 로컬 Workers와 D1 가짜 데이터 조회의 구현·검증을 마쳤습니다. R2·프런트 연결·원격 자원은 아직 계획 상태입니다. 실제 검증 결과는 [로컬 개발](local-development.md)과 [단계별 완료 기준](rollout.md)에 구분해 기록합니다.

## 근거

2026-11-25에 공식 문서를 확인했습니다. 한도·가격·제품 정책은 계정 생성과 실제 배포 전에 다시 확인합니다.

- [Workers 요금](https://developers.cloudflare.com/workers/platform/pricing/)
- [D1 요금](https://developers.cloudflare.com/d1/platform/pricing/)
- [R2 요금](https://developers.cloudflare.com/r2/pricing/)
- [Workers Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- [R2 Workers binding](https://developers.cloudflare.com/r2/api/workers/workers-api-usage/)
- [D1 조회 방법](https://developers.cloudflare.com/d1/best-practices/query-d1/)
