import { useEffect, useState } from "react";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaInstallState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  installed: boolean;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
let initialized = false;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

function isStandaloneDisplay(): boolean {
  if (typeof window === "undefined") return false;
  const standaloneMedia = window.matchMedia?.("(display-mode: standalone)").matches;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone,
  );
  return Boolean(standaloneMedia || iosStandalone);
}

function initializePwaInstall(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  installed = isStandaloneDisplay();

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener("appinstalled", () => {
    installed = true;
    deferredPrompt = null;
    notify();
  });

  const standaloneMedia = window.matchMedia?.("(display-mode: standalone)");
  standaloneMedia?.addEventListener?.("change", (event) => {
    if (event.matches) {
      installed = true;
      deferredPrompt = null;
      notify();
    }
  });
}

// Capture the install prompt as early as possible so it is not missed before
// the first component subscribes.
initializePwaInstall();

export function usePwaInstall() {
  const [state, setState] = useState<PwaInstallState>(() => ({
    deferredPrompt,
    installed,
  }));

  useEffect(() => {
    initializePwaInstall();
    const sync = () => setState({ deferredPrompt, installed });
    sync();
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const promptInstall = async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    const promptEvent = deferredPrompt;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    deferredPrompt = null;
    notify();
    return outcome === "accepted";
  };

  return {
    canInstall: Boolean(state.deferredPrompt) && !state.installed,
    installed: state.installed,
    promptInstall,
  };
}
