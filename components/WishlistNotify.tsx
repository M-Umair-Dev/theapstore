"use client";

import { useActionState, useRef, useState, type FormEvent } from "react";
import { useFormStatus } from "react-dom";
import { submitWishlist } from "@/app/wishlist/actions";
import { parseWishlistFields } from "@/lib/wishlist";
import { site } from "@/lib/site";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={pending}>
      {pending ? "Sending…" : "Notify Me When Available"}
    </button>
  );
}

export default function WishlistNotify({
  slug,
  title,
  hasThumbnail,
  hasImage,
  label = "Notify Me When Available",
  buttonClassName = "btn btn-primary btn-block",
}: {
  slug: string;
  title: string;
  hasThumbnail: boolean;
  hasImage: boolean;
  label?: string;
  buttonClassName?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [state, formAction] = useActionState(submitWishlist, {});
  const safeSlug = slug.replace(/[^A-Za-z0-9_-]/g, "");
  const titleId = `wishlist-dialog-title-${safeSlug}`;
  const nameId = `wishlist-name-${safeSlug}`;
  const emailId = `wishlist-email-${safeSlug}`;
  const whatsappId = `wishlist-whatsapp-${safeSlug}`;

  const src = hasThumbnail
    ? `/api/thumbnail/${slug}`
    : hasImage
      ? `/api/image/${slug}`
      : null;

  function open() {
    setLocalError(null);
    dialog.current?.showModal();
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const fd = new FormData(event.currentTarget);
    const parsed = parseWishlistFields(
      {
        name: String(fd.get("name") ?? ""),
        email: String(fd.get("email") ?? ""),
        whatsapp: String(fd.get("whatsapp") ?? ""),
      },
      site.whatsappCountryCode,
    );
    if (!parsed.ok) {
      event.preventDefault();
      setLocalError(parsed.error);
      return;
    }
    setLocalError(null);
  }

  const error = localError ?? state.error;

  return (
    <>
      <button type="button" className={buttonClassName} onClick={open}>
        {label}
      </button>

      <dialog
        ref={dialog}
        className="wishlist-dialog"
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="wishlist-dialog-head">
          <div className="wishlist-thumb" aria-hidden={src ? undefined : true}>
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt="" />
            ) : (
              title.charAt(0)
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div id={titleId} className="wishlist-dialog-title">
              Notify Me When Available
            </div>
            <p className="pd-summary" style={{ marginTop: 4 }}>
              {title}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>

        {state.ok ? (
          <p className="form-success" role="status">
            {state.ok}
          </p>
        ) : (
          <form action={formAction} onSubmit={onSubmit}>
            <input type="hidden" name="productSlug" value={slug} />
            <div className="form-grid">
              <div className="field field-full">
                <label className="label" htmlFor={nameId}>
                  Full name
                </label>
                <input
                  id={nameId}
                  name="name"
                  className="input"
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                />
              </div>
              <div className="field field-full">
                <label className="label" htmlFor={emailId}>
                  Email
                </label>
                <input
                  id={emailId}
                  name="email"
                  type="email"
                  className="input"
                  required
                  maxLength={254}
                  autoComplete="email"
                />
              </div>
              <div className="field field-full">
                <label className="label" htmlFor={whatsappId}>
                  WhatsApp number
                </label>
                <input
                  id={whatsappId}
                  name="whatsapp"
                  type="tel"
                  className="input"
                  required
                  autoComplete="tel"
                  inputMode="tel"
                />
                <p className="hint">Use a local 03… number or include the country code.</p>
              </div>
            </div>

            {error && (
              <p className="form-error" role="alert" style={{ marginTop: "var(--space-4)" }}>
                {error}
              </p>
            )}

            <div style={{ marginTop: "var(--space-5)" }}>
              <SubmitButton />
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
