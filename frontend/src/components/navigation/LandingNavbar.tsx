import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ChevronDown,
  Code2,
  Database,
  Download,
  ExternalLink,
  Layers,
  Menu,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import { getGithubReleasesPageUrl, getGithubRepoUrl } from "../../config/platforms";
import { useAuth } from "../../features/auth/AuthContext";
import { useScrolled } from "../../hooks/useScrolled";
import { cn } from "../../lib/utils";
import { QueryMindLogo } from "../brand/QueryMindLogo";

interface DropdownItem {
  label: string;
  description: string;
  href: string;
  external?: boolean;
  icon: typeof Sparkles;
}

const PRODUCT_ITEMS: readonly DropdownItem[] = [
  {
    label: "Platform Overview",
    description: "Desktop (.exe / .dmg) and instant Web workspace",
    href: "/#platforms",
    icon: Layers,
  },
  {
    label: "Integrated SQL IDE",
    description: "Dockable multi-tab editor alongside AI Chat",
    href: "/#showcase",
    icon: Code2,
  },
  {
    label: "Interactive NL-to-SQL Demo",
    description: "Test natural language to Oracle & PostgreSQL",
    href: "/#demo",
    icon: Sparkles,
  },
  {
    label: "AST Security & Governance",
    description: "Deterministic parser, row caps & human approval",
    href: "/#security",
    icon: ShieldCheck,
  },
];

const RESOURCE_ITEMS: readonly DropdownItem[] = [
  {
    label: "Desktop Releases & Checksums",
    description: "Official Windows .exe and macOS .dmg builds",
    href: "/downloads",
    icon: Download,
  },
  {
    label: "Full Feature Architecture",
    description: "Deep dive into QueryMind AI capabilities",
    href: "/features",
    icon: Database,
  },
  {
    label: "System Health & API Status",
    description: "Live backend health and diagnostics",
    href: "/status",
    icon: Terminal,
  },
  {
    label: "GitHub Repository",
    description: "Source code, ADRs, and technical documentation",
    href: getGithubRepoUrl(),
    external: true,
    icon: ExternalLink,
  },
];

