"use client"

import Image from "next/image"
import Link from "next/link"
import { useMemo, useState, type FormEvent } from "react"
import {
  ArrowRight,
  BadgeCheck,
  MapPin,
  Search,
  Sparkles,
  X,
} from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { PublicService } from "@/lib/public-services"
import { SERVICE_FALLBACK_IMAGE } from "@/lib/service-images"
import { cn } from "@/lib/utils"

/**
 * The public marketplace grid: keyword, category, and location filters plus
 * sorting, all applied client-side over the listings the server page passed
 * in. `applied` holds what the Search button committed, so the button and
 * the reset (X) both do something visible.
 */

const ALL_CATEGORIES = "all"

const SORT_OPTIONS = [
  { value: "featured", label: "Featured & Newest" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
] as const

type SortValue = (typeof SORT_OPTIONS)[number]["value"]

const fieldClass =
  "h-11 w-full rounded-lg border border-[#5a4638] bg-[#382920] px-4 text-sm text-[#f5e8dc] outline-none placeholder:text-[#a99586] transition-colors focus:border-[#a65b62] focus:ring-2 focus:ring-[#8e2333]/30"

const selectClass =
  "h-11 w-full rounded-lg border-[#5a4638] bg-[#382920] text-sm text-[#f5e8dc] hover:border-[#a65b62] focus-visible:border-[#a65b62] focus-visible:ring-[#8e2333]/30 focus-visible:ring-3 lg:w-52 [&_svg]:text-[#b9a79a]"

const selectContentClass =
  "border border-[#514034] bg-[#382920] text-[#f5e8dc] shadow-lg ring-[#514034]"

const selectItemClass = "text-[#f5e8dc] focus:bg-[#8e2333] focus:text-white"

const IMAGE_SIZES = "(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"

const sortItems = SORT_OPTIONS.map((option) => ({
  value: option.value,
  label: option.label,
}))

/** "Atelier Lumiere Weddings" -> "AW" for the vendor avatar. */
function vendorInitials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean)
  if (words.length === 0) return ""

  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("")
}

function formatPrice(price: number): string {
  return price.toLocaleString("en-US")
}

type ServicesBrowserProps = {
  services: PublicService[]
}

