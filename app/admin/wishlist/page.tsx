import Link from "next/link";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import PendingSubmit from "@/components/PendingSubmit";
import WishlistWhatsAppLink from "@/components/WishlistWhatsAppLink";
import { whatsappHref } from "@/lib/fulfillment";
import { listProducts } from "@/lib/repo";
import { requestOrigin } from "@/lib/request-origin";
import {
  isWishlistStatus,
  productPublicUrl,
  wishlistWhatsAppText,
  type WishlistStatus,
} from "@/lib/wishlist";
import { listWishlist, type WishlistRequest } from "@/lib/wishlist-store";
import {
  deleteWishlistAction,
  markWishlistWhatsAppAction,
  notifyWishlistEmailAction,
  setWishlistStatusAction,
} from "./actions";

export const dynamic = "force-dynamic";

type Params = {
  q?: string;
  status?: string;
  product?: string;
  page?: string;
  updated?: string;
  deleted?: string;
  sent?: string;
  whatsapp?: string;
  error?: string;
};

const formatDateTime = (d: Date) =>
  new Date(d).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

function listHref(
  args: { q: string; status: string; product: string; page?: number },
  extra?: Record<string, string>,
) {
  const params = new URLSearchParams();
  if (args.q) params.set("q", args.q);
  params.set("status", args.status);
  if (args.product) params.set("product", args.product);
  if (args.page && args.page > 1) params.set("page", String(args.page));
  if (extra) {
    for (const [key, value] of Object.entries(extra)) params.set(key, value);
  }
  return `/admin/wishlist?${params.toString()}`;
}

function statusFilter(value: string | undefined): WishlistStatus | "all" {
  if (value === "notified" || value === "done" || value === "all") return value;
  if (value === "pending" || value === undefined) return "pending";
  return isWishlistStatus(value) ? value : "pending";
}

const pillClass = (status: WishlistStatus) =>
  status === "notified" ? "pill pill-primary" : status === "done" ? "pill pill-ok" : "pill";

const statusLabel: Record<WishlistStatus, string> = {
  pending: "Pending",
  notified: "Notified",
  done: "Done",
};

