import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Globe, Menu, X } from "lucide-react";
import { useAuth } from "../../features/auth/AuthContext";
import { useScrolled } from "../../hooks/useScrolled";
import { AppleIcon, QueryMindLogo, WindowsIcon } from "./BrandLogo";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const NAV_LINKS = [
  { label: "Features", hash: "#features" },
  { label: "How it Works", hash: "#how-it-works" },
  { label: "Deployment", hash: "#deployment" },
  { label: "Pricing", hash: "#pricing" },
  { label: "Downloads", to: "/downloads" },
];

export function Navbar() {
  const { user } = useAuth();
  const location = useLocation();
  const scrolled = useScrolled(24);
  const [menuOpen, setMenuOpen] = useState(false);

  const isHome = location.pathname === "/";
  const startTo = user ? "/workspaces" : "/register";
  const webTo = user ? "/workspaces" : "/login";
  const [activeKey, setActiveKey] = useState<string>(() =>
    location.pathname === "/downloads" ? "/downloads" : "#features",
  );

  useEffect(() => {
    if (location.pathname === "/downloads") {
      setActiveKey("/downloads");
      return;
    }
    if (!isHome) {
      setActiveKey("");
      return;
    }

    const sectionIds = ["features", "how-it-works", "deployment", "pricing"];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0 || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          setActiveKey(`#${visible[0].target.id}`);
        }
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: [0.1, 0.35, 0.6] },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [isHome, location.pathname]);

  const handleSectionClick = (event: React.MouseEvent<HTMLAnchorElement>, hash: string) => {
    if (!isHome) return;
    event.preventDefault();
    setActiveKey(hash);
    const id = hash.replace("#", "");
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      window.history.replaceState(null, "", hash);
    }
  };

  useEffect(() => {
    if (!menuOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    const onResize = () => {
      if (window.innerWidth >= 1024) {
        setMenuOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [menuOpen]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled || menuOpen
          ? "border-b border-white/[0.08] bg-[#08090B]/92 backdrop-blur-xl"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex h-16 max-w-[1320px] items-center justify-between px-5 sm:px-8 lg:px-10"
      >
        <Link
          to="/"
          className="shrink-0 rounded focus:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
        >
          <QueryMindLogo />
        </Link>

        <div className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => {
            const key = link.to ?? link.hash ?? link.label;
            const isActive = activeKey === key;
            const sharedClass = `relative rounded-full px-3.5 py-1.5 text-[13.5px] font-normal transition-colors duration-200 ${
              isActive ? "text-[#F5F6F7]" : "text-[#A0A4AA] hover:text-[#F5F6F7]"
            }`;
            return link.to ? (
              <Link
                key={link.label}
                to={link.to}
                onClick={() => setActiveKey(link.to!)}
                className={sharedClass}
              >
                {isActive && (
                  <motion.span
                    layoutId="landing-nav-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 -z-10 rounded-full border border-white/[0.1] bg-white/[0.06]"
                  />
                )}
                {link.label}
              </Link>
            ) : (
              <Link
                key={link.label}
                to={isHome ? link.hash! : `/${link.hash}`}
                onClick={(e) => handleSectionClick(e, link.hash!)}
                className={sharedClass}
              >
                {isActive && (
                  <motion.span
                    layoutId="landing-nav-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 -z-10 rounded-full border border-white/[0.1] bg-white/[0.06]"
                  />
                )}
                {link.label}
              </Link>
            );
          })}
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <div className="flex items-center rounded-full border border-white/[0.1] bg-white/[0.02] p-0.5">
            <Link
              to={webTo}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] text-[#A0A4AA] transition-colors hover:bg-white/[0.06] hover:text-[#F5F6F7]"
            >
              <Globe className="h-3.5 w-3.5" />
              Web
            </Link>
            <Link
              to="/downloads"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] text-[#A0A4AA] transition-colors hover:bg-white/[0.06] hover:text-[#F5F6F7]"
            >
              <WindowsIcon className="h-3 w-3" />
              Windows
            </Link>
            <Link
              to="/downloads"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] text-[#A0A4AA] transition-colors hover:bg-white/[0.06] hover:text-[#F5F6F7]"
            >
              <AppleIcon className="h-3 w-3" />
              macOS
            </Link>
          </div>

          <Link
            to={startTo}
            className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-[#F5F6F7] px-4 py-1.5 text-[13px] font-medium text-[#08090B] transition-all duration-200 hover:bg-white"
          >
            {user ? "Open Workspace" : "Get Started"}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <button
          type="button"
          id="mobile-menu-toggle"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.03] text-[#F5F6F7] transition-colors duration-200 hover:border-white/[0.24] hover:bg-white/[0.07] lg:hidden"
        >
          <AnimatePresence mode="wait" initial={false}>
            {menuOpen ? (
              <motion.span
                key="close"
                initial={{ opacity: 0, rotate: -90, scale: 0.8 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 90, scale: 0.8 }}
                transition={{ duration: 0.16, ease: EASE }}
                className="flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </motion.span>
            ) : (
              <motion.span
                key="menu"
                initial={{ opacity: 0, rotate: 90, scale: 0.8 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: -90, scale: 0.8 }}
                transition={{ duration: 0.16, ease: EASE }}
                className="flex items-center justify-center"
              >
                <Menu className="h-4 w-4" />
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </nav>

      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div
              key="mobile-nav-backdrop"
              aria-hidden="true"
              onClick={() => setMenuOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24, ease: EASE }}
              className="fixed inset-0 top-16 z-40 bg-black/55 backdrop-blur-[2px] lg:hidden"
            />

            <motion.div
              key="mobile-nav-drawer"
              id="mobile-nav-drawer"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.32, ease: EASE }}
              className="relative z-50 overflow-hidden border-b border-white/[0.1] bg-[#0B0D11]/96 backdrop-blur-xl lg:hidden"
            >
              <div className="px-5 pb-5 pt-2 sm:px-8">
                <div className="flex flex-col space-y-1">
                  {NAV_LINKS.map((link, idx) =>
                    link.to ? (
                      <motion.div
                        key={link.label}
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.22, delay: 0.03 * idx, ease: EASE }}
                      >
                        <Link
                          to={link.to}
                          onClick={() => setMenuOpen(false)}
                          className="block rounded-lg px-3 py-2.5 text-sm text-[#A0A4AA] transition-colors duration-200 hover:bg-white/[0.06] hover:text-[#F5F6F7]"
                        >
                          {link.label}
                        </Link>
                      </motion.div>
                    ) : (
                      <motion.div
                        key={link.label}
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.22, delay: 0.03 * idx, ease: EASE }}
                      >
                        <Link
                          to={isHome ? link.hash! : `/${link.hash}`}
                          onClick={(e) => {
                            setMenuOpen(false);
                            handleSectionClick(e, link.hash!);
                          }}
                          className="block rounded-lg px-3 py-2.5 text-sm text-[#A0A4AA] transition-colors duration-200 hover:bg-white/[0.06] hover:text-[#F5F6F7]"
                        >
                          {link.label}
                        </Link>
                      </motion.div>
                    ),
                  )}
                </div>

                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.24, delay: 0.16, ease: EASE }}
                >
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.08] pt-4">
                    <Link
                      to={webTo}
                      onClick={() => setMenuOpen(false)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] px-3 py-1.5 text-xs text-[#A0A4AA] transition-colors duration-200 hover:border-white/[0.24] hover:text-[#F5F6F7]"
                    >
                      <Globe className="h-3.5 w-3.5" />
                      Web
                    </Link>
                    <Link
                      to="/downloads"
                      onClick={() => setMenuOpen(false)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] px-3 py-1.5 text-xs text-[#A0A4AA] transition-colors duration-200 hover:border-white/[0.24] hover:text-[#F5F6F7]"
                    >
                      <WindowsIcon className="h-3 w-3" />
                      Windows
                    </Link>
                    <Link
                      to="/downloads"
                      onClick={() => setMenuOpen(false)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] px-3 py-1.5 text-xs text-[#A0A4AA] transition-colors duration-200 hover:border-white/[0.24] hover:text-[#F5F6F7]"
                    >
                      <AppleIcon className="h-3 w-3" />
                      macOS
                    </Link>
                  </div>

                  <Link
                    to={startTo}
                    onClick={() => setMenuOpen(false)}
                    className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#F5F6F7] px-4 py-2.5 text-sm font-medium text-[#08090B] transition-colors duration-200 hover:bg-white"
                  >
                    {user ? "Open Workspace" : "Get Started"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </motion.div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
