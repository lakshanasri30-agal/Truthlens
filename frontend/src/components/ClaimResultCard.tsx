import { useState } from 'react';
import { ChevronDown, ChevronUp, FileText, Info } from 'lucide-react';
import type { ClaimResult } from '../types';
import { ClaimStatusBadge } from './StatusBadge';

export function ClaimResultCard({ claim }: { claim: ClaimResult }) {
  const [expanded, setExpanded] = useState(true);

  const similarityPct = Math.round(claim.retrieval_similarity * 100);

  return (
    <div className="card-surface overflow-hidden transition-all">
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-slate-100 px-2 font-mono text-xs font-medium text-navy-700">
              #{claim.claim_index}
            </span>
            <ClaimStatusBadge status={claim.status} />
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-navy-600 capitalize">
              {claim.claim_type || 'factual'}
            </span>
          </div>

          <div
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-navy-600"
            title="Cosine similarity between claim and retrieved document passages. Semantic similarity indicates topical relevance, NOT truth confidence."
          >
            <Info className="h-3.5 w-3.5 text-accent" />
            <span>
              Retrieval similarity:{' '}
              <strong className="font-mono text-navy">{similarityPct}%</strong>
              <span className="ml-1 text-slate-400">(match score)</span>
            </span>
          </div>
        </div>

        <p className="mt-3.5 text-base font-medium leading-relaxed text-navy">{claim.claim_text}</p>

        <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50/80 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-500">Verification Rationale</p>
          <p className="mt-1 text-sm leading-relaxed text-navy-700">{claim.explanation}</p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
          <span className="text-xs font-medium text-navy-500">
            {claim.evidence.length > 0
              ? `${claim.evidence.length} retrieved evidence passage${claim.evidence.length > 1 ? 's' : ''}`
              : 'No matching document passages retrieved above similarity threshold'}
          </span>
          {claim.evidence.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:text-accent-hover"
            >
              {expanded ? (
                <>
                  Hide Evidence <ChevronUp className="h-4 w-4" />
                </>
              ) : (
                <>
                  Show Evidence <ChevronDown className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {expanded && claim.evidence.length > 0 && (
        <div className="border-t border-slate-200/80 bg-slate-50/60 px-5 py-4 space-y-3">
          {claim.evidence.map((ev, idx) => (
            <div
              key={ev.id ?? idx}
              className="rounded-lg border border-slate-200/80 bg-white p-3.5 shadow-subtle"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-medium text-navy">
                  <FileText className="h-3.5 w-3.5 text-accent" />
                  <span>{ev.document_name}</span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-navy-700">
                    Page {ev.page_number}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-navy-500">
                  Retrieval similarity: {(ev.retrieval_similarity * 100).toFixed(0)}%
                </span>
              </div>
              <blockquote className="mt-2 border-l-2 border-accent/40 pl-3 text-sm leading-relaxed text-navy-700">
                {ev.evidence_text}
              </blockquote>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
