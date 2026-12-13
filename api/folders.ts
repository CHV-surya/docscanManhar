import {
  getSql,
  getQueryParam,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse
} from './_lib/neon.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  try {
    const sql = getSql();

    if (req.method === 'GET') {
      const rows = await sql`SELECT name FROM public.folders ORDER BY name ASC`;
      return sendJson(res, 200, { folders: rows.map((r: any) => r.name as string) });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody<{ name?: string }>(req);
      const clean = (body.name || '').trim();
      if (!clean) {
        const rows = await sql`SELECT name FROM public.folders ORDER BY name ASC`;
        return sendJson(res, 200, { folders: rows.map((r: any) => r.name as string) });
      }

      const existing = await sql`
        SELECT name FROM public.folders WHERE LOWER(name) = LOWER(${clean}) LIMIT 1
      `;
      if (existing.length > 0) {
        return sendJson(res, 409, { error: 'Folder already exists' });
      }

      await sql`INSERT INTO public.folders (name) VALUES (${clean})`;
      const rows = await sql`SELECT name FROM public.folders ORDER BY name ASC`;
      return sendJson(res, 201, { folders: rows.map((r: any) => r.name as string) });
    }

    if (req.method === 'DELETE') {
      let name = getQueryParam(req, 'name');
      if (!name) {
        const body = await readJsonBody<{ name?: string }>(req);
        name = body.name;
      }

      if (!name) {
        return sendJson(res, 400, { error: 'Folder name is required.' });
      }

      await sql`UPDATE public.inventory_scans SET folder = NULL, updated_at = NOW() WHERE folder = ${name}`;
      await sql`DELETE FROM public.folders WHERE name = ${name}`;

      const rows = await sql`SELECT name FROM public.folders ORDER BY name ASC`;
      return sendJson(res, 200, { folders: rows.map((r: any) => r.name as string) });
    }

    return sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err: any) {
    console.error('API /api/folders error:', err);
    return sendJson(res, 500, { error: err?.message || 'Folder request failed' });
  }
}
