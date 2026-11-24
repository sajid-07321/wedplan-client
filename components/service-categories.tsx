import Image from "next/image"
import Link from "next/link"

import { AmbientGlow } from "@/components/ambient-glow"

const categories = [
  {
    chip: "Videography",
    title: "Cinematic Capture",
    description:
      "Highlight films that preserve every vow, glance, and first dance.",
    imageUrl:
      "https://images.unsplash.com/photo-1537633552985-df8429e8048b?w=800",
  },
  {
    chip: "Decoration & Florist",
    title: "Floral & Decor Artistry",
    description:
      "Seasonal florals and ceremony installs designed around your palette.",
    imageUrl:
      "https://images.unsplash.com/photo-1519741497674-611481863552?w=800",
  },
  {
    chip: "Beauty & Makeup",
    title: "Bridal Beauty Studio",
    description:
      "Airbrush makeup and hair artistry built to last through the last dance.",
    imageUrl:
      "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?w=800",
  },
  {
    chip: "Catering & Food",
    title: "Catering Services",
    description:
      "Plated dinners, live stations, and late-night bites from vetted chefs.",
    imageUrl:
      "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=800",
  },
  {
    chip: "Hair & Styling",
    title: "Makeup & Styling",
    description:
      "On-location glam for the bride, the party, and every portrait in between.",
    imageUrl:
      "https://images.unsplash.com/photo-1606800052052-a08af7148866?w=800",
  },
  {
    chip: "Wedding Attire",
    title: "Wedding Fashion",
    description:
      "Designer gowns, tailored suits, and made-to-measure wedding attire.",
    imageUrl:
      "https://images.unsplash.com/photo-1594552072238-b8a33785b261?w=800",
  },
]

const IMAGE_SIZES = "(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"

export function ServiceCategories() {
  return (
    <section className="relative overflow-hidden bg-[#333232]">
      {/* Background (same gradient as the sign-up page) */}
      <AmbientGlow />

      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        {/* Heading */}
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-semibold tracking-[0.18em] text-[#d7a9a5] uppercase">
            Explore By Specialty
          </span>

          <h2 className="mt-4 font-serif text-3xl leading-[1.15] font-semibold text-[#f7f0e8] sm:text-4xl">
            Wedding Service{" "}
            <span className="inline-block rounded-lg bg-[#f7f0e8] px-2 py-1 text-[#2b1414]">
              Categories
            </span>
          </h2>

          <p className="mt-4 text-sm leading-relaxed text-[#d9c9c2] sm:text-base">
            Browse the specialties couples book most — from cinematic films to
            couture fittings — each backed by admin-vetted portfolios and
            upfront pricing.
          </p>
        </div>

        {/* Categories */}
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:mt-12 lg:grid-cols-3">
          {categories.map((category) => (
            <Link
              key={category.title}
              href="/services"
              className="group relative block aspect-4/3 overflow-hidden rounded-2xl"
            >
              <Image
                src={category.imageUrl}
                alt={category.title}
                fill
                sizes={IMAGE_SIZES}
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/10" />

              <div className="absolute inset-0 flex flex-col justify-end p-5">
                <span className="inline-flex w-fit items-center rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                  {category.chip}
                </span>

                <h3 className="mt-3 font-serif text-2xl leading-tight font-semibold text-white">
                  {category.title}
                </h3>

                <p className="mt-1.5 text-sm leading-relaxed text-white/75">
                  {category.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
