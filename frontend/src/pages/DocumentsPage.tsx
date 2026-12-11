import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, FileText, Loader2, PlusCircle, Trash2, X } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { DocumentStatusBadge } from '../components/StatusBadge';
import { ApiError, documentsApi } from '../services/api';
import type { DocumentDetail, DocumentItem } from '../types';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentDetail | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const list = await documentsApi.list();
      setDocuments(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const handleDelete = async (id: number) => {
    try {
      await documentsApi.delete(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      if (previewDoc?.id === id) setPreviewDoc(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete document.');
    }
  };

  const handlePreview = async (id: number) => {
    setLoadingPreview(true);
    try {
      const detail = await documentsApi.get(id);
      setPreviewDoc(detail);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load document chunks.');
    } finally {
      setLoadingPreview(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">My Documents</h1>
          <p className="mt-1 text-sm text-navy-500">
            Manage reference PDFs and inspect extracted chunks indexed in FAISS.
          </p>
        </div>
        <Link to="/dashboard/verify" className="btn-primary shrink-0">
          <PlusCircle className="h-4 w-4" />
          Upload New PDF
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
      ) : documents.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No documents uploaded"
          description="Upload a text-based PDF in the verification workspace to build your reference knowledge base."
          action={
            <Link to="/dashboard/verify" className="btn-primary">
              Go to Verification Workspace
            </Link>
          }
        />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-navy-500">
                <tr>
                  <th className="px-5 py-3.5">Document</th>
                  <th className="px-5 py-3.5">Upload Date</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Pages</th>
                  <th className="px-5 py-3.5">Extracted Chunks</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2.5">
                        <FileText className="h-4 w-4 shrink-0 text-accent" />
                        <div>
                          <p className="font-medium text-navy">{doc.filename}</p>
                          <p className="text-xs text-navy-500">{formatBytes(doc.file_size)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-navy-600">
                      {new Date(doc.upload_date).toLocaleString()}
                    </td>
                    <td className="px-5 py-4">
                      <DocumentStatusBadge status={doc.processing_status} />
                      {doc.processing_status === 'OCR_NOT_SUPPORTED' && doc.status_message && (
                        <p className="mt-1 max-w-xs text-[11px] text-warning">{doc.status_message}</p>
                      )}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-navy-700">{doc.page_count}</td>
                    <td className="px-5 py-4 font-mono text-xs text-navy-700">{doc.chunk_count}</td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePreview(doc.id)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-navy hover:bg-slate-50"
                        >
                          <span className="inline-flex items-center gap-1">
                            <Eye className="h-3.5 w-3.5" /> Inspect
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(doc.id)}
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

      {/* Chunk Preview Modal */}
      {(previewDoc || loadingPreview) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/40 p-4 backdrop-blur-xs">
          <div className="card-surface max-h-[85vh] w-full max-w-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-navy">
                  {previewDoc ? previewDoc.filename : 'Loading document...'}
                </h2>
                {previewDoc && (
                  <p className="text-xs text-navy-500">
                    {previewDoc.page_count} pages · {previewDoc.chunk_count} chunks extracted
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-y-auto p-5 space-y-3">
              {loadingPreview ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-accent" />
                </div>
              ) : previewDoc?.chunks.length === 0 ? (
                <p className="text-sm text-navy-500">
                  {previewDoc.status_message || 'No text chunks were extracted from this document.'}
                </p>
              ) : (
                previewDoc?.chunks.map((chunk) => (
                  <div key={chunk.id} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                    <div className="flex items-center justify-between text-xs text-navy-500">
                      <span className="font-mono font-medium text-accent">Chunk #{chunk.id}</span>
                      <span className="rounded bg-white px-2 py-0.5 font-mono border border-slate-200">
                        Page {chunk.page_number}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-navy-700 whitespace-pre-wrap">
                      {chunk.chunk_text}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
