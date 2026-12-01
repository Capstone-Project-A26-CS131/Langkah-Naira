import React from "react";

export default function Field({ label, children, required = false, as = "label" }) {
  const Wrapper = as === "div" ? "div" : "label";

  return (
    <Wrapper
      className="grid min-w-0 self-start gap-2 text-sm font-semibold text-slate-600"
      role={as === "div" ? "group" : undefined}
    >
      <span className="flex flex-wrap items-center gap-1.5">
        <span>
          {label}
          {required && <b className="text-rose-500"> *</b>}
        </span>
        {required && (
          <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-600">
            Wajib diisi
          </span>
        )}
      </span>
      {children}
    </Wrapper>
  );
}
