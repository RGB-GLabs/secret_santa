import {
  forwardRef,
  useId,
  type SelectHTMLAttributes,
} from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { FormError } from "./FormError";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string | null;
  hint?: string;
  options: SelectOption[];
  required?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, hint, options, className, id, required, ...props }, ref) => {
    const autoId = useId();
    const selectId = id ?? autoId;
    const errorId = `${selectId}-error`;

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={selectId}
            className="mb-1.5 block text-sm font-medium text-charcoal"
          >
            {label}
            {required && <span className="ml-0.5 text-wine" aria-hidden="true">*</span>}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className={cn(
              "w-full appearance-none rounded-xl border bg-white/70 px-4 py-2.5 pr-10 text-sm text-charcoal transition-colors focus:outline-none",
              error
                ? "border-wine focus:border-wine focus:ring-2 focus:ring-wine/20"
                : "border-beige-dark hover:border-charcoal-faint/60 focus:border-forest focus:ring-2 focus:ring-forest/20",
              className
            )}
            required={required}
            {...props}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-charcoal-faint"
          />
        </div>
        {hint && !error && (
          <p className="mt-1.5 text-xs text-charcoal-soft">{hint}</p>
        )}
        {error && <FormError id={errorId} message={error} />}
      </div>
    );
  }
);
Select.displayName = "Select";
