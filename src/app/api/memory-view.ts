import { query } from "@/lib/db";
import { isUuid } from "@/lib/family-contribution";

type PhotoRow = { id: string; caption: string; taken_on: string | null; album_id: string; album_title: string };
type MemoryRow = { title: string; description: string; happened_on: string | null; album_id: string | null };

export async function memoryView(nhom: string, id: string) {
  const isPlace = nhom === "dia-diem";
  if ((!isPlace && nhom !== "thoi-gian") || !isUuid(id)) return null;

  const results = isPlace
    ? await query(`SELECT title, description, visited_on AS happened_on, album_id
      FROM family_places WHERE id=?1 AND kind='memory'
      AND visibility=1 AND archived_at IS NULL`, [id])
    : await query(`SELECT title, details AS description, event_date AS happened_on, album_id
      FROM family_milestones WHERE id=?1`, [id]);
  if (!results.length) return null;
  const memory = results[0] as unknown as MemoryRow;

  // Use the photo's own place/milestone association, not all photos in related albums.
  const photoColumn = isPlace ? "place_id" : "milestone_id";
  const photos = await query(`SELECT p.id,p.caption,p.taken_on,
      a.id AS album_id,a.title AS album_title
    FROM family_photos p JOIN family_albums a ON a.id=p.album_id AND a.archived_at IS NULL
    WHERE p.${photoColumn}=?1 AND p.status='approved'
    ORDER BY p.taken_on DESC NULLS LAST,p.created_at DESC,p.id DESC`, [id]) as unknown as PhotoRow[];
  return { memory, photos, isPlace, id };
}
