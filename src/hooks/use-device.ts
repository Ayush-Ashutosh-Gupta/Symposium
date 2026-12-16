"use client";

import { useEffect, useState } from "react";
import { detectDevice, type DeviceClass } from "@/lib/device";

export function useDevice(): DeviceClass {
  const [device, setDevice] = useState<DeviceClass>(() => detectDevice());

  useEffect(() => {
    const update = () => setDevice(detectDevice());
    const queries = ["(pointer: fine)", "(pointer: coarse)", "(hover: hover)"];
    const mediaLists = queries
      .map((query) => window.matchMedia(query))
      .filter(Boolean);

    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    for (const list of mediaLists) {
      list.addEventListener("change", update);
    }

    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      for (const list of mediaLists) {
        list.removeEventListener("change", update);
      }
    };
  }, []);

  return device;
}
