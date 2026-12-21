// Shows a tinycalc block's tables and results in place of its code. The note's text is never
// changed.

import { type App, type Component, MarkdownRenderer } from "obsidian";
import { type Row, calcBlock } from "./block";

export function renderBlock(source: string, el: HTMLElement, app: App, sourcePath: string, component: Component) {
  const box = el.createDiv({ cls: "tinycalc" });
  const parts = calcBlock(source);
  if (!parts.length) {
    box.createDiv({ cls: "tinycalc-rows tinycalc-empty", text: "Nothing to calculate" });
    return;
  }
  for (const part of parts) {
    if (part.kind === "table") {
      // Obsidian's own renderer, so the table looks like any other table in the note.
      void MarkdownRenderer.render(app, part.markdown, box.createDiv({ cls: "tinycalc-table" }), sourcePath, component);
    } else {
      rows(part.rows, box.createDiv({ cls: "tinycalc-rows" }));
    }
  }
}

function rows(list: Row[], box: HTMLElement) {
  // A name column only when these lines assign variables; otherwise just the results.
  const named = list.some((r) => r.name);
  box.toggleClass("tinycalc-named", named);
  for (const r of list) {
    if (r.error !== undefined) {
      box.createDiv({ cls: "tinycalc-error", text: `Line ${r.line}: ${r.error}` });
      continue;
    }
    if (named) box.createDiv({ cls: "tinycalc-name", text: r.name ?? "" });
    box.createDiv({ cls: r.numeric ? "tinycalc-value tinycalc-num" : "tinycalc-value", text: r.value });
  }
}
