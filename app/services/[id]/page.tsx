import Image from "next/image"
import { notFound, redirect } from "next/navigation"
import { BadgeCheck, MapPin, Sparkles } from "lucide-react"
import { getSession } from "@/lib/session"
import { getPublicService } from "@/lib/public-services"
import { findOpenBooking } from "@/lib/bookings"
import { BookingRequestForm } from "./booking-request-form"
import { ExistingBookingNotice } from "./existing-booking-notice"

type PageProps = {
  params: Promise<{ id: string }>
}

const IMAGE_SIZES = "(max-width: 1024px) 100vw, 60vw"

/** "Atelier Lumiere Weddings" -> "AW" for the vendor avatar. */
function vendorInitials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean)
  if (words.length === 0) return ""

  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("")
}

/**
 * Service detail + booking request screen.
 *
 * The listing itself is public data, but the page is gated: signed-out
 * visitors are redirected to sign in and brought back here afterwards, so
 * only authenticated accounts ever reach the "Send Booking Request" form.
 */
export default async function ServiceDetailPage({ params }: PageProps) {
  const { id } = await params

  // 1. Auth gate — no session means no details, straight to sign in (the
  //    proxy already does this for cookie-less requests; this catches an
  //    expired session and answers with the same callbackURL contract).
  const session = await getSession()
  if (!session) {
    redirect(`/sign-in?callbackURL=${encodeURIComponent(`/services/${id}`)}`)
  }

  // 2. Data — a missing or hidden listing is a real 404.
  const service = await getPublicService(id)
  if (!service) notFound()

  // 3. One open booking per customer per service: when an earlier request
  //    for this listing is still pending/accepted, swap the form for a
  //    notice pointing at My Bookings (the API enforces the same rule).
  const openBooking = await findOpenBooking(session.user.id, service.id)

  const isPremium = /premium/i.test(service.vendorType)

  return (
    <div className="min-h-[calc(100svh-7rem)] bg-[#faf8f6]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* Left column — listing */}
          <div className="min-w-0 space-y-6">
            {/* Gallery */}
            <div className="rounded-2xl border border-[#eae4de] bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
              <div className="relative aspect-16/10 overflow-hidden rounded-xl">
                <Image
                  src={service.imageUrl}
                  alt={service.title}
                  fill
                  priority
                  sizes={IMAGE_SIZES}
                  className="object-cover"
                />

                {/* Category chip */}
                <span className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#2b1414] shadow-sm backdrop-blur-sm">
                  {service.category}
                </span>

                {/* Premium chip */}
                {isPremium && (
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-[#e9c46a] px-3 py-1.5 text-xs font-semibold text-[#2b1414] shadow-sm">
                    <Sparkles className="size-3.5" />
                    Premium Vendor
                  </span>
                )}
              </div>

              {/* Thumbnail strip — one photo today, a gallery when more exist */}
              <div className="mt-3 flex gap-2">
                <span className="relative size-14 shrink-0 overflow-hidden rounded-lg ring-2 ring-[#8e2333] ring-offset-2 ring-offset-white">
                  <Image
                    src={service.imageUrl}
                    alt=""
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </span>
              </div>
            </div>

            {/* Summary */}
            <div className="rounded-2xl border border-[#eae4de] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
              <h1 className="font-serif text-2xl leading-tight font-bold text-[#2b1414] sm:text-3xl">
                {service.title}
              </h1>

              <p className="mt-3 flex items-center gap-1.5 text-sm text-[#6b625d]">
                <MapPin className="size-4 shrink-0 text-[#8e2333]" />
                {service.location}
              </p>

              <div className="mt-4 w-fit rounded-lg bg-[#f8eaec] px-4 py-3">
                <span className="block text-[11px] font-medium tracking-wide text-[#a4616b] uppercase">
                  Starting Package
                </span>
                <span className="mt-1 block font-serif text-2xl font-bold text-[#8e2333]">
                  ${service.price.toLocaleString("en-US")}
                </span>
              </div>

              <hr className="my-6 border-[#efe9e4]" />

              <h2 className="font-serif text-lg font-semibold text-[#2b1414]">
                About This Service
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#6b625d]">
                {service.description ||
                  "Contact this vendor for package details and availability."}
              </p>
            </div>

            {/* Vendor */}
            <div className="rounded-2xl border border-[#eae4de] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
              <h2 className="font-serif text-lg font-semibold text-[#2b1414]">
                Vendor Information
              </h2>

              <div className="mt-4 rounded-xl border border-[#f0e7e2] bg-[#fdfaf8] p-4">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#f8eaec] text-sm font-semibold text-[#8e2333]">
                    {vendorInitials(service.vendorName)}
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-serif text-base font-semibold text-[#2b1414]">
                        {service.vendorName}
                      </h3>

                      {isPremium && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#e9c46a] px-2.5 py-0.5 text-[11px] font-semibold text-[#2b1414]">
                          <Sparkles className="size-3" />
                          Premium
                        </span>
                      )}
                    </div>

                    <p className="mt-0.5 flex items-center gap-1 text-xs text-[#8a7f79]">
                      <BadgeCheck className="size-3.5 shrink-0 text-[#8e2333]" />
                      Based in {service.location}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#6b625d]">
                  {isPremium ? "Award-winning" : "Trusted"}{" "}
                  {service.category.toLowerCase()} specialists serving couples
                  in {service.location} — transparent packages, clear timelines,
                  and a portfolio couples book again.
                </p>
              </div>
            </div>
          </div>

          {/* Right column — booking request (or the existing open one) */}
          <aside className="min-w-0 lg:sticky lg:top-28 lg:self-start">
            {openBooking ? (
              <ExistingBookingNotice booking={openBooking} />
            ) : (
              <BookingRequestForm serviceId={service.id} />
            )}
          </aside>
        </div>
      </div>
    </div>
  )
}
