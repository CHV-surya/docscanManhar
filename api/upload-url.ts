import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  getS3Client,
  getStorageConfig,
  getPublicObjectUrl,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse
} from './_lib/neon.js';

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'application/pdf': 'pdf',
};

const getSafeExt = (fileName?: string, contentType?: string): string => {
  const parts = (fileName || '').split('.');
  if (parts.length > 1) {
    const raw = parts[parts.length - 1].toLowerCase().replace(/[^a-z0-9]/g, '');
    if (raw.length >= 2 && raw.length <= 5) {
      return raw;
    }
  }
  return MIME_TO_EXT[(contentType || '').toLowerCase()] || 'jpg';
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  try {
    const body = await readJsonBody<{ fileName?: string; contentType?: string }>(req);
    const contentType = body.contentType || 'image/jpeg';
    const ext = getSafeExt(body.fileName, contentType);
    const key = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}.${ext}`;

    const { bucket } = getStorageConfig();
    const s3 = getS3Client();

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    });

    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
    const publicUrl = getPublicObjectUrl(key);

    return sendJson(res, 200, {
      uploadUrl,
      publicUrl,
      key,
      contentType,
    });
  } catch (err: any) {
    console.error('API /api/upload-url error:', err);
    return sendJson(res, 500, { error: err?.message || 'Failed to generate upload URL' });
  }
}
