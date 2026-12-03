import type { Album } from "@/lib/family";

export function homeData(albumItems: Album[]) {
  // Draw only from published covers, once for each home navigation.
  const covers = albumItems.filter(album => Boolean(album.cover_id));
  for (let index = covers.length - 1; index > 0; index--) {
    const pick = Math.floor(Math.random() * (index + 1));
    [covers[index], covers[pick]] = [covers[pick], covers[index]];
  }
  return { albumItems, heroAlbums: covers.slice(0, 3) };
}
