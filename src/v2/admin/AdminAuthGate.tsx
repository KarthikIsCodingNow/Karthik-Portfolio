import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { TactileEngine } from '../../lib/tactile/TactileEngine';
import { PasswordInput } from '../../components/PasswordInput';

interface AdminAuthGateProps {
  onAuthenticated: () => void;
}

export function AdminAuthGate({ onAuthenticated }: AdminAuthGateProps) {
  const [mode, setMode] = useState<'login' | 'reset-request' | 'reset-confirm'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);

  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const totpInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (mfaRequired) {
      const t = window.setTimeout(() => {
        totpInputRef.current?.focus();
        totpInputRef.current?.select();
      }, 40);
      return () => window.clearTimeout(t);
    }
  }, [mfaRequired]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const resp = await apiRequest<{
        authenticated: boolean;
        mfaRequired?: boolean;
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          ...(mfaRequired && totpCode ? { totpCode } : {}),
        }),
      });
      if (resp.mfaRequired && !resp.authenticated) {
        setMfaRequired(true);
        setInfo('Password verified. Enter your 6-digit TOTP authenticator code.');
        TactileEngine.notify('success');
        return;
      }
      if (resp.authenticated) {
        TactileEngine.notify('success');
        onAuthenticated();
      }
    } catch (err) {
      TactileEngine.notify('error');
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const resp = await apiRequest<{ message: string }>('/api/auth/reset-request', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail }),
      });
      setInfo(resp.message);
      setMode('reset-confirm');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset request failed');
    } finally {
      setBusy(false);
    }
  };

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await apiRequest<{ ok: boolean }>('/api/auth/reset-confirm', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      setInfo('Password updated and any account lockout cleared. You may sign in now.');
      setMode('login');
      setPassword('');
      setResetToken('');
      setNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset confirmation failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <div className="admin-card" style={{ width: 'min(480px, 100%)', marginBottom: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <span className="mono">PRIVATE ADMIN VAULT</span>
          <Link to="/" className="mono-pill-btn">
            ← Public Site
          </Link>
        </div>

        <h1 className="display-serif" style={{ margin: '0 0 8px', fontSize: '2.4rem' }}>
          {mode === 'login' ? 'Vault Authentication' : 'Credential Recovery'}
        </h1>

        {error && <div className="banner-feedback error">{error}</div>}
        {info && <div className="banner-feedback">{info}</div>}

        {mode === 'login' && (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="admin-field">
              <label htmlFor="login-email">Admin Email</label>
              <input
                id="login-email"
                type="email"
                className="admin-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="admin-field">
              <label htmlFor="login-password">Password</label>
              <PasswordInput
                id="login-password"
                className="admin-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {mfaRequired && (
              <div className="admin-field">
                <label htmlFor="login-totp">6-Digit TOTP Code</label>
                <input
                  ref={totpInputRef}
                  id="login-totp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  className="admin-input"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="000000"
                  required
                />
              </div>
            )}

            <button type="submit" className="mono-pill-btn primary" disabled={busy}>
              {busy ? 'Verifying...' : mfaRequired ? 'Verify 2FA & Unlock' : 'Unlock Vault'}
            </button>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px' }}>
              <button
                type="button"
                className="mono-pill-btn"
                onClick={() => {
                  setMode('reset-request');
                  setError('');
                  setInfo('');
                }}
              >
                Forgot Password?
              </button>
              {mfaRequired && (
                <button
                  type="button"
                  className="mono-pill-btn"
                  onClick={() => {
                    setMfaRequired(false);
                    setTotpCode('');
                  }}
                >
                  Reset Form
                </button>
              )}
            </div>
          </form>
        )}

        {mode === 'reset-request' && (
          <form onSubmit={handleResetRequest} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="admin-field">
              <label htmlFor="reset-email">Account Email</label>
              <input
                id="reset-email"
                type="email"
                className="admin-input"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="mono-pill-btn primary" disabled={busy}>
              {busy ? 'Issuing Token...' : 'Request Reset Token'}
            </button>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="mono-pill-btn" onClick={() => setMode('reset-confirm')}>
                Already have a token
              </button>
              <button type="button" className="mono-pill-btn" onClick={() => setMode('login')}>
                Back to Login
              </button>
            </div>
          </form>
        )}

        {mode === 'reset-confirm' && (
          <form onSubmit={handleResetConfirm} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="admin-field">
              <label htmlFor="reset-token">Single-Use Reset Token</label>
              <input
                id="reset-token"
                type="text"
                className="admin-input"
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                required
              />
            </div>
            <div className="admin-field">
              <label htmlFor="reset-new-password">New Password (12+ chars, mixed case, digit &amp; symbol)</label>
              <PasswordInput
                id="reset-new-password"
                className="admin-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="mono-pill-btn primary" disabled={busy}>
              {busy ? 'Resetting...' : 'Confirm Password Reset'}
            </button>
            <button type="button" className="mono-pill-btn" onClick={() => setMode('login')}>
              Back to Login
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
