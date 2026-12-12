import type { IncomingMessage, ServerResponse } from 'node:http';
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';

export interface ApiRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

export type ApiResponse = ServerResponse;

let cachedSqlUrl = '';
let cachedSql: NeonQueryFunction<false, false> | null = null;

export const getSql = (): NeonQueryFunction<false, false> => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured on the server.');
  }
  if (!cachedSql || cachedSqlUrl !== databaseUrl) {
    cachedSqlUrl = databaseUrl;
    cachedSql = neon(databaseUrl);
  }
  return cachedSql;
};

export const getStorageConfig = () => {
  const endpoint = (process.env.NEON_STORAGE_ENDPOINT || '').replace(/\/+$/, '');
  const region = process.env.NEON_STORAGE_REGION || 'ap-southeast-1';
  const bucket = process.env.NEON_STORAGE_BUCKET || 'scans';
  const accessKeyId = process.env.NEON_STORAGE_ACCESS_KEY_ID || '';
  const secretAccessKey = process.env.NEON_STORAGE_SECRET_ACCESS_KEY || '';

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error(
      'Neon Object Storage is not configured (missing NEON_STORAGE_ENDPOINT, NEON_STORAGE_ACCESS_KEY_ID, or NEON_STORAGE_SECRET_ACCESS_KEY).'
    );
  }

  return { endpoint, region, bucket, accessKeyId, secretAccessKey };
};

let cachedS3Key = '';
let cachedS3: S3Client | null = null;

export const getS3Client = () => {
  const { endpoint, region, accessKeyId, secretAccessKey } = getStorageConfig();
  const cacheKey = `${endpoint}|${region}|${accessKeyId}`;
  if (!cachedS3 || cachedS3Key !== cacheKey) {
    cachedS3Key = cacheKey;
    cachedS3 = new S3Client({
      region,
      endpoint,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
      forcePathStyle: true,
      requestChecksumCalculation: 'WHEN_REQUIRED',
    });
  }
  return cachedS3;
};

export const getPublicObjectUrl = (key: string): string => {
  const { endpoint, bucket } = getStorageConfig();
  return `${endpoint}/${bucket}/${encodeURIComponent(key)}`;
};

export const extractObjectKeyFromUrl = (imageUrl?: string): string | null => {
  if (!imageUrl || imageUrl.startsWith('blob:') || imageUrl.startsWith('data:')) {
    return null;
  }
  try {
    const url = new URL(imageUrl);
    const segments = url.pathname.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    return last ? decodeURIComponent(last) : null;
  } catch {
    const parts = imageUrl.split('/');
    const last = parts[parts.length - 1]?.split('?')[0];
    return last ? decodeURIComponent(last) : null;
  }
};

export const deleteStorageObjectByUrlOrKey = async (imageUrl?: string, key?: string): Promise<void> => {
  const objectKey = key || extractObjectKeyFromUrl(imageUrl);
  if (!objectKey) return;

  const { bucket } = getStorageConfig();
  const s3 = getS3Client();
  await s3.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: objectKey,
    })
  );
};

export const sendJson = (res: ApiResponse, statusCode: number, payload: unknown): void => {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
};

export const readJsonBody = async <T = Record<string, unknown>>(req: ApiRequest): Promise<T> => {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      return (req.body ? JSON.parse(req.body) : {}) as T;
    }
    return req.body as T;
  }

  return new Promise<T>((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 5 * 1024 * 1024) {
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve((raw ? JSON.parse(raw) : {}) as T);
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
};

export const getQueryParam = (req: ApiRequest, key: string): string | undefined => {
  if (req.query && req.query[key] !== undefined) {
    const val = req.query[key];
    return Array.isArray(val) ? val[0] : val;
  }
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    return url.searchParams.get(key) ?? undefined;
  } catch {
    return undefined;
  }
};
