import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

function database() {
  const db = new DatabaseSync(":memory:");
  for (const name of ["0001_family", "0002_runtime_guards"]) {
    db.exec(readFileSync(new URL(`../d1/migrations/${name}.sql`, import.meta.url), "utf8"));
  }
  db.exec(`INSERT INTO users(id,google_sub,family_access_status) VALUES ('u','oauth-user','approved');
    INSERT INTO family_albums(id,title) VALUES ('a','Album');`);
  return db;
}

test("keeps foreign keys, archive state, and a durable photo deletion queue", t => {
  const db = database();
  t.after(() => db.close());
  const insertPhoto = db.prepare(`INSERT INTO family_photos(id,album_id,uploaded_by,object_key,sha256,byte_length,width,height)
    VALUES ('p',?,'u','uploads/photo',?,10,1,1)`);
  assert.throws(() => insertPhoto.run("missing", "a".repeat(64)), /FOREIGN KEY/);
  insertPhoto.run("a", "a".repeat(64));
  db.exec("INSERT INTO family_photo_comments(photo_id,user_id,body) VALUES ('p','u','Comment')");
  db.exec("UPDATE family_albums SET archived_at='2026-12-03T00:00:00Z' WHERE id='a'");
  assert.equal(db.prepare("SELECT count(*) AS n FROM family_photos").get().n, 1);
  db.exec("DELETE FROM family_photos WHERE id='p'");
  assert.equal(db.prepare("SELECT count(*) AS n FROM family_photo_comments").get().n, 0);
  assert.equal(db.prepare("SELECT object_key FROM family_photo_deletions").get().object_key, "uploads/photo");
});

test("a conflicting contribution rolls back the new album instead of duplicating it", t => {
  const db = database();
  t.after(() => db.close());
  db.exec("INSERT INTO family_contribution_batches(user_id,request_id,album_id) VALUES ('u','request','a')");
  assert.throws(() => db.exec(`BEGIN;
    INSERT INTO family_albums(id,title) VALUES ('b','Duplicate');
    INSERT INTO family_contribution_batches(user_id,request_id,album_id) VALUES ('u','request','b');
    COMMIT;`), /UNIQUE/);
  db.exec("ROLLBACK");
  assert.equal(db.prepare("SELECT count(*) AS n FROM family_albums").get().n, 1);
});
