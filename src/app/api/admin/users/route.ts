import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { query } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({error:"Không có quyền"},{status:401});
  const rows=await query("SELECT id,display_name,email,avatar_url,family_access_status AS status,family_access_note AS note,created_at,last_login_at FROM users WHERE google_sub IS NOT NULL ORDER BY CASE family_access_status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT 500");
  return NextResponse.json({users:rows},{headers:{"Cache-Control":"no-store"}});
}
