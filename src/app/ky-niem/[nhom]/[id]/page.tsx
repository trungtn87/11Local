import Link from "@/components/link";
import { useLoaderData } from "react-router-dom";
import type { memoryView } from "@/app/api/memory-view";

export default function MemoryPhotos() {
  const { memory, photos, isPlace, id } = useLoaderData() as NonNullable<Awaited<ReturnType<typeof memoryView>>>;
  const backHref = isPlace ? "/ban-do" : "/dong-thoi-gian";

  return <main className="wrap">
    <div className="page-title">
      <p className="eyebrow"><Link href={backHref}>← {isPlace ? "Về bản đồ" : "Về cây thời gian"}</Link></p>
      <h1>{memory.title}</h1>
      {memory.happened_on && <p>📅 {memory.happened_on}</p>}
      <p>{photos.length} ảnh kỷ niệm</p>
      {memory.description && <p>{memory.description}</p>}
    </div>
    {photos.length > 0 ? <div className="photo-grid">
      {photos.map(photo => <figure key={photo.id}>
        <Link href={`/anh/${photo.id}?view=${isPlace ? "place" : "milestone"}&group=${id}`}>
          <img loading="lazy" src={`/api/photos/${photo.id}`} alt={photo.caption || memory.title} />
        </Link>
        <figcaption>
          {photo.caption || "Kỷ niệm của Gấu"}
          {photo.taken_on && <small>📅 {photo.taken_on}</small>}
          <small><Link href={`/album/${photo.album_id}`}>{photo.album_title}</Link></small>
        </figcaption>
      </figure>)}
    </div> : <div className="empty-scrapbook">
      <h2>Chưa có ảnh gắn trực tiếp với {isPlace ? "địa điểm" : "mốc thời gian"} này</h2>
      <p>Ảnh sẽ xuất hiện khi thành viên đăng ảnh và chọn đúng thông tin liên kết.</p>
      <div className="empty-actions">
        {memory.album_id && <Link className="secondary" href={`/album/${memory.album_id}`}>Xem album liên quan</Link>}
        <Link className="primary" href="/dong-gop">Góp ảnh kỷ niệm</Link>
      </div>
    </div>}
  </main>;
}
