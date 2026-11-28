import ProfileSettings from "@/components/profile-settings"
import { requireRole } from "@/lib/session"

export default async function AdminProfilePage() {
  const session = await requireRole("admin")

  return (
    <ProfileSettings
      role="admin"
      initial={{ name: session.user.name, email: session.user.email }}
      initialImage={session.user.image ?? null}
      tone="dark"
    />
  )
}
