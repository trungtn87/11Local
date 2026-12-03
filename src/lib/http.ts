export function getCookie(request: Request, name: string) {
  const prefix = name + "=";
  for (const field of (request.headers.get("Cookie") ?? "").split(";")) {
    const cookie = field.trimStart();
    if (cookie.startsWith(prefix)) return cookie.slice(prefix.length);
  }
}

export function isSecure(request: Request) {
  return new URL(request.url).protocol === "https:";
}

type CookieOptions = { path: "/"; maxAge: number; secure?: boolean; httpOnly?: boolean; sameSite?: "lax" | "strict" };

export function setCookie(response: Response, name: string, value: string, options: CookieOptions) {
  const parts = [`${name}=${value}`, `Path=${options.path}`, `Max-Age=${options.maxAge}`];
  if (options.httpOnly) parts.push("HttpOnly");
  if (options.secure) parts.push("Secure");
  if (options.sameSite) parts.push("SameSite=" + options.sameSite);
  response.headers.append("Set-Cookie", parts.join("; "));
}

export function redirect(url: URL) {
  return new Response(null, { status: 307, headers: { Location: url.href, "Cache-Control": "no-store" } });
}
