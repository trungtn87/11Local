import { query } from '@/lib/db';


export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    await query('SELECT id FROM family_albums LIMIT 1');
    return Response.json({ service: 'nha-cua-gau', runtime: 'cloudflare-workers', status: 'ok' }, { headers });
  } catch {
    return Response.json({ service: 'nha-cua-gau', status: 'unavailable' }, { status: 503, headers });
  }
}
