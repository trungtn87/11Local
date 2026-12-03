import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { db, query, statement } from "@/lib/db";
import { isUuid } from "@/lib/family-contribution";
import { parseMapPlace, type MapPlaceInput } from "@/lib/map-place";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

async function inputBody(request: Request) {
  if (!(request.headers.get("content-type") || "").startsWith("application/json")) return null;
  if (Number(request.headers.get("content-length") || "0") > 32768) return null;
  const input: unknown = await request.json().catch(() => null);
  return input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : null;
}

export async function GET() {
  if (!(await isAdmin())) return fail("Không có quyền quản trị", 401);
  try {
    const [places, albums] = await Promise.all([
      query(`SELECT p.id,p.title,p.description,p.address,p.latitude,p.longitude,p.category,p.kind,
        p.visibility,p.visited_on,p.archived_at,
        (SELECT json_group_array(album_id) FROM (SELECT l.album_id FROM family_place_albums l
          WHERE l.place_id=p.id ORDER BY l.created_at ASC)) AS album_ids
        FROM family_places p ORDER BY p.created_at DESC LIMIT 2000`),
      query("SELECT id,title FROM family_albums WHERE archived_at IS NULL ORDER BY created_at DESC LIMIT 1000"),
    ]);
    return NextResponse.json({ places: places.map(place => ({ ...place, visibility: Boolean(place.visibility), album_ids: JSON.parse(String(place.album_ids)) })), albums }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail("Không tải được địa điểm. Vui lòng thử lại.", 500);
  }
}

function replaceAlbums(id: string, data: MapPlaceInput) {
  const ids = JSON.stringify(data.album_ids);
  const exists = "EXISTS (SELECT 1 FROM family_places WHERE id=?1 AND archived_at IS NULL)";
  return [
    statement(`INSERT INTO family_write_assertion(ok) SELECT NOT (${exists}) OR
      (SELECT count(*) FROM family_albums WHERE archived_at IS NULL AND id IN (SELECT value FROM json_each(?2)))=json_array_length(?2)`, [id, ids]),
    statement("DELETE FROM family_write_assertion"),
    statement(`DELETE FROM family_place_albums WHERE place_id=?1 AND ${exists}`, [id]),
    statement(`INSERT INTO family_place_albums(place_id,album_id)
      SELECT ?1,value FROM json_each(?2) WHERE ${exists}`, [id, ids]),
  ];
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return fail("Không có quyền quản trị", 401);
  const body = await inputBody(request);
  if (!body) return fail("Yêu cầu không hợp lệ");
  const parsed = parseMapPlace(body);
  if ("error" in parsed) return fail(parsed.error);
  const data = parsed.data;
  try {
    const id = crypto.randomUUID();
    await db().batch([
      statement(
        `INSERT INTO family_places(id,title,description,address,latitude,longitude,category,kind,visibility,visited_on,album_id)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)`,
        [id,data.title,data.description,data.address,data.latitude,data.longitude,data.category,data.kind,
          data.visibility,data.visited_on,data.album_ids[0] ?? null],
      ),
      ...replaceAlbums(id, data),
    ]);
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch {
    return fail("Không thể thêm địa điểm. Kiểm tra album liên quan.", 400);
  }
}

export async function PATCH(request: Request) {
  if (!(await isAdmin())) return fail("Không có quyền quản trị", 401);
  const body = await inputBody(request);
  if (!body || !isUuid(body.id)) return fail("ID địa điểm không hợp lệ");
  const id = body.id;
  if (body.restore === true) {
    try {
      const rows = await query("UPDATE family_places SET archived_at=NULL WHERE id=?1 RETURNING id", [id]);

      return rows.length ? NextResponse.json({ ok: true }) : fail("Không tìm thấy địa điểm", 404);
    } catch {
      return fail("Không thể khôi phục địa điểm", 500);
    }
  }
  const parsed = parseMapPlace(body);
  if ("error" in parsed) return fail(parsed.error);
  const data = parsed.data;
  try {
    const [updated] = await db().batch([
      statement(
        `UPDATE family_places SET title=?1,description=?2,address=?3,latitude=?4,longitude=?5,
           category=?6,kind=?7,visibility=?8,visited_on=?9,album_id=?10
         WHERE id=?11 AND archived_at IS NULL RETURNING id`,
        [data.title,data.description,data.address,data.latitude,data.longitude,data.category,data.kind,
          data.visibility,data.visited_on,data.album_ids[0] ?? null,id],
      ),
      ...replaceAlbums(id, data),
    ]);
    return updated.results.length ? NextResponse.json({ ok: true }) : fail("Không tìm thấy địa điểm", 404);
  } catch {
    return fail("Không thể cập nhật địa điểm. Kiểm tra album liên quan.", 400);
  }
}

export async function DELETE(request: Request) {
  if (!(await isAdmin())) return fail("Không có quyền quản trị", 401);
  const body = await inputBody(request);
  if (!body || !isUuid(body.id)) return fail("ID địa điểm không hợp lệ");
  try {
    // Archive instead of deleting photo links or historical family visits.
    const rows = await query(
      "UPDATE family_places SET archived_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),visibility=0 WHERE id=?1 AND archived_at IS NULL RETURNING id",
      [body.id]);

    return rows.length ? NextResponse.json({ ok: true }) : fail("Không tìm thấy địa điểm", 404);
  } catch {
    return fail("Không thể lưu trữ địa điểm", 500);
  }
}
