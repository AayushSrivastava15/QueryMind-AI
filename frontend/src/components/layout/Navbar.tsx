import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Menu, X } from "lucide-react";
import { useAuth } from "../../features/auth/AuthContext";
import { useScrolled } from "../../hooks/useScrolled";
import { cn } from "../../lib/utils";
import { QueryMindLogo } from "../brand/QueryMindLogo";
import { buttonVariants } from "../ui/button";

const NAV_LINKS = [
  { label: "Product", href: "#product" },
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Security", href: "#security" },
  { label: "Documentation", href: "#developer" },
] as const;

export function Navbar() {
  const scrolled = useScrolled(16);
  const [mobileOpen, setMobileOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const { user } = useAuth();

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full transition-all duration-200",
        scrolled
          ? "border-b border-white/10 bg-[#080B12]/85 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.45)]"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <a href="#top" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B7CFF] rounded-md">
          <QueryMindLogo />
        </a>

        {/* Desktop center links */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-[#929CB2] transition-colors hover:text-[#F5F7FF]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Desktop right actions */}
        <div className="hidden items-center gap-2.5 md:flex">
          {user ? (
            <Link
              to="/workspaces"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Open Workspaces
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                Sign In
              </Link>
              <Link
                to="/login?mode=signup"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                Get Started
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#0D1220] text-[#F5F7FF] transition-colors hover:border-white/20 md:hidden cursor-pointer"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={mobileOpen ? "close" : "open"}
              initial={prefersReducedMotion ? false : { opacity: 0, rotate: -90, scale: 0.8 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, rotate: 90, scale: 0.8 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="inline-flex items-center justify-center"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </motion.span>
          </AnimatePresence>
        </button>
      </div>

      {/* Mobile drawer */}
      <AnimatePresence initial={false}>
        {mobileOpen ? (
          <motion.div
            key="mobile-drawer"
            initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-white/10 bg-[#080B12]/95 backdrop-blur-md md:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-3 px-4 py-4">
              {NAV_LINKS.map((link, idx) => (
                <motion.a
                  key={link.href}
                  href={link.href}
                  initial={prefersReducedMotion ? false : { opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.18, delay: prefersReducedMotion ? 0 : idx * 0.03 }}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md px-2 py-1.5 text-sm font-medium text-[#929CB2] transition-colors hover:bg-white/5 hover:text-[#F5F7FF]"
                >
                  {link.label}
                </motion.a>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-white/10 pt-3">
                {user ? (
                  <Link
                    to="/workspaces"
                    onClick={() => setMobileOpen(false)}
                    className={buttonVariants({ variant: "primary", size: "md" })}
                  >
                    Open Workspaces
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className={buttonVariants({ variant: "secondary", size: "md" })}
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/login?mode=signup"
                      onClick={() => setMobileOpen(false)}
                      className={buttonVariants({ variant: "primary", size: "md" })}
                    >
                      Get Started
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
