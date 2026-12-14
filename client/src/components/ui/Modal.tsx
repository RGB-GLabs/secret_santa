import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children?: ReactNode;
  className?: string;
}

export function Modal({ open, onClose, title, description, children, className }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="absolute inset-0 bg-charcoal/40 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={cn(
          "relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-beige bg-cream p-5 shadow-card animate-fade-in sm:p-6",
          className
        )}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-charcoal-faint transition-colors hover:bg-beige/60 hover:text-charcoal"
        >
          <X size={18} />
        </button>
        {title && (
          <h2 className="pr-8 font-display text-xl font-semibold text-charcoal">
            {title}
          </h2>
        )}
        {description && (
          <p className="mt-1.5 text-sm leading-relaxed text-charcoal-soft">
            {description}
          </p>
        )}
        {children && <div className={cn(title || description ? "mt-5" : "")}>{children}</div>}
      </div>
    </div>
  );
}
