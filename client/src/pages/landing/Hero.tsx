import { motion } from "motion/react";
import { ArrowRight, Gift, Sparkles, UserPlus } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { useAuthStore } from "@/stores/authStore";

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
};

export function Hero() {
  const isAuthenticated = useAuthStore((s) => s.status === "authenticated");

  return (
    <section className="relative overflow-hidden" aria-labelledby="hero-heading">
      {/* Soft decorative shapes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-beige/70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 bottom-0 h-80 w-80 rounded-full bg-wine/5 blur-3xl"
      />

      <div className="section-container relative grid items-center gap-14 pb-20 pt-16 sm:pb-24 sm:pt-20 lg:grid-cols-2 lg:gap-10 lg:pb-28">
        <div className="max-w-xl">
          <motion.p
            {...fadeUp}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-1.5 rounded-full border border-beige-dark/70 bg-white/60 px-3 py-1 text-xs font-medium text-forest"
          >
            <Sparkles size={13} aria-hidden="true" />
            The holiday season starts here
          </motion.p>

          <motion.h1
            {...fadeUp}
            transition={{ duration: 0.5, delay: 0.08 }}
            id="hero-heading"
            className="text-balance mt-5 font-display text-4xl font-semibold leading-[1.1] tracking-tight text-charcoal sm:text-5xl lg:text-[3.4rem]"
          >
            Make This Christmas a Little More{" "}
            <span className="text-wine">Magical.</span>
          </motion.h1>

          <motion.p
            {...fadeUp}
            transition={{ duration: 0.5, delay: 0.16 }}
            className="mt-5 text-base leading-relaxed text-charcoal-soft sm:text-lg"
          >
            Bring your favorite people together, draw names secretly, and make
            every gift exchange unforgettable.
          </motion.p>

          <motion.div
            {...fadeUp}
            transition={{ duration: 0.5, delay: 0.24 }}
            className="mt-8 flex flex-col gap-3 sm:flex-row"
          >
            <ButtonLink
              to={isAuthenticated ? "/dashboard" : "/register"}
              size="lg"
              icon={<Gift size={18} />}
            >
              Create a Group
            </ButtonLink>
            <ButtonLink to="/register" variant="outline" size="lg" iconRight={<ArrowRight size={17} />}>
              Join a Group
            </ButtonLink>
          </motion.div>

          <motion.p
            {...fadeUp}
            transition={{ duration: 0.5, delay: 0.32 }}
            className="mt-4 text-sm text-charcoal-faint"
          >
            Free to use · No setup required · Works beautifully on any device
          </motion.p>
        </div>

        {/* Gift-themed visual */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.15 }}
          className="relative mx-auto w-full max-w-sm lg:max-w-md"
          aria-hidden="true"
        >
          <div className="rounded-3xl border border-beige-dark/70 bg-gradient-to-b from-white/80 to-beige/40 p-8 shadow-card sm:p-10">
            <div
              className="mx-auto w-fit"
              style={{ animation: "var(--animate-float)" }}
            >
              <span className="flex h-36 w-36 items-center justify-center rounded-full border border-beige-dark/50 bg-cream shadow-soft sm:h-44 sm:w-44">
                <Gift size={80} className="text-wine sm:h-24 sm:w-24" strokeWidth={1.1} />
              </span>
            </div>
            <div className="mt-9 grid grid-cols-3 gap-3 text-center">
              {[
                { value: "3", label: "simple steps" },
                { value: "100%", label: "secret draws" },
                { value: "∞", label: "holiday joy" },
              ].map(({ value, label }) => (
                <div
                  key={label}
                  className="rounded-xl border border-beige-dark/50 bg-white/70 px-2 py-3 shadow-soft"
                >
                  <p className="font-display text-xl font-semibold text-forest">{value}</p>
                  <p className="mt-0.5 text-[11px] leading-tight text-charcoal-soft">{label}</p>
                </div>
              ))}
            </div>
          </div>

          <div
            className="absolute left-2 -top-3 rounded-2xl border border-beige-dark/60 bg-white/90 px-3.5 py-2.5 shadow-soft sm:-left-8 sm:px-4 sm:py-3"
            style={{ animation: "var(--animate-float-delayed)" }}
          >
            <p className="flex items-center gap-1.5 text-xs font-medium text-charcoal">
              <UserPlus size={13} className="text-forest" aria-hidden="true" />
              Emma joined "Family 2026"
            </p>
          </div>
          <div
            className="absolute right-2 -bottom-4 rounded-2xl border border-beige-dark/60 bg-white/90 px-3.5 py-2.5 shadow-soft sm:-right-6 sm:px-4 sm:py-3"
            style={{ animation: "var(--animate-float)" }}
          >
            <p className="flex items-center gap-1.5 text-xs font-medium text-charcoal">
              <Sparkles size={13} className="text-wine" aria-hidden="true" />
              Names drawn — shh!
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
