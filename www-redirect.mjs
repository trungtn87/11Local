export default {
  fetch(request) {
    const url = new URL(request.url);
    url.hostname = "gaufamily.io.vn";
    url.protocol = "https:";
    return Response.redirect(url, 308);
  },
};
