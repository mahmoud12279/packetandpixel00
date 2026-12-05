"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-5 font-semibold text-on-brand hover:bg-brand-strong"
    >
      <Printer size={18} aria-hidden />
      {label}
    </button>
  );
}
