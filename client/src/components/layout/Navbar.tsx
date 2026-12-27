import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Logo } from "./Logo";
import { Button, ButtonLink } from "@/components/ui/Button";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";

const NAV_LINKS = [
  { label: "How It Works", href: "#how-it-works" },
  { label: "Features", href: "#features" },
  { label: "FAQ", href: "#faq" },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const isAuthenticated = useAuthStore((s) => s.status === "authenticated");
  const { canInstall, promptInstall } = usePwaInstall();

  const handleInstall = async () => {
    const accepted = await promptInstall();
    if (accepted) {
      toast.success("App installed", "Secret Santa is ready on your device.");
      setOpen(false);
    }
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close mobile menu when resizing up to desktop.
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 1024) setOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-all duration-300",
        scrolled
          ? "border-beige-dark/60 bg-cream/90 shadow-soft backdrop-blur-md"
          : "border-transparent bg-transparent"
      )}
    >
      <nav
        className="section-container flex h-16 items-center justify-between"
        aria-label="Main navigation"
      >
        <Logo />

        <ul className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-charcoal-soft transition-colors hover:bg-beige/50 hover:text-charcoal"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-2.5 lg:flex">
          {canInstall && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Download size={14} />}
              onClick={() => void handleInstall()}
            >
              Install app
            </Button>
          )}
          {isAuthenticated ? (
            <ButtonLink to="/dashboard" size="sm">
              Go to Dashboard
            </ButtonLink>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
              >
                Login
              </Link>
              <ButtonLink to="/register" size="sm">
                Get Started
              </ButtonLink>
            </>
          )}
        </div>

        <button
          type="button"
          className="rounded-lg p-2 text-charcoal transition-colors hover:bg-beige/60 lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="overflow-hidden border-t border-beige-dark/60 bg-cream lg:hidden"
          >
            <div className="section-container flex flex-col gap-1 py-4">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-charcoal-soft transition-colors hover:bg-beige/50 hover:text-charcoal"
                >
                  {link.label}
                </a>
              ))}
              <div className="mt-3 flex flex-col gap-2 border-t border-beige-dark/50 pt-4">
                {canInstall && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={<Download size={14} />}
                    onClick={() => void handleInstall()}
                  >
                    Install app
                  </Button>
                )}
                {isAuthenticated ? (
                  <ButtonLink to="/dashboard" onClick={() => setOpen(false)}>
                    Go to Dashboard
                  </ButtonLink>
                ) : (
                  <>
                    <ButtonLink to="/register" onClick={() => setOpen(false)}>
                      Get Started
                    </ButtonLink>
                    <ButtonLink to="/login" variant="outline" onClick={() => setOpen(false)}>
                      Login
                    </ButtonLink>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
