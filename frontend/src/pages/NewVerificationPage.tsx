import { DragEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckSquare,
  FileText,
  Loader2,
  ShieldCheck,
  Square,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { DocumentStatusBadge } from '../components/StatusBadge';
import { ApiError, documentsApi, healthApi, verificationApi } from '../services/api';
import type { DocumentItem, HealthStatus } from '../types';

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function NewVerificationPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<number[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);

  const [dragging, setDragging] = useState(false);
  const [uploadingFileName, setUploadingFileName] = useState<string | null>(null);
  const [uploadingFileSize, setUploadingFileSize] = useState<number>(0);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const [claimText, setClaimText] = useState('');
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  const loadDocuments = useCallback(async () => {
    try {
      const list = await documentsApi.list();
      setDocuments(list);
      setSelectedDocIds((prev) => {
        if (prev.length > 0) {
          return prev.filter((id) => list.some((d) => d.id === id && d.processing_status === 'READY'));
        }
        return list.filter((d) => d.processing_status === 'READY').map((d) => d.id);
      });
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : 'Failed to load uploaded documents.');
    } finally {
      setLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
    healthApi.check().then(setHealth).catch(() => {});
  }, [loadDocuments]);

  const handleFileUpload = async (file: File) => {
    setUploadError(null);
    setUploadNotice(null);

    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setUploadError('Invalid file format. Only PDF documents (.pdf) are supported.');
      return;
    }

    if (file.size === 0) {
      setUploadError('The selected PDF file is empty.');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setUploadError(`File exceeds the 20 MB upload limit (${formatBytes(file.size)}).`);
      return;
    }

    setUploadingFileName(file.name);
    setUploadingFileSize(file.size);
    setUploadProgress(0);

    try {
      const uploaded = await documentsApi.upload(file, (pct) => setUploadProgress(pct));
      setDocuments((prev) => [uploaded, ...prev]);

      if (uploaded.processing_status === 'READY') {
        setSelectedDocIds((prev) => [...new Set([...prev, uploaded.id])]);
        setUploadNotice(
          `Processed "${uploaded.filename}" (${uploaded.page_count} page${uploaded.page_count === 1 ? '' : 's'}, ${uploaded.chunk_count} chunks).`,
        );
      } else if (uploaded.processing_status === 'OCR_NOT_SUPPORTED') {
        setUploadError(
          uploaded.status_message ||
            'Scanned or image-only PDF detected. OCR is not supported in this version; please upload a text-based PDF.',
        );
      } else {
        setUploadError(uploaded.status_message || 'Document processing failed.');
      }
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : 'Failed to upload document.');
    } finally {
      setUploadingFileName(null);
      setUploadProgress(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileUpload(file);
    }
  };

  const toggleDocSelection = (doc: DocumentItem) => {
    if (doc.processing_status !== 'READY') return;
    setSelectedDocIds((prev) =>
      prev.includes(doc.id) ? prev.filter((id) => id !== doc.id) : [...prev, doc.id],
    );
  };

  const handleDeleteDoc = async (id: number) => {
    try {
      await documentsApi.delete(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      setSelectedDocIds((prev) => prev.filter((docId) => docId !== id));
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : 'Failed to delete document.');
    }
  };

  const handleVerify = async () => {
    setVerifyError(null);
    const trimmed = claimText.trim();

    if (!trimmed) {
      setVerifyError('Please paste AI-generated text to verify.');
      return;
    }
    if (trimmed.length < 15) {
      setVerifyError('Please enter at least 15 characters containing a factual statement to verify.');
      return;
    }
    if (selectedDocIds.length === 0) {
      setVerifyError('Please upload and select at least one Ready reference PDF document on the left.');
      return;
    }

    setVerifying(true);
    try {
      const report = await verificationApi.run({
        text: trimmed,
        document_ids: selectedDocIds,
      });
      navigate(`/dashboard/results/${report.id}`);
    } catch (err) {
      setVerifyError(
        err instanceof ApiError ? err.message : 'Verification failed. Please check backend logs and configuration.',
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">New Verification Workspace</h1>
        <p className="mt-1 text-sm text-navy-500">
          Upload reference PDFs on the left, select evidence sources, and paste AI-generated text to verify.
        </p>
      </div>

      {health && !health.gemini_configured && (
        <div className="flex items-start gap-3 rounded-xl border border-warning-border bg-warning-bg px-4 py-3.5 text-sm text-navy-700">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <div>
            <p className="font-semibold text-navy">Gemini API Key Not Configured</p>
            <p className="mt-0.5 text-xs text-navy-600">
              Document upload and FAISS indexing work locally, but claim extraction and verification require{' '}
              <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px]">GEMINI_API_KEY</code> in{' '}
              <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px]">backend/.env</code>.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT PANEL: Document Upload & Selection */}
        <section className="card-surface flex flex-col p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-navy">1. Reference PDFs</h2>
              <p className="text-xs text-navy-500">PDF only · Max 20 MB per document</p>
            </div>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-navy-600">
              {selectedDocIds.length} selected
            </span>
          </div>

          {/* Drag-and-drop Upload Area */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors ${
              dragging
                ? 'border-accent bg-accent-light/50'
                : 'border-slate-200 bg-slate-50/60 hover:border-accent/60 hover:bg-slate-50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileUpload(file);
              }}
            />
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-accent shadow-subtle">
              <UploadCloud className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-navy">Drop PDF here or click to browse</p>
            <p className="mt-1 text-xs text-navy-500">Text-based PDFs are extracted and indexed automatically</p>
          </div>

          {/* Upload Progress */}
          {uploadingFileName && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="truncate font-medium text-navy">{uploadingFileName}</span>
                <span className="font-mono text-navy-500">
                  {formatBytes(uploadingFileSize)} · {uploadProgress}%
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-accent transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-navy-500">
                {uploadProgress < 100 ? 'Uploading file...' : 'Extracting text & generating FAISS embeddings...'}
              </p>
            </div>
          )}

          {uploadError && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-danger-border bg-danger-bg px-3 py-2.5 text-xs text-danger">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {uploadNotice && (
            <div className="mt-4 rounded-lg border border-success-border bg-success-bg px-3 py-2.5 text-xs text-success">
              {uploadNotice}
            </div>
          )}

          {/* Uploaded Document List */}
          <div className="mt-5 flex-1">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-navy-500">
              Select Evidence Sources
            </h3>

            {loadingDocs ? (
              <div className="flex items-center gap-2 py-8 text-xs text-navy-500">
                <Loader2 className="h-4 w-4 animate-spin text-accent" />
                Loading documents...
              </div>
            ) : documents.length === 0 ? (
              <p className="mt-3 rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-navy-500">
                No documents uploaded yet. Upload a PDF above to get started.
              </p>
            ) : (
              <div className="mt-2.5 max-h-80 space-y-2 overflow-y-auto pr-1">
                {documents.map((doc) => {
                  const isReady = doc.processing_status === 'READY';
                  const selected = selectedDocIds.includes(doc.id);
                  return (
                    <div
                      key={doc.id}
                      onClick={() => toggleDocSelection(doc)}
                      className={`flex items-start justify-between gap-2.5 rounded-lg border p-3 transition-colors ${
                        !isReady
                          ? 'cursor-not-allowed border-slate-200 bg-slate-50/80 opacity-85'
                          : selected
                          ? 'cursor-pointer border-accent/50 bg-accent-light/40'
                          : 'cursor-pointer border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <div className="mt-0.5 text-accent">
                          {isReady ? (
                            selected ? (
                              <CheckSquare className="h-4 w-4" />
                            ) : (
                              <Square className="h-4 w-4 text-slate-400" />
                            )
                          ) : (
                            <FileText className="h-4 w-4 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-navy">{doc.filename}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-navy-500">
                            <span>{formatBytes(doc.file_size)}</span>
                            <span>·</span>
                            <span>{doc.page_count} pages</span>
                            <span>·</span>
                            <span>{doc.chunk_count} chunks</span>
                          </div>
                          <div className="mt-1.5">
                            <DocumentStatusBadge status={doc.processing_status} />
                          </div>
                          {doc.processing_status === 'OCR_NOT_SUPPORTED' && doc.status_message && (
                            <p className="mt-1 text-[11px] text-warning">{doc.status_message}</p>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteDoc(doc.id);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-danger-bg hover:text-danger"
                        title="Delete document"
                        aria-label={`Delete ${doc.filename}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT PANEL: AI Text Input & Verify Trigger */}
        <section className="card-surface flex flex-col p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-navy">2. AI-Generated Text to Verify</h2>
              <p className="text-xs text-navy-500">
                TruthLens extracts individual factual claims and checks them strictly against selected PDFs.
              </p>
            </div>
            <span className="font-mono text-xs text-navy-500">{claimText.length.toLocaleString()} chars</span>
          </div>

          <textarea
            value={claimText}
            onChange={(e) => {
              setClaimText(e.target.value);
              if (verifyError) setVerifyError(null);
            }}
            placeholder="Paste your AI-generated text here..."
            rows={14}
            maxLength={30000}
            className="input-field mt-4 flex-1 resize-y font-sans leading-relaxed"
          />

          {verifyError && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-danger-border bg-danger-bg px-3.5 py-3 text-sm text-danger">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{verifyError}</span>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                setClaimText('');
                setVerifyError(null);
              }}
              disabled={verifying || !claimText}
              className="btn-secondary"
            >
              Clear
            </button>

            <button
              type="button"
              onClick={handleVerify}
              disabled={verifying}
              className="btn-primary px-6"
            >
              {verifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Extracting &amp; Verifying Claims...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Verify Claims
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
