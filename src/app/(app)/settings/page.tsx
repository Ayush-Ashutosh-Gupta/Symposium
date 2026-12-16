import type { Metadata } from "next";
import { SettingsScreen } from "@/components/settings/settings-screen";

export const metadata: Metadata = {
  title: "Settings",
  description: "Theme, background and AI model settings.",
};

export default function SettingsPage() {
  return <SettingsScreen />;
}
