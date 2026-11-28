import { ObjectId } from "mongodb"
import { mongoDb } from "@/lib/auth"
import { getAppRole, getSession } from "@/lib/session"
import { createBillingPortalSession } from "@/lib/stripe"

export async function POST(request: Request): Promise<Response> {
  const session = await getSession()
  if (!session) {
    return Response.json(
      { success: false, message: "You must be signed in." },
      { status: 401 }
    )
  }
  if (getAppRole(session.user) !== "vendor") {
    return Response.json(
      { success: false, message: "Only vendor accounts can manage billing." },
      { status: 403 }
    )
  }

  if (!ObjectId.isValid(session.user.id)) {
    return Response.json(
      { success: false, message: "Billing is unavailable for this account." },
      { status: 404 }
    )
  }

  const user = await mongoDb
    .collection("user")
    .findOne({ _id: new ObjectId(session.user.id) })
  const customerId =
    typeof user?.stripeCustomerId === "string"
      ? user.stripeCustomerId.trim()
      : ""

  if (!customerId) {
    return Response.json(
      {
        success: false,
        message: "No Stripe billing account was found.",
      },
      { status: 404 }
    )
  }

  try {
    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      process.env.BETTER_AUTH_URL?.trim() ||
      new URL(request.url).origin
    const portal = await createBillingPortalSession({
      customerId,
      returnUrl: `${origin.replace(/\/+$/, "")}/dashboard/vendor/subscription`,
    })
    return Response.json({ success: true, url: portal.url })
  } catch (err) {
    return Response.json(
      {
        success: false,
        message:
          err instanceof Error ? err.message : "Could not open Stripe Billing.",
      },
      { status: 502 }
    )
  }
}
