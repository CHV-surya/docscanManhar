import React from 'react';
import { AlertTriangle, RefreshCw, X, CheckCircle2, FileText } from 'lucide-react';
import type { ScannerMode } from '../scanner/CameraView';

export interface FailedUploadItem {
  id: string;
  file: File;
  previewUrl: string;
  title: string;
  mode: ScannerMode;
  folder?: string;
  errorMessage: string;
  failedAt: string;
  isRetrying: boolean;
}

interface UploadNotificationBannerProps {
  failedUploads: FailedUploadItem[];
  successNotice: string | null;
  onRetry: (id: string) => void;
  onRetryAll: () => void;
  onDismiss: (id: string) => void;
  onDismissSuccess: () => void;
}

export const UploadNotificationBanner: React.FC<UploadNotificationBannerProps> = ({
  failedUploads,
  successNotice,
  onRetry,
  onRetryAll,
  onDismiss,
  onDismissSuccess
}) => {
  if (failedUploads.length === 0 && !successNotice) {
    return null;
  }

  const anyRetrying = failedUploads.some(item => item.isRetrying);

  return (
    <div
      role="status"
      aria-live="assertive"
      style={{
        position: 'fixed',
        top: '1rem',
        right: '1rem',
        zIndex: 4000,
        width: 'min(420px, calc(100vw - 2rem))',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        pointerEvents: 'none'
      }}
    >
      {/* Success Toast after a Re-upload succeeds */}
      {successNotice && (
        <div
          style={{
            pointerEvents: 'auto',
            background: 'rgba(15, 23, 42, 0.96)',
            backdropFilter: 'blur(12px)',
            border: '1.5px solid rgba(16, 185, 129, 0.55)',
            borderRadius: '14px',
            padding: '0.85rem 1rem',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            color: '#d1fae5'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.88rem', fontWeight: 600 }}>
            <CheckCircle2 size={20} color="#34d399" style={{ flexShrink: 0 }} />
            <span>{successNotice}</span>
          </div>
          <button
            type="button"
            onClick={onDismissSuccess}
            aria-label="Dismiss notification"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: '2px',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Persistent Failed Uploads Panel */}
      {failedUploads.length > 0 && (
        <div
          style={{
            pointerEvents: 'auto',
            background: 'rgba(15, 23, 42, 0.97)',
            backdropFilter: 'blur(14px)',
            border: '1.5px solid rgba(239, 68, 68, 0.6)',
            borderRadius: '16px',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.75)',
            overflow: 'hidden'
          }}
        >
          {/* Header */}
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.18)',
              borderBottom: '1px solid rgba(239, 68, 68, 0.25)',
              padding: '0.75rem 1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <AlertTriangle size={18} color="#f87171" style={{ flexShrink: 0 }} />
              <div>
                <div style={{ color: '#fecaca', fontWeight: 700, fontSize: '0.9rem', lineHeight: 1.2 }}>
                  Upload Failed ({failedUploads.length})
                </div>
                <div style={{ color: '#fca5a5', fontSize: '0.75rem', opacity: 0.9 }}>
                  Not saved to NeonDB — click Re-upload to try again
                </div>
              </div>
            </div>

            {failedUploads.length > 1 && (
              <button
                type="button"
                onClick={onRetryAll}
                disabled={anyRetrying}
                style={{
                  background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                  border: 'none',
                  borderRadius: '8px',
                  color: '#fff',
                  padding: '0.38rem 0.7rem',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: anyRetrying ? 'not-allowed' : 'pointer',
                  opacity: anyRetrying ? 0.65 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  flexShrink: 0
                }}
              >
                <RefreshCw size={13} className={anyRetrying ? 'animate-pulse' : ''} />
                Re-upload All
              </button>
            )}
          </div>

          {/* Failed items list */}
          <div style={{ maxHeight: '300px', overflowY: 'auto', padding: '0.65rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {failedUploads.map((item) => {
              const isImage = item.file.type.startsWith('image/') && Boolean(item.previewUrl);
              return (
                <div
                  key={item.id}
                  style={{
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    borderRadius: '12px',
                    padding: '0.6rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.7rem'
                  }}
                >
                  {/* Preview Thumbnail */}
                  {isImage ? (
                    <img
                      src={item.previewUrl}
                      alt={item.title}
                      style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '8px',
                        objectFit: 'cover',
                        border: '1px solid rgba(239, 68, 68, 0.45)',
                        flexShrink: 0,
                        background: '#000'
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '8px',
                        background: 'rgba(239, 68, 68, 0.15)',
                        border: '1px solid rgba(239, 68, 68, 0.35)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      <FileText size={20} color="#f87171" />
                    </div>
                  )}

                  {/* Details */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        color: '#f8fafc',
                        fontWeight: 600,
                        fontSize: '0.84rem',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                      title={item.title}
                    >
                      {item.title}
                    </div>
                    <div
                      style={{
                        color: '#fca5a5',
                        fontSize: '0.74rem',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        marginTop: '2px'
                      }}
                      title={item.errorMessage}
                    >
                      {item.errorMessage}
                    </div>
                    <div style={{ color: '#94a3b8', fontSize: '0.7rem', marginTop: '2px' }}>
                      {item.failedAt}{item.folder ? ` • 📁 ${item.folder}` : ''}
                    </div>
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => onRetry(item.id)}
                      disabled={item.isRetrying}
                      style={{
                        background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#fff',
                        padding: '0.42rem 0.65rem',
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        cursor: item.isRetrying ? 'not-allowed' : 'pointer',
                        opacity: item.isRetrying ? 0.65 : 1,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem'
                      }}
                    >
                      <RefreshCw size={13} className={item.isRetrying ? 'animate-pulse' : ''} />
                      {item.isRetrying ? 'Uploading...' : 'Re-upload'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDismiss(item.id)}
                      disabled={item.isRetrying}
                      title="Dismiss (discard failed photo)"
                      aria-label={`Dismiss failed upload ${item.title}`}
                      style={{
                        background: 'rgba(255, 255, 255, 0.06)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: '8px',
                        color: '#94a3b8',
                        padding: '0.4rem',
                        cursor: item.isRetrying ? 'not-allowed' : 'pointer',
                        opacity: item.isRetrying ? 0.4 : 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
