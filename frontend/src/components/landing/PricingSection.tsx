import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import { PRICING_TIERS } from "../../config/pricing";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function PricingSection() {
  return (
    <section id="pricing" className="silver-hairline-top bg-[#101216]/50 py-20 sm:py-28">
      <div className="section-container">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mb-12 max-w-2xl"
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#737982]">
            Pricing
          </p>
          <h2 className="mt-3 text-3xl font-medium tracking-[-0.03em] text-[#F5F6F7] sm:text-4xl">
            Flexible access across deployments.
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {PRICING_TIERS.map((tier, idx) => (
            <motion.article
              key={tier.id}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: idx * 0.06, ease: EASE }}
              className={`flex flex-col rounded-2xl p-6 ${
                tier.recommended
                  ? "border border-white/[0.24] bg-gradient-to-b from-[#1A1D22]/85 to-[#14171B] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]"
                  : "surface-card"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-medium text-[#F5F6F7]">{tier.name}</h3>
                {tier.recommended && (
                  <span className="rounded-full border border-white/[0.16] bg-white/[0.06] px-2.5 py-0.5 text-[10.5px] uppercase tracking-[0.06em] text-[#F5F6F7]">
                    Popular
                  </span>
                )}
              </div>
              <p className="mt-2 text-[13.5px] font-light leading-relaxed text-[#A0A4AA]">
                {tier.tagline}
              </p>

              <div className="mt-6 border-y border-white/[0.08] py-4">
                <p className="text-2xl font-medium tracking-[-0.02em] text-[#F5F6F7]">
                  {tier.priceLabel}
                </p>
                <p className="mt-1 text-[12px] text-[#737982]">{tier.billingNote}</p>
              </div>

              <ul className="mt-5 flex-1 space-y-2.5 text-[13px] text-[#A0A4AA]">
                {tier.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F5F6F7]" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <Link
                to={tier.ctaTo}
                className={`mt-7 inline-flex items-center justify-center rounded-full px-4 py-2.5 text-[13.5px] font-medium transition-colors ${
                  tier.recommended
                    ? "bg-[#F5F6F7] text-[#08090B] hover:bg-white"
                    : "border border-white/[0.14] bg-white/[0.03] text-[#F5F6F7] hover:border-white/[0.26] hover:bg-white/[0.08]"
                }`}
              >
                {tier.ctaLabel}
              </Link>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
