import React, { useState } from 'react';
import { X, Check, Lock, Database, RefreshCw, ShieldCheck } from 'lucide-react';
import { getStoredConfig, saveConfig, testNeonConnection } from '../../services/neonApi';
import { promptForPassword } from '../../services/securityService';
import type { AppConfig } from '../../types/document';

interface SettingsModalProps {
  onClose: () => void;
}

export const SettingsModal = ({ onClose }: SettingsModalProps) => {
  const [config, setConfig] = useState<AppConfig>(() => getStoredConfig());
  const [isTestingNeon, setIsTestingNeon] = useState(false);
  const [neonTestResult, setNeonTestResult] = useState<{ success: boolean; message: string; tableReady?: boolean } | null>(null);
  const [status, setStatus] = useState<{ type: 'idle' | 'success' | 'error'; msg: string }>({ type: 'idle', msg: '' });

  const handleTestNeon = async () => {
    setIsTestingNeon(true);
    setNeonTestResult(null);
    try {
      const res = await testNeonConnection();
      setNeonTestResult(res);
    } catch (e: any) {
      setNeonTestResult({
        success: false,
        message: e.message || 'Connection failed.',
      });
    } finally {
      setIsTestingNeon(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    // Ask for password before saving
    const verified = await promptForPassword('save app settings');
    if (!verified) return;

    if (config.passcode && !/^\d{4}$/.test(config.passcode)) {
      setStatus({ type: 'error', msg: 'Security Passcode must be exactly 4 digits (e.g. 1234).' });
      return;
    }

    saveConfig(config);
    setStatus({ type: 'success', msg: 'Settings saved successfully!' });
    setTimeout(() => {
      onClose();
    }, 900);
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 3000,
      padding: '1.5rem'
    }}>
      <div className="glass-panel" style={{
        width: '100%', maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto',
        padding: '2.25rem', borderRadius: '24px', background: '#0f172a',
        border: '1px solid rgba(255,255,255,0.15)',
        boxShadow: '0 25px 60px rgba(0,0,0,0.85)',
        position: 'relative'
      }}>
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute', top: '1.25rem', right: '1.25rem',
            background: 'transparent', border: 'none', color: 'var(--text-muted)',
            cursor: 'pointer'
          }}
        >
          <X size={22} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
          <div style={{ background: 'rgba(99, 102, 241, 0.2)', padding: '0.6rem', borderRadius: '12px' }}>
            <Database size={24} color="var(--primary-color)" />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.4rem', color: '#fff' }}>NeonDB & Security Settings</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              Server-side NeonDB PostgreSQL & Neon Object Storage
            </p>
          </div>
        </div>

        {status.msg && (
          <div style={{
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            marginBottom: '1.25rem',
            background: status.type === 'success' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
            color: status.type === 'success' ? '#34d399' : '#f87171',
            border: `1px solid ${status.type === 'success' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`,
            fontSize: '0.9rem'
          }}>
            {status.msg}
          </div>
        )}

        <form onSubmit={handleSave}>
          {/* NeonDB Server Status */}
          <div style={{
            background: 'rgba(255, 255, 255, 0.03)',
            borderRadius: '16px',
            padding: '1.25rem',
            marginBottom: '1.5rem',
            border: '1px solid var(--border-color)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <ShieldCheck size={18} color="#34d399" />
              <h4 style={{ margin: 0, fontSize: '1rem', color: '#f8fafc' }}>
                NeonDB Cloud Connection (docscanManhar)
              </h4>
            </div>
            <p style={{ margin: '0 0 1rem 0', fontSize: '0.83rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Database and Object Storage credentials are kept securely on the server via environment variables
              (<code>DATABASE_URL</code> and <code>NEON_STORAGE_*</code>) and are never exposed in the browser.
            </p>

            <button
              type="button"
              onClick={handleTestNeon}
              disabled={isTestingNeon}
              className="btn btn-secondary"
              style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
            >
              <RefreshCw size={14} className={isTestingNeon ? 'animate-pulse' : ''} />
              {isTestingNeon ? 'Testing NeonDB Connection...' : 'Test NeonDB & Storage Connection'}
            </button>

            {neonTestResult && (
              <div style={{
                padding: '0.75rem 1rem',
                borderRadius: '10px',
                marginTop: '0.85rem',
                background: neonTestResult.success ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                border: `1px solid ${neonTestResult.success ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`,
                color: neonTestResult.success ? '#34d399' : '#f87171',
                fontSize: '0.85rem',
                lineHeight: '1.4'
              }}>
                {neonTestResult.message}
              </div>
            )}
          </div>

          {/* Passcode Security */}
          <div style={{
            background: 'rgba(255, 255, 255, 0.03)',
            borderRadius: '16px',
            padding: '1.25rem',
            marginBottom: '1.75rem',
            border: '1px solid var(--border-color)'
          }}>
            <h4 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1rem', color: '#f8fafc' }}>
              <Lock size={18} color="#10b981" /> 4-Digit Security Passcode
            </h4>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
                App Lock Passcode (PIN):
              </label>
              <input
                type="password"
                maxLength={4}
                pattern="\d{4}"
                className="input-field"
                value={config.passcode || '1234'}
                onChange={e => setConfig({ ...config, passcode: e.target.value.replace(/\D/g, '') })}
                placeholder="1234"
                style={{ width: '120px', padding: '0.65rem 0.85rem', borderRadius: '8px', fontSize: '1.1rem', letterSpacing: '4px', textAlign: 'center' }}
              />
              <span style={{ display: 'block', marginTop: '0.4rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Default is 1234. Used to unlock the app on startup.
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
              style={{ padding: '0.65rem 1.25rem' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ padding: '0.65rem 1.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <Check size={18} /> Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
