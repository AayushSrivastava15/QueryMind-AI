import { Link } from "react-router-dom";
import { Globe } from "lucide-react";
import { getGithubRepoUrl } from "../../config/platforms";
import { AppleIcon, QueryMindLogo, WindowsIcon } from "./BrandLogo";

export function Footer() {
  return (
    <footer className="border-t border-white/[0.08] bg-[#08090B] py-12 text-[#737982]">
      <div className="section-container">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <QueryMindLogo />
            <p className="mt-3 max-w-xs text-[13px] font-light leading-relaxed text-[#737982]">
              Intelligent database workspace for conversational SQL, deterministic AST validation,
              and controlled execution.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-[11.5px] text-[#A0A4AA]">
              <Link to="/login" className="inline-flex items-center gap-1 hover:text-[#F5F6F7]">
                <Globe className="h-3 w-3" /> Web
              </Link>
              <Link to="/downloads" className="inline-flex items-center gap-1 hover:text-[#F5F6F7]">
                <WindowsIcon className="h-3 w-3" /> Windows
              </Link>
              <Link to="/downloads" className="inline-flex items-center gap-1 hover:text-[#F5F6F7]">
                <AppleIcon className="h-3 w-3" /> macOS
              </Link>
            </div>
          </div>

          <div>
            <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.12em] text-[#A0A4AA]">
              Product
            </p>
            <ul className="space-y-2 text-[13px]">
              <li>
                <a href="/#features" className="transition-colors hover:text-[#F5F6F7]">
                  Features
                </a>
              </li>
              <li>
                <a href="/#how-it-works" className="transition-colors hover:text-[#F5F6F7]">
                  How it Works
                </a>
              </li>
              <li>
                <a href="/#deployment" className="transition-colors hover:text-[#F5F6F7]">
                  Deployment
                </a>
              </li>
              <li>
                <a href="/#pricing" className="transition-colors hover:text-[#F5F6F7]">
                  Pricing
                </a>
              </li>
            </ul>
          </div>

          <div>
            <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.12em] text-[#A0A4AA]">
              Resources
            </p>
            <ul className="space-y-2 text-[13px]">
              <li>
                <Link to="/features" className="transition-colors hover:text-[#F5F6F7]">
                  Capabilities
                </Link>
              </li>
              <li>
                <Link to="/downloads" className="transition-colors hover:text-[#F5F6F7]">
                  Desktop Downloads
                </Link>
              </li>
              <li>
                <a
                  href={getGithubRepoUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="transition-colors hover:text-[#F5F6F7]"
                >
                  GitHub
                </a>
              </li>
            </ul>
          </div>

          <div>
            <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.12em] text-[#A0A4AA]">
              Workspace
            </p>
            <ul className="space-y-2 text-[13px]">
              <li>
                <Link to="/login" className="transition-colors hover:text-[#F5F6F7]">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/login?mode=signup" className="transition-colors hover:text-[#F5F6F7]">
                  Create Account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-white/[0.06] pt-6 text-[12px] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} QueryMind AI. All rights reserved.</p>
          <p className="text-[#737982]">Oracle &amp; PostgreSQL</p>
        </div>
      </div>
    </footer>
  );
}
