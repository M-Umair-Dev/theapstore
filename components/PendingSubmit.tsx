"use client";

import { useFormStatus } from "react-dom";

/** Submit button that locks and changes its label while the action runs. */
export default function PendingSubmit({
  label,
  pendingLabel,
  className = "btn btn-primary btn-sm",
}: {
  label: string;
  pendingLabel: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? pendingLabel : label}
    </button>
  );
}