export function ServicesBrowser({ services }: ServicesBrowserProps) {
  // Draft state — what the inputs currently hold.
  const [query, setQuery] = useState("")
  const [location, setLocation] = useState("")
  const [category, setCategory] = useState<string>(ALL_CATEGORIES)
  const [sort, setSort] = useState<SortValue>("featured")

  // Committed state — what the Search button applied.
  const [appliedQuery, setAppliedQuery] = useState("")
  const [appliedLocation, setAppliedLocation] = useState("")

  // Listing photos are third-party URLs; a card whose image 404s swaps to
  // the shared fallback instead of rendering a broken frame.
  const [brokenImages, setBrokenImages] = useState<ReadonlySet<string>>(
    () => new Set()
  )

  const categories = useMemo(
    () =>
      [...new Set(services.map((service) => service.category))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [services]
  )

  // `items` is what makes the trigger show the label instead of the raw
  // value ("All Categories" rather than "all").
  const categoryItems = useMemo(
    () => [
      { value: ALL_CATEGORIES, label: "All Categories" },
      ...categories.map((item) => ({ value: item, label: item })),
    ],
    [categories]
  )

  const visible = useMemo(() => {
    const keyword = appliedQuery.trim().toLowerCase()
    const place = appliedLocation.trim().toLowerCase()

    const filtered = services.filter((service) => {
      if (category !== ALL_CATEGORIES && service.category !== category) {
        return false
      }
      if (place && !service.location.toLowerCase().includes(place)) {
        return false
      }
      if (keyword) {
        const haystack = [
          service.title,
          service.description,
          service.vendorName,
          service.category,
        ]
          .join(" ")
          .toLowerCase()
        if (!haystack.includes(keyword)) return false
      }
      return true
    })

    const byNewest = (a: PublicService, b: PublicService) =>
      b.createdAt.localeCompare(a.createdAt)

    switch (sort) {
      case "newest":
        return [...filtered].sort(byNewest)
      case "price-asc":
        return [...filtered].sort((a, b) => a.price - b.price)
      case "price-desc":
        return [...filtered].sort((a, b) => b.price - a.price)
      default:
        return [...filtered].sort((a, b) => {
          if (a.featuredPartner !== b.featuredPartner) {
            return a.featuredPartner ? -1 : 1
          }
          return byNewest(a, b)
        })
    }
  }, [services, appliedQuery, appliedLocation, category, sort])

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAppliedQuery(query)
    setAppliedLocation(location)
  }

  function resetFilters() {
    setQuery("")
    setLocation("")
    setCategory(ALL_CATEGORIES)
    setSort("featured")
    setAppliedQuery("")
    setAppliedLocation("")
  }

  function imageSrc(service: PublicService): string {
    return brokenImages.has(service.id)
      ? SERVICE_FALLBACK_IMAGE
      : service.imageUrl
  }

  function handleImageError(service: PublicService) {
    setBrokenImages((current) => {
      if (current.has(service.id)) return current
      const next = new Set(current)
      next.add(service.id)
      return next
    })
  }

  return (
    <div className="min-h-[calc(100svh-7rem)] bg-[radial-gradient(ellipse_at_top,_#38271f_0%,_#291c16_55%,_#19130f_100%)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
        {/* Heading */}
        <span className="inline-flex items-center gap-2 rounded-full bg-[#f8eaec] px-4 py-1.5 text-xs font-semibold text-[#8e2333]">
          <Sparkles className="size-3.5" />
          Curated Wedding Marketplace
        </span>

        <h1 className="mt-5 font-serif text-4xl leading-[1.1] font-bold text-[#f5e8dc] sm:text-5xl">
          Browse Wedding Services
        </h1>

        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#b9a79a] sm:text-base">
          Search verified photographers, dream venues, florists, caterers, and
          stylists. Sign in to view full galleries and send booking requests.
        </p>

        {/* Filter bar */}
        <form
          onSubmit={handleSearch}
          className="mt-8 rounded-2xl border border-[#514034] bg-[#2d211b]/90 p-3 shadow-lg"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            {/* Keyword */}
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#a9a09a]" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search services or vendors..."
                aria-label="Search services"
                className={cn(fieldClass, "pl-10")}
              />
            </div>

            {/* Category */}
            <Select
              value={category}
              onValueChange={(value) => setCategory(value ?? ALL_CATEGORIES)}
              items={categoryItems}
            >
              <SelectTrigger
                aria-label="Filter by category"
                className={selectClass}
              >
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent className={selectContentClass}>
                <SelectItem value={ALL_CATEGORIES} className={selectItemClass}>
                  All Categories
                </SelectItem>
                {categories.map((item) => (
                  <SelectItem
                    key={item}
                    value={item}
                    className={selectItemClass}
                  >
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Location */}
            <div className="relative min-w-0 flex-1">
              <MapPin className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#d3d1ce]" />
              <input
                type="text"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="Filter by city / location..."
                aria-label="Filter by city or location"
                className={cn(fieldClass, "pl-10")}
              />
            </div>

            {/* Sort */}
            <Select
              value={sort}
              onValueChange={(value) =>
                setSort((value ?? "featured") as SortValue)
              }
              items={sortItems}
            >
              <SelectTrigger aria-label="Sort services" className={selectClass}>
                <SelectValue placeholder="Featured & Newest" />
              </SelectTrigger>
              <SelectContent className={selectContentClass}>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    className={selectItemClass}
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Search */}
            <button
              type="submit"
              className="h-11 shrink-0 rounded-lg bg-[#8e2333] px-7 text-sm font-semibold text-white transition-colors hover:bg-[#7c1d2e]"
            >
              Search
            </button>

            {/* Reset */}
            <button
              type="button"
              onClick={resetFilters}
              aria-label="Reset all filters"
              className="h-11 shrink-0 rounded-lg border border-[#5a4638] bg-[#382920] px-4 text-[#f5e8dc] transition-colors hover:border-[#a65b62] hover:bg-[#4a362d]"
            >
              <X className="size-4" />
            </button>
          </div>
        </form>

        {/* Result count */}
        <p className="mt-6 text-sm text-[#8a7f79]">
          Showing {visible.length} of {services.length} approved wedding
          services
        </p>

        {/* Results */}
        {visible.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-[#eae4de] bg-[radial-gradient(ellipse_at_top,_#38271f_0%,_#291c16_55%,_#19130f_100%)] px-6 py-16 text-center shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
            <h2 className="font-serif text-2xl font-semibold text-[#aaa8a8]">
              No matching wedding services found
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#6b625d]">
              Try adjusting your search keywords, category, or location filters.
            </p>

            <button
              type="button"
              onClick={resetFilters}
              className="mt-6 inline-flex h-10 items-center justify-center rounded-lg border border-[#e4e2df] bg-white px-6 text-sm font-medium text-[#2b1414] transition-colors hover:bg-[#f7f4f2]"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="mt-4 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visible.map((service) => (
              <article
                key={service.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#e8e5e1] bg-[#333232] shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-shadow hover:shadow-[0_12px_28px_-18px_rgba(0,0,0,0.65)]"
              >
                <div className="relative aspect-16/10 overflow-hidden">
                  <Image
                    src={imageSrc(service)}
                    alt={service.title}
                    fill
                    sizes={IMAGE_SIZES}
                    onError={() => handleImageError(service)}
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20" />

                  <span className="absolute top-3 right-3 rounded-full bg-[#8e2333] px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
                    From ${formatPrice(service.price)}
                  </span>

                  <div className="absolute right-3 bottom-3 left-3 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-gray-500/45 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                      {service.category}
                    </span>

                    {service.featuredPartner && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#e9c46a] px-3 py-1 text-[11px] font-semibold text-[#2b1414]">
                        <Sparkles className="size-3" />
                        Featured
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h2 className="font-serif text-lg leading-snug font-semibold text-[#d5d5db]">
                    {service.title}
                  </h2>

                  <p className="mt-2 flex items-center gap-1.5 text-xs text-[#c5bfbc]">
                    <MapPin className="size-3.5 shrink-0" />
                    {service.location}
                  </p>

                  <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-[#bbb9b8]">
                    {service.description}
                  </p>

                  <div className="mt-4 mb-4 flex items-center gap-3 border-t border-[#efe9e4] pt-4">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f8eaec] text-xs font-semibold text-[#8e2333]">
                      {vendorInitials(service.vendorName)}
                    </span>

                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-[#cacaca]">
                        {service.vendorName}
                      </span>

                      <span className="mt-0.5 flex items-center gap-1 text-[11px] text-[#bdb5b1]">
                        <BadgeCheck className="size-3.5 text-[#9e5ff0]" />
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
        )}
      </div>
    </div>
  )
}
