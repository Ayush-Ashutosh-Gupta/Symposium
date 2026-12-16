"use client";

import { useEffect } from "react";
import { useDevice } from "@/hooks/use-device";

export function DeviceSync() {
  const device = useDevice();
  useEffect(() => {
    document.documentElement.dataset.device = device;
  }, [device]);
  return null;
}
