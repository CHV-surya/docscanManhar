import {
  deleteStorageObjectByUrlOrKey,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse
} from './_lib/neon.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'DELETE') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  try {
    const body = await readJsonBody<{ imageUrl?: string; key?: string }>(req);
    await deleteStorageObjectByUrlOrKey(body.imageUrl, body.key);
    return sendJson(res, 200, { success: true });
  } catch (err: any) {
    console.error('API /api/storage-object error:', err);
    return sendJson(res, 500, { error: err?.message || 'Failed to delete storage object' });
  }
}
