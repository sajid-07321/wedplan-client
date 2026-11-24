import Image from "next/image"
import Link from "next/link"
import { ArrowRight, BadgeCheck, MapPin, Sparkles } from "lucide-react"

import { AmbientGlow } from "@/components/ambient-glow"
import { getFeaturedServices } from "@/lib/home-showcase"

/** "Atelier Lumiere Weddings" -> "AW" for the vendor avatar. */
function vendorInitials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean)
  if (words.length === 0) return ""

  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("")
}

const IMAGE_SIZES = "(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"

export async function FeaturedServices() {
  const services = await getFeaturedServices()

  // Nothing featured (or Mongo unreachable) — leave the grid out entirely
  // rather than render an empty shell.
  if (services.length === 0) return null

  return (
    <section className="relative overflow-hidden bg-[#333232]">
      {/* Background (same gradient as the sign-up page) */}
      <AmbientGlow />

      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        {/* Heading + link */}
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold tracking-[0.18em] text-[#d7a9a5] uppercase">
              Curated Showcase
            </span>

            <h2 className="mt-4 font-serif text-3xl leading-[1.15] font-semibold text-[#f7f0e8] sm:text-4xl">
              Featured Wedding Services
            </h2>

            <p className="mt-4 text-sm leading-relaxed text-[#d9c9c2] sm:text-base">
              Hand-picked packages from admin-vetted wedding professionals —
              transparent starting prices, real locations, and the artisans
              couples book again and again.
            </p>
          </div>

          <Link
            href="/services"
            className="inline-flex h-11 shrink-0 items-center gap-2 self-start rounded-full border border-white/25 px-6 text-sm font-medium text-white transition-colors hover:bg-white/10 sm:self-auto"
          >
            View All Services
            <ArrowRight className="size-4" />
          </Link>
        </div>

        {/* Services */}
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:mt-12 lg:grid-cols-3">
          {services.map((service) => (
            <article
              key={service.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#e8e5e1] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.2)]"
            >
              <div className="relative aspect-16/10 overflow-hidden">
                <Image
                  src={service.imageUrl}
                  alt={service.title}
                  fill
                  sizes={IMAGE_SIZES}
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20" />

                {/* Price */}
                <span className="absolute top-3 right-3 rounded-full bg-[#8e2333] px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
                  From ${service.price.toLocaleString("en-US")}
                </span>

                {/* Category + partner chips */}
                <div className="absolute right-3 bottom-3 left-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-black/45 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                    {service.category}
                  </span>

                  {service.featuredPartner && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#e9c46a] px-3 py-1 text-[11px] font-semibold text-[#2b1414]">
                      <Sparkles className="size-3" />
                      Featured Partner
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <h3 className="font-serif text-lg leading-snug font-semibold text-[#2b1414]">
                  {service.title}
                </h3>

                <p className="mt-2 flex items-center gap-1.5 text-xs text-[#8a7f79]">
                  <MapPin className="size-3.5 shrink-0" />
                  {service.location}
                </p>

                <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-[#6b625d]">
                  {service.description}
                </p>

                <div className="mt-4 mb-4 flex items-center gap-3 border-t border-[#efe9e4] pt-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f8eaec] text-xs font-semibold text-[#8e2333]">
                    {vendorInitials(service.vendorName)}
                  </span>

                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-[#2b1414]">
                      {service.vendorName}
                    </span>

                    <span className="mt-0.5 flex items-center gap-1 text-[11px] text-[#8a7f79]">
                      <BadgeCheck className="size-3.5 text-[#8e2333]" />
                      {service.vendorType}
                    </span>
                  </span>
                </div>

                <Link
                  href={`/services/${service.id}`}
                  className="mt-auto inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#8e2333] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6d1a28]"
                >
                  View Details
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
