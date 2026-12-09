import { motion } from "motion/react";
import { Gift, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { useAuthStore } from "@/stores/authStore";

export function FinalCta() {
  const isAuthenticated = useAuthStore((s) => s.status === "authenticated");

  return (
    <section className="py-20 sm:py-24" aria-labelledby="final-cta-heading">
      <div className="section-container">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.55 }}
          className="relative overflow-hidden rounded-3xl border border-beige-dark/70 bg-gradient-to-br from-wine to-wine-dark px-6 py-16 text-center shadow-card sm:px-12 sm:py-20"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-cream/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 -right-10 h-72 w-72 rounded-full bg-charcoal/20 blur-3xl"
          />
          <Sparkles
            size={36}
            className="mx-auto text-beige/90"
            aria-hidden="true"
            style={{ animation: "var(--animate-float)" }}
          />
          <h2
            id="final-cta-heading"
            className="text-balance mx-auto mt-6 max-w-2xl font-display text-3xl font-semibold tracking-tight text-cream sm:text-4xl"
          >
            Ready to start your own Secret Santa group?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-cream/80">
            Gather your favorite people, set a budget, and let the season do
            its magic. It only takes a minute to begin.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <ButtonLink
              to={isAuthenticated ? "/dashboard" : "/register"}
              size="lg"
              icon={<Gift size={18} />}
              className="bg-cream text-wine shadow-card hover:bg-white"
            >
              Create a Group
            </ButtonLink>
            <ButtonLink
              to="/login"
              size="lg"
              className="border border-cream/40 bg-transparent text-cream hover:bg-cream/10"
            >
              I already have an account
            </ButtonLink>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
