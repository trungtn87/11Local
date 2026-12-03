import { query } from "@/lib/db";
import { getCurrentUser } from "@/lib/user-auth";
import { isAdmin } from "@/lib/admin-auth";
import { isUuid } from "@/lib/family-contribution";
import { choosePhotoView, galleryPosition, photoHref, type PhotoView } from "@/lib/photo-navigation";

type PhotoRow={
  id:string;album_id:string;place_id:string|null;milestone_id:string|null;
  title:string;caption:string;uploaded_by:string;uploader_name:string;
  taken_on:string|null;place_title:string|null;milestone_title:string|null;
};

async function photoIds(view:PhotoView):Promise<string[]> {
  let sql:string;
  if(view.kind==="place") {
    sql="SELECT p.id FROM family_photos p JOIN family_albums a ON a.id=p.album_id AND a.archived_at IS NULL JOIN family_places pl ON pl.id=p.place_id AND pl.kind='memory' AND pl.visibility=1 AND pl.archived_at IS NULL WHERE p.place_id=?1 AND p.status='approved' ORDER BY p.taken_on DESC NULLS LAST,p.created_at DESC,p.id DESC";
  } else if(view.kind==="milestone") {
    sql="SELECT p.id FROM family_photos p JOIN family_albums a ON a.id=p.album_id AND a.archived_at IS NULL WHERE p.milestone_id=?1 AND p.status='approved' ORDER BY p.taken_on DESC NULLS LAST,p.created_at DESC,p.id DESC";
  } else {
    sql="SELECT p.id FROM family_photos p JOIN family_albums a ON a.id=p.album_id AND a.archived_at IS NULL WHERE p.album_id=?1 AND p.status='approved' ORDER BY p.created_at DESC,p.id DESC";
  }
  const rows=await query(sql,[view.id]);
  return rows.map(row=>String(row.id));
}

export async function photoView(request: Request, id: string) {
  const filters = new URL(request.url).searchParams;
  if(!isUuid(id))return null;
  const [user,admin,rows]=await Promise.all([
    getCurrentUser(request),isAdmin(request),
    query(
      "SELECT p.id,p.album_id,p.place_id,p.milestone_id,p.title,p.caption,p.uploaded_by,p.taken_on,COALESCE(u.display_name,'Gia đình Gấu') AS uploader_name,pl.title AS place_title,m.title AS milestone_title FROM family_photos p JOIN family_albums a ON a.id=p.album_id LEFT JOIN users u ON u.id=p.uploaded_by LEFT JOIN family_places pl ON pl.id=p.place_id LEFT JOIN family_milestones m ON m.id=p.milestone_id WHERE p.id=?1 AND p.status='approved' AND a.archived_at IS NULL",
      [id]
    )
  ]);
  if(!rows.length)return null;
  const p=rows[0] as unknown as PhotoRow;
  let view=choosePhotoView(filters.get("view") ?? undefined,filters.get("group") ?? undefined,{
    albumId:p.album_id,placeId:p.place_id,milestoneId:p.milestone_id
  });
  let ids=await photoIds(view);
  // A hidden/archived place is never treated as a public photo collection.
  if(!ids.includes(id)) {
    view={kind:"album",id:p.album_id};
    ids=await photoIds(view);
  }
  const position=galleryPosition(ids,id);
  const backHref=view.kind==="place"?"/ky-niem/dia-diem/"+view.id:
    view.kind==="milestone"?"/ky-niem/thoi-gian/"+view.id:"/album/"+view.id;
  const backLabel=view.kind==="place"?"Quay lại địa điểm":
    view.kind==="milestone"?"Quay lại mốc thời gian":"Quay lại album";

  return {
    id, title:p.title||"", caption:p.caption||"",
    canEdit:admin||Boolean(user&&user.id===p.uploaded_by),
    canComment:Boolean(user), userId:user?.id||null, admin,
    backHref, backLabel, position:position.position, total:position.total,
    previousHref:position.previousId?photoHref(position.previousId,view):null,
    nextHref:position.nextId?photoHref(position.nextId,view):null,
    uploaderName:p.uploader_name, takenOn:p.taken_on,
    placeTitle:p.place_title, milestoneTitle:p.milestone_title,
  };
}
