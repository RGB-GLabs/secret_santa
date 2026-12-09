import { motion } from "motion/react";
import { HOW_IT_WORKS_STEPS } from "@/data/landing";

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 border-y border-beige-dark/50 bg-beige/30 py-20 sm:py-24"
      aria-labelledby="how-it-works-heading"
    >
      <div className="section-container">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-wine">
            How it works
          </p>
          <h2
            id="how-it-works-heading"
            className="text-balance mt-3 font-display text-3xl font-semibold tracking-tight text-charcoal sm:text-4xl"
          >
            Three steps to a memorable exchange
          </h2>
          <p className="mt-4 text-base leading-relaxed text-charcoal-soft">
            From setup to the big reveal, everything takes minutes — so you can
            spend your time on what matters.
          </p>
        </div>

        <ol className="relative mt-14 grid gap-8 md:grid-cols-3 md:gap-6">
          {HOW_IT_WORKS_STEPS.map(({ icon: Icon, step, title, description }, index) => (
            <motion.li
              key={step}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: index * 0.12 }}
              className="relative rounded-2xl border border-beige-dark/60 bg-white/60 p-7 shadow-soft transition-shadow duration-300 hover:shadow-card"
            >
              <span className="absolute right-6 top-5 font-display text-4xl font-semibold text-beige-dark/80">
                {step}
              </span>
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-wine/10 text-wine">
                <Icon size={22} aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-charcoal">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-charcoal-soft">{description}</p>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