export default async function AdminWishlist({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const status = statusFilter(sp.status);
  const product = sp.product?.trim() ?? "";
  const page = Math.max(1, Number(sp.page) || 1);

  const products = await listProducts();
  const titleSlugs = q
    ? products
        .filter((item) => item.title.toLowerCase().includes(q.toLowerCase()))
        .map((item) => item.slug)
    : [];

  const [listed, origin] = await Promise.all([
    listWishlist({ q, status, product, titleSlugs, page }),
    requestOrigin(),
  ]);

  const bySlug = new Map(products.map((item) => [item.slug, item]));
  const pages = Math.max(1, Math.ceil(listed.total / listed.pageSize));
  const args = { q, status, product, page: listed.page };
  const back = listHref(args);
  const filtered = Boolean(q || product || status !== "pending");

  const tiles = [
    { label: "Total", value: listed.summary.total },
    { label: "Pending", value: listed.summary.pending, accent: true },
    { label: "Notified", value: listed.summary.notified },
    { label: "Completed", value: listed.summary.done },
  ];

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Wishlist Requests</h1>
          <p>
            {listed.total} in this view
            {status === "pending" ? " · pending only" : ""}.
          </p>
        </div>
      </div>

      {sp.sent && (
        <p className="form-success" style={{ marginBottom: "var(--space-5)" }}>
          Availability email for <strong>{sp.sent}</strong> was accepted by the
          mail server. That means it was sent, not that it has landed in the
          inbox.
        </p>
      )}
      {sp.whatsapp && (
        <p className="form-success" style={{ marginBottom: "var(--space-5)" }}>
          WhatsApp chat opened for <strong>{sp.whatsapp}</strong>. Nothing is
          delivered until you press Send in WhatsApp.
        </p>
      )}
      {sp.deleted && (
        <p className="form-success" style={{ marginBottom: "var(--space-5)" }}>
          Wishlist request deleted.
        </p>
      )}
      {sp.updated && (
        <p className="form-success" style={{ marginBottom: "var(--space-5)" }}>
          Status updated.
        </p>
      )}
      {sp.error && (
        <p className="form-error" role="alert" style={{ marginBottom: "var(--space-5)" }}>
          {sp.error}
        </p>
      )}

      <p className="hint" style={{ marginBottom: "var(--space-4)" }}>
        Counts follow the search and product. The status filter applies to the
        table.
      </p>

      <div className="stat-grid">
        {tiles.map((tile) => (
          <div
            className={`stat-tile${tile.accent ? " is-accent" : ""}`}
            key={tile.label}
          >
            <div className="stat-label">{tile.label}</div>
            <div className="stat-value">{tile.value}</div>
          </div>
        ))}
      </div>

      <form className="admin-panel admin-form" method="get">
        <div className="form-row form-row-3">
          <div className="field">
            <label className="label" htmlFor="wishlist-q">
              Search
            </label>
            <input
              id="wishlist-q"
              name="q"
              className="input"
              defaultValue={q}
              placeholder="Name, email, WhatsApp, or product"
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="wishlist-status">
              Status
            </label>
            <select
              id="wishlist-status"
              name="status"
              className="select"
              defaultValue={status}
            >
              <option value="pending">Pending</option>
              <option value="notified">Notified</option>
              <option value="done">Done</option>
              <option value="all">All</option>
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="wishlist-product">
              Product
            </label>
            <select
              id="wishlist-product"
              name="product"
              className="select"
              defaultValue={product}
            >
              <option value="">All products</option>
              {product && !bySlug.has(product) && (
                <option value={product}>{product}</option>
              )}
              {products.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.title}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="form-actions" style={{ marginTop: "var(--space-4)" }}>
          <button type="submit" className="btn btn-primary btn-sm">
            Apply
          </button>
          {filtered && (
            <Link href="/admin/wishlist" className="link-btn">
              Clear Filters
            </Link>
          )}
        </div>
      </form>

      <div className="admin-panel">
        {listed.rows.length === 0 ? (
          <p className="hint">
            {status === "pending" && !q && !product
              ? "No pending wishlist requests."
              : "No wishlist requests match this filter."}
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Customer Name</th>
                  <th>Product Name</th>
                  <th>Email</th>
                  <th>WhatsApp Number</th>
                  <th>Request Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {listed.rows.map((row) => (
                  <WishlistRow
                    key={row.id}
                    row={row}
                    liveTitle={bySlug.get(row.productSlug)?.title}
                    origin={origin}
                    back={back}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <p className="form-actions" style={{ marginTop: "var(--space-5)" }}>
            {listed.page > 1 && (
              <Link href={listHref({ ...args, page: listed.page - 1 })} className="link-btn">
                Previous
              </Link>
            )}
            <span className="hint">
              Page {listed.page} of {pages}
            </span>
            {listed.page < pages && (
              <Link href={listHref({ ...args, page: listed.page + 1 })} className="link-btn">
                Next
              </Link>
            )}
          </p>
        )}
      </div>
    </>
  );
}

function WishlistRow({
  row,
  liveTitle,
  origin,
  back,
}: {
  row: WishlistRequest;
  liveTitle?: string;
  origin: string | null;
  back: string;
}) {
  const productName = liveTitle ?? row.productTitle;
  const link = origin ? productPublicUrl(origin, row.productSlug) : "";
  const whatsapp = link
    ? whatsappHref(
        row.whatsapp,
        wishlistWhatsAppText({
          customerName: row.name,
          productName,
          productLink: link,
        }),
      )
    : "";

  return (
    <tr>
      <td>{row.name}</td>
      <td>
        {row.productTitle}
        {liveTitle && liveTitle !== row.productTitle && (
          <>
            <br />
            <span className="muted">Now: {liveTitle}</span>
          </>
        )}
      </td>
      <td className="muted">{row.email}</td>
      <td className="nowrap">{row.whatsapp}</td>
      <td className="nowrap muted">{formatDateTime(row.createdAt)}</td>
      <td>
        <span className={pillClass(row.status)}>{statusLabel[row.status]}</span>
      </td>
      <td>
        <div
          className="table-actions"
          style={{ flexWrap: "wrap", justifyContent: "flex-start", maxWidth: 240 }}
        >
          <details>
            <summary className="link-btn">View details</summary>
            <div className="hint" style={{ marginTop: 8 }}>
              <div>ID {row.id}</div>
              <div>Snapshot: {row.productTitle}</div>
              <div>
                Product:{" "}
                <Link href={`/product/${row.productSlug}`} target="_blank">
                  /product/{row.productSlug}
                </Link>
              </div>
              <div>
                Email notified:{" "}
                {row.emailNotifiedAt ? formatDateTime(row.emailNotifiedAt) : "Not emailed"}
              </div>
              <div>
                WhatsApp opened:{" "}
                {row.whatsappOpenedAt ? formatDateTime(row.whatsappOpenedAt) : "Not opened"}
              </div>
              <div>Status: {statusLabel[row.status]}</div>
            </div>
          </details>

          <form action={setWishlistStatusAction} className="form-actions">
            <input type="hidden" name="id" value={row.id} />
            <input type="hidden" name="back" value={back} />
            <select
              name="status"
              className="select"
              defaultValue={row.status}
              aria-label={`Status for ${row.name}`}
            >
              <option value="pending">Pending</option>
              <option value="notified">Notified</option>
              <option value="done">Done</option>
            </select>
            <PendingSubmit label="Update Status" pendingLabel="Saving…" />
          </form>

          {row.status !== "done" && (
            <form action={setWishlistStatusAction}>
              <input type="hidden" name="id" value={row.id} />
              <input type="hidden" name="back" value={back} />
              <input type="hidden" name="status" value="done" />
              <PendingSubmit
                label="Mark as Done"
                pendingLabel="Saving…"
                className="btn btn-dark btn-sm"
              />
            </form>
          )}

          <form action={deleteWishlistAction}>
            <input type="hidden" name="id" value={row.id} />
            <input type="hidden" name="back" value={back} />
            <ConfirmSubmit
              label="Delete"
              pendingLabel="Deleting…"
              message={`Delete the wishlist request from ${row.name}? This cannot be undone.`}
            />
          </form>

          <form action={notifyWishlistEmailAction}>
            <input type="hidden" name="id" value={row.id} />
            <input type="hidden" name="back" value={back} />
            <ConfirmSubmit
              label={row.emailNotifiedAt ? "Resend email" : "Notify via Email"}
              pendingLabel="Sending…"
              className="btn btn-primary btn-sm"
              message={
                row.emailNotifiedAt
                  ? `Resend the availability email to ${row.email}?`
                  : `Email ${row.email} that ${productName} is available?`
              }
            />
          </form>

          {whatsapp ? (
            <WishlistWhatsAppLink
              href={whatsapp}
              action={markWishlistWhatsAppAction}
              id={row.id}
              back={back}
              opened={Boolean(row.whatsappOpenedAt)}
            />
          ) : (
            <span className="hint">Product link unavailable.</span>
          )}
          <span className="hint">Opens WhatsApp. You still have to press Send.</span>
        </div>
      </td>
    </tr>
  );
}
