import { forwardRef, useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Input, type InputProps } from "./Input";

export const PasswordInput = forwardRef<HTMLInputElement, InputProps>(
  ({ label, ...props }, ref) => {
    const [visible, setVisible] = useState(false);

    return (
      <Input
        ref={ref}
        type={visible ? "text" : "password"}
        label={label}
        icon={<Lock size={16} />}
        rightSlot={
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            tabIndex={0}
            className="text-charcoal-faint transition-colors hover:text-charcoal"
          >
            {visible ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        }
        autoComplete={props.autoComplete ?? "current-password"}
        {...props}
      />
    );
  }
);
PasswordInput.displayName = "PasswordInput";
