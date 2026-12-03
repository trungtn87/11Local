import { query } from "@/lib/db";
import { isAdmin } from "@/lib/admin-auth";

type Album = { id: string; title: string };
type Photo = { id: string; caption: string; album_title: string; uploader: string };

export async function adminDashboard(request: Request) {
  if (!isAdmin(request)) return { authenticated: false, albums: [] as Album[], photos: [] as Photo[] };
  const [albums, photos] = await Promise.all([
    query<Album>("SELECT id,title FROM family_albums WHERE archived_at IS NULL ORDER BY created_at DESC"),
    query<Photo>(
      "SELECT p.id,p.caption,a.title AS album_title,COALESCE(u.display_name,'Thành viên') AS uploader FROM family_photos p JOIN family_albums a ON a.id=p.album_id LEFT JOIN users u ON u.id=p.uploaded_by WHERE p.status='approved' ORDER BY p.created_at DESC LIMIT 300"
    ),
  ]);

  return { authenticated: true, albums, photos };
}
