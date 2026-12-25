import { Capacitor, SystemBars } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';

/** Sets up offline play in browsers, and hides the system bars in the Android app. */
export function setUpPlatform(): void {
  if (Capacitor.isNativePlatform()) void SystemBars.hide();
  else if ('serviceWorker' in navigator) registerSW({ immediate: true, onRegisterError: () => {} });
}

/** Phones play best in fullscreen landscape. Not every browser allows it, and that's fine. */
export async function enterFullscreen(): Promise<void> {
  if (Capacitor.isNativePlatform() || document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    await orientation.lock?.('landscape');
  } catch {
    // Unsupported, for example on iPhones.
  }
}
