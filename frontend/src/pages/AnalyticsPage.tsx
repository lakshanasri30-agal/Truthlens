import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Loader2, ShieldCheck } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../components/EmptyState';
import { StatCard } from '../components/StatCard';
import { analyticsApi, ApiError } from '../services/api';
import type { AnalyticsSummary } from '../types';

export function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    analyticsApi
      .summary()
      .then(setData)
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Failed to load analytics.');
      })
      .finally(() => setLoading(false));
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
        {error || 'Unable to load analytics.'}
      </div>
    );
  }

  const distributionData = [
    { name: 'Supported', value: data.supported_claims, color: '#16A34A' },
    { name: 'Contradicted', value: data.contradicted_claims, color: '#DC2626' },
    { name: 'Insufficient Evidence', value: data.insufficient_claims, color: '#D97706' },
  ].filter((d) => d.value > 0);

  const comparisonData = [
    { category: 'Supported', count: data.supported_claims, fill: '#16A34A' },
    { category: 'Contradicted', count: data.contradicted_claims, fill: '#DC2626' },
    { category: 'Insufficient', count: data.insufficient_claims, fill: '#D97706' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Analytics</h1>
        <p className="mt-1 text-sm text-navy-500">
          Real-time statistics aggregated exclusively from your stored verification sessions.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Verification Sessions"
          value={data.total_verifications}
          icon={<ShieldCheck className="h-4 w-4" />}
          tone="accent"
        />
        <StatCard label="Total Claims Checked" value={data.total_claims} icon={<BarChart3 className="h-4 w-4" />} />
        <StatCard
          label="Support Rate"
          value={
            data.total_claims > 0
              ? `${Math.round((data.supported_claims / data.total_claims) * 100)}%`
              : '—'
          }
          icon={<ShieldCheck className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          label="Contradiction Rate"
          value={
            data.total_claims > 0
              ? `${Math.round((data.contradicted_claims / data.total_claims) * 100)}%`
              : '—'
          }
          icon={<ShieldCheck className="h-4 w-4" />}
          tone="danger"
        />
      </div>

      {data.total_verifications === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" />}
          title="No stored verification data yet"
          description="Analytics charts will populate automatically from your real database records after your first verification."
          action={
            <Link to="/dashboard/verify" className="btn-primary">
              Start Verifying Claims
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Claim Verification Distribution */}
          <div className="card-surface p-5">
            <h2 className="text-base font-semibold text-navy">Claim Verification Distribution</h2>
            <p className="text-xs text-navy-500">Breakdown across all {data.total_claims} extracted claims</p>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={distributionData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={95}
                    paddingAngle={3}
                  >
                    {distributionData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Supported vs Contradicted Claims */}
          <div className="card-surface p-5">
            <h2 className="text-base font-semibold text-navy">Supported vs. Contradicted Claims</h2>
            <p className="text-xs text-navy-500">Direct comparison of claim classification counts</p>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#475467' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475467' }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {comparisonData.map((entry) => (
                      <Cell key={entry.category} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Verification Activity Over Time */}
          <div className="card-surface p-5 lg:col-span-2">
            <h2 className="text-base font-semibold text-navy">Verification Activity Over Time</h2>
            <p className="text-xs text-navy-500">Daily verification sessions and claim outcomes</p>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.activity_over_time}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#475467' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475467' }} />
                  <Tooltip />
                  <Legend />
                  <Area type="monotone" dataKey="supported" name="Supported" stroke="#16A34A" fill="#16A34A" fillOpacity={0.15} />
                  <Area type="monotone" dataKey="contradicted" name="Contradicted" stroke="#DC2626" fill="#DC2626" fillOpacity={0.15} />
                  <Area type="monotone" dataKey="insufficient" name="Insufficient" stroke="#D97706" fill="#D97706" fillOpacity={0.15} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