export function LandingNavbar() {
  const scrolled = useScrolled(16);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<"product" | "resources" | null>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  const handleAnchorOrRoute = (href: string) => {
    setOpenDropdown(null);
    setMobileOpen(false);

    if (href.startsWith("/#")) {
      const targetId = href.slice(2);
      if (location.pathname === "/") {
        const el = document.getElementById(targetId);
        el?.scrollIntoView({ behavior: "smooth" });
      } else {
        navigate("/");
        window.setTimeout(() => {
          document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth" });
        }, 120);
      }
      return;
    }
    navigate(href);
  };

  return (
    <header
      ref={navRef}
      className={cn(
        "sticky top-0 z-50 w-full transition-all duration-200",
        scrolled
          ? "border-b border-[#252230] bg-[#050507]/85 backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.65)]"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          onClick={() => {
            if (location.pathname === "/") {
              document.getElementById("top")?.scrollIntoView({ behavior: "smooth" });
            }
          }}
          className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
        >
          <QueryMindLogo />
        </Link>

        {/* Center Navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
          {/* Product Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenDropdown((prev) => (prev === "product" ? null : "product"))}
              aria-expanded={openDropdown === "product"}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-[#A1A1AA] transition-colors hover:bg-white/[0.04] hover:text-[#F5F3FF] cursor-pointer"
            >
              Product
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-150",
                  openDropdown === "product" && "rotate-180 text-[#A78BFA]",
                )}
              />
            </button>

            <AnimatePresence>
              {openDropdown === "product" ? (
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: 4 }}
                  transition={{ duration: 0.15 }}
                  className="absolute left-0 top-full mt-2 w-80 rounded-2xl border border-[#252230] bg-[#0B0A10]/98 p-2 shadow-[0_24px_64px_rgba(0,0,0,0.75)] backdrop-blur-xl"
                >
                  {PRODUCT_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => handleAnchorOrRoute(item.href)}
                        className="flex w-full items-start gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-[#111019] cursor-pointer"
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#252230] bg-[#111019] text-[#A78BFA]">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span>
                          <span className="block text-sm font-medium text-[#F5F3FF]">
                            {item.label}
                          </span>
                          <span className="mt-0.5 block text-xs text-[#A1A1AA]">
                            {item.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          <Link
            to="/features"
            onClick={() => setOpenDropdown(null)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors hover:bg-white/[0.04] hover:text-[#F5F3FF]",
              location.pathname === "/features" ? "text-[#F5F3FF]" : "text-[#A1A1AA]",
            )}
          >
            Features
          </Link>

          <button
            type="button"
            onClick={() => handleAnchorOrRoute("/#integrations")}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#A1A1AA] transition-colors hover:bg-white/[0.04] hover:text-[#F5F3FF] cursor-pointer"
          >
            Integrations
          </button>

          {/* Resources Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenDropdown((prev) => (prev === "resources" ? null : "resources"))}
              aria-expanded={openDropdown === "resources"}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-[#A1A1AA] transition-colors hover:bg-white/[0.04] hover:text-[#F5F3FF] cursor-pointer"
            >
              Resources
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-150",
                  openDropdown === "resources" && "rotate-180 text-[#A78BFA]",
                )}
              />
            </button>

            <AnimatePresence>
              {openDropdown === "resources" ? (
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: 4 }}
                  transition={{ duration: 0.15 }}
                  className="absolute left-0 top-full mt-2 w-80 rounded-2xl border border-[#252230] bg-[#0B0A10]/98 p-2 shadow-[0_24px_64px_rgba(0,0,0,0.75)] backdrop-blur-xl"
                >
                  {RESOURCE_ITEMS.map((item) => {
                    const Icon = item.icon;
                    if (item.external) {
                      return (
                        <a
                          key={item.label}
                          href={item.href}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => setOpenDropdown(null)}
                          className="flex w-full items-start gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-[#111019]"
                        >
                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#252230] bg-[#111019] text-[#A78BFA]">
                            <Icon className="h-4 w-4" />
                          </span>
                          <span>
                            <span className="block text-sm font-medium text-[#F5F3FF]">
                              {item.label}
                            </span>
                            <span className="mt-0.5 block text-xs text-[#A1A1AA]">
                              {item.description}
                            </span>
                          </span>
                        </a>
                      );
                    }
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => handleAnchorOrRoute(item.href)}
                        className="flex w-full items-start gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-[#111019] cursor-pointer"
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#252230] bg-[#111019] text-[#A78BFA]">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span>
                          <span className="block text-sm font-medium text-[#F5F3FF]">
                            {item.label}
                          </span>
                          <span className="mt-0.5 block text-xs text-[#A1A1AA]">
                            {item.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={() => handleAnchorOrRoute("/#pricing")}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#A1A1AA] transition-colors hover:bg-white/[0.04] hover:text-[#F5F3FF] cursor-pointer"
          >
            Pricing
          </button>
        </nav>

        {/* Right Actions */}
        <div className="hidden items-center gap-2.5 lg:flex">
          <Link
            to="/downloads"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#252230] bg-[#111019] px-3.5 text-xs font-medium text-[#F5F3FF] transition-colors hover:border-[#8B5CF6]/50 hover:bg-[#171524]"
          >
            <Download className="h-3.5 w-3.5 text-[#A78BFA]" />
            Download
          </Link>

          {user ? (
            <Link
              to="/workspaces"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#8B5CF6] px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.38)] transition-all hover:bg-[#7C3AED]"
            >
              Open Workspaces
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="inline-flex h-9 items-center rounded-lg px-3 text-xs font-medium text-[#A1A1AA] transition-colors hover:text-[#F5F3FF]"
              >
                Sign In
              </Link>
              <Link
                to="/login?mode=signup"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#8B5CF6] px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.38)] transition-all hover:bg-[#7C3AED]"
              >
                Get Started
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#252230] bg-[#111019] text-[#F5F3FF] transition-colors hover:border-[#8B5CF6]/50 lg:hidden cursor-pointer"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence initial={false}>
        {mobileOpen ? (
          <motion.div
            initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-[#252230] bg-[#0B0A10]/98 backdrop-blur-xl lg:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-2 px-4 py-4">
              <button
                type="button"
                onClick={() => handleAnchorOrRoute("/#platforms")}
                className="rounded-lg px-2.5 py-2 text-left text-sm font-medium text-[#A1A1AA] hover:bg-[#111019] hover:text-[#F5F3FF]"
              >
                Product
              </button>
              <Link
                to="/features"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-2.5 py-2 text-sm font-medium text-[#A1A1AA] hover:bg-[#111019] hover:text-[#F5F3FF]"
              >
                Features
              </Link>
              <button
                type="button"
                onClick={() => handleAnchorOrRoute("/#integrations")}
                className="rounded-lg px-2.5 py-2 text-left text-sm font-medium text-[#A1A1AA] hover:bg-[#111019] hover:text-[#F5F3FF]"
              >
                Integrations
              </button>
              <button
                type="button"
                onClick={() => handleAnchorOrRoute("/#pricing")}
                className="rounded-lg px-2.5 py-2 text-left text-sm font-medium text-[#A1A1AA] hover:bg-[#111019] hover:text-[#F5F3FF]"
              >
                Pricing
              </button>
              <Link
                to="/downloads"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-2.5 py-2 text-sm font-medium text-[#A1A1AA] hover:bg-[#111019] hover:text-[#F5F3FF]"
              >
                Downloads &amp; Releases
              </Link>
              <a
                href={getGithubReleasesPageUrl()}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg px-2.5 py-2 text-sm font-medium text-[#A1A1AA] hover:bg-[#111019] hover:text-[#F5F3FF]"
              >
                GitHub Releases
              </a>

              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[#252230] pt-3">
                <Link
                  to="/downloads"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#252230] bg-[#111019] text-xs font-medium text-[#F5F3FF]"
                >
                  <Download className="h-3.5 w-3.5 text-[#A78BFA]" />
                  Download
                </Link>
                <Link
                  to={user ? "/workspaces" : "/login"}
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#8B5CF6] text-xs font-semibold text-white"
                >
                  {user ? "Workspaces" : "Try Web App"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
