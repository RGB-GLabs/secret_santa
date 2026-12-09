import { Accordion } from "@/components/ui/Accordion";
import { FAQ_ITEMS } from "@/data/landing";

export function Faq() {
  return (
    <section
      id="faq"
      className="scroll-mt-20 border-t border-beige-dark/50 bg-beige/30 py-20 sm:py-24"
      aria-labelledby="faq-heading"
    >
      <div className="section-container">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-wine">
            FAQ
          </p>
          <h2
            id="faq-heading"
            className="text-balance mt-3 font-display text-3xl font-semibold tracking-tight text-charcoal sm:text-4xl"
          >
            Questions, answered
          </h2>
          <p className="mt-4 text-base leading-relaxed text-charcoal-soft">
            Everything you might be wondering before your first draw.
          </p>
        </div>

        <div className="mx-auto mt-12 max-w-3xl">
          <Accordion items={FAQ_ITEMS} />
        </div>
      </div>
    </section>
  );
}
