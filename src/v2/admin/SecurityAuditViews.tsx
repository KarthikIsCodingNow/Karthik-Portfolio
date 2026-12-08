import React, { useState } from 'react';
import { apiRequest } from '../lib/api';
import type { AuditChainStatus, AuditLogEntry } from '../lib/types';

interface SecurityViewProps {
  mfaEnabled: boolean;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export function SecurityView({ mfaEnabled, onRefresh, onFeedback }: SecurityViewProps) {
  const [setupData, setSetupData] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [enableCode, setEnableCode] = useState('');
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const handleSetupMfa = async () => {
    try {
      const resp = await apiRequest<{ secret: string; otpauthUri: string }>('/api/auth/mfa/setup', {
        method: 'POST',
      });
      setSetupData(resp);
      onFeedback('Generated new TOTP secret. Scan or copy the secret and verify below.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'MFA setup failed', true);
    }
  };

  const handleEnableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/auth/mfa/enable', {
        method: 'POST',
        body: JSON.stringify({ code: enableCode }),
      });
      setSetupData(null);
      setEnableCode('');
      await onRefresh();
      onFeedback('TOTP 2FA enabled on your Vault account.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'MFA enable failed', true);
    }
  };

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/auth/mfa/disable', {
        method: 'POST',
        body: JSON.stringify({ password: disablePassword, code: disableCode }),
      });
      setDisablePassword('');
      setDisableCode('');
      await onRefresh();
      onFeedback('TOTP 2FA disabled.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'MFA disable failed', true);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      onFeedback('Password rotated and other active sessions revoked.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Password change failed', true);
    }
  };

  const handleRefreshSession = async () => {
    try {
      await apiRequest('/api/auth/refresh', { method: 'POST' });
      onFeedback('Session & CSRF tokens rotated.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Session refresh failed', true);
    }
  };

  return (
    <div>
      <div className="admin-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <span className="mono">RFC 6238 TOTP AUTHENTICATION</span>
            <h2 className="project-card-title" style={{ marginTop: '4px' }}>
              Two-Factor Authentication: {mfaEnabled ? 'ENABLED' : 'DISABLED'}
            </h2>
          </div>
          <button type="button" className="mono-pill-btn" onClick={handleRefreshSession}>
            Rotate Session Token
          </button>
        </div>

        {!mfaEnabled ? (
          <div style={{ marginTop: '16px' }}>
            {!setupData ? (
              <button type="button" className="mono-pill-btn primary" onClick={handleSetupMfa}>
                Begin TOTP Setup
              </button>
            ) : (
              <form onSubmit={handleEnableMfa} style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
                <div className="admin-field">
                  <label>Manual Base32 Secret</label>
                  <input className="admin-input mono" value={setupData.secret} readOnly />
                </div>
                <div className="admin-field">
                  <label>otpauth:// URI</label>
                  <input className="admin-input mono" value={setupData.otpauthUri} readOnly />
                </div>
                <div className="admin-field">
                  <label>Verify Live 6-Digit Code</label>
                  <input
                    className="admin-input"
                    maxLength={6}
                    value={enableCode}
                    onChange={(e) => setEnableCode(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="mono-pill-btn primary" style={{ alignSelf: 'flex-start' }}>
                  Verify &amp; Enable 2FA
                </button>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={handleDisableMfa} className="admin-form-grid" style={{ marginTop: '16px' }}>
            <div className="admin-field">
              <label>Current Password</label>
              <input
                type="password"
                className="admin-input"
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
                required
              />
            </div>
            <div className="admin-field">
              <label>Current 6-Digit TOTP Code</label>
              <input
                className="admin-input"
                maxLength={6}
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value)}
                required
              />
            </div>
            <div className="admin-field full">
              <button type="submit" className="mono-pill-btn" style={{ alignSelf: 'flex-start' }}>
                Disable 2FA
              </button>
            </div>
          </form>
        )}
      </div>

      <form onSubmit={handleChangePassword} className="admin-card">
        <h2 className="project-card-title" style={{ marginBottom: '14px' }}>
          Rotate Vault Password
        </h2>
        <div className="admin-form-grid">
          <div className="admin-field">
            <label>Current Password</label>
            <input
              type="password"
              className="admin-input"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>
          <div className="admin-field">
            <label>New Password (12+ chars, upper/lower/digit/symbol)</label>
            <input
              type="password"
              className="admin-input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
        </div>
        <div style={{ marginTop: '14px' }}>
          <button type="submit" className="mono-pill-btn primary">
            Update Password
          </button>
        </div>
      </form>
    </div>
  );
}

interface AuditViewProps {
  auditLogs: AuditLogEntry[];
  auditChainStatus: AuditChainStatus;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export function AuditView({ auditLogs, auditChainStatus, onFeedback }: AuditViewProps) {
  const handleExportSiem = async () => {
    try {
      const data = await apiRequest<Record<string, unknown>>('/api/admin/audit-logs/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vault-audit-siem-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onFeedback('Exported SIEM JSON audit bundle.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'SIEM export failed', true);
    }
  };

  return (
    <div className="admin-card">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '18px' }}>
        <div>
          <span className="mono">APPEND-ONLY SHA-256 HASH CHAIN</span>
          <h2 className="project-card-title" style={{ marginTop: '4px' }}>
            Chain Integrity:{' '}
            <span style={{ color: auditChainStatus.valid ? 'var(--color-ink)' : '#b42318' }}>
              {auditChainStatus.valid ? 'VALID' : `CORRUPTED AT #${auditChainStatus.brokenAtId}`}
            </span>{' '}
            ({auditChainStatus.checkedEntries} entries verified)
          </h2>
        </div>
        <button type="button" className="mono-pill-btn primary" onClick={handleExportSiem}>
          Export SIEM JSON
        </button>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table className="cgpa-history-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Action</th>
              <th>Resource</th>
              <th>Entry Hash</th>
              <th>Prev Hash</th>
              <th>Timestamp</th>
            </tr>
          </thead>
          <tbody>
            {auditLogs.map((log) => (
              <tr key={log.id}>
                <td className="mono">#{log.id}</td>
                <td className="mono">{log.action}</td>
                <td className="mono">
                  {log.resource_type}
                  {log.resource_id ? `:${log.resource_id}` : ''}
                </td>
                <td className="mono" title={log.entry_hash}>
                  {log.entry_hash.slice(0, 14)}…
                </td>
                <td className="mono" title={log.prev_hash}>
                  {log.prev_hash === 'GENESIS' ? 'GENESIS' : `${log.prev_hash.slice(0, 14)}…`}
                </td>
                <td className="mono">{log.created_at}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
