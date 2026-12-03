import { isSecure, setCookie } from "@/lib/http";
import { userCookie } from "@/lib/user-auth";

export async function POST(request: Request) {
  const response = Response.json({ ok: true });
  setCookie(response, userCookie.name, "", { path: "/", maxAge: 0, httpOnly: true, secure: isSecure(request), sameSite: "lax" });
  return response;
}
