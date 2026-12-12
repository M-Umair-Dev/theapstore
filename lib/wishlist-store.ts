/**
 * Mongo access for wishlist requests. Separate from the product document and
 * from lib/repo.ts so a notify-me signup never rewrites the catalog.
 */
import { getDb } from "./mongodb.ts";
import {
  ALREADY_ON_LIST,
  blocksWishlistDuplicate,
  escapeRegex,
  RATE_LIMIT_MESSAGE,
  WISHLIST_HOUR_MS,
  wishlistRateLimited,
  type WishlistStatus,
} from "./wishlist.ts";

export const WISHLIST_PAGE_SIZE = 20;

export type WishlistRequest = {
  id: string;
  productSlug: string;
  productTitle: string;
  name: string;
  email: string;
  whatsapp: string;
  status: WishlistStatus;
  emailNotifiedAt: Date | null;
  whatsappOpenedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type WishlistSummary = {
  total: number;
  pending: number;
  notified: number;
  done: number;
};

export type WishlistListQuery = {
  q?: string;
  status?: WishlistStatus | "all";
  product?: string;
  /** Slugs whose live title matches `q`, so a renamed product is still findable. */
  titleSlugs?: string[];
  page?: number;
};

const requests = () => getDb().collection<WishlistRequest>("wishlist_requests");

let indexesReady: Promise<void> | null = null;

/** Created once per process, on first query. Same style as lib/repo.ts. */
function ensureIndexes() {
  indexesReady ??= Promise.all([
    requests().createIndex({ id: 1 }, { unique: true }),
    requests().createIndex({ productSlug: 1, status: 1 }),
    requests().createIndex({ email: 1, createdAt: -1 }),
    requests().createIndex({ status: 1, createdAt: -1 }),
    requests().createIndex({ whatsapp: 1, productSlug: 1 }),
  ]).then(() => undefined);
  return indexesReady;
}

function withoutId(doc: WishlistRequest & { _id?: unknown }): WishlistRequest {
  const { _id: _ignored, ...row } = doc;
  return row;
}

function searchClauses(q: string, titleSlugs: string[]) {
  const escaped = escapeRegex(q);
  const clauses: Record<string, unknown>[] = [
    { name: { $regex: escaped, $options: "i" } },
    { email: { $regex: escaped, $options: "i" } },
    { productTitle: { $regex: escaped, $options: "i" } },
  ];
  const digits = q.replace(/\D/g, "");
  if (digits) clauses.push({ whatsapp: { $regex: escapeRegex(digits) } });
  if (titleSlugs.length > 0) clauses.push({ productSlug: { $in: titleSlugs } });
  return clauses;
}

function buildFilter(query: WishlistListQuery, includeStatus: boolean) {
  const and: Record<string, unknown>[] = [];
  const product = query.product?.trim();
  if (product) and.push({ productSlug: product });
  if (includeStatus && query.status && query.status !== "all") {
    and.push({ status: query.status });
  }
  const q = query.q?.trim();
  if (q) and.push({ $or: searchClauses(q, query.titleSlugs ?? []) });
  if (and.length === 0) return {};
  if (and.length === 1) return and[0];
  return { $and: and };
}

export async function createWishlistRequest(input: {
  productSlug: string;
  productTitle: string;
  name: string;
  email: string;
  whatsapp: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  await ensureIndexes();

  const hits = await requests()
    .find({
      productSlug: input.productSlug,
      status: { $in: ["pending", "notified"] },
      $or: [{ email: input.email }, { whatsapp: input.whatsapp }],
    })
    .toArray();

  if (
    blocksWishlistDuplicate(
      hits.map((hit) => ({
        email: hit.email,
        whatsapp: hit.whatsapp,
        status: hit.status,
      })),
      input.email,
      input.whatsapp,
    )
  ) {
    return { ok: false, error: ALREADY_ON_LIST };
  }

  const recent = await requests().countDocuments({
    email: input.email,
    createdAt: { $gte: new Date(Date.now() - WISHLIST_HOUR_MS) },
  });
  if (wishlistRateLimited(recent)) {
    return { ok: false, error: RATE_LIMIT_MESSAGE };
  }

  const now = new Date();
  const doc: WishlistRequest = {
    id: crypto.randomUUID(),
    productSlug: input.productSlug,
    productTitle: input.productTitle,
    name: input.name,
    email: input.email,
    whatsapp: input.whatsapp,
    status: "pending",
    emailNotifiedAt: null,
    whatsappOpenedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await requests().insertOne(doc);
  } catch {
    return {
      ok: false,
      error: "Could not save your wishlist request. Please try again.",
    };
  }

  return { ok: true, id: doc.id };
}

export async function getWishlistRequest(id: string): Promise<WishlistRequest | null> {
  await ensureIndexes();
  const doc = await requests().findOne({ id });
  return doc ? withoutId(doc) : null;
}

export async function listWishlist(query: WishlistListQuery): Promise<{
  rows: WishlistRequest[];
  total: number;
  page: number;
  pageSize: number;
  summary: WishlistSummary;
}> {
  await ensureIndexes();
  const pageSize = WISHLIST_PAGE_SIZE;
  const page =
    query.page !== undefined && Number.isFinite(query.page) && query.page > 0
      ? Math.floor(query.page)
      : 1;

  const listFilter = buildFilter(query, true);
  const summaryFilter = buildFilter(query, false);

  const [docs, total, grouped] = await Promise.all([
    requests()
      .find(listFilter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .toArray(),
    requests().countDocuments(listFilter),
    requests()
      .aggregate<{ _id: WishlistStatus; n: number }>([
        { $match: summaryFilter },
        { $group: { _id: "$status", n: { $sum: 1 } } },
      ])
      .toArray(),
  ]);

  const summary: WishlistSummary = { total: 0, pending: 0, notified: 0, done: 0 };
  for (const row of grouped) {
    if (row._id === "pending" || row._id === "notified" || row._id === "done") {
      summary[row._id] = row.n;
      summary.total += row.n;
    }
  }

  return {
    rows: docs.map((doc) => withoutId(doc)),
    total,
    page,
    pageSize,
    summary,
  };
}

export async function countPendingWishlist(): Promise<number> {
  await ensureIndexes();
  return requests().countDocuments({ status: "pending" });
}

export async function countPendingForProduct(productSlug: string): Promise<number> {
  await ensureIndexes();
  return requests().countDocuments({ productSlug, status: "pending" });
}

/** One aggregation for the products table. Missing slugs have no pending rows. */
export async function pendingWishlistCounts(): Promise<Record<string, number>> {
  await ensureIndexes();
  const rows = await requests()
    .aggregate<{ _id: string; n: number }>([
      { $match: { status: "pending" } },
      { $group: { _id: "$productSlug", n: { $sum: 1 } } },
    ])
    .toArray();

  const counts: Record<string, number> = {};
  for (const row of rows) {
    if (row.n > 0) counts[row._id] = row.n;
  }
  return counts;
}

export async function setWishlistStatus(
  id: string,
  status: WishlistStatus,
): Promise<boolean> {
  await ensureIndexes();
  const res = await requests().updateOne(
    { id },
    { $set: { status, updatedAt: new Date() } },
  );
  return res.matchedCount === 1;
}

/** Call only after sendMail succeeds. Pending becomes notified; other statuses stay. */
export async function markWishlistEmailNotified(id: string): Promise<boolean> {
  await ensureIndexes();
  const current = await requests().findOne({ id });
  if (!current) return false;
  const now = new Date();
  const res = await requests().updateOne(
    { id },
    {
      $set: {
        emailNotifiedAt: now,
        status: current.status === "pending" ? "notified" : current.status,
        updatedAt: now,
      },
    },
  );
  return res.matchedCount === 1;
}

/** Records that the admin opened the chat. It does not mean the message was sent. */
export async function markWishlistWhatsAppOpened(id: string): Promise<boolean> {
  await ensureIndexes();
  const current = await requests().findOne({ id });
  if (!current) return false;
  const now = new Date();
  const res = await requests().updateOne(
    { id },
    {
      $set: {
        whatsappOpenedAt: now,
        status: current.status === "pending" ? "notified" : current.status,
        updatedAt: now,
      },
    },
  );
  return res.matchedCount === 1;
}

export async function deleteWishlistRequest(id: string): Promise<boolean> {
  await ensureIndexes();
  const res = await requests().deleteOne({ id });
  return res.deletedCount === 1;
}
