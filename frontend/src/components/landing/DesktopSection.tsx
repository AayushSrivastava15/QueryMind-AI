import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { Check, Cpu, FileCode2, Server } from "lucide-react";
import { useReleases } from "../../hooks/useReleases";
import { AppleIcon, QueryMindCubeIcon, WindowsIcon } from "./BrandLogo";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const CAPABILITIES = [
  "Windows support",
  "macOS support",
  "Integrated SQL editor",
  "Local AI support",
  "Persistent workspace",
];

export function DesktopSection() {
  const { release } = useReleases();
  const winAsset = release?.windows ?? null;
  const macAsset = release?.macos ?? null;
  return (
    <section
      id="desktop"
      className="silver-hairline-top relative overflow-hidden bg-[#08090B] py-20 sm:py-28"
    >
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <img
          src="/assets/desktop-showcase-ambient.jpg"
          alt=""
          loading="lazy"
          className="h-full w-full object-cover object-center opacity-55"
          style={{
            maskImage:
              "linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)",
          }}
        />
      </div>

      <div className="section-container relative z-10">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#737982]">
              Desktop
            </p>
            <h2 className="mt-3 text-3xl font-medium tracking-[-0.03em] text-[#F5F6F7] sm:text-4xl">
              Your database workspace. Everywhere.
            </h2>

            <ul className="mt-7 space-y-3">
              {CAPABILITIES.map((cap) => (
                <li key={cap} className="flex items-center gap-2.5 text-[14px] text-[#A0A4AA]">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] text-[#F5F6F7]">
                    <Check className="h-3 w-3" />
                  </span>
                  <span>{cap}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {winAsset ? (
                <a
                  href={winAsset.downloadUrl}
                  id="download-windows-btn"
                  className="inline-flex items-center justify-center gap-2.5 rounded-full bg-[#F5F6F7] px-5 py-2.5 text-[13.5px] font-medium text-[#08090B] transition-colors hover:bg-white"
                >
                  <WindowsIcon className="h-3.5 w-3.5" />
                  <span>Download for Windows</span>
                  <span className="text-[11.5px] font-normal text-[#4B5563]">
                    {winAsset.sizeFormatted}
                  </span>
                </a>
              ) : (
                <Link
                  to="/downloads"
                  id="download-windows-btn"
                  className="inline-flex items-center justify-center gap-2.5 rounded-full bg-[#F5F6F7] px-5 py-2.5 text-[13.5px] font-medium text-[#08090B] transition-colors hover:bg-white"
                >
                  <WindowsIcon className="h-3.5 w-3.5" />
                  Download for Windows
                </Link>
              )}
              {macAsset ? (
                <a
                  href={macAsset.downloadUrl}
                  id="download-macos-btn"
                  className="inline-flex items-center justify-center gap-2.5 rounded-full border border-white/[0.16] bg-[#14171B]/80 px-5 py-2.5 text-[13.5px] text-[#F5F6F7] backdrop-blur-md transition-colors hover:border-white/[0.28] hover:bg-[#1A1D22]"
                >
                  <AppleIcon className="h-3.5 w-3.5" />
                  <span>Download for macOS</span>
                  <span className="text-[11.5px] font-normal text-[#A0A4AA]">
                    {macAsset.sizeFormatted}
                  </span>
                </a>
              ) : (
                <Link
                  to="/downloads"
                  id="download-macos-btn"
                  className="inline-flex items-center justify-center gap-2.5 rounded-full border border-white/[0.16] bg-[#14171B]/80 px-5 py-2.5 text-[13.5px] text-[#F5F6F7] backdrop-blur-md transition-colors hover:border-white/[0.28] hover:bg-[#1A1D22]"
                >
                  <AppleIcon className="h-3.5 w-3.5" />
                  Download for macOS
                </Link>
              )}
            </div>
            {release?.availability === "available" && release.version ? (
              <p className="mt-3 text-[12px] text-[#737982]">
                Latest release{" "}
                <span className="font-mono text-[#A0A4AA]">{release.version}</span> ·{" "}
                <Link to="/downloads" className="underline decoration-white/20 underline-offset-2 hover:text-[#F5F6F7]">
                  View checksums &amp; release notes
                </Link>
              </p>
            ) : null}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: EASE }}
            style={{ perspective: "1200px" }}
          >
            <div className="overflow-hidden rounded-2xl border border-white/[0.14] bg-[#0D0F13] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.16)] transition-transform duration-500 lg:[transform:rotateY(-7deg)_rotateX(3deg)] lg:hover:[transform:rotateY(-2deg)_rotateX(1deg)]">
              <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#14171B] px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-white/[0.14]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/[0.14]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/[0.14]" />
                </div>
                <div className="inline-flex items-center gap-1.5 text-[11.5px] text-[#A0A4AA]">
                  <QueryMindCubeIcon className="h-3.5 w-3.5" />
                  <span>QueryMind Desktop</span>
                </div>
                <span className="rounded border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-[#A0A4AA]">
                  Local
                </span>
              </div>

              <div className="grid grid-cols-[135px_1fr] divide-x divide-white/[0.07]">
                <div className="space-y-3 bg-[#101216] p-3.5 text-[11.5px]">
                  <div>
                    <p className="mb-1.5 text-[10px] uppercase tracking-[0.08em] text-[#737982]">
                      Connections
                    </p>
                    <div className="space-y-1 text-[#A0A4AA]">
                      <div className="flex items-center gap-1.5 rounded bg-white/[0.05] px-2 py-1 text-[#F5F6F7]">
                        <Server className="h-3 w-3 shrink-0" />
                        <span className="truncate">oracle_prod</span>
                      </div>
                      <div className="flex items-center gap-1.5 px-2 py-1">
                        <Server className="h-3 w-3 shrink-0" />
                        <span className="truncate">pg_local</span>
                      </div>
                    </div>
                  </div>
                  <div className="border-t border-white/[0.07] pt-3">
                    <p className="mb-1.5 text-[10px] uppercase tracking-[0.08em] text-[#737982]">
                      Model Runtime
                    </p>
                    <div className="flex items-center gap-1.5 px-2 py-1 text-[#E5E7EB]">
                      <Cpu className="h-3 w-3 shrink-0 text-[#A0A4AA]" />
                      <span className="truncate">Ollama · local</span>
                    </div>
                  </div>
                </div>

                <div className="min-w-0 p-4">
                  <div className="mb-3 flex items-center gap-2 text-[11px] text-[#A0A4AA]">
                    <span className="inline-flex items-center gap-1.5 rounded bg-[#1A1D22] px-2.5 py-1 text-[#F5F6F7]">
                      <FileCode2 className="h-3 w-3" />
                      cohort_metrics.sql
                    </span>
                    <span className="px-2 py-1 text-[#737982]">workspace.sql</span>
                  </div>
                  <pre className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#090B0E] p-3 font-mono text-[11.5px] leading-6 text-[#D8DEE9]">
                    <code>
                      <span className="text-[#E2B4BD]">SELECT</span> cohort_month,{"\n"}
                      {"       "}
                      <span className="text-[#E2B4BD]">COUNT</span>(
                      <span className="text-[#E2B4BD]">DISTINCT</span> user_id) AS active{"\n"}
                      <span className="text-[#E2B4BD]">FROM</span> session_events{"\n"}
                      <span className="text-[#E2B4BD]">GROUP BY</span> cohort_month{"\n"}
                      <span className="text-[#E2B4BD]">ORDER BY</span> cohort_month{" "}
                      <span className="text-[#E2B4BD]">DESC</span>;
                    </code>
                  </pre>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-[#737982]">
                    <span>Persistent session restored</span>
                    <span className="font-mono text-[#A0A4AA]">AST OK</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
