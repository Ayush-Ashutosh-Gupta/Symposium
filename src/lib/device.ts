export type DeviceClass = "phone" | "tablet" | "desktop";

export interface DeviceSignals {
  pointerFine: boolean;
  pointerCoarse: boolean;
  hover: boolean;
  touchPoints: number;
  uaMobile: boolean;
  uaTablet: boolean;
  width: number;
  height: number;
  screenWidth: number;
  screenHeight: number;
  platform: string;
}

export function readDeviceSignals(): DeviceSignals | null {
  if (typeof window === "undefined") return null;
  const ua = navigator.userAgent || "";
  const platform = navigator.platform || "";
  const touchPoints = navigator.maxTouchPoints || 0;
  return {
    pointerFine: window.matchMedia("(pointer: fine)").matches,
    pointerCoarse: window.matchMedia("(pointer: coarse)").matches,
    hover: window.matchMedia("(hover: hover)").matches,
    touchPoints,
    uaMobile:
      /Mobi|Android.*Mobile|iPhone|iPod|Windows Phone|BlackBerry|IEMobile/i.test(
        ua,
      ),
    uaTablet:
      /iPad|Tablet/i.test(ua) ||
      /Android(?!.*Mobile)/i.test(ua) ||
      (platform === "MacIntel" && touchPoints > 1),
    width: window.innerWidth,
    height: window.innerHeight,
    screenWidth: window.screen?.width ?? window.innerWidth,
    screenHeight: window.screen?.height ?? window.innerHeight,
    platform,
  };
}

export function classifyDevice(signals: DeviceSignals | null): DeviceClass {
  if (!signals) return "desktop";
  // iPad reports as a Mac with touch: treat it as a tablet.
  if (signals.platform === "MacIntel" && signals.touchPoints > 1)
    return "tablet";
  if (signals.uaTablet) return "tablet";
  if (signals.uaMobile) return "phone";
  // Coarse pointer with no fine pointer means a touch-first device.
  if (signals.pointerCoarse && !signals.pointerFine) {
    if (signals.width < 768) return "phone";
    if (signals.width < 1024) return "tablet";
    // Large touch surface with no fine pointer: tablet class.
    return "tablet";
  }
  // A fine pointer or hover means a desktop-class machine, even when the
  // window is small or resized.
  if (signals.pointerFine || signals.hover) return "desktop";
  if (signals.width < 768) return "phone";
  if (signals.width < 1024) return "tablet";
  return "desktop";
}

export function detectDevice(): DeviceClass {
  return classifyDevice(readDeviceSignals());
}
