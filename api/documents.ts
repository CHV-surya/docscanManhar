import {
  getSql,
  deleteStorageObjectByUrlOrKey,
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
      const rows = await sql`
        SELECT
          id,
          title,
          to_char(document_date, 'YYYY-MM-DD') AS document_date,
          image_url,
          status,
          raw_text,
          folder,
          created_at,
          updated_at
        FROM public.inventory_scans
        ORDER BY created_at DESC
      `;
      return sendJson(res, 200, { documents: rows });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody<{
        id: string;
        title: string;
        document_date?: string;
        image_url?: string;
        status?: string;
        raw_text?: string;
        folder?: string | null;
        created_at?: string;
        updated_at?: string;
      }>(req);

      if (!body.id || !body.title) {
        return sendJson(res, 400, { error: 'Document id and title are required.' });
      }

      const nowIso = new Date().toISOString();
      const docDate = body.document_date || nowIso.split('T')[0];

      await sql`
        INSERT INTO public.inventory_scans (
          id, title, document_date, image_url, status, raw_text, folder, created_at, updated_at
        ) VALUES (
          ${body.id},
          ${body.title},
          ${docDate},
          ${body.image_url || ''},
          ${body.status || 'verified'},
          ${body.raw_text || ''},
          ${body.folder || null},
          ${body.created_at || nowIso},
          ${body.updated_at || nowIso}
        )
        ON CONFLICT (id) DO UPDATE SET
          title = EXCLUDED.title,
          document_date = EXCLUDED.document_date,
          image_url = EXCLUDED.image_url,
          status = EXCLUDED.status,
          raw_text = EXCLUDED.raw_text,
          folder = EXCLUDED.folder,
          updated_at = EXCLUDED.updated_at
      `;

      return sendJson(res, 200, { success: true });
    }

    if (req.method === 'PATCH') {
      const body = await readJsonBody<{
        id: string;
        title?: string;
        document_date?: string;
        raw_text?: string;
        folder?: string | null;
      }>(req);

      if (!body.id) {
        return sendJson(res, 400, { error: 'Document id is required.' });
      }

      await sql`
        UPDATE public.inventory_scans
        SET
          title = COALESCE(${body.title ?? null}, title),
          document_date = COALESCE(${body.document_date ?? null}::date, document_date),
          raw_text = COALESCE(${body.raw_text ?? null}, raw_text),
          folder = ${body.folder || null},
          updated_at = NOW()
        WHERE id = ${body.id}
      `;

      return sendJson(res, 200, { success: true });
    }

    if (req.method === 'DELETE') {
      let id = getQueryParam(req, 'id');
      let imageUrl = getQueryParam(req, 'imageUrl');

      if (!id) {
        const body = await readJsonBody<{ id?: string; imageUrl?: string }>(req);
        id = body.id;
        imageUrl = imageUrl || body.imageUrl;
      }

      if (!id) {
        return sendJson(res, 400, { error: 'Document id is required.' });
      }

      const [existing] = await sql`
        SELECT image_url FROM public.inventory_scans WHERE id = ${id}
      `;

      await sql`DELETE FROM public.inventory_scans WHERE id = ${id}`;

      const urlToDelete = imageUrl || (existing?.image_url as string | undefined);
      if (urlToDelete) {
        try {
          await deleteStorageObjectByUrlOrKey(urlToDelete);
        } catch (storageErr) {
          console.warn('Failed to remove deleted scan image from Neon storage:', storageErr);
        }
      }

      return sendJson(res, 200, { success: true });
    }

    return sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err: any) {
    console.error('API /api/documents error:', err);
    return sendJson(res, 500, { error: err?.message || 'Database request failed' });
  }
}
