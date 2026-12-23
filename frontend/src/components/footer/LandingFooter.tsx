import { useState } from "react";
import { Link } from "react-router-dom";
import { getGithubReleasesPageUrl, getGithubRepoUrl } from "../../config/platforms";
import { QueryMindLogo } from "../brand/QueryMindLogo";
import { Dialog, DialogContent } from "../ui/dialog";

export function LandingFooter() {
  const [legalModal, setLegalModal] = useState<"privacy" | "terms" | null>(null);
  const githubUrl = getGithubRepoUrl();
  const releasesUrl = getGithubReleasesPageUrl();

  return (
    <footer className="bg-[#050507] py-14 text-xs text-[#A1A1AA]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 border-b border-[#252230] pb-12 sm:grid-cols-2 lg:grid-cols-5">
          {/* Brand Column */}
          <div className="lg:col-span-2">
            <QueryMindLogo />
            <p className="mt-4 max-w-sm text-xs leading-relaxed text-[#A1A1AA]">
              Intelligent cross-platform natural-language database workspace and dockable SQL IDE
              for Oracle Database and PostgreSQL—enforced by deterministic AST governance.
            </p>
          </div>

          {/* Product */}
          <div>
            <h3 className="font-semibold uppercase tracking-wider text-[#F5F3FF]">Product</h3>
            <ul className="mt-3.5 space-y-2.5">
              <li>
                <Link to="/features" className="hover:text-[#F5F3FF]">
                  Features &amp; Architecture
                </Link>
              </li>
              <li>
                <a href="/#showcase" className="hover:text-[#F5F3FF]">
                  Dockable SQL Workspace
                </a>
              </li>
              <li>
                <a href="/#integrations" className="hover:text-[#F5F3FF]">
                  Oracle &amp; PostgreSQL
                </a>
              </li>
              <li>
                <a href="/#security" className="hover:text-[#F5F3FF]">
                  AST Security Controls
                </a>
              </li>
            </ul>
          </div>

          {/* Platform Downloads */}
          <div>
            <h3 className="font-semibold uppercase tracking-wider text-[#F5F3FF]">Platforms</h3>
            <ul className="mt-3.5 space-y-2.5">
              <li>
                <Link to="/downloads" className="hover:text-[#F5F3FF]">
                  Windows Desktop (.exe)
                </Link>
              </li>
              <li>
                <Link to="/downloads" className="hover:text-[#F5F3FF]">
                  macOS Desktop (.dmg)
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#F5F3FF]">
                  QueryMind Web App
                </Link>
              </li>
              <li>
                <a href={releasesUrl} target="_blank" rel="noreferrer" className="hover:text-[#F5F3FF]">
                  Release Notes
                </a>
              </li>
            </ul>
          </div>

          {/* Resources & Legal */}
          <div>
            <h3 className="font-semibold uppercase tracking-wider text-[#F5F3FF]">Resources</h3>
            <ul className="mt-3.5 space-y-2.5">
              <li>
                <a href={githubUrl} target="_blank" rel="noreferrer" className="hover:text-[#F5F3FF]">
                  GitHub &amp; Documentation
                </a>
              </li>
              <li>
                <Link to="/status" className="hover:text-[#F5F3FF]">
                  System Status
                </Link>
              </li>
              <li>
                <a
                  href={`${githubUrl}/issues`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#F5F3FF]"
                >
                  Support &amp; Issues
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal("privacy")}
                  className="hover:text-[#F5F3FF] cursor-pointer"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal("terms")}
                  className="hover:text-[#F5F3FF] cursor-pointer"
                >
                  Terms of Service
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} QueryMind AI. All rights reserved.</p>
          <p className="font-[var(--font-mono)] text-[11px] text-[#A1A1AA]">
            Oracle Database · PostgreSQL · Desktop &amp; Web
          </p>
        </div>
      </div>

      {/* Transparent Privacy & Terms Disclosure Dialog */}
      <Dialog
        open={legalModal !== null}
        onOpenChange={(open) => {
          if (!open) setLegalModal(null);
        }}
      >
        <DialogContent
          title={legalModal === "privacy" ? "QueryMind AI Privacy Architecture" : "Terms of Service"}
          description={
            legalModal === "privacy"
              ? "How QueryMind AI handles database credentials, schema metadata, and AI providers."
              : "Usage responsibilities when executing queries against connected databases."
          }
        >
          {legalModal === "privacy" ? (
            <div className="space-y-3 text-xs leading-relaxed text-[var(--qm-text-secondary)]">
              <p>
                <strong>Credential Protection:</strong> Database passwords and saved BYOK API keys
                are encrypted at rest using AEAD (AES-GCM) and are never sent to AI providers or
                exposed in API responses.
              </p>
              <p>
                <strong>Minimal Schema Context:</strong> When generating SQL via external AI
                providers (Managed or BYOK), QueryMind transmits only the relevant schema slice
                (table names, column types, and foreign keys) and sanitized error context—never
                raw table rows.
              </p>
              <p>
                <strong>Local AI Mode:</strong> Selecting a local Ollama or LM Studio runtime on
                QueryMind Desktop keeps prompt and schema inference strictly on `127.0.0.1`.
              </p>
            </div>
          ) : (
            <div className="space-y-3 text-xs leading-relaxed text-[var(--qm-text-secondary)]">
              <p>
                <strong>Human Approval Responsibility:</strong> AI-generated SQL is probabilistic.
                Although QueryMind enforces deterministic AST parsing and policy validation, every
                query requires explicit user review and approval before execution.
              </p>
              <p>
                <strong>Least-Privilege Database Accounts:</strong> Always connect production
                databases using least-privilege database roles appropriate for your workflow.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </footer>
  );
}
