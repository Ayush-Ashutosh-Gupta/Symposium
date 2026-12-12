import type { Metadata } from "next";
import { PlaygroundScreen } from "@/components/playground/playground-screen";

export const metadata: Metadata = {
  title: "Playground",
  description:
    "A guest practice lab. Notes, equations, checklist, focus and AI drafts, saved only in this browser.",
};

export default function PlaygroundPage() {
  return <PlaygroundScreen />;
}
