import Link from "next/link";
import {
  deleteProductAction,
  duplicateProductAction,
} from "@/app/admin/actions";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import { startingPrice } from "@/lib/options";
import { formatPrice, getCategoryName } from "@/lib/products";
import { listProducts } from "@/lib/repo";
import { pendingWishlistCounts } from "@/lib/wishlist-store";

export const dynamic = "force-dynamic";

export default async function AdminProducts({
  searchParams,
}: {
  searchParams: Promise<{
    saved?: string;
    deleted?: string;
    duplicated?: string;
    error?: string;
    wishlist?: string;
  }>;
}) {
  const { saved, deleted, duplicated, error, wishlist } = await searchParams;
  const waiting = Number(wishlist);
  const waitingNote =
    Number.isInteger(waiting) && waiting > 0
      ? waiting === 1
        ? " 1 pending wishlist request is still waiting to be notified."
        : ` ${waiting} pending wishlist requests are still waiting to be notified.`
      : "";
  const [products, wishlistCounts] = await Promise.all([
    listProducts(),
    pendingWishlistCounts(),
  ]);

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Products</h1>
          <p>{products.length} in the catalog.</p>
        </div>
        <Link href="/admin/products/new" className="btn btn-primary">
          Add Product
        </Link>
      </div>

      {saved && (
        <p className="form-success" style={{ marginBottom: "var(--space-5)" }}>
          Saved <strong>{saved}</strong>.{waitingNote}
        </p>
      )}
      {deleted && (
        <p className="form-success" style={{ marginBottom: "var(--space-5)" }}>
          Product deleted.
        </p>
      )}
      {duplicated && (
        <p className="form-success" style={{ marginBottom: "var(--space-5)" }}>
          Duplicated <strong>{duplicated}</strong>.
        </p>
      )}
      {error && (
        <p
          className="form-error"
          role="alert"
          style={{ marginBottom: "var(--space-5)" }}
        >
          {error}
        </p>
      )}

      <div className="admin-panel">
        {products.length === 0 ? (
          <p className="hint">
            No products yet. Run <code>npm run seed</code> to load the starter
            catalog, or add one here.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Plans</th>
                  <th>From</th>
                  <th>Flags</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.slug}>
                    <td>
                      {product.title}
                      <br />
                      <span className="muted">/{product.slug}</span>
                      {(wishlistCounts[product.slug] ?? 0) > 0 && (
                        <>
                          <br />
                          <Link
                            href={`/admin/wishlist?product=${encodeURIComponent(product.slug)}&status=pending`}
                            className="link-btn"
                          >
                            {wishlistCounts[product.slug]} pending wishlist
                          </Link>
                        </>
                      )}
                    </td>
                    <td className="muted nowrap">
                      {getCategoryName(product.category)}
                    </td>
                    <td>{product.plans.length}</td>
                    <td className="nowrap">
                      {formatPrice(startingPrice(product))}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {product.featured && (
                          <span className="pill pill-primary">Featured</span>
                        )}
                        {product.comingSoon && (
                          <span className="pill pill-off">Coming Soon</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="table-actions">
                        <Link
                          href={`/product/${product.slug}`}
                          target="_blank"
                          className="link-btn"
                        >
                          View
                        </Link>
                        <Link
                          href={`/admin/products/${product.slug}`}
                          className="link-btn"
                        >
                          Edit
                        </Link>
                        <form action={duplicateProductAction}>
                          <input
                            type="hidden"
                            name="slug"
                            value={product.slug}
                          />
                          <ConfirmSubmit
                            label="Duplicate"
                            pendingLabel="Copying…"
                            className="link-btn"
                            message={`Duplicate "${product.title}"?`}
                            icon={<DuplicateIcon />}
                          />
                        </form>
                        <form action={deleteProductAction}>
                          <input
                            type="hidden"
                            name="slug"
                            value={product.slug}
                          />
                          <ConfirmSubmit
                            label="Delete"
                            message={`Delete "${product.title}"? This cannot be undone.`}
                          />
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

function DuplicateIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x="1"
        y="1"
        width="9"
        height="9"
        rx="1.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="6"
        y="6"
        width="9"
        height="9"
        rx="1.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}
