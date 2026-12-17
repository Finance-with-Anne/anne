import { staffRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import SettingsPageClient from "@/components/admin/SettingsPage";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const role: string = staffRole(user) ?? "admin";

  return <SettingsPageClient role={role} email={user.email ?? ""} />;
}
