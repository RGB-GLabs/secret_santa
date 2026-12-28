import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface SpinnerProps {
  size?: number;
  className?: string;
  label?: string;
}

export function Spinner({ size = 20, className, label }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label={label ?? "Loading"}
      className={cn("inline-flex items-center justify-center", className)}
    >
      <Loader2 size={size} className="animate-spin" aria-hidden="true" />
    </span>
  );
}

/**
 * Matches the inline #app-splash illustration in index.html so the transition
 * from the initial HTML paint to the React app is seamless while auth restores.
 */
export function FullScreenSpinner() {
  return (
    <div className="app-splash" role="status" aria-label="Loading Secret Santa">
      <div className="app-splash__flakes" aria-hidden="true">
        <span></span><span></span><span></span><span></span><span></span>
        <span></span><span></span><span></span><span></span><span></span>
      </div>
      <div className="app-splash__card">
        <div className="app-splash__scene" aria-hidden="true">
          <svg viewBox="0 0 200 160" fill="none" xmlns="http://www.w3.org/2000/svg">
            <ellipse cx="100" cy="145" rx="64" ry="8" fill="#E7D8C6" opacity="0.55" />
            <circle cx="100" cy="82" r="62" fill="#FFFFFF" opacity="0.72" />
            <g className="app-splash__tree">
              <rect x="76" y="116" width="10" height="17" rx="3.5" fill="#A98B6B" />
              <path d="M81 34 L102 65 H60 Z" fill="#8FA997" />
              <path d="M81 49 L111 88 H51 Z" fill="#789582" />
              <path d="M81 68 L123 114 H39 Z" fill="#5F806B" />
              <circle cx="67" cy="82" r="3.2" fill="#E4CCA0" />
              <circle cx="98" cy="94" r="3.2" fill="#C98D8D" />
              <circle cx="70" cy="103" r="3" fill="#F1E4C7" />
              <circle cx="96" cy="73" r="2.8" fill="#F1E4C7" />
              <circle cx="104" cy="108" r="2.8" fill="#E4CCA0" />
            </g>
            <g className="app-splash__star">
              <path
                d="M81 17 L84.2 23.5 L91.4 24.4 L86.2 29.3 L87.5 36.4 L81 33 L74.5 36.4 L75.8 29.3 L70.6 24.4 L77.8 23.5 Z"
                fill="#D2B078"
              />
            </g>
            <g className="app-splash__gift">
              <rect x="116" y="94" width="45" height="32" rx="6" fill="#B56B74" />
              <rect x="111" y="84" width="55" height="13" rx="6.5" fill="#9E4A57" />
              <rect x="135" y="84" width="7" height="42" fill="#F6EDE0" />
              <path d="M138.5 84 C132 72 121 75 125 81 C127.5 84 133 84 138.5 84 Z" fill="#F6EDE0" />
              <path d="M138.5 84 C145 72 156 75 152 81 C149.5 84 144 84 138.5 84 Z" fill="#F6EDE0" />
              <circle cx="138.5" cy="84" r="4" fill="#D8B78A" />
              <circle cx="126" cy="108" r="2" fill="#DFA4AB" />
              <circle cx="153" cy="113" r="2" fill="#DFA4AB" />
            </g>
            <g fill="#FFFFFF">
              <circle cx="36" cy="42" r="2.4" opacity="0.9" />
              <circle cx="162" cy="47" r="2" opacity="0.85" />
              <circle cx="47" cy="128" r="2" opacity="0.9" />
              <circle cx="168" cy="130" r="2.4" opacity="0.85" />
              <circle cx="109" cy="25" r="1.8" opacity="0.9" />
            </g>
            <g stroke="#D2B078" strokeWidth="1.8" strokeLinecap="round" opacity="0.75">
              <path d="M34 74 V82 M30 78 H38" />
              <path d="M166 67 V75 M162 71 H170" />
              <path d="M152 27 V33 M149 30 H155" />
            </g>
          </svg>
        </div>
        <p className="app-splash__brand">Secret Santa</p>
        <p className="app-splash__title">Wrapping up something magical</p>
        <p className="app-splash__text">
          Just a moment while we untangle the fairy lights…
        </p>
        <div className="app-splash__dots" aria-hidden="true">
          <span></span><span></span><span></span>
        </div>
      </div>
    </div>
  );
}
