"use client"

import { useEffect, useRef, useState } from "react"
import type { FormEvent } from "react"
import Link from "next/link"
import { CircleAlert } from "lucide-react"
import { addservices, getservice, updateservice } from "@/lib/actions/services"
import {
  SERVICE_CATEGORIES,
  SERVICE_LIMITS,
  isServiceCategory,
  type ServiceFormData,
} from "@/app/types/services"
import { Skeleton } from "@/components/ui/skeleton"

type AddServiceFormProps = {
  /**
   * When set, the form loads that service's current values and PUTs the edits
   * back instead of creating a new one.
   */
  serviceId?: string
}

export default function AddServiceForm({ serviceId }: AddServiceFormProps) {
  const isEdit = serviceId !== undefined

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  // Synchronous guard: `isSubmitting` state lags a tick behind, so rapid
  // clicks (or Enter pressed repeatedly) could otherwise slip through and
  // create duplicate submissions.
  const inFlight = useRef(false)

  // Edit mode only: the server-side values the uncontrolled inputs prefill.
  // `null` while the first load is in flight.
  const [initialValues, setInitialValues] = useState<ServiceFormData | null>(
    null
  )
  const [loadError, setLoadError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!serviceId) return

    let cancelled = false

    const load = async () => {
      setLoadError("")
      try {
        const service = await getservice(serviceId)
        if (cancelled) return

        setInitialValues({
          serviceName: service.serviceName,
          category: service.category,
          price: service.price,
          location: service.location,
          description: service.description,
        })
      } catch (err) {
        if (cancelled) return
        setLoadError(
          err instanceof Error ? err.message : "Something went wrong!"
        )
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [serviceId, reloadKey])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    // Always swallow the submit first: a duplicate click that bails out below
    // must still not trigger a native form submission (page reload).
    event.preventDefault()

    if (inFlight.current) return
    inFlight.current = true

    // Grab the element now — `event.currentTarget` is null once we await.
    const form = event.currentTarget

    setIsSubmitting(true)
    setError("")
    setSuccess("")

    try {
      const formData = new FormData(form)

      const serviceName = String(formData.get("serviceName") ?? "").trim()
      const category = String(formData.get("category") ?? "").trim()
      const location = String(formData.get("location") ?? "").trim()
      const description = String(formData.get("description") ?? "").trim()
      const rawPrice = String(formData.get("price") ?? "").trim()
      const price = Number(rawPrice)

      // Cheap client-side checks so the user gets instant feedback; the API
      // route re-validates everything.
      if (!serviceName || !location || !description) {
        throw new Error("Please fill in all required fields.")
      }
      if (!rawPrice || !Number.isFinite(price)) {
        throw new Error("Please enter a valid price.")
      }
      if (price < 0) {
        throw new Error("Price cannot be negative.")
      }
      if (!isServiceCategory(category)) {
        throw new Error("Please select a service category.")
      }

      const data: ServiceFormData = {
        serviceName,
        category,
        price,
        location,
        description,
      }

      if (serviceId) {
        await updateservice(serviceId, data)
        setSuccess("Service updated.")
      } else {
        const result = await addservices(data)
        // Success only: clear the form and show the message.
        setSuccess(result.message)
        form.reset()
      }

      setError("")
    } catch (err) {
      // Failure: keep the entered values so nothing has to be retyped.
      setError(err instanceof Error ? err.message : "Something went wrong!")
      setSuccess("")
    } finally {
      inFlight.current = false
      setIsSubmitting(false)
    }
  }

  const inputClass =
    "mt-2 h-11 w-full rounded-lg border border-white/10 bg-white/[0.04] px-4 text-sm text-[#f7f0e8] outline-none transition-colors placeholder:text-[#806f65] focus:border-[#e9c46a]/50 focus:ring-1 focus:ring-[#e9c46a]/20"

  const labelClass = "text-sm font-medium text-[#e5d9cf]"

  // Edit mode: the current values have not arrived yet.
  if (isEdit && !initialValues) {
    // First load failed — offer a retry instead of an endless skeleton.
    if (loadError) {
      return (
        <div
          role="alert"
          className="rounded-2xl border border-red-500/20 bg-red-500/10 p-6 text-center"
        >
          <CircleAlert className="mx-auto size-6 text-red-400" />
          <p className="mt-3 text-sm text-red-400">{loadError}</p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="mt-4 inline-flex h-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 px-4 text-sm font-medium text-[#f7f0e8] transition-colors hover:bg-white/10"
          >
            Try again
          </button>
        </div>
      )
    }

    return (
      <div
        aria-busy="true"
        aria-label="Loading service"
        className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-7"
      >
        <Skeleton className="h-6 w-44 rounded-lg" />
        <Skeleton className="mt-3 h-4 w-72 max-w-full rounded-lg" />

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-16 w-full rounded-lg" />
          ))}
        </div>

        <Skeleton className="mt-5 h-32 w-full rounded-lg" />
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400"
        >
          {error}
        </p>
      )}

      {success && (
        <p
          role="status"
          className="rounded-lg border border-green-500/20 bg-green-500/10 p-3 text-sm text-green-400"
        >
          {success}
          {!isEdit && (
            <Link
              href="/dashboard/vendor/services"
              className="ml-2 font-medium underline underline-offset-2 hover:text-green-300"
            >
              View My Services
            </Link>
          )}
        </p>
      )}

      {/* Service Details */}
      <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-7">
        <div className="mb-6">
          <h2 className="font-serif text-xl font-semibold text-[#f7f0e8]">
            Service Details
          </h2>

          <p className="mt-1 text-sm text-[#9c8a80]">
            Provide clear pricing, location coverage, and service information.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {/* Service Name */}
          <div>
            <label htmlFor="serviceName" className={labelClass}>
              Service Name
            </label>

            <input
              id="serviceName"
              name="serviceName"
              type="text"
              required
              maxLength={SERVICE_LIMITS.serviceName}
              defaultValue={initialValues?.serviceName}
              placeholder="e.g. Full-Day Wedding Photography"
              className={inputClass}
            />
          </div>

          {/* Category */}
          <div>
            <label htmlFor="category" className={labelClass}>
              Service Category
            </label>

            <select
              id="category"
              name="category"
              required
              defaultValue={initialValues?.category ?? ""}
              className={inputClass}
            >
              <option value="" disabled>
                Select a category
              </option>

              {SERVICE_CATEGORIES.map((category) => (
                <option
                  key={category}
                  value={category}
                  className="bg-[#241413] text-[#f7f0e8]"
                >
                  {category}
                </option>
              ))}
            </select>
          </div>

          {/* Starting Price */}
          <div>
            <label htmlFor="price" className={labelClass}>
              Starting Price (USD)
            </label>

            <input
              id="price"
              name="price"
              type="number"
              min="0"
              max={SERVICE_LIMITS.price}
              step="any"
              required
              defaultValue={initialValues?.price}
              placeholder="e.g. 2500"
              className={inputClass}
            />
          </div>

          {/* Location */}
          <div>
            <label htmlFor="location" className={labelClass}>
              Location / Coverage Area
            </label>

            <input
              id="location"
              name="location"
              type="text"
              required
              maxLength={SERVICE_LIMITS.location}
              defaultValue={initialValues?.location}
              placeholder="e.g. Dhaka, Bangladesh"
              className={inputClass}
            />
          </div>
        </div>

        {/* Description */}
        <div className="mt-5">
          <label htmlFor="description" className={labelClass}>
            Service Description
          </label>

          <textarea
            id="description"
            name="description"
            rows={5}
            required
            maxLength={SERVICE_LIMITS.description}
            defaultValue={initialValues?.description}
            placeholder="Describe deliverables, hours of coverage, customization options, and what makes your service special..."
            className="mt-2 w-full resize-y rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3 text-sm leading-relaxed text-[#f7f0e8] transition-colors outline-none placeholder:text-[#806f65] focus:border-[#e9c46a]/50 focus:ring-1 focus:ring-[#e9c46a]/20"
          />
        </div>
      </section>

      {/* Submit */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {isEdit && (
          <Link
            href="/dashboard/vendor/services"
            className="inline-flex h-11 items-center justify-center rounded-lg border border-white/15 bg-white/5 px-6 text-sm font-medium text-[#f7f0e8] transition-colors hover:bg-white/10"
          >
            Cancel
          </Link>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="inline-flex h-11 items-center justify-center rounded-lg bg-[#8e2333] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#a52d3f] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting
            ? isEdit
              ? "Saving..."
              : "Submitting..."
            : isEdit
              ? "Save Changes"
              : "Publish Service for Review"}
        </button>
      </div>
    </form>
  )
}
