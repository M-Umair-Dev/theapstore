"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/auth";
import { sendMail } from "@/lib/email";
import { requestOrigin } from "@/lib/request-origin";
import { getProductBySlug } from "@/lib/repo";
import { site } from "@/lib/site";
import {
  isWishlistStatus,
  productPublicUrl,
  wishlistEmailHtml,
  wishlistEmailSubject,
} from "@/lib/wishlist";
import {
  deleteWishlistRequest,
  getWishlistRequest,
  markWishlistEmailNotified,
  markWishlistWhatsAppOpened,
  setWishlistStatus,
} from "@/lib/wishlist-store";

/** Same check as deleteProductAction: the layout guard does not cover actions. */
const guard = async () => (await currentAdmin()) !== null;

function safeBack(fd: FormData) {
  const raw = String(fd.get("back") ?? "");
  const path = raw.split("?")[0];
  if (path !== "/admin/wishlist") return "/admin/wishlist?status=pending";
  return raw;
}

function redirectBack(path: string, key: string, value: string): never {
  const [pathname, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  for (const name of ["error", "sent", "whatsapp", "deleted", "updated"]) {
    params.delete(name);
  }
  params.set(key, value.replace(/[\r\n]+/g, " ").slice(0, 400));
  const search = params.toString();
  redirect(search ? `${pathname}?${search}` : pathname);
}

function refresh() {
  revalidatePath("/admin/wishlist");
  revalidatePath("/admin/products");
  revalidatePath("/admin");
}

export async function setWishlistStatusAction(fd: FormData) {
  if (!(await guard())) redirect("/login?next=/admin/wishlist");

  const path = safeBack(fd);
  const id = String(fd.get("id") ?? "").trim();
  const status = String(fd.get("status") ?? "");
  if (!id || !isWishlistStatus(status)) {
    redirectBack(path, "error", "That status could not be saved.");
  }

  let ok = false;
  try {
    ok = await setWishlistStatus(id, status);
  } catch {
    ok = false;
  }

  refresh();
  redirectBack(
    path,
    ok ? "updated" : "error",
    ok ? id : "That wishlist request could not be updated.",
  );
}

export async function deleteWishlistAction(fd: FormData) {
  if (!(await guard())) redirect("/login?next=/admin/wishlist");

  const path = safeBack(fd);
  const id = String(fd.get("id") ?? "").trim();
  let removed = false;
  try {
    removed = id ? await deleteWishlistRequest(id) : false;
  } catch {
    removed = false;
  }

  refresh();
  redirectBack(
    path,
    removed ? "deleted" : "error",
    removed ? "1" : "That wishlist request could not be deleted.",
  );
}

export async function notifyWishlistEmailAction(fd: FormData) {
  if (!(await guard())) redirect("/login?next=/admin/wishlist");

  const path = safeBack(fd);
  const id = String(fd.get("id") ?? "").trim();
  const row = id ? await getWishlistRequest(id) : null;
  if (!row) redirectBack(path, "error", "That wishlist request no longer exists.");

  const origin = await requestOrigin();
  if (!origin) {
    redirectBack(path, "error", "Could not build the product link from this request.");
  }

  const product = await getProductBySlug(row.productSlug);
  const productName = product?.title ?? row.productTitle;
  const productLink = productPublicUrl(origin, row.productSlug);

  const result = await sendMail({
    to: row.email,
    replyTo: site.email,
    subject: wishlistEmailSubject(productName),
    html: wishlistEmailHtml({
      customerName: row.name,
      productName,
      productLink,
    }),
  });

  if (!result.ok) redirectBack(path, "error", result.error);

  let marked = false;
  try {
    marked = await markWishlistEmailNotified(row.id);
  } catch {
    marked = false;
  }

  refresh();
  redirectBack(
    path,
    marked ? "sent" : "error",
    marked
      ? row.name
      : "The email was accepted, but the request could not be updated. It was not marked notified.",
  );
}

export async function markWishlistWhatsAppAction(fd: FormData) {
  if (!(await guard())) redirect("/login?next=/admin/wishlist");

  const path = safeBack(fd);
  const id = String(fd.get("id") ?? "").trim();
  const row = id ? await getWishlistRequest(id) : null;
  if (!row) redirectBack(path, "error", "That wishlist request no longer exists.");

  let marked = false;
  try {
    marked = await markWishlistWhatsAppOpened(row.id);
  } catch {
    marked = false;
  }

  refresh();
  redirectBack(
    path,
    marked ? "whatsapp" : "error",
    marked ? row.name : "The WhatsApp open could not be recorded.",
  );
}
