-- STAGING SYNTHETIC DEMO ONLY. No real personal information or wedding photos.
-- Use only the explicitly verified staging DB; keep publication status draft.
-- Public demo JPEG metadata follows fixtures/media/manifest.json.
-- Re-running does not delete/overwrite rows or change the publication status.
INSERT OR IGNORE INTO contacts (id, side, role, name, phone, is_public, sort_order) VALUES
  ('demo-groom', 'groom', 'groom', '예시 신랑', NULL, 1, 0),
  ('demo-bride', 'bride', 'bride', '예시 신부', NULL, 1, 0),
  ('demo-hidden-parent', 'bride', 'father', '비공개 예시 가족', NULL, 0, 1);

INSERT OR IGNORE INTO accounts (id, side, holder, bank_name, account_number, is_public, sort_order) VALUES
  ('demo-account', 'bride', '예시 신부 · 송금 금지', '예시은행', '000-0000-0000', 1, 0),
  ('demo-hidden-account', 'groom', '비공개 예시 계좌', '예시은행', '000-0000-0001', 0, 0);

INSERT OR IGNORE INTO photos (id, alt, revision, is_public, sort_order) VALUES
  ('demo-photo-01', '예시 사진 첫 등록', 'v1', 1, 20),
  ('demo-photo-02', '예시 사진 정렬 우선', 'v1', 1, 10),
  ('demo-hidden-photo', '비공개 예시 사진', 'v1', 0, 0),
  ('demo-incomplete-photo', '확대본 미등록 예시', 'v1', 1, 0);

INSERT OR IGNORE INTO photo_files (photo_id, variant, object_key, content_type, width, height, byte_size) VALUES
  ('demo-photo-01', 'thumbnail', 'demo/01/v1/thumbnail.jpg', 'image/jpeg', 800, 1200, 20301),
  ('demo-photo-01', 'full', 'demo/01/v1/full.jpg', 'image/jpeg', 1200, 1800, 41720),
  ('demo-photo-02', 'thumbnail', 'demo/02/v1/thumbnail.jpg', 'image/jpeg', 800, 1200, 20222),
  ('demo-photo-02', 'full', 'demo/02/v1/full.jpg', 'image/jpeg', 1200, 1800, 41623),
  ('demo-hidden-photo', 'thumbnail', 'demo/hidden/v1/thumbnail.webp', 'image/webp', 800, 1200, 50000),
  ('demo-hidden-photo', 'full', 'demo/hidden/v1/full.webp', 'image/webp', 1200, 1800, 800000),
  ('demo-incomplete-photo', 'thumbnail', 'demo/incomplete/v1/thumbnail.webp', 'image/webp', 800, 1200, 50000);
