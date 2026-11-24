import type {
  ProfileApiResponse,
  ProfileFormValues,
  ProfilePhotoApiResponse,
} from "@/app/types/profile"
import { request } from "@/lib/actions/request"

/**
 * Wrappers for the profile routes. The browser only ever talks to our own
 * handlers — the imgBB key and the database stay on the server.
 *
 * Both throw `Error(message)` with a user-presentable message.
 */

/** Saves the signed-in user's name and email. */
export const updateprofile = (
  data: ProfileFormValues
): Promise<{ success: true; message: string }> =>
  request<ProfileApiResponse>("/api/profile", {
    method: "POST",
    body: JSON.stringify(data),
  })

/** Uploads a photo and returns the URL the route stored on the account. */
export const uploadprofilephoto = async (file: File): Promise<string> => {
  const formData = new FormData()
  formData.set("file", file)

  const body = await request<ProfilePhotoApiResponse>("/api/profile/photo", {
    method: "POST",
    body: formData,
  })

  return body.url
}
