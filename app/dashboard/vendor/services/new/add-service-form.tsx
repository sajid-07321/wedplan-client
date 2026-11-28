"use client"

import { useEffect, useRef, useState } from "react"
import type { ChangeEvent, FormEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { CircleAlert, Crown, ImagePlus, X } from "lucide-react"
import {
  addservices,
  getservice,
  updateservice,
  uploadservicephoto,
} from "@/lib/actions/services"
import { ApiRequestError } from "@/lib/actions/request"
import {
  SERVICE_CATEGORIES,
  SERVICE_LIMITS,
  isServiceCategory,
  type ServiceFormData,
} from "@/app/types/services"
import { IMAGE_MAX_BYTES, IMAGE_TYPES } from "@/app/types/images"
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
  const [upgradeRequired, setUpgradeRequired] = useState(false)

  // Listing photo: uploaded as soon as it is picked, then submitted as a URL.
  const [imageUrl, setImageUrl] = useState("")
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [imageError, setImageError] = useState("")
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
          imageUrl: service.imageUrl,
        })
        setImageUrl(service.imageUrl)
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

  const handleImageChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Reset first so picking the same file again still fires a change event.
    event.target.value = ""

    if (!file) return

    if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) {
      setImageError("Only PNG, JPG, or WebP images are supported.")
      return
    }

    if (file.size > IMAGE_MAX_BYTES) {
      setImageError("Images must be 5MB or less.")
      return
    }

    setIsUploadingImage(true)
    setImageError("")

    try {
      setImageUrl(await uploadservicephoto(file))
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : "The photo could not be uploaded."
      )
    } finally {
      setIsUploadingImage(false)
    }
  }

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
    setUpgradeRequired(false)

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
      if (isUploadingImage) {
        throw new Error("Wait for the photo to finish uploading.")
      }

      const data: ServiceFormData = {
        serviceName,
        category,
        price,
        location,
        description,
        imageUrl,
      }

      if (serviceId) {
        await updateservice(serviceId, data)
        setSuccess("Service updated.")
      } else {
        const result = await addservices(data)
        // Success only: clear the form and show the message.
        setSuccess(result.message)
        form.reset()
        setImageUrl("")
        setImageError("")
      }

      setError("")
    } catch (err) {
      // Failure: keep the entered values so nothing has to be retyped.
      setError(err instanceof Error ? err.message : "Something went wrong!")
      if (
        err instanceof ApiRequestError &&
        err.code === "SUBSCRIPTION_REQUIRED"
      ) {
        setUpgradeRequired(true)
      }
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
          className="rounded-2xl border border-[#e8c9ce] bg-[#fdecec] p-6 text-center"
        >
          <CircleAlert className="mx-auto size-6 text-[#b12c2c]" />
          <p className="mt-3 text-sm text-[#b12c2c]">{loadError}</p>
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
        className="rounded-2xl border border-[#ece5df] bg-white p-5 sm:p-7"
      >
        <Skeleton className="h-6 w-44 rounded-lg bg-[#f2ece7]" />
        <Skeleton className="mt-3 h-4 w-72 max-w-full rounded-lg bg-[#f2ece7]" />

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton
              key={index}
              className="h-16 w-full rounded-lg bg-[#f2ece7]"
            />
          ))}
        </div>

        <Skeleton className="mt-5 h-32 w-full rounded-lg bg-[#f2ece7]" />
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && !upgradeRequired && (
        <p
          role="alert"
          className="rounded-lg border border-[#e8c9ce] bg-[#fdecec] p-3 text-sm text-[#b12c2c]"
        >
          {error}
        </p>
      )}

      {upgradeRequired && (
        <div
          role="alert"
          className="rounded-xl border border-[#e9c46a]/50 bg-[#fdf6e3] p-4 sm:flex sm:items-center sm:justify-between sm:gap-4"
        >
          <div className="flex items-start gap-3">
            <Crown className="mt-0.5 size-5 shrink-0 text-[#c79a2e]" />
            <div>
              <p className="text-sm font-semibold text-[#2b1414]">
                Your Free plan is full
              </p>
              <p className="mt-1 text-sm leading-relaxed text-[#6b625d]">
                {error}
              </p>
            </div>
          </div>

          <Link
            href="/dashboard/vendor/subscription"
            className="mt-3 inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-[#8e2333] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#a52d3f] sm:mt-0"
          >
            Upgrade to Premium
          </Link>
        </div>
      )}

      {success && (
        <p
          role="status"
          className="rounded-lg border border-[#b9dcc8] bg-[#e6f4ec] p-3 text-sm text-[#2f7d52]"
        >
          {success}
          {!isEdit && (
            <Link
              href="/dashboard/vendor/services"
              className="ml-2 font-medium underline underline-offset-2 hover:text-[#276a45]"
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
                  className="bg-[#1f1409] text-[#f7f0e8]"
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

      {/* Listing photo */}
      <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-7">
        <div className="mb-5">
          <h2 className="font-serif text-xl font-semibold text-[#f7f0e8]">
            Service Photo
          </h2>

          <p className="mt-1 text-sm text-[#9c8a80]">
            Couples see this photo on your listing and on the browse page. A
            wide landscape image works best.
          </p>
        </div>

        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <span className="relative flex aspect-[4/3] w-full max-w-56 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#3f3a36] to-[#806f65] ring-1 ring-white/10">
            {imageUrl ? (
              <Image
                src={imageUrl}
                alt="Service photo preview"
                fill
                unoptimized
                className="object-cover"
              />
            ) : (
              <ImagePlus className="size-7 text-white/70" aria-hidden="true" />
            )}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <label
                className={`inline-flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 text-sm font-medium text-[#f7f0e8] transition-colors hover:bg-white/10 ${
                  isUploadingImage ? "cursor-wait opacity-60" : "cursor-pointer"
                }`}
              >
                <ImagePlus className="size-4" />
                {isUploadingImage
                  ? "Uploading..."
                  : imageUrl
                    ? "Replace Photo"
                    : "Upload Photo"}

                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  disabled={isUploadingImage}
                  onChange={handleImageChange}
                />
              </label>

              {imageUrl && !isUploadingImage && (
                <button
                  type="button"
                  onClick={() => {
                    setImageUrl("")
                    setImageError("")
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-sm font-medium text-[#c2b4ab] transition-colors hover:bg-white/5 hover:text-[#f7f0e8]"
                >
                  <X className="size-3.5" />
                  Remove
                </button>
              )}
            </div>

            <p className="mt-2 text-xs text-[#9c8a80]">
              PNG, JPG, or WebP up to 5MB. Stored securely. Optional — listings
              without a photo use a category illustration.
            </p>

            {imageError && (
              <p role="alert" className="mt-2 text-sm text-[#f0bcbc]">
                {imageError}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Submit */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {isEdit && (
          <Link
            href="/dashboard/vendor/services"
            className="inline-flex h-11 items-center justify-center rounded-lg border border-[#dfd4cc] bg-white px-6 text-sm font-medium text-[#2b1414] transition-colors hover:bg-[#faf6f2]"
          >
            Cancel
          </Link>
        )}

        <button
          type="submit"
          disabled={isSubmitting || isUploadingImage}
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
