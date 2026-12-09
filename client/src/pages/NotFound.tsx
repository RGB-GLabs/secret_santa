import { motion } from "motion/react";
import { Gift, Home } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-5 py-12 text-center">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <span
          className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-beige-dark/60 bg-wine/10 text-wine shadow-soft"
          aria-hidden="true"
        >
          <Gift size={36} strokeWidth={1.3} />
        </span>
        <p className="mt-8 font-display text-6xl font-semibold text-wine">404</p>
        <h1 className="mt-3 font-display text-2xl font-semibold text-charcoal">
          This present went missing
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-charcoal-soft">
          The page you're looking for doesn't exist — but there's still time to
          get back to the gift exchange.
        </p>
        <div className="mt-8 flex justify-center">
          <ButtonLink to="/" size="lg" icon={<Home size={17} />}>
            Back to home
          </ButtonLink>
        </div>
      </motion.div>
    </div>
  );
}
