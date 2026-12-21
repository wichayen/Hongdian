// Shows a tinycalc block's results in place of its code. The note's text is never changed.

import { runBlock } from "./evaluate";

export function renderBlock(source: string, el: HTMLElement) {
  const rows = runBlock(source);
  const box = el.createDiv({ cls: "tinycalc" });
  if (!rows.length) {
    box.createDiv({ cls: "tinycalc-empty", text: "Nothing to calculate" });
    return;
  }
  // A name column only when the block assigns variables; otherwise just the results.
  const named = rows.some((r) => r.name);
  box.toggleClass("tinycalc-named", named);
  for (const r of rows) {
    if (r.error !== undefined) {
      box.createDiv({ cls: "tinycalc-error", text: `Line ${r.line}: ${r.error}` });
      continue;
    }
    if (named) box.createDiv({ cls: "tinycalc-name", text: r.name ?? "" });
    box.createDiv({ cls: r.numeric ? "tinycalc-value tinycalc-num" : "tinycalc-value", text: r.value });
  }
}
