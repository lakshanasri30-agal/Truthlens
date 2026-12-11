import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  History,
  Loader2,
  PlusCircle,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { EmptyState } from '../components/EmptyState';
import { StatCard } from '../components/StatCard';
import { useAuth } from '../hooks/useAuth';
import { analyticsApi, ApiError } from '../services/api';
import type { AnalyticsSummary } from '../types';

export function OverviewPage() {
  const { user } = useAuth();
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    analyticsApi
      .summary()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'Failed to load overview metrics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="card-surface p-6 text-sm text-danger">
        {error || 'Unable to load dashboard overview.'}
      </div>
    );
  }

  const distributionData = [
    { name: 'Supported', value: data.supported_claims, color: '#16A34A' },
    { name: 'Contradicted', value: data.contradicted_claims, color: '#DC2626' },
    { name: 'Insufficient Evidence', value: data.insufficient_claims, color: '#D97706' },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Welcome back, {user?.name}</h1>
          <p className="mt-1 text-sm text-navy-500">
            Verify AI-generated claims against your uploaded reference PDFs.
          </p>
        </div>
        <Link to="/dashboard/verify" className="btn-primary shrink-0">
          <PlusCircle className="h-4 w-4" />
          New Verification
        </Link>
      </div>

      {/* Metrics Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Verifications"
          value={data.total_verifications}
          icon={<ShieldCheck className="h-4 w-4" />}
          tone="accent"
          sublabel="Total runs"
        />
        <StatCard
          label="Documents"
          value={data.total_documents}
          icon={<FileText className="h-4 w-4" />}
          sublabel={`${data.ready_documents} indexed`}
        />
        <StatCard
          label="Supported"
          value={data.supported_claims}
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="success"
          sublabel="Verified claims"
        />
        <StatCard
          label="Contradicted"
          value={data.contradicted_claims}
          icon={<XCircle className="h-4 w-4" />}
          tone="danger"
          sublabel="Conflicting claims"
        />
        <StatCard
          label="Insufficient"
          value={data.insufficient_claims}
          icon={<AlertTriangle className="h-4 w-4" />}
          tone="warning"
          sublabel="Needs more evidence"
        />
      </div>

      {/* Activity + Distribution */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* Recent Verification Activity */}
        <div className="card-surface p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-navy">Recent Verification Activity</h2>
              <p className="text-xs text-navy-500">Your latest claim verification reports</p>
            </div>
            <Link to="/dashboard/history" className="text-xs font-medium text-accent hover:text-accent-hover">
              View all
            </Link>
          </div>

          {data.recent_verifications.length === 0 ? (
            <EmptyState
              icon={<History className="h-5 w-5" />}
              title="No verification runs yet"
              description="Upload a reference PDF and paste AI-generated text to run your first evidence check."
              action={
                <Link to="/dashboard/verify" className="btn-primary">
                  Start First Verification
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recent_verifications.map((item) => (
                <Link
                  key={item.id}
                  to={`/dashboard/results/${item.id}`}
                  className="flex items-center justify-between gap-4 py-3.5 transition-colors hover:bg-slate-50/70 -mx-2 px-2 rounded-lg"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-accent">{item.verification_code}</span>
                      <span className="truncate text-sm font-medium text-navy">
                        {item.document_names.join(', ') || 'Selected documents'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-navy-500">
                      {new Date(item.created_at).toLocaleString()} · {item.total_claims} claim
                      {item.total_claims === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-xs font-medium">
                    <span className="rounded-md bg-success-bg px-2 py-0.5 text-success">{item.supported_count}S</span>
                    <span className="rounded-md bg-danger-bg px-2 py-0.5 text-danger">{item.contradicted_count}C</span>
                    <span className="rounded-md bg-warning-bg px-2 py-0.5 text-warning">{item.insufficient_count}I</span>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Distribution Chart */}
        <div className="card-surface p-5 lg:col-span-2">
          <h2 className="text-base font-semibold text-navy">Claim Distribution</h2>
          <p className="text-xs text-navy-500">Aggregated across stored verification sessions</p>

          {data.total_claims === 0 ? (
            <div className="mt-6">
              <EmptyState
                icon={<ShieldCheck className="h-5 w-5" />}
                title="No claims verified yet"
                description="Statistics appear here automatically once you run a verification."
              />
            </div>
          ) : (
            <div className="mt-4">
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={distributionData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {distributionData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-2">
                {[
                  { label: 'Supported', count: data.supported_claims, dot: 'bg-success' },
                  { label: 'Contradicted', count: data.contradicted_claims, dot: 'bg-danger' },
                  { label: 'Insufficient Evidence', count: data.insufficient_claims, dot: 'bg-warning' },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-navy-600">
                      <span className={`h-2.5 w-2.5 rounded-full ${row.dot}`} />
                      {row.label}
                    </span>
                    <span className="font-mono font-semibold text-navy">{row.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
