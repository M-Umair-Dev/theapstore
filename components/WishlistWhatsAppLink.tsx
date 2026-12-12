"use client";

export default function WishlistWhatsAppLink({
  href,
  action,
  id,
  back,
  opened,
}: {
  href: string;
  action: (fd: FormData) => void;
  id: string;
  back: string;
  opened: boolean;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      <a
        className="link-btn"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(event) => {
          const tab = window.open(href, "_blank", "noopener,noreferrer");
          if (tab) {
            event.preventDefault();
            tab.opener = null;
          }
          event.currentTarget.closest("form")?.requestSubmit();
        }}
      >
        {opened ? "Reopen WhatsApp" : "Notify via WhatsApp"}
      </a>
    </form>
  );
}
