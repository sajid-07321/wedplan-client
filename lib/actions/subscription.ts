import type { SubscriptionCheckoutApiResponse } from "@/app/types/subscription"
import { request } from "@/lib/actions/request"

/**
 * Client wrappers for the subscription routes. They resolve with the hosted
 * checkout URL, or throw `ApiRequestError` with a user-presentable message.
 */

/** Starts the Premium upgrade and returns the URL to send the browser to. */
export const startcheckout = async (): Promise<string> => {
  const body = await request<SubscriptionCheckoutApiResponse>(
    "/api/subscription/checkout",
    { method: "POST" }
  )
  return body.url
}
