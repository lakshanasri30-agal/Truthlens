import { AlertTriangle, CheckCircle2, Clock, FileWarning, XCircle } from 'lucide-react';
import type { ClaimStatus, DocumentItem } from '../types';

export function ClaimStatusBadge({ status }: { status: ClaimStatus }) {
  if (status === 'SUPPORTED') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-bg px-2.5 py-1 text-xs font-semibold text-success">
        <CheckCircle2 className="h-3.5 w-3.5" />
        SUPPORTED
      </span>
    );
  }
  if (status === 'CONTRADICTED') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-danger-border bg-danger-bg px-2.5 py-1 text-xs font-semibold text-danger">
        <XCircle className="h-3.5 w-3.5" />
        CONTRADICTED
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-warning-border bg-warning-bg px-2.5 py-1 text-xs font-semibold text-warning">
      <AlertTriangle className="h-3.5 w-3.5" />
      INSUFFICIENT EVIDENCE
    </span>
  );
}

export function DocumentStatusBadge({ status }: { status: DocumentItem['processing_status'] }) {
  if (status === 'READY') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-success-border bg-success-bg px-2.5 py-0.5 text-xs font-medium text-success">
        <CheckCircle2 className="h-3 w-3" />
        Ready
      </span>
    );
  }
  if (status === 'OCR_NOT_SUPPORTED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-warning-bg px-2.5 py-0.5 text-xs font-medium text-warning">
        <FileWarning className="h-3 w-3" />
        OCR Not Supported
      </span>
    );
  }
  if (status === 'PROCESSING') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-navy-600">
        <Clock className="h-3 w-3" />
        Processing
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-danger-border bg-danger-bg px-2.5 py-0.5 text-xs font-medium text-danger">
      <XCircle className="h-3 w-3" />
      Failed
    </span>
  );
}
