import { isAdmin } from "@/lib/admin-auth";
import { photoBucket, query, statement } from "@/lib/db";

export async function DELETE(request: Request, params: { id: string }) {
  if (!(isAdmin(request))) {
    return Response.json({ error: "Không có quyền" }, { status: 401 });
  }
  const { id } = params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return Response.json({ error: "Ảnh không hợp lệ" }, { status: 400 });
  }
  try {
    const [photo] = await query<{ object_key: string }>(
      "DELETE FROM family_photos WHERE id=?1 RETURNING object_key",
      [id],
    );

    if (photo) {
      try {
        await photoBucket().delete(photo.object_key);
        await statement("DELETE FROM family_photo_deletions WHERE object_key=?1", [photo.object_key]).run();
      } catch {
        // The D1 deletion trigger has queued this object for a scheduled retry.
        console.error("Photo object deletion queued");
      }
    }
    return photo
      ? Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } })
      : Response.json({ error: "Không tìm thấy ảnh" }, { status: 404 });
  } catch {
    return Response.json({ error: "Không thể xóa ảnh" }, { status: 500 });
  }
}
