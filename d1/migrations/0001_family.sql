CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)))),
  display_name TEXT NOT NULL DEFAULT '',
  google_sub TEXT UNIQUE,
  email TEXT,
  avatar_url TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_login_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  family_access_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (family_access_status IN ('pending','approved','rejected','blocked')),
  family_access_reviewed_at TEXT,
  family_access_note TEXT
) STRICT;
CREATE INDEX users_email_lower_idx ON users (lower(email)) WHERE email IS NOT NULL;
CREATE INDEX users_family_access_status_idx ON users (family_access_status,created_at DESC)
  WHERE google_sub IS NOT NULL;

CREATE TABLE family_albums (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)))),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 150),
  description TEXT NOT NULL DEFAULT '',
  event_date TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  archived_at TEXT,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL
) STRICT;
CREATE INDEX family_albums_active_idx ON family_albums(created_at DESC) WHERE archived_at IS NULL;
CREATE INDEX family_albums_creator_idx ON family_albums(created_by,created_at DESC);

CREATE TABLE family_places (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)))),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 150),
  latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  visited_on TEXT,
  album_id TEXT REFERENCES family_albums(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  category TEXT NOT NULL DEFAULT 'other' CHECK (category IN ('food','travel','play','stay','landmark','other')),
  kind TEXT NOT NULL DEFAULT 'memory' CHECK (kind IN ('memory','curated')),
  visibility INTEGER NOT NULL DEFAULT 1 CHECK (visibility IN (0,1)),
  description TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  archived_at TEXT
) STRICT;
CREATE INDEX family_places_creator_idx ON family_places(created_by,created_at DESC);
CREATE INDEX family_places_visible_idx ON family_places(kind,category,created_at DESC)
  WHERE visibility=1 AND archived_at IS NULL;

CREATE TABLE family_milestones (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)))),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 150),
  details TEXT NOT NULL DEFAULT '',
  event_date TEXT NOT NULL,
  album_id TEXT REFERENCES family_albums(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL
) STRICT;
CREATE INDEX family_milestones_creator_idx ON family_milestones(created_by,created_at DESC);

CREATE TABLE family_photos (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)))),
  album_id TEXT NOT NULL REFERENCES family_albums(id) ON DELETE CASCADE,
  uploaded_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  object_key TEXT NOT NULL UNIQUE,
  byte_length INTEGER NOT NULL CHECK (byte_length > 0),
  sha256 TEXT NOT NULL CHECK (length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
  caption TEXT NOT NULL DEFAULT '',
  mime TEXT NOT NULL DEFAULT 'image/webp',
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending','approved','rejected')),
  width INTEGER NOT NULL CHECK (width>0),
  height INTEGER NOT NULL CHECK (height>0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  reviewed_at TEXT,
  place_id TEXT REFERENCES family_places(id) ON DELETE SET NULL,
  milestone_id TEXT REFERENCES family_milestones(id) ON DELETE SET NULL,
  taken_on TEXT,
  title TEXT NOT NULL DEFAULT '' CHECK (length(title)<=150),
  upload_request_id TEXT,
  UNIQUE (uploaded_by,upload_request_id)
) STRICT;
CREATE INDEX family_photos_album_status_idx ON family_photos(album_id,status,created_at DESC);
CREATE INDEX family_photos_uploader_idx ON family_photos(uploaded_by,created_at DESC);
CREATE INDEX family_photos_place_idx ON family_photos(place_id) WHERE place_id IS NOT NULL;
CREATE INDEX family_photos_milestone_idx ON family_photos(milestone_id) WHERE milestone_id IS NOT NULL;

CREATE TABLE family_place_albums (
  place_id TEXT NOT NULL REFERENCES family_places(id) ON DELETE CASCADE,
  album_id TEXT NOT NULL REFERENCES family_albums(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (place_id,album_id)
) STRICT;
CREATE INDEX family_place_albums_album_idx ON family_place_albums(album_id);

CREATE TABLE family_contribution_batches (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL,
  album_id TEXT NOT NULL REFERENCES family_albums(id) ON DELETE CASCADE,
  place_id TEXT REFERENCES family_places(id) ON DELETE SET NULL,
  milestone_id TEXT REFERENCES family_milestones(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (user_id,request_id)
) STRICT;
CREATE INDEX family_contribution_batches_created_idx ON family_contribution_batches(created_at DESC);

CREATE TABLE family_photo_comments (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-8' || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)))),
  photo_id TEXT NOT NULL REFERENCES family_photos(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(body)<=2000 AND length(trim(body))>0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;
CREATE INDEX family_photo_comments_photo_created_idx ON family_photo_comments(photo_id,created_at,id);
