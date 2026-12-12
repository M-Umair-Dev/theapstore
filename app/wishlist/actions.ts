"use server";

import { getProductBySlug } from "@/lib/repo";
import { site } from "@/lib/site";
import {
  NOT_COMING_SOON,
  parseWishlistFields,
  WISHLIST_RECEIVED,
} from "@/lib/wishlist";
import { createWishlistRequest } from "@/lib/wishlist-store";

export type WishlistState = { error?: string; ok?: string };

export async function submitWishlist(
  _prev: WishlistState,
  fd: FormData,
): Promise<WishlistState> {
  const parsed = parseWishlistFields(
    {
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      whatsapp: String(fd.get("whatsapp") ?? ""),
    },
    site.whatsappCountryCode,
  );
  if (!parsed.ok) return { error: parsed.error };

  try {
    const slug = String(fd.get("productSlug") ?? "").trim();
    const product = slug ? await getProductBySlug(slug) : null;
    if (!product) return { error: "That product could not be found." };
    if (!product.comingSoon) return { error: NOT_COMING_SOON };

    const saved = await createWishlistRequest({
      productSlug: product.slug,
      productTitle: product.title,
      name: parsed.value.name,
      email: parsed.value.email,
      whatsapp: parsed.value.whatsapp,
    });
    if (!saved.ok) return { error: saved.error };
    return { ok: WISHLIST_RECEIVED };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "digest" in error &&
      typeof error.digest === "string"
    ) {
      throw error;
    }
    return { error: "Could not save your wishlist request. Please try again." };
  }
}
