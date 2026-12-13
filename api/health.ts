import { HeadBucketCommand } from '@aws-sdk/client-s3';
import {
  getSql,
  getS3Client,
  getStorageConfig,
  sendJson,
  type ApiRequest,
  type ApiResponse
} from './_lib/neon.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { success: false, message: 'Method not allowed' });
  }

  try {
    const sql = getSql();
    const [scanCountRow] = await sql`SELECT COUNT(*)::int AS count FROM public.inventory_scans`;
    const [folderCountRow] = await sql`SELECT COUNT(*)::int AS count FROM public.folders`;

    let storageStatus = 'Storage bucket ready';
    try {
      const { bucket } = getStorageConfig();
      const s3 = getS3Client();
      await s3.send(new HeadBucketCommand({ Bucket: bucket }));
    } catch (storageErr: any) {
      storageStatus = `Storage warning: ${storageErr?.message || 'Bucket check failed'}`;
    }

    return sendJson(res, 200, {
      success: true,
      tableReady: true,
      scansCount: scanCountRow?.count ?? 0,
      foldersCount: folderCountRow?.count ?? 0,
      message: `✓ Connected to NeonDB (${scanCountRow?.count ?? 0} scans, ${folderCountRow?.count ?? 0} folders) & Neon Object Storage (${storageStatus})!`
    });
  } catch (err: any) {
    console.error('Neon health check failed:', err);
    return sendJson(res, 500, {
      success: false,
      tableReady: false,
      message: `NeonDB Error: ${err?.message || 'Failed to connect to NeonDB'}`
    });
  }
}
