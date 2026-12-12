"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import WishlistNotify from "@/components/WishlistNotify";
import { useCart } from "@/lib/cart";
import {
  activeChoices,
  activePlans,
  countsOf,
  defaultSelection,
  describeSelection,
  hasOptions,
  isComplete,
  isHidden,
  lineFor,
  priceFor,
  priceForChoice,
  pricedGroups,
  requiredQuantity,
  totalCount,
  visibleGroups,
} from "@/lib/options";
import {
  formatPrice,
  getCategoryName,
  type Product,
  type Selection,
} from "@/lib/products";
import { cartMessage, waLink } from "@/lib/whatsapp";

export default function ProductDetail({
  product,
  isAdmin = false,
  children,
}: {
  product: Product;
  isAdmin?: boolean;
  children?: React.ReactNode;
}) {
  const { add } = useCart();
  const router = useRouter();
  const advanced = hasOptions(product);

  const [planId, setPlanId] = useState(product.plans[0]?.id ?? "");
  const [selection, setSelection] = useState<Selection>(() => {
    if (!advanced) return {};
    const seed = defaultSelection(product);
    // Device counts start empty so the customer allocates them deliberately
    // instead of inheriting whatever the cheapest combination happened to be.
    for (const g of product.optionGroups ?? []) {
      if (g.quantityFrom) seed[g.id] = [];
    }
    return seed;
  });
  const [added, setAdded] = useState(false);

  /* ---- simple products ---- */
  // Only the plans the admin left switched on, so a disabled duration never
  // appears and its price stays in the product for later.
  const plans = activePlans(product);
  const plan = plans.find((p) => p.id === planId) ?? plans[0];
  // Every duration switched off: nothing left to sell, so the buy buttons go
  // away rather than the page crashing on a missing plan.
  const nothingToSell = !advanced && !plan;

  const soldOut = Boolean(product.comingSoon) || nothingToSell;

  /* ---- option products ---- */
  const complete = !advanced || isComplete(product, selection);
  const split = advanced ? describeSelection(product, selection) : null;
  const shown = advanced ? visibleGroups(product, selection) : [];

  // Prices ride on the last priced group only — the screen step. Earlier steps
  // (duration) stay text-only, and the figure below the buttons carries it.
  const priceGroupId = pricedGroups(product).at(-1)?.id;

  const line = advanced
    ? lineFor(product, selection)
    : {
        slug: product.slug,
        planId: plan?.id ?? "",
        title: product.title,
        planName: plan?.name ?? "",
        meta: plan ? plan.meta.join(" • ") : "",
        price: plan?.price ?? 0,
        ...(product.cartHeroThumbnailContentType ? { hasThumbnail: true } : {}),
      };

  const price = advanced ? priceFor(product, selection) : (plan?.price ?? 0);
  const whatsapp = waLink(cartMessage([{ ...line, qty: 1 }], price));

  /** Picks one value, then drops any group its hideWhen rule just hid. A new
   *  screen package also resets the device allocation, because the number of
   *  devices it needs has changed under the customer. */
  function pick(groupId: string, choiceId: string) {
    setAdded(false);
    setSelection((prev) => {
      const next: Selection = { ...prev, [groupId]: [choiceId] };
      for (const g of product.optionGroups ?? []) {
        if (isHidden(product, next, g) || g.quantityFrom?.groupId === groupId) {
          next[g.id] = [];
        }
      }
      return next;
    });
  }

  /** Ticks or unticks a choice in a plain multi-select group. */
  function toggle(groupId: string, choiceId: string) {
    setAdded(false);
    setSelection((prev) => {
      const current = prev[groupId] ?? [];
      return {
        ...prev,
        [groupId]: current.includes(choiceId)
          ? current.filter((id) => id !== choiceId)
          : [...current, choiceId],
      };
    });
  }

  /** Adds or removes one device allocation. Refuses to go past the screen
   *  count, so an invalid total is unreachable rather than merely rejected. */
  function bump(group: (typeof shown)[number], choiceId: string, delta: number) {
    setAdded(false);
    setSelection((prev) => {
      const current = prev[group.id] ?? [];
      const need = requiredQuantity(product, prev, group) ?? 0;

      if (delta > 0 && totalCount(countsOf(group, current)) >= need) return prev;
      if (delta < 0 && !current.includes(choiceId)) return prev;

      // Removing drops the last copy, so the order of the rest is preserved.
      const at = current.lastIndexOf(choiceId);
      const next =
        delta > 0
          ? [...current, choiceId]
          : [...current.slice(0, at), ...current.slice(at + 1)];

      return { ...prev, [group.id]: next };
    });
  }

  /** The first section the customer still has to answer. */
  const pending = shown.find((g) => {
    const picked = (selection[g.id] ?? []).filter(Boolean);
    if (g.quantityFrom) {
      return (
        totalCount(countsOf(g, picked)) !==
        (requiredQuantity(product, selection, g) ?? 0)
      );
    }
    return g.kind === "multi" ? picked.length < 1 : picked.length !== 1;
  });

  const pendingNote = pending?.quantityFrom
    ? `Please select devices for all ${requiredQuantity(product, selection, pending) ?? 0} screen${
        (requiredQuantity(product, selection, pending) ?? 0) === 1 ? "" : "s"
      }.`
    : pending
      ? `Choose an option in ${pending.label}.`
      : "";

  return (
    <div className="container pd-layout">
      <div>
        <div
          className="pd-media"
          aria-hidden={product.imageContentType ? undefined : true}
        >
          {product.imageContentType ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/image/${product.slug}`} alt={product.title} />
          ) : (
            product.title.charAt(0)
          )}
        </div>

        <div className="pd-head">
          <span className="badge badge-primary">
            {getCategoryName(product.category)}
          </span>
          <span className="badge badge-outline">{product.warranty}</span>
          {isAdmin && (
            <Link
              href={`/admin/products/${product.slug}`}
              className="btn btn-dark btn-sm"
              style={{ marginLeft: "auto" }}
            >
              Edit Product
            </Link>
          )}
        </div>

        <h1 className="pd-title">{product.title}</h1>
        <p className="pd-summary">{product.summary}</p>

        <div className="pd-price-row">
          <span className="pd-price">
            {complete ? formatPrice(price) : "Choose your options"}
          </span>
          <span className="in-stock">
            {soldOut ? "Coming Soon" : "In Stock"}
          </span>
        </div>

        {advanced ? (
          <div id="plans">
            {shown.map((g) => (
              <section key={g.id}>
                <h2 className="block-title">{g.label}</h2>

                {g.kind === "multi" ? (
                  g.quantityFrom ? (
                    (() => {
                      const need = requiredQuantity(product, selection, g) ?? 0;
                      const counts = countsOf(g, selection[g.id] ?? []);
                      const held = totalCount(counts);

                      return (
                        <div className="qty-list">
                          {activeChoices(g).map((c) => (
                            <div className="qty-row" key={c.id}>
                              <span className="qty-label">{c.label}</span>
                              <div className="qty-control">
                                <button
                                  type="button"
                                  className="qty-btn"
                                  onClick={() => bump(g, c.id, -1)}
                                  disabled={(counts[c.id] ?? 0) === 0}
                                  aria-label={`One fewer ${c.label}`}
                                >
                                  −
                                </button>
                                <span className="qty-value">
                                  {counts[c.id] ?? 0}
                                </span>
                                <button
                                  type="button"
                                  className="qty-btn"
                                  onClick={() => bump(g, c.id, 1)}
                                  disabled={held >= need}
                                  aria-label={`One more ${c.label}`}
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          ))}

                          <p
                            className={`qty-status${held === need ? " is-done" : ""}`}
                            aria-live="polite"
                          >
                            Selected screens: {held} / {need}
                          </p>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="check-list">
                      {activeChoices(g).map((c) => (
                        <label className="check" key={c.id}>
                          <input
                            type="checkbox"
                            checked={(selection[g.id] ?? []).includes(c.id)}
                            onChange={() => toggle(g.id, c.id)}
                          />
                          <span>
                            {c.label}
                            {c.note && (
                              <span className="plan-meta">{c.note}</span>
                            )}
                          </span>
                        </label>
                      ))}
                    </div>
                  )
                ) : (
                  <div
                    className="plan-list plan-list-compact"
                    role="radiogroup"
                    aria-label={g.label}
                  >
                    {activeChoices(g).map((c) => {
                      const selected = selection[g.id]?.[0] === c.id;
                      // A priced group shows the admin's figure for this choice
                      // once the other priced groups are answered. Duration is
                      // usually the driver, so the screen prices move with it.
                      const priceTag =
                        g.id === priceGroupId &&
                        pricedGroups(product).every(
                          (x) => x.id === g.id || Boolean(selection[x.id]?.[0]),
                        )
                          ? priceForChoice(product, selection, g.id, c.id)
                          : undefined;

                      return (
                        <button
                          type="button"
                          key={c.id}
                          role="radio"
                          aria-checked={selected}
                          className={`plan${selected ? " is-selected" : ""}`}
                          onClick={() => pick(g.id, c.id)}
                        >
                          <span className="plan-radio" aria-hidden="true" />
                          <span className="plan-text">
                            <span className="plan-name">{c.label}</span>
                            {c.note && (
                              <span className="plan-meta">{c.note}</span>
                            )}
                          </span>
                          {priceTag !== undefined && (
                            <span className="plan-price">
                              {formatPrice(priceTag)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            ))}
          </div>
        ) : (
          <>
            <h2 className="block-title" id="plans">
              Choose a Plan
            </h2>
            <div
              className="plan-list"
              role="radiogroup"
              aria-label="Choose a Plan"
            >
              {plans.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  role="radio"
                  aria-checked={p.id === planId}
                  className={`plan${p.id === planId ? " is-selected" : ""}`}
                  onClick={() => {
                    setPlanId(p.id);
                    setAdded(false);
                  }}
                >
                  <span className="plan-radio" aria-hidden="true" />
                  <span className="plan-text">
                    <span className="plan-name">
                      {p.name}
                      {p.badge && (
                        <span className="badge badge-primary">{p.badge}</span>
                      )}
                    </span>
                    <span className="plan-meta">{p.meta.join(" • ")}</span>
                    {p.note && <span className="plan-note">{p.note}</span>}
                  </span>
                  <span className="plan-price">{formatPrice(p.price)}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {children}
      </div>

      <aside className="summary-card">
        <div className="summary-row">
          <span>Product</span>
          <strong>{product.title}</strong>
        </div>

        {advanced && split ? (
          <>
            <div className="summary-row">
              <span>Plan</span>
              <strong>{split.planName || "—"}</strong>
            </div>
            {split.meta && (
              <div className="summary-row">
                <span>Devices</span>
                <span>{split.meta}</span>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="summary-row">
              <span>Plan</span>
              <strong>{plan?.name ?? "—"}</strong>
            </div>
            <div className="summary-row">
              <span>Includes</span>
              <span>{plan?.meta.join(" • ") ?? "—"}</span>
            </div>
          </>
        )}

        <div className="summary-row">
          <span>Warranty</span>
          <span>{product.warranty}</span>
        </div>

        <div className="summary-total">
          <span>Total</span>
          <strong>{complete ? formatPrice(price) : "—"}</strong>
        </div>

        <div className="summary-actions">
          {product.comingSoon && (
            <WishlistNotify
              slug={product.slug}
              title={product.title}
              hasThumbnail={Boolean(product.cartHeroThumbnailContentType)}
              hasImage={Boolean(product.imageContentType)}
            />
          )}
          {whatsapp && !soldOut && complete && (
            <a
              className="btn btn-whatsapp btn-block"
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon />
              Buy on WhatsApp
            </a>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-block"
            disabled={soldOut || !complete}
            onClick={() => {
              add(line);
              setAdded(true);
            }}
          >
            {added ? "Added to Cart" : "Add to Cart"}
          </button>
          <button
            type="button"
            className="btn btn-dark btn-block"
            disabled={soldOut || !complete}
            onClick={() => {
              add(line);
              router.push("/order");
            }}
          >
            Order on Site
          </button>

          {/* Navigating away leaves the cart alone — it lives in CartProvider,
              so the lines, quantities and chosen variations are still there. */}
          <Link href="/shop" className="btn btn-ghost btn-block">
            Continue Shopping
          </Link>
        </div>

        <p className={`helper-text${pending ? " is-warning" : ""}`} role={pending ? "status" : undefined}>
          {pending
            ? pendingNote
            : "Add several products to your cart and complete them in one order, or place this one on its own. Upload your payment proof, and we deliver once it is verified."}
        </p>
      </aside>
    </div>
  );
}
