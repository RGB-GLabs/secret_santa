import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  requirements: { label: string; met: boolean }[];
}

export function evaluatePassword(password: string): PasswordStrength {
  const requirements = [
    { label: "At least 8 characters", met: password.length >= 8 },
    { label: "One uppercase letter", met: /[A-Z]/.test(password) },
    { label: "One lowercase letter", met: /[a-z]/.test(password) },
    { label: "One number", met: /\d/.test(password) },
  ];
  const met = requirements.filter((r) => r.met).length;
  const labels = ["Very weak", "Weak", "Fair", "Good", "Strong"];
  return {
    score: met as PasswordStrength["score"],
    label: labels[met],
    requirements,
  };
}
