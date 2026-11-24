import { getPublicServices } from "@/lib/public-services"
import { ServicesBrowser } from "./services-browser"

// The grid reads Mongo during render; revalidate so newly published listings
// show up without a redeploy (and without a query per request).
export const revalidate = 300

export const metadata = {
  title: "Browse Wedding Services | WedPlan",
  description:
    "Search verified photographers, dream venues, florists, caterers, and stylists in the WedPlan wedding marketplace.",
}

// Public marketplace screen — no session required; visitors may browse and
// only hit the sign-in wall when they open a service's details.
export default async function ServicesPage() {
  const services = await getPublicServices()

  return <ServicesBrowser services={services} />
}
