"use server";

import { isContactSubject } from "@/lib/contact";
import { sendMail } from "@/lib/email";
import { site } from "@/lib/site";

export type ContactResult = { ok: true } | { ok: false; error: string };

const MAX_NAME = 80;
const MAX_MESSAGE = 4000;

const esc = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function field(fd: FormData, key: string) {
  return String(fd.get(key) ?? "").trim();
}

export async function sendContactMessage(fd: FormData): Promise<ContactResult> {
  const name = field(fd, "name");
  const email = field(fd, "email").toLowerCase();
  const subject = field(fd, "subject");
  const message = field(fd, "message");

  if (!name || name.length > MAX_NAME) {
    return { ok: false, error: "Enter your name (80 characters or fewer)." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (!isContactSubject(subject)) {
    return { ok: false, error: "Choose a subject." };
  }
  if (message.length < 10 || message.length > MAX_MESSAGE) {
    return { ok: false, error: "Write a message between 10 and 4000 characters." };
  }

  const result = await sendMail({
    to: site.email,
    replyTo: email,
    subject: `[${site.name}] ${subject}`,
    html: `
      <p><strong>From:</strong> ${esc(name)} &lt;${esc(email)}&gt;</p>
      <p><strong>Subject:</strong> ${esc(subject)}</p>
      <p style="white-space:pre-wrap">${esc(message)}</p>
    `,
  });

  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}
