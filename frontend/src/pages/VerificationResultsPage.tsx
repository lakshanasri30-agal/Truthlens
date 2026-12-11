import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  XCircle,
} from 'lucide-react';
import { ClaimResultCard } from '../components/ClaimResultCard';
import { EmptyState } from '../components/EmptyState';
import { ApiError, verificationApi } from '../services/api';
import type { ClaimStatus, VerificationReport } from '../types';

type FilterTab = 'ALL' | ClaimStatus;

export function VerificationResultsPage() {
  const { id } = useParams<{ id: string }>();
  const [report, setReport] = useState<VerificationReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [showOriginalText, setShowOriginalText] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    verificationApi
      .get(Number(id))
      .then(setReport)
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Unable to load verification report.');
      })
      .finally(() => setLoading(false));
  }, [id]);

  const filteredClaims = useMemo(() => {
    if (!report) return [];
    if (filter === 'ALL') return report.claims;
    return report.claims.filter((c) => c.status === filter);
  }, [report, filter]);

  const handleExportJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.verification_code}_report.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="card-surface p-6">
        <p className="text-sm text-danger">{error || 'Verification report not found.'}</p>
        <Link to="/dashboard/history" className="btn-secondary mt-4">
          <ArrowLeft className="h-4 w-4" />
          Back to History
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Navigation & Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard/history"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-600 hover:text-navy"
        >
          <ArrowLeft className="h-4 w-4" />
          Verification History
        </Link>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowOriginalText((prev) => !prev)}
            className="btn-secondary"
          >
            {showOriginalText ? 'Hide Submitted Text' : 'View Submitted Text'}
          </button>
          <button type="button" onClick={handleExportJson} className="btn-secondary">
            <Download className="h-4 w-4" />
            Export Report JSON
          </button>
        </div>
      </div>

      {/* Top Summary Card */}
      <div className="card-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="rounded-md bg-accent-light px-2.5 py-1 font-mono text-xs font-semibold text-accent">
                {report.verification_code}
              </span>
              <span className="text-xs text-navy-500">
                {new Date(report.created_at).toLocaleString()}
              </span>
            </div>
            <h1 className="mt-2.5 text-xl font-bold tracking-tight text-navy">Verification Report</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-navy-600">
              <FileText className="h-3.5 w-3.5 text-accent" />
              <span>Reference Documents:</span>
              {report.document_names.map((doc) => (
                <span key={doc} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-navy">
                  {doc}
                </span>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-4 rounded-lg border border-slate-100 bg-slate-50/80 px-4 py-3 text-sm text-navy-700">
          {report.summary}
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-3.5">
            <p className="text-xs font-medium text-navy-500">Total Claims Extracted</p>
            <p className="mt-1 text-2xl font-semibold text-navy">{report.total_claims}</p>
          </div>
          <div className="rounded-lg border border-success-border bg-success-bg/60 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-medium text-success">
              <CheckCircle2 className="h-3.5 w-3.5" /> Supported
            </p>
            <p className="mt-1 text-2xl font-semibold text-success">{report.supported_count}</p>
          </div>
          <div className="rounded-lg border border-danger-border bg-danger-bg/60 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-medium text-danger">
              <XCircle className="h-3.5 w-3.5" /> Contradicted
            </p>
            <p className="mt-1 text-2xl font-semibold text-danger">{report.contradicted_count}</p>
          </div>
          <div className="rounded-lg border border-warning-border bg-warning-bg/60 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-medium text-warning">
              <AlertTriangle className="h-3.5 w-3.5" /> Insufficient Evidence
            </p>
            <p className="mt-1 text-2xl font-semibold text-warning">{report.insufficient_count}</p>
          </div>
        </div>
      </div>

      {showOriginalText && (
        <div className="card-surface p-5">
          <h2 className="text-sm font-semibold text-navy">Original Submitted Text</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-navy-700">{report.submitted_text}</p>
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'ALL', label: `All Claims (${report.total_claims})` },
            { key: 'SUPPORTED', label: `Supported (${report.supported_count})` },
            { key: 'CONTRADICTED', label: `Contradicted (${report.contradicted_count})` },
            { key: 'INSUFFICIENT_EVIDENCE', label: `Insufficient Evidence (${report.insufficient_count})` },
          ] as { key: FilterTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              filter === tab.key
                ? 'bg-navy text-white'
                : 'border border-slate-200 bg-white text-navy-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Claims List */}
      {filteredClaims.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No claims in this category"
          description="Try switching the status filter above to inspect other extracted claims."
        />
      ) : (
        <div className="space-y-4">
          {filteredClaims.map((claim) => (
            <ClaimResultCard key={claim.id} claim={claim} />
          ))}
        </div>
      )}
    </div>
  );
}
