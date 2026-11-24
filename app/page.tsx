import { Banner } from "@/components/banner"
import { FeaturedServices } from "@/components/featured-services"
import { LoveNotes } from "@/components/love-notes"
import { ServiceCategories } from "@/components/service-categories"
import { WhyChoose } from "@/components/why-choose"

// The featured grid reads Mongo during render; revalidate so newly featured
// listings show up without a redeploy (and without a query per request).
export const revalidate = 300

export default function Page() {
  return (
    <>
      <Banner />
      <FeaturedServices />
      <WhyChoose />
      <ServiceCategories />
      <LoveNotes />
    </>
  )
}
