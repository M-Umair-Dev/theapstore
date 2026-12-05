"use client";

import Link from "next/link";
import { useState } from "react";
import { sendContactMessage } from "@/app/contact/actions";
import { contactSubjects } from "@/lib/contact";
import { site } from "@/lib/site";
import { waEnabled, waLink } from "@/lib/whatsapp";

export default function ContactPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const whatsapp = waLink(`Hello ${site.name}, I have a question about an order.`);

  return (
    <>
      <div className="container" style={{ paddingTop: "var(--space-6)" }}>
        <h1 className="section-title">Contact</h1>
        <p className="section-lead">
          Questions before an order, or a warranty claim after one — both start
          here.
        </p>
      </div>

      <div className="container cart-layout">
        <div>
          {sent ? (
            <div className="empty-state">
              <h2>Message Sent</h2>
              <p>
                Thanks — we have your message and will reply to the address you
                gave us, usually within a few hours during business hours.
              </p>
              <Link href="/shop" className="btn btn-primary">
                Back to the Shop
              </Link>
            </div>
          ) : (
            <form
              id="contact-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (pending) return;
                setPending(true);
                setError(null);
                try {
                  const result = await sendContactMessage(new FormData(e.currentTarget));
                  if (result.ok) setSent(true);
                  else setError(result.error);
                } catch {
                  setError("The message could not be sent. Try again in a moment.");
                } finally {
                  setPending(false);
                }
              }}
            >
              <div className="form-grid">
                <div className="field">
                  <label className="label" htmlFor="c-name">
                    Name
                  </label>
                  <input id="c-name" name="name" className="input" required maxLength={80} />
                </div>
                <div className="field">
                  <label className="label" htmlFor="c-email">
                    Email
                  </label>
                  <input id="c-email" name="email" type="email" className="input" required />
                </div>
                <div className="field field-full">
                  <label className="label" htmlFor="c-subject">
                    Subject
                  </label>
                  <select id="c-subject" name="subject" className="select" required defaultValue="">
                    <option value="">Choose a subject</option>
                    {contactSubjects.map((subject) => (
                      <option key={subject}>{subject}</option>
                    ))}
                  </select>
                </div>
                <div className="field field-full">
                  <label className="label" htmlFor="c-message">
                    Message
                  </label>
                  <textarea id="c-message" name="message" className="textarea" required minLength={10} maxLength={4000} />
                </div>
              </div>

              {error && (
                <p className="form-error" style={{ marginTop: "var(--space-4)" }}>
                  {error}
                </p>
              )}

              <div style={{ marginTop: "var(--space-6)" }}>
                <button type="submit" className="btn btn-primary" disabled={pending}>
                  {pending ? "Sending…" : "Send Message"}
                </button>
              </div>
            </form>
          )}
        </div>

        <aside className="summary-card">
          <h2 style={{ fontSize: 16, marginBottom: "var(--space-3)" }}>
            Reach Us Directly
          </h2>
          <div className="summary-row">
            <span>Email</span>
            <a href={`mailto:${site.email}`} style={{ color: "var(--primary)" }}>
              {site.email}
            </a>
          </div>
          {waEnabled && whatsapp && (
            <div className="summary-row">
              <span>WhatsApp</span>
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "var(--primary)" }}
              >
                {site.whatsappDisplay}
              </a>
            </div>
          )}
          <div className="summary-row">
            <span>Hours</span>
            <span>Mon–Sat, 10:00–22:00</span>
          </div>
          <p className="helper-text">
            For a warranty claim, include your order reference and the email you
            ordered with. It gets resolved faster.
          </p>
        </aside>
      </div>
    </>
  );
}
