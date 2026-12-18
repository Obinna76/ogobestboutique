"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, X } from "lucide-react";

/** Chrome and Edge fire this before they can show the install dialog. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type StandaloneNavigator = Navigator & { standalone?: boolean };

function subscribeToDisplayMode(onChange: () => void) {
  const query = window.matchMedia("(display-mode: standalone)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True when the workspace is already open as an installed app. */
function isRunningInstalled(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as StandaloneNavigator).standalone === true
  );
}

/** iPhone and iPad Safari cannot show an install dialog, so they get written steps instead. */
function isIOSDevice(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !("MSStream" in window);
}

const noSubscribe = () => () => {};
const notOnServer = () => false;

/**
 * "Install app" for a business workspace. Android and desktop Chrome use the browser's install
 * dialog. iPhone Safari shows the Share > Add to Home Screen steps. Hidden when already installed
 * and when the browser offers no way to install.
 */
export function InstallAppButton({ appName }: { appName: string }) {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedNow, setInstalledNow] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const runningInstalled = useSyncExternalStore(subscribeToDisplayMode, isRunningInstalled, notOnServer);
  const iOS = useSyncExternalStore(noSubscribe, isIOSDevice, notOnServer);

  useEffect(() => {
    function onBeforeInstall(event: Event) {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    }
    function onInstalled() {
      setPromptEvent(null);
      setInstalledNow(true);
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (runningInstalled || installedNow) return null;
  if (!promptEvent && !iOS) return null;

  async function handleClick() {
    if (promptEvent) {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") setInstalledNow(true);
      setPromptEvent(null);
      return;
    }
    setShowSteps((open) => !open);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#DED9D0] bg-white px-4 text-xs font-semibold text-[#111111] transition hover:border-[#111111]"
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden />
        Install app
      </button>

      {showSteps && !promptEvent && (
        <div
          role="dialog"
          aria-label={`Install ${appName}`}
          className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-[#ECE8E1] bg-white p-4 text-xs text-[#4D4942] shadow-xl"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="font-sans text-sm font-bold text-[#111111]">Add {appName} to your home screen</p>
            <button
              type="button"
              onClick={() => setShowSteps(false)}
              aria-label="Close"
              className="rounded-full p-1 text-[#6E6A63] hover:bg-[#F7F5F2]"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
          <ol className="mt-3 list-decimal space-y-1.5 pl-4">
            <li>Tap the Share button at the bottom of Safari.</li>
            <li>Choose &quot;Add to Home Screen&quot;.</li>
            <li>Tap &quot;Add&quot;. The app opens from its own icon.</li>
          </ol>
        </div>
      )}
    </div>
  );
}
