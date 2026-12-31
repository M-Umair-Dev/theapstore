import assert from "node:assert/strict";
import test from "node:test";
import { normalizeWhatsAppNumber, whatsappHref } from "./fulfillment.ts";
import { site } from "./site.ts";
import {
  ALREADY_ON_LIST,
  blocksWishlistDuplicate,
  parseWishlistEmail,
  parseWishlistWhatsApp,
  escapeRegex,
  WISHLIST_RECEIVED,
  wishlistRateLimited,
  wishlistWhatsAppText,
} from "./wishlist.ts";

const country = "92";

test("received message is the storefront sentence", () => {
  assert.equal(
    WISHLIST_RECEIVED,
    "Your wishlist request has been received! We will notify you via email or WhatsApp when this product becomes available.",
  );
});

test("email is trimmed, lowercased, and rejected when invalid", () => {
  assert.deepEqual(parseWishlistEmail("  Ab@C.co  "), {
    ok: true,
    email: "ab@c.co",
  });
  assert.equal(parseWishlistEmail("not-an-email").ok, false);
  assert.equal(parseWishlistEmail("a@b").ok, false);
  assert.equal(parseWishlistEmail(`${"a".repeat(250)}@b.co`).ok, false);
  assert.equal(parseWishlistEmail("").ok, false);
});

test("phone normalizer accepts local 03 and international forms", () => {
  const local = normalizeWhatsAppNumber("0300-1234567", country);
  assert.deepEqual(local, { ok: true, number: "923001234567" });

  const exit = normalizeWhatsAppNumber("0092 300 1234567", country);
  assert.deepEqual(exit, { ok: true, number: "923001234567" });

  const plus = normalizeWhatsAppNumber("+92 300 1234567", country);
  assert.deepEqual(plus, { ok: true, number: "923001234567" });

  const intl = normalizeWhatsAppNumber("447911123456", country);
  assert.deepEqual(intl, { ok: true, number: "447911123456" });

  assert.equal(parseWishlistWhatsApp("0300-1234567", country).ok, true);
  assert.deepEqual(parseWishlistWhatsApp("0300-1234567", country), {
    ok: true,
    number: "923001234567",
  });
});

test("phone normalizer rejects empty and unusable numbers", () => {
  assert.equal(normalizeWhatsAppNumber("", country).ok, false);
  assert.equal(normalizeWhatsAppNumber("123", country).ok, false);
  assert.equal(normalizeWhatsAppNumber("030012345", country).ok, false);
  assert.equal(normalizeWhatsAppNumber("abcdefghij", country).ok, false);
  assert.equal(parseWishlistWhatsApp("", country).ok, false);
  assert.equal(parseWishlistWhatsApp("12345", country).ok, false);
});

test("duplicate identity blocks pending and notified, not done", () => {
  const pending = {
    email: "a@b.co",
    whatsapp: "923001234567",
    status: "pending" as const,
  };
  assert.equal(blocksWishlistDuplicate([pending], "a@b.co", "923009999999"), true);
  assert.equal(blocksWishlistDuplicate([pending], "other@b.co", "923001234567"), true);
  assert.equal(
    blocksWishlistDuplicate([{ ...pending, status: "notified" }], "a@b.co", "1"),
    true,
  );
  assert.equal(
    blocksWishlistDuplicate([{ ...pending, status: "done" }], "a@b.co", "923001234567"),
    false,
  );
  assert.equal(
    blocksWishlistDuplicate([pending], "other@b.co", "923009999999"),
    false,
  );
  assert.equal(ALREADY_ON_LIST.includes("already on the list"), true);
});

test("search text escapes regex metacharacters", () => {
  assert.equal(escapeRegex("a+b.c"), "a\\+b\\.c");
  assert.equal(escapeRegex("a|b"), "a\\|b");
});

test("hourly cap trips at 5 inserts", () => {
  assert.equal(wishlistRateLimited(4), false);
  assert.equal(wishlistRateLimited(5), true);
});

test("WhatsApp text names the customer and product and targets their number", () => {
  const text = wishlistWhatsAppText({
    customerName: "Aisha Khan",
    productName: "Netflix Premium",
    productLink: "https://theap.store/product/netflix-premium",
  });
  assert.equal(
    text,
    "Hello Aisha Khan! Good news! The product Netflix Premium you added to our wishlist is now available at The AP Store. You can check it here: https://theap.store/product/netflix-premium. Thank you for your interest!",
  );

  const href = whatsappHref("923001112233", text);
  assert.equal(href.startsWith("https://wa.me/923001112233?text="), true);
  assert.equal(href.includes(encodeURIComponent("Netflix Premium")), true);
  assert.equal(href.includes(site.whatsapp), false);
});
