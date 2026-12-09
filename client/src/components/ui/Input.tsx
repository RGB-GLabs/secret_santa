import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { FormError } from "./FormError";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string | null;
  hint?: string;
  icon?: ReactNode;
  /** Element rendered inside the field on the right (e.g. visibility toggle). */
  rightSlot?: ReactNode;
  /** Visually marks a required field. */
  required?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, icon, rightSlot, className, id, required, ...props }, ref) => {
    const autoId = useId();
    const inputId = id ?? autoId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="mb-1.5 block text-sm font-medium text-charcoal"
          >
            {label}
            {required && <span className="ml-0.5 text-wine" aria-hidden="true">*</span>}
          </label>
        )}
        <div className="relative">
          {icon && (
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-faint" aria-hidden="true">
              {icon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : hint ? hintId : undefined}
            className={cn(
              "w-full rounded-xl border bg-white/70 px-4 py-2.5 text-sm text-charcoal placeholder:text-charcoal-faint/70",
              "transition-colors duration-200 focus:outline-none",
              icon && "pl-11",
              rightSlot && "pr-11",
              error
                ? "border-wine focus:border-wine focus:ring-2 focus:ring-wine/20"
                : "border-beige-dark hover:border-charcoal-faint/60 focus:border-forest focus:ring-2 focus:ring-forest/20",
              className
            )}
            required={required}
            {...props}
          />
          {rightSlot && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2">
              {rightSlot}
            </span>
          )}
        </div>
        {hint && !error && (
          <p id={hintId} className="mt-1.5 text-xs text-charcoal-soft">
            {hint}
          </p>
        )}
        {error && <FormError id={errorId} message={error} />}
      </div>
    );
  }
);
Input.displayName = "Input";
