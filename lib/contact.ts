/** Subjects the Contact form offers. The server action accepts only these. */
export const contactSubjects = [
  "Question Before Ordering",
  "Warranty or Replacement Claim",
  "Order Status",
  "Something Else",
] as const;

export type ContactSubject = (typeof contactSubjects)[number];

export function isContactSubject(value: string): value is ContactSubject {
  return (contactSubjects as readonly string[]).includes(value);
}
