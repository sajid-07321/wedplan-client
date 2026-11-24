/**
 * Listing images are third-party Unsplash URLs stored on each service
 * document, so any of them can rot. This is the image the cards fall back
 * to — kept in its own module so both the server-side normaliser and the
 * client-side cards can import it without pulling Mongo into the browser.
 */
export const SERVICE_FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1519741497674-611481863552?w=800"
