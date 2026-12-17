import { Link } from "react-router-dom";
import { QueryMindLogo } from "../brand/QueryMindLogo";

const REPO_URL = "https://github.com/AayushSrivastava15/QueryMind-AI";

export function Footer() {
  return (
    <footer className="border-t border-[rgba(255,255,255,0.09)] bg-[#080B12]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <QueryMindLogo />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#929CB2]">
              An intelligent natural-language interface for Oracle and PostgreSQL databases with
              deterministic SQL validation and human-approved execution.
            </p>
            <div className="mt-4">
              <a
                href={REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#0D1220] px-3 py-1.5 text-xs font-medium text-[#F5F7FF] transition-colors hover:border-white/20 hover:bg-[#121A2B]"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-[#B8A8FF]"
                >
                  <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" />
                </svg>
                GitHub Repository
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F7FF]">
                Product
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#929CB2]">
                <li>
                  <a href="#product" className="hover:text-[#F5F7FF] transition-colors">
                    Overview
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-[#F5F7FF] transition-colors">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-[#F5F7FF] transition-colors">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="#demo" className="hover:text-[#F5F7FF] transition-colors">
                    Interactive Demo
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F7FF]">
                Architecture
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#929CB2]">
                <li>
                  <a href="#security" className="hover:text-[#F5F7FF] transition-colors">
                    Security
                  </a>
                </li>
                <li>
                  <a href="#developer" className="hover:text-[#F5F7FF] transition-colors">
                    Documentation
                  </a>
                </li>
                <li>
                  <Link to="/status" className="hover:text-[#F5F7FF] transition-colors">
                    Backend Status
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F7FF]">
                Project
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#929CB2]">
                <li>
                  <a
                    href={`${REPO_URL}/issues`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#F5F7FF] transition-colors"
                  >
                    Contact &amp; Issues
                  </a>
                </li>
                <li>
                  <a
                    href={`${REPO_URL}/blob/staging/docs/README.md`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#F5F7FF] transition-colors"
                  >
                    Specs &amp; ADRs
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/8 pt-6 text-xs text-[#929CB2] sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} QueryMind AI. All rights reserved.</p>
          <p>Built for Oracle Database &amp; PostgreSQL workflows.</p>
        </div>
      </div>
    </footer>
  );
}
