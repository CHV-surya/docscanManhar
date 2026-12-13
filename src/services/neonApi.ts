import type { AppConfig, DocumentRecord } from '../types/document';

const CONFIG_STORAGE_KEY = 'docuscan_app_config';

export const getStoredConfig = (): AppConfig => {
  const saved = localStorage.getItem(CONFIG_STORAGE_KEY);
  let config: AppConfig = {
    geminiKey: '',
    passcode: '1234',
  };

  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      config = {
        ...config,
        ...parsed,
      };
    } catch {
      // fallback to default
    }
  }

  return config;
};

export const saveConfig = (config: AppConfig) => {
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
};

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const isNonRetryableStatus = (status: number): boolean =>
  status === 400 || status === 401 || status === 403 || status === 404 || status === 409 || status === 413 || status === 422;

const fetchWithRetry = async (
  input: RequestInfo | URL,
  init?: RequestInit,
  maxAttempts: number = 3
): Promise<Response> => {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(input, init);
      if (res.ok || isNonRetryableStatus(res.status) || attempt === maxAttempts) {
        return res;
      }
      console.warn(`Request attempt ${attempt} returned HTTP ${res.status}, retrying...`);
    } catch (err) {
      lastError = err;
      if (attempt === maxAttempts) {
        throw err;
      }
      console.warn(`Network error on attempt ${attempt}, retrying...`, err);
    }
    await delay(attempt * 600);
  }

  throw lastError || new Error('Request failed');
};

const parseErrorMessage = async (res: Response, fallback: string): Promise<string> => {
  try {
    const text = await res.text();
    if (text) {
      try {
        const data = JSON.parse(text);
        if (data?.error) return String(data.error);
        if (data?.message) return String(data.message);
      } catch {
        const trimmed = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (trimmed) return `${fallback} (HTTP ${res.status}: ${trimmed.slice(0, 140)})`;
      }
    }
  } catch {
    // ignore read error
  }
  return `${fallback} (HTTP ${res.status})`;
};

/**
 * Tests NeonDB Postgres and Neon Object Storage connectivity via /api/health.
 */
export const testNeonConnection = async (): Promise<{
  success: boolean;
  message: string;
  tableReady?: boolean;
}> => {
  try {
    const res = await fetch('/api/health');
    const data = await res.json();
    return {
      success: Boolean(data.success),
      tableReady: Boolean(data.tableReady),
      message: data.message || (res.ok ? 'Connected to NeonDB!' : 'Failed to connect to NeonDB.'),
    };
  } catch (err: any) {
    return {
      success: false,
      tableReady: false,
      message: err?.message || 'Could not reach NeonDB API endpoint.',
    };
  }
};

/**
 * Uploads an image directly to Neon Object Storage using a server-signed presigned PUT URL.
 * Supports up to 10MB+ without hitting serverless payload limits, with automatic retries.
 */
export const uploadImageToNeonStorage = async (file: File): Promise<string> => {
  if (!file || file.size === 0) {
    throw new Error('Captured image is empty (0 bytes). Please capture or select the photo again.');
  }

  const contentType = file.type || 'image/jpeg';

  // 1. Request a short-lived presigned PUT URL from our server API
  const presignRes = await fetchWithRetry('/api/upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: file.name || 'scan.jpg',
      contentType,
    }),
  });

  if (!presignRes.ok) {
    throw new Error(await parseErrorMessage(presignRes, 'Failed to prepare Neon storage upload'));
  }

  const { uploadUrl, publicUrl } = (await presignRes.json()) as {
    uploadUrl: string;
    publicUrl: string;
    key: string;
  };

  // 2. Upload file bytes directly to Neon Object Storage via presigned PUT
  const putRes = await fetchWithRetry(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
    body: file,
  });

  if (!putRes.ok) {
    throw new Error(`Neon Object Storage upload failed (HTTP ${putRes.status})`);
  }

  return publicUrl;
};

/**
 * Removes an uploaded image from Neon Object Storage (used for rollback when DB insert fails).
 */
export const deleteImageFromNeonStorage = async (imageUrl?: string): Promise<void> => {
  if (!imageUrl || imageUrl.startsWith('blob:') || imageUrl.startsWith('data:')) return;
  try {
    await fetch('/api/storage-object', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageUrl }),
    });
  } catch (e) {
    console.warn('Failed to remove image from Neon storage:', e);
  }
};

/**
 * Saves a document record into NeonDB public.inventory_scans.
 */
export const saveDocumentToNeon = async (doc: DocumentRecord): Promise<DocumentRecord> => {
  const res = await fetchWithRetry('/api/documents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: doc.id,
      title: doc.title,
      document_date: doc.document_date,
      image_url: doc.image_url,
      status: doc.status || 'verified',
      raw_text: doc.raw_text,
      folder: doc.folder || null,
      created_at: doc.created_at,
      updated_at: doc.updated_at,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'NeonDB save failed'));
  }

  return { ...doc, synced_to_supabase: true };
};

/**
 * Loads all scan records from NeonDB public.inventory_scans.
 */
export const fetchDocumentsFromNeon = async (): Promise<DocumentRecord[]> => {
  const res = await fetchWithRetry('/api/documents', { method: 'GET' });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'NeonDB fetch failed'));
  }

  const data = (await res.json()) as { documents?: any[] };
  return (data.documents || []).map((scan) => {
    let imgUrl = scan.image_url || '';
    if (imgUrl.startsWith('blob:')) {
      imgUrl = '';
    }
    return {
      id: scan.id,
      title: scan.title || 'Untitled Document',
      document_date: scan.document_date || new Date(scan.created_at || Date.now()).toISOString().split('T')[0],
      image_url: imgUrl,
      status: scan.status || 'verified',
      raw_text: scan.raw_text || '',
      items: [],
      folder: scan.folder || undefined,
      created_at: scan.created_at || new Date().toISOString(),
      updated_at: scan.updated_at || new Date().toISOString(),
      synced_to_supabase: true,
    };
  });
};

/**
 * Deletes a document from NeonDB and removes its image from Neon Object Storage.
 */
export const deleteDocumentFromNeon = async (id: string, imageUrl?: string): Promise<boolean> => {
  const res = await fetchWithRetry('/api/documents', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, imageUrl }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to delete scan from NeonDB'));
  }
  return true;
};

/**
 * Updates document metadata in NeonDB.
 */
export const updateDocumentInNeon = async (doc: DocumentRecord): Promise<boolean> => {
  const res = await fetchWithRetry('/api/documents', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: doc.id,
      title: doc.title,
      document_date: doc.document_date,
      raw_text: doc.raw_text,
      folder: doc.folder || null,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to update scan in NeonDB'));
  }
  return true;
};

/**
 * Folder CRUD via NeonDB /api/folders.
 */
export const fetchFoldersFromNeon = async (): Promise<string[]> => {
  const res = await fetchWithRetry('/api/folders', { method: 'GET' });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to fetch folders'));
  }
  const data = (await res.json()) as { folders?: string[] };
  return data.folders || [];
};

export const createFolderInNeon = async (name: string): Promise<string[]> => {
  const res = await fetch('/api/folders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to create folder'));
  }
  const data = (await res.json()) as { folders?: string[] };
  return data.folders || [];
};

export const deleteFolderInNeon = async (name: string): Promise<string[]> => {
  const res = await fetch('/api/folders', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to delete folder'));
  }
  const data = (await res.json()) as { folders?: string[] };
  return data.folders || [];
};
