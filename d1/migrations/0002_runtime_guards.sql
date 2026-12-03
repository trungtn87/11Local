-- Multi-statement writes insert 1 here to assert their preconditions in the
-- same D1 batch. An assertion failure rolls back the batch. No rows are kept.
CREATE TABLE family_write_assertion (ok INTEGER NOT NULL CHECK (ok=1)) STRICT;

CREATE TABLE family_photo_uploads (
  user_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  photo_id TEXT NOT NULL UNIQUE,
  album_id TEXT NOT NULL,
  object_key TEXT NOT NULL UNIQUE,
  sha256 TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','committed','abandoned')),
  cleaned_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (user_id,request_id)
) STRICT;
CREATE INDEX family_photo_uploads_pending_idx ON family_photo_uploads(created_at) WHERE state='pending';

CREATE TABLE family_photo_deletions (
  object_key TEXT PRIMARY KEY NOT NULL
) STRICT;

CREATE TRIGGER family_photo_queue_deletion
AFTER DELETE ON family_photos
BEGIN
  INSERT INTO family_photo_deletions(object_key) VALUES (OLD.object_key)
  ON CONFLICT(object_key) DO NOTHING;
END;
