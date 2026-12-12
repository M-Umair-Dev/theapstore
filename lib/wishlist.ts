/**
 * Wishlist rules that do not touch the database: field checks, duplicate
 * identity, the hourly cap, and the messages sent to a customer.
 */
import { normalizeWhatsAppNumber } from "./fulfillment.ts";

export const wishlistStatuses = ["pending", "notified", "done"] as const;
export type WishlistStatus = (typeof wishlistStatuses)[number];

export const WISHLIST_HOURLY_LIMIT = 5;
export const WISHLIST_HOUR_MS = 60 * 60 * 1000;

export const WISHLIST_RECEIVED =
  "Your wishlist request has been received! We will notify you via email or WhatsApp when this product becomes available.";

export const ALREADY_ON_LIST = "You are already on the list for this product.";

export const RATE_LIMIT_MESSAGE =
  "This email already submitted 5 wishlist requests in the last hour. Please wait and try again.";

export const NOT_COMING_SOON = "This product is not coming soon.";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isWishlistStatus(value: string): value is WishlistStatus {
  return (wishlistStatuses as readonly string[]).includes(value);
}

/** Pending and notified block a second request. Done does not. */
export function blocksWishlistDuplicate(
  existing: readonly {
    email: string;
    whatsapp: string;
    status: WishlistStatus;
  }[],
  email: string,
  whatsapp: string,
): boolean {
  return existing.some(
    (row) =>
      (row.status === "pending" || row.status === "notified") &&
      (row.email === email || row.whatsapp === whatsapp),
  );
}

export function wishlistRateLimited(insertsInLastHour: number): boolean {
  return insertsInLastHour >= WISHLIST_HOURLY_LIMIT;
}

export function parseWishlistName(
  raw: string,
): { ok: true; name: string } | { ok: false; error: string } {
  const name = raw.trim();
  if (name.length < 2 || name.length > 80 || /[\r\n\u0000]/.test(name)) {
    return { ok: false, error: "Enter your full name (2–80 characters)." };
  }
  return { ok: true, name };
}

export function parseWishlistEmail(
  raw: string,
): { ok: true; email: string } | { ok: false; error: string } {
  const email = raw.trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  return { ok: true, email };
}

/**
 * Accepts the same shapes as order fulfilment: a local 03… number and an
 * already-international number. The stored value is the digits wa.me uses.
 */
export function parseWishlistWhatsApp(
  raw: string,
  countryCode: string,
): { ok: true; number: string } | { ok: false; error: string } {
  const result = normalizeWhatsAppNumber(raw, countryCode);
  if (result.ok) return result;
  if (!raw.trim()) return { ok: false, error: "Enter a WhatsApp number." };
  return {
    ok: false,
    error: "Enter a valid WhatsApp number, including the country code.",
  };
}

export type WishlistFields = {
  name: string;
  email: string;
  whatsapp: string;
};

export function parseWishlistFields(
  input: { name: string; email: string; whatsapp: string },
  countryCode: string,
): { ok: true; value: WishlistFields } | { ok: false; error: string } {
  const name = parseWishlistName(input.name);
  if (!name.ok) return name;
  const email = parseWishlistEmail(input.email);
  if (!email.ok) return email;
  const whatsapp = parseWishlistWhatsApp(input.whatsapp, countryCode);
  if (!whatsapp.ok) return whatsapp;
  return {
    ok: true,
    value: { name: name.name, email: email.email, whatsapp: whatsapp.number },
  };
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function productPublicUrl(origin: string, slug: string): string {
  return `${origin}/product/${encodeURIComponent(slug)}`;
}

export function wishlistEmailSubject(productName: string): string {
  return `${productName.replace(/[\r\n]+/g, " ")} is now available at The AP Store`;
}

export function wishlistEmailHtml(input: {
  customerName: string;
  productName: string;
  productLink: string;
}): string {
  const name = escapeHtml(input.customerName);
  const product = escapeHtml(input.productName);
  const link = escapeHtml(input.productLink);
  return `<p>Hello ${name},</p><p><strong>${product}</strong> is now available at The AP Store.</p><p><a href="${link}">${link}</a></p>`;
}

/** Prefilled chat text. Opening the link does not send it. */
export function wishlistWhatsAppText(input: {
  customerName: string;
  productName: string;
  productLink: string;
}): string {
  return `Hello ${input.customerName}! Good news! The product ${input.productName} you added to our wishlist is now available at The AP Store. You can check it here: ${input.productLink}. Thank you for your interest!`;
}
