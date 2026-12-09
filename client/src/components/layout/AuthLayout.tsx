import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowLeft, Gift, Sparkles, Users, Lock } from "lucide-react";
import { Logo } from "./Logo";

interface AuthLayoutProps {
  children: ReactNode;
  /** Short marketing line shown beside the form on larger screens. */
  title: string;
  subtitle: string;
}

const highlights = [
  {
    icon: Users,
    title: "Gather your people",
    text: "Invite friends, family, or colleagues into a private gift exchange.",
  },
  {
    icon: Sparkles,
    title: "Draw names secretly",
    text: "Our matcher assigns every giver a recipient — no peeking, no spoilers.",
  },
  {
    icon: Lock,
    title: "Stay anonymous",
    text: "Chat with your recipient without ever revealing who you are.",
  },
];

export function AuthLayout({ children, title, subtitle }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="flex items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to home
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 pb-16 sm:px-8">
        <div className="grid w-full max-w-5xl items-center gap-12 lg:grid-cols-2">
          {/* Marketing panel — hidden on small screens */}
          <aside className="hidden lg:block" aria-hidden="true">
            <div className="relative">
              <span
                className="absolute -left-10 -top-6 text-wine/15"
                style={{ animation: "var(--animate-float)" }}
              >
                <Gift size={120} strokeWidth={1} />
              </span>
              <h2 className="font-display text-4xl font-semibold leading-tight text-charcoal">
                Make this Christmas{" "}
                <span className="text-wine">a little more magical.</span>
              </h2>
              <ul className="mt-10 space-y-6">
                {highlights.map(({ icon: Icon, title: hlTitle, text }) => (
                  <li key={hlTitle} className="flex items-start gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-beige-dark/60 bg-white/70 text-forest shadow-soft">
                      <Icon size={20} />
                    </span>
                    <div>
                      <p className="font-semibold text-charcoal">{hlTitle}</p>
                      <p className="mt-1 text-sm leading-relaxed text-charcoal-soft">{text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="w-full max-w-md justify-self-center rounded-2xl border border-beige-dark/60 bg-white/70 p-6 shadow-card backdrop-blur-sm sm:p-8"
            aria-label={title}
          >
            <h1 className="font-display text-2xl font-semibold text-charcoal">{title}</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-charcoal-soft">{subtitle}</p>
            <div className="mt-7">{children}</div>
          </motion.section>
        </div>
      </main>
    </div>
  );
}
