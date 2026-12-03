import { query } from "@/lib/db";

export type Album = {
  id:string;title:string;description:string;event_date:string|null;cover_id:string|null;photo_count:number;
};
export type Place = {
  id:string;title:string;latitude:number;longitude:number;visited_on:string|null;album_id:string|null;
  album_ids:string[];photo_ids:string[];photo_count:number;category:string;kind:"memory"|"curated";description:string;address:string;
};
export type Milestone = {id:string;title:string;details:string;event_date:string;album_id:string|null;photo_count:number};
export type Photo = {
  id:string;title:string;caption:string;created_at:string;uploader_name:string;taken_on:string|null;
  place_title:string|null;milestone_title:string|null;
};

export async function albums():Promise<Album[]> {
    const q="SELECT a.id,a.title,a.description,a.event_date, (SELECT p.id FROM family_photos p WHERE p.album_id=a.id AND p.status='approved' ORDER BY p.created_at LIMIT 1) AS cover_id, (SELECT count(*) FROM family_photos p WHERE p.album_id=a.id AND p.status='approved') AS photo_count FROM family_albums a WHERE a.archived_at IS NULL ORDER BY a.event_date DESC NULLS LAST,a.created_at DESC";
    return (await query(q)) as unknown as Album[];
}
export async function album(id:string) {
    const a=await query("SELECT id,title,description,event_date FROM family_albums WHERE id=?1 AND archived_at IS NULL",[id]);
    if(!a.length)return null;
    const p=await query(
      `SELECT p.id,p.title,p.caption,p.created_at,p.taken_on,
        COALESCE(u.display_name,'Gia đình Gấu') AS uploader_name,
        pl.title AS place_title,m.title AS milestone_title
       FROM family_photos p
       LEFT JOIN users u ON u.id=p.uploaded_by
       LEFT JOIN family_places pl ON pl.id=p.place_id
       LEFT JOIN family_milestones m ON m.id=p.milestone_id
       WHERE p.album_id=?1 AND p.status='approved' ORDER BY p.created_at DESC,p.id DESC`,[id]);
    const row=a[0] as unknown as {id:string;title:string;description:string;event_date:string|null};
    return {...row,photos:p as unknown as Photo[]};
}
export async function places():Promise<Place[]> {
    const r=await query(
      `SELECT pl.id,pl.title,pl.latitude,pl.longitude,pl.visited_on,
        pl.category,pl.kind,pl.description,pl.address,
        COALESCE(
          (SELECT p.album_id FROM family_photos p
           JOIN family_albums a ON a.id=p.album_id AND a.archived_at IS NULL
           WHERE p.place_id=pl.id AND p.status='approved'
           ORDER BY p.created_at DESC LIMIT 1),
          (SELECT a.id FROM family_albums a WHERE a.id=pl.album_id AND a.archived_at IS NULL),
          (SELECT l.album_id FROM family_place_albums l
           JOIN family_albums a ON a.id=l.album_id AND a.archived_at IS NULL
           WHERE l.place_id=pl.id ORDER BY l.created_at LIMIT 1)
        ) AS album_id,
        (SELECT json_group_array(id) FROM (
          SELECT a.id FROM family_albums a
          WHERE a.archived_at IS NULL AND (
            a.id=pl.album_id OR
            EXISTS (SELECT 1 FROM family_place_albums l WHERE l.place_id=pl.id AND l.album_id=a.id) OR
            EXISTS (SELECT 1 FROM family_photos p WHERE p.place_id=pl.id AND p.album_id=a.id AND p.status='approved')
          ) ORDER BY a.event_date DESC NULLS LAST,a.created_at DESC
        )) AS album_ids,
        (SELECT count(*) FROM family_photos p
          JOIN family_albums a ON a.id=p.album_id AND a.archived_at IS NULL
          WHERE p.place_id=pl.id AND p.status='approved') AS photo_count,
        (SELECT json_group_array(id) FROM (SELECT p.id FROM family_photos p
          JOIN family_albums a ON a.id=p.album_id AND a.archived_at IS NULL
          WHERE p.place_id=pl.id AND p.status='approved'
          ORDER BY p.taken_on DESC NULLS LAST,p.created_at DESC LIMIT 8)) AS photo_ids
       FROM family_places pl
       WHERE pl.kind='memory' AND pl.visibility=1 AND pl.archived_at IS NULL
       ORDER BY pl.visited_on DESC NULLS LAST,pl.created_at DESC`);
    return r.map(x => ({ ...x, album_ids: JSON.parse(String(x.album_ids)), photo_ids: JSON.parse(String(x.photo_ids)) })) as Place[];
}
export async function milestones():Promise<Milestone[]> {
    return (await query(
      `SELECT m.id,m.title,m.details,m.event_date,
        COALESCE(
          (SELECT p.album_id FROM family_photos p
           JOIN family_albums a ON a.id=p.album_id AND a.archived_at IS NULL
           WHERE p.milestone_id=m.id AND p.status='approved'
           ORDER BY p.created_at DESC LIMIT 1),
          (SELECT a.id FROM family_albums a WHERE a.id=m.album_id AND a.archived_at IS NULL)
        ) AS album_id,
        (SELECT count(*) FROM family_photos p
          JOIN family_albums a ON a.id=p.album_id AND a.archived_at IS NULL
          WHERE p.milestone_id=m.id AND p.status='approved') AS photo_count
       FROM family_milestones m ORDER BY m.event_date DESC`
    )) as unknown as Milestone[];
}
