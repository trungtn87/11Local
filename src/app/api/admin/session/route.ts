import { isSecure, setCookie } from "@/lib/http";
import { adminCookie, createAdminSession, isAdmin, verifyAdminPassword } from "@/lib/admin-auth";

export async function GET(request: Request) { return Response.json({ authenticated: isAdmin(request) }); }
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  if (!verifyAdminPassword(typeof body.password === "string" ? body.password : ""))
    return Response.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });
  const response = Response.json({ authenticated: true });
  setCookie(response, adminCookie.name, createAdminSession(), { httpOnly: true, secure: isSecure(request), sameSite: "strict", path: "/", maxAge: adminCookie.maxAge });
  return response;
}
export async function DELETE(request: Request) {
  const response = Response.json({ authenticated: false });
  setCookie(response, adminCookie.name, "", { httpOnly: true, secure: isSecure(request), sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}
