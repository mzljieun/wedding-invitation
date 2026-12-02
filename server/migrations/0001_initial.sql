CREATE TABLE publication_settings (
  id TEXT PRIMARY KEY CHECK (id = 'main'),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'closed')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO publication_settings (id) VALUES ('main');

CREATE TABLE contacts (
  id TEXT PRIMARY KEY,
  side TEXT NOT NULL CHECK (side IN ('groom', 'bride')),
  role TEXT NOT NULL CHECK (role IN ('groom', 'bride', 'father', 'mother')),
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
  phone TEXT CHECK (phone IS NULL OR (
    length(phone) BETWEEN 3 AND 20 AND phone NOT GLOB '*[^0-9+]*'
    AND instr(substr(phone, 2), '+') = 0
  )),
  is_public INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (side, role),
  CHECK ((role != 'groom' OR side = 'groom') AND (role != 'bride' OR side = 'bride'))
);

CREATE INDEX contacts_public_order ON contacts (is_public, side, sort_order, id);

CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  side TEXT NOT NULL CHECK (side IN ('groom', 'bride')),
  holder TEXT NOT NULL CHECK (length(trim(holder)) BETWEEN 1 AND 80),
  bank_name TEXT NOT NULL CHECK (length(trim(bank_name)) BETWEEN 1 AND 80),
  account_number TEXT NOT NULL CHECK (length(account_number) BETWEEN 1 AND 80),
  is_public INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX accounts_public_order ON accounts (is_public, side, sort_order, id);

CREATE TABLE photos (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 1 AND 80 AND id NOT GLOB '*[^a-zA-Z0-9_-]*'),
  alt TEXT NOT NULL CHECK (length(trim(alt)) BETWEEN 1 AND 300),
  revision TEXT NOT NULL CHECK (length(revision) BETWEEN 1 AND 32 AND revision NOT GLOB '*[^a-zA-Z0-9_-]*'),
  is_public INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX photos_public_order ON photos (is_public, sort_order, id);

CREATE TABLE photo_files (
  photo_id TEXT NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  variant TEXT NOT NULL CHECK (variant IN ('thumbnail', 'full')),
  object_key TEXT NOT NULL UNIQUE CHECK (length(object_key) BETWEEN 1 AND 512),
  content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg', 'image/webp')),
  width INTEGER NOT NULL CHECK (width > 0),
  height INTEGER NOT NULL CHECK (height > 0),
  byte_size INTEGER NOT NULL CHECK (byte_size > 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (photo_id, variant)
);
