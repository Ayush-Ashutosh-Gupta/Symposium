import type { Metadata } from "next";
import { GuestWorkspaceEntry } from "./guest-entry";

export const metadata: Metadata = { title: "Guest workspace" };

export default function GuestPage() {
  return <GuestWorkspaceEntry />;
}
