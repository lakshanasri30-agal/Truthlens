import React from 'react';

interface StatCardProps {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  sublabel?: string;
  tone?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
}

const toneClasses = {
  default: 'bg-slate-50 text-navy-600 border-slate-200/70',
  accent: 'bg-accent-light text-accent border-accent/15',
  success: 'bg-success-bg text-success border-success-border',
  warning: 'bg-warning-bg text-warning border-warning-border',
  danger: 'bg-danger-bg text-danger border-danger-border',
};

export function StatCard({ label, value, icon, sublabel, tone = 'default' }: StatCardProps) {
  return (
    <div className="card-surface p-5 transition-shadow hover:shadow-elevated">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-navy-500">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-navy">{value}</p>
          {sublabel && <p className="mt-1 text-xs text-navy-500">{sublabel}</p>}
        </div>
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${toneClasses[tone]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
