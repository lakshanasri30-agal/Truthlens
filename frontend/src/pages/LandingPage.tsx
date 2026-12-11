import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  FileSearch,
  FileText,
  Layers,
  Lock,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../hooks/useAuth';

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background text-navy">
      {/* Header Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo to="/" size="md" />

          <nav className="hidden items-center gap-7 text-sm font-medium text-navy-600 md:flex">
            <a href="#home" className="transition-colors hover:text-navy">
              Home
            </a>
            <a href="#features" className="transition-colors hover:text-navy">
              Features
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-navy">
              How It Works
            </a>
            <a href="#about" className="transition-colors hover:text-navy">
              About
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/dashboard" className="btn-primary">
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary hidden sm:inline-flex">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary">
                  Start Verifying
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="home" className="relative overflow-hidden border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-medium text-navy-600">
              <ShieldCheck className="h-3.5 w-3.5 text-accent" />
              <span>Evidence-Grounded AI Claim Verification</span>
            </div>

            <h1 className="mt-6 text-4xl font-bold tracking-tight text-navy sm:text-5xl">
              Don&apos;t Just Trust AI. Verify It.
            </h1>

            <p className="mt-5 text-base leading-relaxed text-navy-600 sm:text-lg">
              TruthLens extracts factual claims from AI-generated drafts, retrieves matching passages from your reference
              PDFs using semantic search, and classifies every claim as{' '}
              <span className="font-medium text-success">Supported</span>,{' '}
              <span className="font-medium text-danger">Contradicted</span>, or{' '}
              <span className="font-medium text-warning">Insufficient Evidence</span>—with exact page citations.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link to={user ? '/dashboard/verify' : '/register'} className="btn-primary px-5 py-3 text-sm">
                Start Verifying
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#features" className="btn-secondary px-5 py-3 text-sm">
                Explore Features
              </a>
            </div>
          </div>

          {/* Product Dashboard Preview */}
          <div className="mt-14">
            <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200/90 bg-slate-50/70 p-2 shadow-elevated sm:p-3">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                    <span className="ml-2 font-mono text-xs text-navy-500">
                      TruthLens Verification Report — Illustrative Preview
                    </span>
                  </div>
                  <span className="rounded-md bg-accent-light px-2 py-0.5 text-[11px] font-medium text-accent">
                    RAG + Page Citations
                  </span>
                </div>

                <div className="grid gap-4 p-5 md:grid-cols-3">
                  <div className="rounded-lg border border-slate-200/80 p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-navy-500">CLAIM #1</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-success-bg px-2 py-0.5 text-[11px] font-semibold text-success border border-success-border">
                        <CheckCircle2 className="h-3 w-3" /> SUPPORTED
                      </span>
                    </div>
                    <p className="mt-2.5 text-sm font-medium text-navy">
                      Annual operating revenue increased by 18.4% in FY 2025 compared to the prior year.
                    </p>
                    <div className="mt-3 rounded bg-slate-50 p-2.5 text-xs text-navy-600 border border-slate-100">
                      <span className="font-medium text-navy">Annual_Report_2025.pdf · Page 5</span>
                      <p className="mt-1 italic text-navy-500">
                        &ldquo;Total operating revenue rose 18.4% year-over-year to \$412.6M in FY 2025.&rdquo;
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200/80 p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-navy-500">CLAIM #2</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-danger-bg px-2 py-0.5 text-[11px] font-semibold text-danger border border-danger-border">
                        <XCircle className="h-3 w-3" /> CONTRADICTED
                      </span>
                    </div>
                    <p className="mt-2.5 text-sm font-medium text-navy">
                      The company reduced its R&amp;D workforce by 12% during Q3.
                    </p>
                    <div className="mt-3 rounded bg-slate-50 p-2.5 text-xs text-navy-600 border border-slate-100">
                      <span className="font-medium text-navy">Annual_Report_2025.pdf · Page 11</span>
                      <p className="mt-1 italic text-navy-500">
                        &ldquo;Engineering and R&amp;D headcount expanded by 9% in Q3 to support platform scaling.&rdquo;
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200/80 p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-navy-500">CLAIM #3</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-warning-bg px-2 py-0.5 text-[11px] font-semibold text-warning border border-warning-border">
                        <AlertTriangle className="h-3 w-3" /> INSUFFICIENT
                      </span>
                    </div>
                    <p className="mt-2.5 text-sm font-medium text-navy">
                      European cloud region latency dropped below 14ms after the migration.
                    </p>
                    <div className="mt-3 rounded bg-slate-50 p-2.5 text-xs text-navy-600 border border-slate-100">
                      <span className="font-medium text-navy">No matching passage retrieved</span>
                      <p className="mt-1 text-navy-500">
                        Supplied documents mention EU migration but omit specific millisecond latency metrics.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">Capabilities</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            Built for Verifiable, Document-Grounded Analysis
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-navy-600 sm:text-base">
            Every decision is anchored to retrieved source chunks from your own uploaded PDFs—never open-web guesses.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: <Sparkles className="h-5 w-5 text-accent" />,
              title: 'Atomic Claim Extraction',
              desc: 'Decomposes AI-generated paragraphs into discrete, verifiable factual claims while filtering out opinions and filler.',
            },
            {
              icon: <Database className="h-5 w-5 text-accent" />,
              title: 'Semantic Vector Retrieval',
              desc: 'Encodes document chunks with Sentence Transformers (all-MiniLM-L6-v2) and indexes them in FAISS for fast retrieval.',
            },
            {
              icon: <FileText className="h-5 w-5 text-accent" />,
              title: 'Page-Level Traceability',
              desc: 'Every extracted passage preserves exact source filename and PDF page number so reviewers can audit claims immediately.',
            },
            {
              icon: <SearchCheck className="h-5 w-5 text-accent" />,
              title: 'Strict 3-Way Classification',
              desc: 'Classifies claims as Supported, Contradicted, or Insufficient Evidence—avoiding forced certainty when proof is missing.',
            },
            {
              icon: <Lock className="h-5 w-5 text-accent" />,
              title: 'Prompt-Injection Hardened',
              desc: 'Treats uploaded PDF text strictly as untrusted data and validates every returned citation against real retrieved chunks.',
            },
            {
              icon: <Layers className="h-5 w-5 text-accent" />,
              title: 'Audit History & Analytics',
              desc: 'Persist verification sessions in SQLite via SQLAlchemy and inspect historical claim trends on real stored data.',
            },
          ].map((feat) => (
            <div key={feat.title} className="card-surface p-6 transition-shadow hover:shadow-elevated">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-light">
                {feat.icon}
              </div>
              <h3 className="mt-4 text-base font-semibold text-navy">{feat.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-navy-600">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="border-y border-slate-200/80 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">Pipeline</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy sm:text-3xl">
              How TruthLens Verifies AI Output
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-4">
            {[
              {
                step: '01',
                title: 'Upload Reference PDFs',
                desc: 'PyMuPDF extracts text page-by-page, detects scanned PDFs cleanly, and chunks text with overlap.',
              },
              {
                step: '02',
                title: 'Extract Factual Claims',
                desc: 'Gemini identifies verifiable statements from your pasted AI text and outputs structured JSON claims.',
              },
              {
                step: '03',
                title: 'Retrieve Top Evidence',
                desc: 'FAISS searches only your selected documents to find top semantically relevant passages and page numbers.',
              },
              {
                step: '04',
                title: 'Verify & Cite Sources',
                desc: 'Evidence-grounded reasoning classifies each claim and cross-validates every citation against retrieved chunks.',
              },
            ].map((item) => (
              <div key={item.step} className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-5">
                <span className="font-mono text-xs font-semibold text-accent">{item.step}</span>
                <h3 className="mt-2 text-base font-semibold text-navy">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Verification Methodology / About */}
      <section id="about" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="card-surface grid gap-8 p-7 lg:grid-cols-2 lg:p-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-navy-700">
              <FileSearch className="h-3.5 w-3.5 text-accent" />
              Verification Methodology
            </div>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-navy">
              Document-Scoped Verification, Never Fabricated Truth
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-navy-600">
              TruthLens verifies claims strictly against the reference documents you provide—it does not claim to
              establish universal truth. Semantic retrieval similarity is displayed transparently as a relevance metric
              rather than a truth score.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-navy-600">
              When evidence is absent, ambiguous, or internally conflicting, TruthLens conservatively assigns{' '}
              <strong className="text-warning">INSUFFICIENT EVIDENCE</strong> instead of guessing.
            </p>
          </div>

          <div className="space-y-3">
            <div className="rounded-lg border border-success-border bg-success-bg/70 p-4">
              <p className="text-xs font-semibold text-success">SUPPORTED</p>
              <p className="mt-1 text-sm text-navy-700">
                Retrieved passages from your documents directly and sufficiently confirm the factual claim.
              </p>
            </div>
            <div className="rounded-lg border border-danger-border bg-danger-bg/70 p-4">
              <p className="text-xs font-semibold text-danger">CONTRADICTED</p>
              <p className="mt-1 text-sm text-navy-700">
                Retrieved evidence explicitly conflicts with figures, dates, entities, or assertions in the claim.
              </p>
            </div>
            <div className="rounded-lg border border-warning-border bg-warning-bg/70 p-4">
              <p className="text-xs font-semibold text-warning">INSUFFICIENT EVIDENCE</p>
              <p className="mt-1 text-sm text-navy-700">
                Relevant evidence is missing, incomplete, weak, or internally conflicting across passages.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-navy-500 sm:flex-row sm:px-6">
          <Logo to="/" size="sm" />
          <p>TruthLens — AI-Powered Claim Verification &amp; Trust Analysis Platform</p>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-navy">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-navy">
              Create Account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
