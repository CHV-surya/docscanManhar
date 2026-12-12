import type { DocumentRecord } from '../types/document';
import {
  fetchFoldersFromNeon,
  createFolderInNeon,
  deleteFolderInNeon
} from './neonApi';

/**
 * Get all folders from NeonDB folders table
 */
export const getFolders = async (): Promise<string[]> => {
  try {
    return await fetchFoldersFromNeon();
  } catch (error) {
    console.error('Error fetching folders from NeonDB:', error);
    return [];
  }
};

/**
 * Add a new folder to NeonDB folders table
 */
export const addFolder = async (folderName: string): Promise<string[]> => {
  const clean = folderName.trim();
  if (!clean) {
    return await getFolders();
  }
  return await createFolderInNeon(clean);
};

/**
 * Delete a folder from NeonDB and unassign all documents from it
 */
export const deleteFolder = async (folderName: string): Promise<string[]> => {
  return await deleteFolderInNeon(folderName);
};

/**
 * Group documents by folder
 */
export const groupDocumentsByFolder = (documents: DocumentRecord[]): Map<string, DocumentRecord[]> => {
  const grouped = new Map<string, DocumentRecord[]>();

  // Initialize with "Uncategorized" for documents without folders
  grouped.set('Uncategorized', []);

  documents.forEach(doc => {
    const folder = doc.folder || 'Uncategorized';
    if (!grouped.has(folder)) {
      grouped.set(folder, []);
    }
    grouped.get(folder)!.push(doc);
  });

  return grouped;
};
