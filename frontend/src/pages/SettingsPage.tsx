import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, FileText, KeyRound, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { ApiError, authApi, healthApi } from '../services/api';
import type { HealthStatus } from '../types';

export function SettingsPage() {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  useEffect(() => {
    healthApi.check().then(setHealth).catch(() => {});
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);

    if (newPassword && newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }

    setSaving(true);
    try {
      await authApi.updateProfile({
        name: name.trim(),
        current_password: currentPassword || undefined,
        new_password: newPassword || undefined,
      });
      await refreshUser();
      setCurrentPassword('');
      setNewPassword('');
      setMessage('Account settings updated successfully.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Settings</h1>
        <p className="mt-1 text-sm text-navy-500">Manage your profile, security credentials, and backend API status.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile & Account Settings */}
        <form onSubmit={handleSave} className="card-surface p-6 space-y-4">
          <h2 className="text-base font-semibold text-navy">User Profile &amp; Account Settings</h2>

          {message && (
            <div className="flex items-center gap-2 rounded-lg border border-success-border bg-success-bg px-3.5 py-2.5 text-xs text-success">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-danger-border bg-danger-bg px-3.5 py-2.5 text-xs text-danger">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-navy-600">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field mt-1"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-navy-600">Email Address</label>
            <input
              type="email"
              value={user?.email || ''}
              disabled
              className="input-field mt-1 bg-slate-50 text-navy-500"
            />
          </div>

          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-500">Change Password (Optional)</p>
            <div className="mt-3 space-y-3">
              <div>
                <label className="block text-xs font-medium text-navy-600">Current Password</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="input-field mt-1"
                  placeholder="Required only when changing password"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-navy-600">New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="input-field mt-1"
                  placeholder="At least 8 characters"
                />
              </div>
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Changes'
            )}
          </button>
        </form>

        {/* API Status, Document Management, Logout */}
        <div className="space-y-6">
          <div className="card-surface p-6">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-accent" />
              <h2 className="text-base font-semibold text-navy">API &amp; Engine Configuration Status</h2>
            </div>
            <p className="mt-1 text-xs text-navy-500">
              API keys are stored exclusively on the backend server via environment variables.
            </p>

            {health ? (
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <dt className="text-navy-600">Gemini API Key</dt>
                  <dd>
                    {health.gemini_configured ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-success-bg px-2.5 py-0.5 text-xs font-semibold text-success">
                        <ShieldCheck className="h-3.5 w-3.5" /> Configured
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-warning-bg px-2.5 py-0.5 text-xs font-semibold text-warning">
                        Missing (set GEMINI_API_KEY)
                      </span>
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <dt className="text-navy-600">Gemini Model</dt>
                  <dd className="font-mono text-xs text-navy">{health.gemini_model}</dd>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <dt className="text-navy-600">Embedding Model</dt>
                  <dd className="font-mono text-xs text-navy">{health.embedding_model}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-navy-600">Database</dt>
                  <dd className="font-mono text-xs text-success">{health.database}</dd>
                </div>
              </dl>
            ) : (
              <p className="mt-4 text-xs text-navy-500">Checking backend health...</p>
            )}
          </div>

          <div className="card-surface p-6 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-navy">Document Management</h3>
              <p className="mt-0.5 text-xs text-navy-500">Review or remove uploaded reference PDFs and chunks.</p>
            </div>
            <Link to="/dashboard/documents" className="btn-secondary shrink-0">
              <FileText className="h-4 w-4" />
              Manage Docs
            </Link>
          </div>

          <div className="card-surface p-6 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-navy">Session Control</h3>
              <p className="mt-0.5 text-xs text-navy-500">Sign out of your TruthLens session on this browser.</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-lg border border-danger-border bg-danger-bg px-4 py-2 text-sm font-medium text-danger hover:bg-red-100/70"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
