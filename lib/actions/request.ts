/**
 * Shared plumbing for the client-side wrappers in `lib/actions`. The browser
 * only ever talks to our own route handlers — never to the backend directly,
 * and never to a third-party service such as an image host.
 *
 * Every wrapper throws `ApiRequestError` with a user-presentable message.
 * Routes may add a machine-readable `code` (for example
 * `SUBSCRIPTION_REQUIRED`) that callers can branch on.
 */

export class ApiRequestError extends Error {
  code?: string

  constructor(message: string, code?: string) {
    super(message)
    this.name = "ApiRequestError"
    this.code = code
  }
}

export async function request<T extends { success: boolean }>(
  path: string,
  init?: RequestInit
): Promise<Extract<T, { success: true }>> {
  let response: Response

  try {
    response = await fetch(path, {
      ...init,
      headers: {
        // Only declare a JSON body when the caller actually sent a JSON
        // string — GET/DELETE have no body, and FormData must keep its own
        // multipart boundary.
        ...(typeof init?.body === "string"
          ? { "Content-Type": "application/json" }
          : {}),
        ...init?.headers,
      },
    })
  } catch {
    // Network-level failure (offline, DNS, aborted) — no details to expose.
    throw new ApiRequestError(
      "Could not reach the server. Please check your connection."
    )
  }

  // The routes always answer with JSON, but a proxy or crash page might not,
  // so parsing must never throw past here.
  let parsed: { success?: unknown; message?: unknown; code?: unknown } | null =
    null
  try {
    const body: unknown = await response.json()
    if (typeof body === "object" && body !== null && !Array.isArray(body)) {
      parsed = body as {
        success?: unknown
        message?: unknown
        code?: unknown
      }
    }
  } catch {
    parsed = null
  }

  if (!response.ok || parsed?.success !== true) {
    throw new ApiRequestError(
      typeof parsed?.message === "string"
        ? parsed.message
        : "Something went wrong. Please try again.",
      typeof parsed?.code === "string" ? parsed.code : undefined
    )
  }

  return parsed as Extract<T, { success: true }>
}
