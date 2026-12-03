import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    await query('SELECT id FROM family_albums LIMIT 1');
    return NextResponse.json({ service: 'nha-cua-gau', runtime: 'cloudflare-workers', status: 'ok' }, { headers });
  } catch {
    return NextResponse.json({ service: 'nha-cua-gau', status: 'unavailable' }, { status: 503, headers });
  }
}
