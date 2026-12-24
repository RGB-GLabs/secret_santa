import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowLeft, CalendarClock, type LucideIcon } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export const LEGAL_CONTACT_URL = "https://github.com/RGB-GLabs/secret_santa/issues";

export interface LegalSection {
  id: string;
  title: string;
  content: ReactNode;
}

interface LegalPageProps {
  title: string;
  eyebrow: string;
  intro: string;
  lastUpdated: string;
  icon: LucideIcon;
  sections: LegalSection[];
}

export function LegalP({ children }: { children: ReactNode }) {
  return (
    <p className="text-sm leading-7 text-charcoal-soft sm:text-[15px]">{children}</p>
  );
}

export function LegalList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5 text-sm leading-7 text-charcoal-soft marker:text-wine sm:text-[15px]">
      {items.map((item, index) => (
        <li key={index} className="pl-1">
          {item}
        </li>
      ))}
    </ul>
  );
}

export function LegalCallout({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-forest/25 bg-forest/5 px-4 py-3.5 text-sm leading-7 text-charcoal-soft sm:text-[15px]">
      {children}
    </div>
  );
}

export function LegalLink({ href, children }: { href: string; children: ReactNode }) {
  const className =
    "font-medium text-wine underline decoration-wine/30 underline-offset-2 transition-colors hover:decoration-wine";

  if (href.startsWith("/")) {
    return (
      <Link to={href} className={className}>
        {children}
      </Link>
    );
  }

  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}

export function LegalPage({
  title,
  eyebrow,
  intro,
  lastUpdated,
  icon: Icon,
  sections,
}: LegalPageProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <header className="relative overflow-hidden border-b border-beige-dark/50 bg-beige/30">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-wine/10 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full bg-forest/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="section-container relative py-12 sm:py-16">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            Back to home
          </Link>
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="mt-8 flex flex-col gap-5 sm:flex-row sm:items-start"
          >
            <span
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-beige-dark/70 bg-white/70 text-wine shadow-soft"
              aria-hidden="true"
            >
              <Icon size={25} strokeWidth={1.6} />
            </span>
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-wine">
                {eyebrow}
              </p>
              <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-charcoal sm:text-4xl">
                {title}
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-charcoal-soft sm:text-base">
                {intro}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-charcoal-faint">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock size={13} aria-hidden="true" />
                  Last updated {lastUpdated}
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </header>

      <main className="section-container flex-1 py-10 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <nav
              aria-label="On this page"
              className="sticky top-24 rounded-2xl border border-beige-dark/60 bg-white/60 p-4 shadow-soft backdrop-blur-sm"
            >
              <p className="px-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-charcoal-faint">
                On this page
              </p>
              <ul className="mt-2.5 space-y-0.5">
                {sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block rounded-lg px-2.5 py-1.5 text-xs leading-snug text-charcoal-soft transition-colors hover:bg-beige/50 hover:text-wine"
                    >
                      {section.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>

          <motion.article
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: "easeOut" }}
            className="rounded-2xl border border-beige-dark/60 bg-white/70 p-5 shadow-card backdrop-blur-sm sm:p-9"
          >
            {sections.map((section, index) => (
              <section
                key={section.id}
                id={section.id}
                className={
                  index > 0
                    ? "mt-10 scroll-mt-24 border-t border-beige-dark/40 pt-9"
                    : "scroll-mt-24"
                }
              >
                <div className="flex items-start gap-3">
                  <span
                    className="mt-0.5 inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-wine/10 px-1.5 font-display text-xs font-semibold text-wine"
                    aria-hidden="true"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h2 className="font-display text-xl font-semibold tracking-tight text-charcoal sm:text-2xl">
                    {section.title}
                  </h2>
                </div>
                <div className="mt-4 space-y-4 sm:pl-10">{section.content}</div>
              </section>
            ))}
          </motion.article>
        </div>
      </main>

      <Footer />
    </div>
  );
}
