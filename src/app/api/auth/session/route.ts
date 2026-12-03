import { getCurrentUser } from "@/lib/user-auth";


export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  return Response.json(
    user ? { authenticated: true, user } : { authenticated: false, user: null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
