import type { Metadata } from "next";
import { GuestProfile } from "@/components/guest/guest-screens";
import { ProfileScreen } from "@/components/profile/profile-screen";
import { getSessionUser } from "@/lib/auth/session";
import { getProfile, getWorkspace, studyStats } from "@/lib/entities/queries";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Profile",
  description: "Your Symposium profile, workspace name and AI consent.",
};

export default async function ProfilePage() {
  if (!isSupabaseConfigured()) return <GuestProfile />;
  const user = await getSessionUser();
  if (!user) return <GuestProfile />;
  const [profile, workspace, stats] = await Promise.all([
    getProfile(user.id, user.email),
    getWorkspace(user.id),
    studyStats(user.id),
  ]);
  return (
    <ProfileScreen
      email={user.email}
      displayName={profile.ok ? profile.data.displayName : null}
      workspaceName={workspace.ok ? (workspace.data?.name ?? null) : null}
      aiConsent={
        profile.ok ? profile.data.settings.aiConsentForPersonal : false
      }
      stats={stats.ok ? stats.data : null}
    />
  );
}
