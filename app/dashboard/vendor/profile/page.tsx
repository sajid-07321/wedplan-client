import ProfileSettings from "@/components/profile-settings"
import { requireRole } from "@/lib/session"

const VendorProfilePage = async () => {
  const session = await requireRole("vendor")

  return (
    <ProfileSettings
      role="vendor"
      initial={{ name: session.user.name, email: session.user.email }}
      initialImage={session.user.image ?? null}
      tone="dark"
    />
  )
}

export default VendorProfilePage
