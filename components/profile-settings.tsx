"use client"

import { useRef, useState } from "react"
import type { ChangeEvent, FormEvent } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Camera } from "lucide-react"
import { PROFILE_LIMITS, type ProfileFormValues } from "@/app/types/profile"
import { updateprofile, uploadprofilephoto } from "@/lib/actions/profile"
import { useSession } from "@/lib/auth-client"
import { cn } from "@/lib/utils"

type ProfileTone = "light" | "dark"

type ProfileSettingsProps = {
  role: "customer" | "vendor" | "admin"
  /** The signed-in user's current values, rendered on first paint. */
  initial: ProfileFormValues
  initialImage: string | null
  /** Match the profile form to its dashboard surface. */
  tone?: ProfileTone
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const tones = {
  light: {
    headerBorder: "border-[#ece5df]",
    heading: "text-[#2b1414]",
    subtext: "text-[#6b625d]",
    roleBadge: "bg-[#f8eaec] text-[#a4616b] ring-[#e8c9ce]",
    error: "border-[#e8c9ce] bg-[#fdecec] text-[#b12c2c]",
    success: "border-[#b9dcc8] bg-[#e6f4ec] text-[#2f7d52]",
    card: "border-[#ece5df] bg-white shadow-[0_1px_2px_rgba(43,20,20,0.04)]",
    sectionTitle: "text-[#2b1414]",
    sectionText: "text-[#6b625d]",
    avatar: "bg-[#f8eaec] text-[#8e2333] ring-[#ece5df]",
    uploadButton: "border-[#dfd4cc] bg-white text-[#2b1414] hover:bg-[#faf6f2]",
    input:
      "border-[#dfd4cc] bg-white text-[#2b1414] placeholder:text-[#a79b93] focus:border-[#8e2333]/50 focus:ring-[#8e2333]/15",
    label: "text-[#2b1414]",
    note: "text-[#8a7f79]",
  },
  dark: {
    headerBorder: "border-white/10",
    heading: "text-[#f7f0e8]",
    subtext: "text-[#9c8a80]",
    roleBadge: "bg-[#b12c2c]/25 text-[#f0bcbc] ring-[#b12c2c]/40",
    error: "border-red-500/20 bg-red-500/10 text-red-400",
    success: "border-green-500/20 bg-green-500/10 text-green-400",
    card: "border-white/10 bg-white/[0.04]",
    sectionTitle: "text-[#f7f0e8]",
    sectionText: "text-[#9c8a80]",
    avatar: "bg-[#8e2333]/30 text-[#f0bcbc] ring-white/10",
    uploadButton: "border-white/15 bg-white/5 text-[#f7f0e8] hover:bg-white/10",
    input:
      "border-white/10 bg-white/[0.04] text-[#f7f0e8] placeholder:text-[#806f65] focus:border-[#e9c46a]/50 focus:ring-[#e9c46a]/20",
    label: "text-[#e5d9cf]",
    note: "text-[#9c8a80]",
  },
} as const

/**
 * The Profile Settings screen shared by the customer, vendor, and admin portals.
 * The photo is saved as soon as it is picked; name and email are saved with
 * the form.
 */
export default function ProfileSettings({
  role,
  initial,
  initialImage,
  tone = "dark",
}: ProfileSettingsProps) {
  const router = useRouter()
  // The navbar avatar reads this session store, which is only refreshed when
  // something asks for it — every save ends with a refetch.
  const { refetch } = useSession()

  const [name, setName] = useState(initial.name)
  const [email, setEmail] = useState(initial.email)
  const [image, setImage] = useState(initialImage)
  const [isSaving, setIsSaving] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  // Synchronous guard: `isSaving` state lags a tick behind, so rapid clicks
  // could otherwise slip through and submit twice.
  const inFlight = useRef(false)

  const c = tones[tone]
  const trimmedName = name.trim()
  const trimmedEmail = email.trim().toLowerCase()
  const isDirty = trimmedName !== initial.name || trimmedEmail !== initial.email

  const initials =
    trimmedName
      .split(" ")
      .map((word) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "U"

  // Refreshes everything the session feeds: the navbar avatar and the
  // server-rendered sidebar/header (via router.refresh()).
  async function syncSession() {
    await refetch()
    router.refresh()
  }

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Reset first so picking the same file again still fires a change event.
    event.target.value = ""

    if (!file) return

    if (file.size > PROFILE_LIMITS.photoBytes) {
      setError("Profile photos must be 5MB or less.")
      setSuccess("")
      return
    }

    setIsUploading(true)
    setError("")
    setSuccess("")

    try {
      const url = await uploadprofilephoto(file)
      setImage(url)
      setSuccess("Profile photo updated.")
      await syncSession()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong!")
    } finally {
      setIsUploading(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Always swallow the submit first: a duplicate click that bails out below
    // must still not trigger a native form submission (page reload).
    event.preventDefault()

    if (inFlight.current || !isDirty) return
    inFlight.current = true

    setIsSaving(true)
    setError("")
    setSuccess("")

    try {
      // Cheap client-side checks so the user gets instant feedback; the API
      // route re-validates everything.
      if (!trimmedName) {
        throw new Error("Full name is required.")
      }
      if (!EMAIL_PATTERN.test(trimmedEmail)) {
        throw new Error("Enter a valid email address.")
      }

      await updateprofile({ name: trimmedName, email: trimmedEmail })

      // Keep the controlled inputs on the normalised values the server stored.
      setName(trimmedName)
      setEmail(trimmedEmail)
      setSuccess("Profile updated.")
      await syncSession()
    } catch (err) {
      // Failure: keep the entered values so nothing has to be retyped.
      setError(err instanceof Error ? err.message : "Something went wrong!")
      setSuccess("")
    } finally {
      inFlight.current = false
      setIsSaving(false)
    }
  }

  const inputClass = cn(
    "mt-2 h-11 w-full rounded-lg border px-4 text-sm transition-colors outline-none",
    c.input
  )

  const labelClass = cn("text-sm font-medium", c.label)

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <header className={cn("border-b pb-6", c.headerBorder)}>
        <h1
          className={cn(
            "font-serif text-3xl font-semibold sm:text-4xl",
            c.heading
          )}
        >
          Profile Settings
        </h1>
        <p className={cn("mt-2 max-w-2xl text-sm leading-relaxed", c.subtext)}>
          Update your personal details and avatar. Role and subscription status
          are managed securely by the platform.
        </p>

        {/* Role and plan belong to the platform, so they are display-only. */}
        <span
          className={cn(
            "mt-4 inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold capitalize ring-1",
            c.roleBadge
          )}
        >
          {role}
        </span>
      </header>

      {/* Feedback covers both the photo upload and the details form. */}
      {error && (
        <p
          role="alert"
          className={cn("rounded-lg border p-3 text-sm", c.error)}
        >
          {error}
        </p>
      )}

      {success && (
        <p
          role="status"
          className={cn("rounded-lg border p-3 text-sm", c.success)}
        >
          {success}
        </p>
      )}

      {/* Profile photo */}
      <section className={cn("rounded-2xl border p-5 sm:p-6", c.card)}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <span
            className={cn(
              "relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full text-lg font-semibold ring-1",
              c.avatar
            )}
          >
            {image ? (
              <Image
                src={image}
                alt={trimmedName || "Profile photo"}
                fill
                unoptimized
                className="object-cover"
              />
            ) : (
              initials
            )}
          </span>

          <div className="min-w-0 flex-1">
            <h2
              className={cn("font-serif text-xl font-semibold", c.sectionTitle)}
            >
              Profile Photo
            </h2>

            <label
              className={cn(
                "mt-3 inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors",
                c.uploadButton,
                isUploading && "cursor-wait opacity-60"
              )}
            >
              <Camera className="size-4" />
              {isUploading ? "Uploading..." : "Upload New Photo"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                disabled={isUploading}
                onChange={handlePhotoChange}
              />
            </label>

            <p className={cn("mt-2 text-xs", c.note)}>
              PNG, JPG, or WebP up to 5MB. Your photo is stored securely and
              shown next to your name.
            </p>
          </div>
        </div>
      </section>

      {/* Personal details */}
      <form
        onSubmit={handleSubmit}
        className={cn("rounded-2xl border p-5 sm:p-6", c.card)}
      >
        <div className="mb-5">
          <h2
            className={cn("font-serif text-xl font-semibold", c.sectionTitle)}
          >
            Personal Details
          </h2>
          <p className={cn("mt-1 text-sm", c.sectionText)}>
            Your name and email are used for booking confirmations and account
            notifications.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {/* Full Name */}
          <div>
            <label htmlFor="profile-name" className={labelClass}>
              Full Name
            </label>

            <input
              id="profile-name"
              name="name"
              type="text"
              required
              maxLength={PROFILE_LIMITS.name}
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={inputClass}
            />
          </div>

          {/* Email Address */}
          <div>
            <label htmlFor="profile-email" className={labelClass}>
              Email Address
            </label>

            <input
              id="profile-email"
              name="email"
              type="email"
              required
              maxLength={PROFILE_LIMITS.email}
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            disabled={isSaving || !isDirty}
            aria-busy={isSaving}
            className="inline-flex h-11 items-center justify-center rounded-lg bg-[#8e2333] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#a52d3f] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  )
}
