/** Turn what an admin pasted into a safe iframe URL, or null if it is not an allowed provider. */
const ALLOWED_HOSTS = [
  "iframe.mediadelivery.net",
  "player.vimeo.com",
  "www.youtube.com",
  "www.youtube-nocookie.com",
  "iframe.videodelivery.net",
];

export function videoEmbedUrl(ref: string | null | undefined): string | null {
  const value = ref?.trim();
  if (!value) return null;

  if (/^https:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      const ok =
        ALLOWED_HOSTS.includes(url.hostname) ||
        /^customer-[a-z0-9]+\.cloudflarestream\.com$/.test(url.hostname);
      return ok ? url.toString() : null;
    } catch {
      return null;
    }
  }

  // A bare Bunny Stream video ID.
  const library = process.env.BUNNY_LIBRARY_ID;
  if (library && /^[0-9a-f-]{20,}$/i.test(value)) {
    return `https://iframe.mediadelivery.net/embed/${library}/${value}?autoplay=false&preload=true`;
  }
  return null;
}
