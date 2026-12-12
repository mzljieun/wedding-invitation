# 연락처·계좌 직접 입력 안내

상태: 6-6단계 입력 절차 준비 완료(2026-12-03). 실제 사용자 입력은 아직 하지 않았습니다.

## 목표와 범위

실제 이름·전화·은행·계좌는 Cloudflare D1 관리 화면에서 사용자가 입력합니다. 실제 값을 코드·Git·이 채팅에 전달하지 않습니다. 이 문서에는 자리표시자와 역할 식별자만 있습니다. 서버/관리자 웹앱·공개 쓰기 API는 추가하지 않습니다.

현재 운영은 draft/version2, contacts/accounts0, photos26/photo_files52입니다. 사진 is_public도0입니다. 등록과 공개는 별개이며 이번 입력 중 status와 각 행 is_public은 바꾸지 않습니다.

## 1. 운영 데이터베이스 열기

[Cloudflare 대시보드](https://dash.cloudflare.com/)에서 로그인한 뒤 D1 SQL database 메뉴를 찾고 **wedding-invitation-production**을 선택합니다. staging이나 새 데이터베이스를 선택하지 않습니다. **Console**에서 아래 상태 확인 SQL을 실행합니다. 메뉴 위치는 대시보드 언어/개편에 따라 달라질 수 있지만 공식 안내의 DB 선택→Console→Execute 흐름을 기준으로 합니다.

```sql
SELECT status, version FROM publication_settings WHERE id='main';
SELECT (SELECT COUNT(*) FROM contacts) AS contacts,
       (SELECT COUNT(*) FROM accounts) AS accounts;
```

이번 준비 시점의 기대 결과는 draft/2와 contacts0/accounts0입니다. 이미 입력한 뒤라면 해당 건수가 나오는 것이 정상입니다. 값이 다르면 초기 입력 예제를 반복하기 전에 현재 상태부터 확인합니다.

## 2. 연락처 입력

아래 두 예제에서 `<표시 이름>`과 `<전화번호>`를 **Cloudflare Console 안에서만** 실제 값으로 바꿉니다. 작은따옴표는 유지합니다. 미등록 번호는 문자열 대신 SQL NULL을 넣습니다(따옴표 없이). placeholder 그대로 실행하지 않습니다.

```sql
INSERT INTO contacts (id, side, role, name, phone, is_public, sort_order)
VALUES ('contact-groom', 'groom', 'groom', '<표시 이름>', '<전화번호>', 0, 0);
```

```sql
INSERT INTO contacts (id, side, role, name, phone, is_public, sort_order)
VALUES ('contact-bride', 'bride', 'bride', '<표시 이름>', '<전화번호>', 0, 0);
```

전화번호는 하이픈/공백 없이 숫자 문자열로 입력합니다. 국내010 형식 또는 올바른 +82 형식을 사용할 수 있습니다. 국가번호를 넣는 경우 +82 뒤에는 국내 앞자리0을 중복하지 않습니다. 번호가 없으면 NULL로 두고, 연락처 행 자체가 필요 없으면 만들지 않습니다. 이름에 작은따옴표가 있다면 SQL에서는 작은따옴표를 두 번 써서 이스케이프합니다.

가족 연락처는 필요할 때만 추가합니다. 같은 side/role은 한 번만 등록합니다.

| 대상 | id 권장 | side | role | sort_order |
| --- | --- | --- | --- | --- |
| 신랑 | contact-groom | groom | groom | 0 |
| 신랑 아버지 | contact-groom-father | groom | father | 1 |
| 신랑 어머니 | contact-groom-mother | groom | mother | 2 |
| 신부 | contact-bride | bride | bride | 0 |
| 신부 아버지 | contact-bride-father | bride | father | 1 |
| 신부 어머니 | contact-bride-mother | bride | mother | 2 |

필요한 가족 행은 위 INSERT의 id/side/role/이름/번호/순서를 맞춰 입력하고 is_public=0을 유지합니다. updated_at은 기본값이 있어 입력하지 않습니다. id는 개인정보가 아닌 고정 식별자이며 나중에 값을 수정할 때도 유지합니다. INSERT를 같은 id로 다시 실행하면 중복 오류가 나므로 덮어쓰기용으로 반복하지 않습니다.

초대 문구의 양가 소개는 별도 정적 데이터입니다. 연락처에 이름을 넣어도 그 소개 문구는 자동 변경되지 않으며, 공개 전 별도 확인이 필요합니다.

## 3. 계좌 입력

다음은 신부측 계좌1개 예제입니다. 실제 예금주·은행·계좌번호를 Console에서만 교체합니다. is_public=0은 그대로 둡니다.

```sql
INSERT INTO accounts (id, side, holder, bank_name, account_number, is_public, sort_order)
VALUES ('account-bride-01', 'bride', '<예금주>', '<은행>', '<계좌번호>', 0, 0);
```

신랑측은 id를 account-groom-01 같은 고유 값, side를 groom으로 바꿉니다. 추가 계좌는 고유 id와 1,2 등의 순서를 사용합니다. 실제 등록할 계좌만 입력합니다.

계좌번호는 작은따옴표로 감싼 문자열로 입력해 선행0과 하이픈을 보존합니다. 숫자형으로 변환하지 않습니다. 현재 앱은 복사할 때만 공백·하이픈을 제거합니다. 은행/예금주/번호를 본인 기록과 직접 대조한 뒤 저장합니다. 예제 계좌를 운영에 넣지 않습니다.

## 4. 입력 완료 후 버전 올리기

필요한 행들을 확인한 뒤 아래 UPDATE를 **한 번** 실행합니다. draft/version2이고 연락처 또는 계좌가 있을 때만 version3으로 올립니다. 데이터 공개는 하지 않습니다.

```sql
UPDATE publication_settings
SET version=version+1, updated_at=CURRENT_TIMESTAMP
WHERE id='main' AND status='draft' AND version=2
  AND (EXISTS (SELECT 1 FROM contacts) OR EXISTS (SELECT 1 FROM accounts))
RETURNING status, version;
```

draft/3이 나오면 완료입니다. 재실행은 조건 불일치로 변경0건이므로 중복 증가하지 않습니다. 결과가 없다면 자동으로 published로 바꾸거나 임의로 version 조건을 고치지 말고 현재 상태를 확인합니다.

이는 최초 사용자 입력 묶음용 절차입니다. 미래에 published 상태에서 값을 편집할 경우에는 별도 변경 절차와 트랜잭션 방식으로 관리합니다. 여기서 BEGIN/COMMIT을 추가하지 않습니다.

## 5. 실제 값 없이 등록 결과 확인

아래는 번호·계좌 값을 출력하지 않는 확인 SQL입니다. 결과를 공유할 때 실제 값이 보이는 Tables 화면 전체를 보내지 않아도 됩니다.

```sql
SELECT status, version FROM publication_settings WHERE id='main';
SELECT side, role, COUNT(*) AS rows, SUM(is_public) AS public_rows
FROM contacts GROUP BY side, role ORDER BY side, role;
SELECT side, COUNT(*) AS rows, SUM(is_public) AS public_rows
FROM accounts GROUP BY side ORDER BY side;
SELECT
  (SELECT COUNT(*) FROM contacts WHERE phone IS NOT NULL AND
    (length(phone)<3 OR length(phone)>20 OR phone GLOB '*[^0-9+]*'
      OR instr(substr(phone,2),'+')<>0)) AS invalid_phones,
  (SELECT COUNT(*) FROM accounts WHERE typeof(account_number)<>'text'
    OR length(trim(account_number))=0) AS invalid_accounts;
```

기대값은 draft/3, public_rows0, invalid_phones0/invalid_accounts0입니다. 번호/계좌의 정확성 자체는 이 검사로 보장하지 않으며 본인이 확인합니다. 입력 후에는 이 채팅에 **입력 완료**라고만 알려주면 됩니다. 다음 단계에서 실제 값을 읽어 출력하지 않고 건수·형식·비공개 상태를 확인합니다.

Pages는 아직 staging API이고 운영도 draft이므로 입력한 값이 청첩장 화면에 나타나지 않는 것이 정상입니다. 사진별/연락처/계좌 공개와 운영 API 프런트 연결은 별도 단계입니다.

## 검증 결과와 근거

2026-12-03 원격 PRAGMA table_info로 실제 컬럼/기본값을 대조하고 값이 아닌 상태·건수만 조회했습니다. 운영 draft/version2·연락처/계좌0·사진26/파일52를 확인했습니다. 이 문서의 SQL6개를 기존 migration 기반 메모리 SQLite와 가짜 문자열로 실행해 연락처2·계좌1·선행0·공개0·최초 version2→3 및 재실행/비draft 증가 차단·외래 키를 확인했습니다. 문서 작성 중 원격 쓰기는 하지 않았습니다. Cloudflare Console 조작과 실제 입력은 사용자 진행 전이라 미검증입니다.

- [Cloudflare D1 관리 화면·Console 공식 안내](https://developers.cloudflare.com/d1/get-started/)
- [D1 SQL과 트랜잭션 지원 범위](https://developers.cloudflare.com/d1/sql-api/sql-statements/)

다음 한 단계는 사용자의 Console 입력이며, 실제 값/전체 화면을 채팅에 보내지 않아도 됩니다.


## 사용자 입력 후 읽기 확인 (2026-12-04)

사용자가 계좌 입력과 버전 갱신을 수행한 뒤 실제 값 미출력의 SELECT만 실행했습니다. 운영은 draft/version3, 신부측 accounts1건·public_rows0, contacts0건입니다. invalid_accounts0·invalid_phones0이며 실제 은행/번호 정확성 검증은 아닙니다. 이름·전화·계좌 값은 조회하지 않았고 쓰기/공개/배포는 수행하지 않았습니다.

연락처0건은 미등록 상태이며 오류가 아닙니다. 추가 등록 시 최초 version2→3 예제를 반복하지 않고 현재 버전을 기준으로 별도 갱신합니다. 다음은 연락처 등록을 필수 조건으로 삼지 않고 Pages 검증 경로의 운영 API 연결 준비를 진행할 수 있습니다. API draft와 행별 비공개는 유지합니다.
