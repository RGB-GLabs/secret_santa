import { useId, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  error?: string | null;
  name?: string;
}

export function Checkbox({ checked, onChange, label, error, name }: CheckboxProps) {
  const id = useId();

  return (
    <div>
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          id={id}
          role="checkbox"
          aria-checked={checked}
          aria-invalid={error ? true : undefined}
          onClick={() => onChange(!checked)}
          className={cn(
            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all duration-150",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wine",
            checked
              ? "border-forest bg-forest text-cream"
              : error
                ? "border-wine bg-white/70"
                : "border-beige-dark bg-white/70 hover:border-forest"
          )}
        >
          {checked && <Check size={13} strokeWidth={3} aria-hidden="true" />}
        </button>
        <label htmlFor={id} className="cursor-pointer text-sm leading-5 text-charcoal-soft select-none">
          {label}
        </label>
        <input type="hidden" name={name} checked={checked} readOnly />
      </div>
      {error && <p role="alert" className="mt-1 ml-8 text-xs text-wine">{error}</p>}
    </div>
  );
}
