import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, History, Loader2, PlusCircle, Trash2 } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ApiError, verificationApi } from '../services/api';
import type { VerificationSummary } from '../types';

export function HistoryPage() {
  const [items, setItems] = useState<VerificationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const list = await verificationApi.list();
      setItems(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load verification history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleDelete = async (id: number) => {
    try {
      await verificationApi.delete(id);
      setItems((prev) => prev.filter((v) => v.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete verification record.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Verification History</h1>
          <p className="mt-1 text-sm text-navy-500">Review past verification sessions, citations, and outcomes.</p>
        </div>
        <Link to="/dashboard/verify" className="btn-primary shrink-0">
          <PlusCircle className="h-4 w-4" />
          New Verification
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-danger-border bg-danger-bg px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex h-56 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<History className="h-5 w-5" />}
          title="No verification history yet"
          description="Completed claim verification sessions will appear here for auditing and export."
          action={
            <Link to="/dashboard/verify" className="btn-primary">
              Run First Verification
            </Link>
          }
        />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-navy-500">
                <tr>
                  <th className="px-5 py-3.5">Verification ID</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Documents</th>
                  <th className="px-5 py-3.5">Claims</th>
                  <th className="px-5 py-3.5">Summary</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-4 font-mono text-xs font-semibold text-accent">
                      {item.verification_code}
                    </td>
                    <td className="px-5 py-4 text-xs text-navy-600">
                      {new Date(item.created_at).toLocaleString()}
                    </td>
                    <td className="px-5 py-4 text-xs font-medium text-navy">
                      {item.document_names.join(', ') || '—'}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-navy-700">{item.total_claims}</td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                        <span className="rounded bg-success-bg px-2 py-0.5 text-success">
                          {item.supported_count} Supported
                        </span>
                        <span className="rounded bg-danger-bg px-2 py-0.5 text-danger">
                          {item.contradicted_count} Contradicted
                        </span>
                        <span className="rounded bg-warning-bg px-2 py-0.5 text-warning">
                          {item.insufficient_count} Insufficient
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/dashboard/results/${item.id}`}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-navy hover:bg-slate-50"
                        >
                          <span className="inline-flex items-center gap-1">
                            <ExternalLink className="h-3.5 w-3.5" /> View Report
                          </span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-danger hover:bg-danger-bg"
                        >
                          <span className="inline-flex items-center gap-1">
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
