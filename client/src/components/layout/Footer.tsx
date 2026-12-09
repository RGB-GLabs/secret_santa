import { Link } from "react-router-dom";
import { Logo } from "./Logo";

const sections = [
  {
    title: "Explore",
    links: [
      { label: "How It Works", href: "/#how-it-works" },
      { label: "Features", href: "/#features" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Login", to: "/login" },
      { label: "Create an Account", to: "/register" },
      { label: "Reset Password", to: "/reset-password" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", to: "/privacy-policy" },
      { label: "Terms of Service", to: "/terms-of-service" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-beige-dark/60 bg-beige/40">
      <div className="section-container py-12 sm:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-charcoal-soft">
              Bring your favorite people together, draw names secretly, and make
              every gift exchange unforgettable.
            </p>
          </div>
          {sections.map((section) => (
            <nav key={section.title} aria-label={section.title}>
              <h3 className="text-sm font-semibold text-charcoal">{section.title}</h3>
              <ul className="mt-4 space-y-2.5">
                {section.links.map((link) => (
                  <li key={link.label}>
                    {"href" in link ? (
                      <a
                        href={link.href}
                        className="text-sm text-charcoal-soft transition-colors hover:text-wine"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        to={link.to!}
                        className="text-sm text-charcoal-soft transition-colors hover:text-wine"
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-beige-dark/50 pt-6 sm:flex-row sm:items-center">
          <p className="text-xs text-charcoal-soft">
            © {new Date().getFullYear()} Secret Santa. All rights reserved.
          </p>
          <p className="text-xs text-charcoal-soft">
            Made with care for the holiday season.
          </p>
        </div>
      </div>
    </footer>
  );
}
