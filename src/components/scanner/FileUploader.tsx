import React, { useCallback, useState } from 'react';
import { UploadCloud } from 'lucide-react';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

interface FileUploaderProps {
  onFileSelect: (file: File) => void;
}

export const FileUploader: React.FC<FileUploaderProps> = ({ onFileSelect }) => {
  const [isDragging, setIsDragging] = useState(false);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleValidatedFile = useCallback((file: File) => {
    if (file.size === 0) {
      alert('The selected file is empty (0 bytes). Please choose another photo.');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      alert(`File is too large (${sizeMb} MB). Maximum supported size is 10 MB.`);
      return;
    }
    onFileSelect(file);
  }, [onFileSelect]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleValidatedFile(e.dataTransfer.files[0]);
    }
  }, [handleValidatedFile]);

  return (
    <div 
      className={`glass-panel`}
      style={{ 
        padding: '3rem', 
        textAlign: 'center', 
        transition: 'all 0.3s', 
        cursor: 'pointer', 
        borderStyle: 'dashed', 
        borderWidth: '2px', 
        borderColor: isDragging ? 'var(--primary-color)' : 'var(--border-color)',
        backgroundColor: isDragging ? 'rgba(99, 102, 241, 0.05)' : 'var(--surface-color)'
      }}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={() => document.getElementById('file-upload')?.click()}
    >
      <input 
        id="file-upload" 
        type="file" 
        accept="image/*,.pdf" 
        style={{ display: 'none' }}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleValidatedFile(e.target.files[0]);
          }
          // Reset input so re-selecting the same file always triggers onChange
          e.target.value = '';
        }}
      />
      <UploadCloud size={48} color={isDragging ? 'var(--primary-color)' : 'var(--text-muted)'} style={{ margin: '0 auto 1rem' }} />
      <h3 style={{ marginBottom: '0.5rem', fontSize: '1.2rem' }}>Drag & Drop Document Here</h3>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
        Supports PNG, JPG, WEBP up to 10MB
      </p>
      <button type="button" className="btn btn-secondary">
        Browse Files
      </button>
    </div>
  );
};
