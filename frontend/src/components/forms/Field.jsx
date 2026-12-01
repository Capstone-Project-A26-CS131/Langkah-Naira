import React from "react";

export default function Field({ label, children, required = false, as = "label" }) {
  const Wrapper = as === "div" ? "div" : "label";

  return (
    <Wrapper
      className="grid min-w-0 self-start gap-2 text-sm font-semibold text-slate-600"
      role={as === "div" ? "group" : undefined}
    >
      <span>{label}{required && <b className="text-rose-400"> *</b>}</span>
      {children}
    </Wrapper>
  );
}
