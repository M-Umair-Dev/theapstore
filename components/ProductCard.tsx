import Link from "next/link";
import CardActions from "@/components/CardActions";
import WishlistNotify from "@/components/WishlistNotify";
import { defaultLine, needsChoice, startingPrice } from "@/lib/options";
import { formatPrice, getCategoryName, type Product } from "@/lib/products";

export default function ProductCard({ product }: { product: Product }) {
  const from = startingPrice(product);
  const ranged = (product.prices?.length ?? product.plans.length) > 1;

  // Anything the customer has to choose — an option matrix, or one of several
  // plans — cannot be bought from the card, because the card would be picking
  // for them and adding a price they never saw. They go to the selectors.
  // Single-plan and single-price products keep the direct buttons.
  const chooseHref = needsChoice(product)
    ? `/product/${product.slug}#plans`
    : undefined;

  return (
    <article className="card">
      <Link
        href={`/product/${product.slug}`}
        className="card-open"
        aria-hidden="true"
        tabIndex={-1}
      />
      <div className="card-media">
        {product.imageContentType ? (
          // Served from /api/image so the bytes stay in the database.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/image/${product.slug}`} alt={product.title} />
        ) : (
          <span aria-hidden="true">{product.title.charAt(0)}</span>
        )}
        {product.badges.length > 0 && (
          <div className="card-media-badges">
            {product.badges.map((badge) => (
              <span
                key={badge}
                className={
                  badge === "Popular" ||
                  badge === "Best seller" ||
                  badge === "Best Seller"
                    ? "badge badge-primary"
                    : "badge badge-dark"
                }
              >
                {badge}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="card-body">
        <span className="card-cat">{getCategoryName(product.category)}</span>
        <h3 className="card-title">
          <Link href={`/product/${product.slug}`}>{product.title}</Link>
        </h3>
        <p className="card-tag">{product.tagline}</p>
        <p className="card-price">
          {ranged && <span>From </span>}
          {formatPrice(from)}
        </p>
        <p className="card-warranty">{product.warranty}</p>

        {product.comingSoon ? (
          <div className="card-actions">
            <button type="button" className="btn btn-secondary btn-sm" disabled>
              Coming Soon
            </button>
            <WishlistNotify
              slug={product.slug}
              title={product.title}
              hasThumbnail={Boolean(product.cartHeroThumbnailContentType)}
              hasImage={Boolean(product.imageContentType)}
              label="Add to Wishlist"
              buttonClassName="btn btn-primary btn-sm"
            />
          </div>
        ) : (
          <CardActions
            line={defaultLine(product)}
            chooseHref={chooseHref}
          />
        )}

        <Link href={`/product/${product.slug}`} className="btn btn-ghost btn-sm">
          View Details
        </Link>
      </div>
    </article>
  );
}
