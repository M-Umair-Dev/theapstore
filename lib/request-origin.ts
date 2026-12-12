import { headers } from "next/headers";

/**
 * Absolute origin of the current request. Wishlist mail and WhatsApp links
 * use this so no extra environment variable is required.
 */
export async function requestOrigin(): Promise<string | null> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "")
    .split(",")[0]
    ?.trim();
  if (!host || !/^[A-Za-z0-9.:[\]-]+$/.test(host)) return null;

  const forwarded = (h.get("x-forwarded-proto") ?? "").split(",")[0]?.trim();
  const proto =
    forwarded === "http" || forwarded === "https"
      ? forwarded
      : host.startsWith("localhost") ||
          host.startsWith("127.0.0.1") ||
          host.startsWith("[::1]")
        ? "http"
        : "https";

  return `${proto}://${host}`;
}
