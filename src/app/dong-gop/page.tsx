import Link from "@/components/link";
import { useLoaderData, useSearchParams } from "react-router-dom";
import type { Album, Place, Milestone } from "@/lib/family";
import {UploadForm} from "@/components/upload-form";
import {GauEmptyMascot} from "@/components/gau-mascot";


export const metadata = {title:"Góp kỷ niệm | Gia đình Gấu"};

export default function Contribute() {
  const { authorized, items, pins, events } = useLoaderData() as {
    authorized: boolean; items: Album[]; pins: Place[]; events: Milestone[];
  };
  const [params] = useSearchParams();
  return <main className="wrap narrow">
    <div className="page-title">
      <p className="eyebrow">💝 Cùng góp kỷ niệm</p>
      <h1>Gửi ảnh và câu chuyện cho Gấu</h1>
      <p>Thành viên Google đã được duyệt có thể tạo album, ghim địa điểm, thêm cột mốc trên cây thời gian và đăng ảnh ngay, không chờ duyệt nội dung.</p>
    </div>
    {!authorized ? <div className="empty-scrapbook">
      <GauEmptyMascot width={104} height={96} className="empty-mascot"/>
      <h2>Đăng nhập để cùng lưu giữ kỷ niệm</h2>
      <p>Tài khoản cần được Admin gia đình phê duyệt trước khi đăng ảnh hoặc thêm nội dung.</p>
      <div className="empty-actions">
        <a className="primary" href="/api/auth/google/start?returnTo=%2Fdong-gop">Đăng nhập Google</a>
        <Link className="secondary" href="/album">Xem album</Link>
      </div>
    </div> : <UploadForm albums={items} places={pins} milestones={events} selected={params.get("album") ?? undefined}/>}
  </main>;
}
