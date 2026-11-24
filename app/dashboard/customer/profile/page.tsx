import ProfileSettings from "@/components/profile-settings"
import { requireRole } from "@/lib/session"

const CustomerProfilePage = async () => {
  const session = await requireRole("customer")

  return (
    <ProfileSettings
      role="customer"
      initial={{ name: session.user.name, email: session.user.email }}
      initialImage={session.user.image ?? null}
    />
  )
}

export default CustomerProfilePage
