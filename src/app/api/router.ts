import * as adminFamily from "./admin/family/route";
import * as adminPlaces from "./admin/places/route";
import * as adminSession from "./admin/session/route";
import * as adminUsers from "./admin/users/route";
import * as adminUser from "./admin/users/[id]/route";
import * as adminPhoto from "./admin/photos/[id]/route";
import * as authSession from "./auth/session/route";
import * as authLogout from "./auth/logout/route";
import * as googleStart from "./auth/google/start/route";
import * as googleCallback from "./auth/google/callback/route";
import * as contribution from "./family/contributions/route";
import * as health from "./monitor/resources/route";
import * as upload from "./photos/route";
import * as photo from "./photos/[id]/route";
import * as details from "./photos/[id]/details/route";
import * as comments from "./photos/[id]/comments/route";
import * as comment from "./photos/[id]/comments/[commentId]/route";
import { adminView, albumView, contributionView, listAlbums, listMilestones, listPlaces, memoryPage, photoPage } from "./views";

type Handler<Params extends object> = (request: Request, params: Params) => Response | Promise<Response>;
type Methods<Params extends object = object> = Partial<Record<string, Handler<Params>>>;

const exactRoutes: Readonly<Record<string, Methods>> = {
  "/api/admin/family": adminFamily,
  "/api/admin/places": adminPlaces,
  "/api/admin/session": adminSession,
  "/api/admin/users": adminUsers,
  "/api/auth/session": authSession,
  "/api/auth/logout": authLogout,
  "/api/auth/google/start": googleStart,
  "/api/auth/google/callback": googleCallback,
  "/api/family/contributions": contribution,
  "/api/monitor/resources": health,
  "/api/photos": upload,
  "/api/view/albums": { GET: listAlbums },
  "/api/view/places": { GET: listPlaces },
  "/api/view/milestones": { GET: listMilestones },
  "/api/view/contribute": { GET: contributionView },
  "/api/view/admin": { GET: adminView },
};

function dynamicRoute<Params extends object>(
  pattern: RegExp, methods: Methods<Params>, params: (match: RegExpExecArray) => Params,
) {
  return (request: Request, pathname: string) => {
    const match = pattern.exec(pathname);
    return match && dispatch(request, methods, params(match));
  };
}

const id = (m: RegExpExecArray) => ({ id: m[1] });
const dynamicRoutes = [
  dynamicRoute(/^\/api\/admin\/users\/([^/]+)$/, adminUser, id),
  dynamicRoute(/^\/api\/admin\/photos\/([^/]+)$/, adminPhoto, id),
  dynamicRoute(/^\/api\/photos\/([^/]+)$/, photo, id),
  dynamicRoute(/^\/api\/photos\/([^/]+)\/details$/, details, id),
  dynamicRoute(/^\/api\/photos\/([^/]+)\/comments$/, comments, id),
  dynamicRoute(/^\/api\/photos\/([^/]+)\/comments\/([^/]+)$/, comment, m => ({ id: m[1], commentId: m[2] })),
  dynamicRoute(/^\/api\/view\/albums\/([^/]+)$/, { GET: albumView }, id),
  dynamicRoute(/^\/api\/view\/photos\/([^/]+)$/, { GET: photoPage }, id),
  dynamicRoute(/^\/api\/view\/memories\/([^/]+)\/([^/]+)$/, { GET: memoryPage }, m => ({ kind: m[1], id: m[2] })),
];

function dispatch<Params extends object>(request: Request, methods: Methods<Params>, params: Params) {
  const method = request.method === "HEAD" ? "GET" : request.method;
  const handler = Object.hasOwn(methods, method) ? methods[method] : undefined;
  return handler ? handler(request, params) : new Response(null, {
    status: 405, headers: { Allow: Object.keys(methods).join(", "), "Cache-Control": "no-store" },
  });
}

export function api(request: Request, pathname: string) {
  const handlers = exactRoutes[pathname];
  if (handlers && Object.hasOwn(exactRoutes, pathname)) return dispatch(request, handlers, {});
  for (const match of dynamicRoutes) {
    const response = match(request, pathname);
    if (response) return response;
  }
  return Response.json({ error: "Không tìm thấy đường dẫn" }, { status: 404, headers: { "Cache-Control": "no-store" } });
}
