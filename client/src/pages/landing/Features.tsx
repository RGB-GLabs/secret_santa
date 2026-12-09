import { motion } from "motion/react";
import { FEATURES } from "@/data/landing";

export function Features() {
  return (
    <section
      id="features"
      className="scroll-mt-20 py-20 sm:py-24"
      aria-labelledby="features-heading"
    >
      <div className="section-container">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-wine">
            Features
          </p>
          <h2
            id="features-heading"
            className="text-balance mt-3 font-display text-3xl font-semibold tracking-tight text-charcoal sm:text-4xl"
          >
            Everything a gift exchange needs
          </h2>
          <p className="mt-4 text-base leading-relaxed text-charcoal-soft">
            Thoughtful tools for organizers and participants, wrapped in a
            simple, elegant experience.
          </p>
        </div>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description }, index) => (
            <motion.article
              key={title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.45, delay: (index % 3) * 0.1 }}
              className="group rounded-2xl border border-beige-dark/60 bg-white/60 p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-card"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-forest/10 text-forest transition-colors duration-300 group-hover:bg-forest group-hover:text-cream">
                <Icon size={20} aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-charcoal">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-charcoal-soft">{description}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
