"use client"

import Link from "next/link"
import { useMemo, useState, type FormEvent } from "react"
import { CalendarDays, CheckCircle2, MapPin } from "lucide-react"
import type { BookingApiResponse } from "@/app/types/bookings"
import { request } from "@/lib/actions/request"
import { cn } from "@/lib/utils"

/**
 * The "Request a Booking" card. Posts to our own /api/bookings route; the
 * listing snapshot is added server-side, so only the three fields below ever
 * leave the browser.
 */

const fieldClass =
  "h-11 w-full min-w-0 rounded-lg border border-[#e4e2df] bg-[#fcfbfa] pl-10 text-sm text-[#2b1414] transition-colors placeholder:text-[#a9a09a] hover:border-[#d5d1cd] focus-visible:border-[#8e2333] focus-visible:bg-white focus-visible:ring-[#8e2333]/15 focus-visible:ring-3 focus-visible:outline-none"

type BookingRequestFormProps = {
  serviceId: string
}

export function BookingRequestForm({ serviceId }: BookingRequestFormProps) {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const [sent, setSent] = useState(false)

  // The date picker refuses past days client-side too; the API re-checks.
  const minDate = useMemo(() => {
    const now = new Date()
    const pad = (value: number) => String(value).padStart(2, "0")
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setErrorMessage("")

    const formData = new FormData(event.currentTarget)
    const payload = {
      serviceId,
      eventDate: String(formData.get("eventDate") ?? ""),
      eventLocation: String(formData.get("eventLocation") ?? ""),
      message: String(formData.get("message") ?? ""),
    }

    try {
      await request<BookingApiResponse>("/api/bookings", {
        method: "POST",
        body: JSON.stringify(payload),
      })
      setSent(true)
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Something went wrong."
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (sent) {
    return (
      <div className="rounded-2xl border border-[#eae4de] bg-white p-6 text-center shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#e7f4ec]">
          <CheckCircle2 className="size-6 text-[#3f8f5f]" />
        </span>

        <h2 className="mt-4 font-serif text-xl font-semibold text-[#2b1414]">
          Booking request sent
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-[#6b625d]">
          Your request is on its way to the vendor. Track its status, or cancel
          it, from your bookings page.
        </p>

        <Link
          href="/dashboard/customer/bookings"
          className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-lg bg-[#8e2333] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#6d1a28]"
        >
          View My Bookings
        </Link>

        <button
          type="button"
          onClick={() => setSent(false)}
          className="mt-3 text-sm font-medium text-[#8e2333] underline-offset-2 hover:underline"
        >
          Send another request
        </button>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-[#eae4de] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
      <h2 className="font-serif text-xl font-semibold text-[#2b1414]">
        Request a Booking
      </h2>

      <p className="mt-1.5 text-sm leading-relaxed text-[#6b625d]">
        Reserve this vendor for your wedding date and share celebration details.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {/* Event date */}
        <div className="space-y-1.5">
          <label
            htmlFor="eventDate"
            className="text-sm font-medium text-[#2b1414]"
          >
            Event Date
          </label>

          <div className="relative">
            <CalendarDays className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#a9a09a]" />
            <input
              id="eventDate"
              name="eventDate"
              type="date"
              required
              min={minDate}
              className={cn(fieldClass, "pr-3")}
            />
          </div>
        </div>

        {/* Event location */}
        <div className="space-y-1.5">
          <label
            htmlFor="eventLocation"
            className="text-sm font-medium text-[#2b1414]"
          >
            Event Location / Venue
          </label>

          <div className="relative">
            <MapPin className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#a9a09a]" />
            <input
              id="eventLocation"
              name="eventLocation"
              type="text"
              required
              maxLength={160}
              placeholder="e.g. Meadowood Estate, Napa, CA"
              className={fieldClass}
            />
          </div>
        </div>

        {/* Optional message */}
        <div className="space-y-1.5">
          <label
            htmlFor="message"
            className="text-sm font-medium text-[#2b1414]"
          >
            Additional Message (Optional)
          </label>

          <textarea
            id="message"
            name="message"
            rows={4}
            maxLength={1000}
            placeholder="Share your guest count, timeline, or special preferences..."
            className="w-full resize-y rounded-lg border border-[#e4e2df] bg-[#fcfbfa] px-3 py-2.5 text-sm text-[#2b1414] transition-colors placeholder:text-[#a9a09a] hover:border-[#d5d1cd] focus-visible:border-[#8e2333] focus-visible:bg-white focus-visible:ring-3 focus-visible:ring-[#8e2333]/15 focus-visible:outline-none"
          />
        </div>

        {/* Error */}
        {errorMessage && (
          <p className="text-sm text-red-600" role="alert">
            {errorMessage}
          </p>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={submitting}
          className="h-11 w-full rounded-lg bg-[#8e2333] text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(142,35,51,0.8)] transition-colors hover:bg-[#6d1a28] disabled:pointer-events-none disabled:opacity-60"
        >
          {submitting ? "Sending Request..." : "Send Booking Request"}
        </button>
      </form>
    </div>
  )
}
