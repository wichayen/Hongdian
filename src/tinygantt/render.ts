// Draws a tinygantt block as a timeline in place of its code, with Day / Week / Month / Year buttons
// above it. The note's text is never changed: the scale chosen lasts while Obsidian is open.

import { type Scale, SCALES, fixGanttLabels, ganttSvg, localToday, parseGantt } from "./gantt";

/** The scale chosen with the buttons, by the block's source. */
const chosen = new Map<string, Scale>();

export function renderGantt(source: string, el: HTMLElement) {
  el.empty();
  const box = el.createDiv({ cls: "tinygantt" });
  const g = parseGantt(source);
  if (!g.rows.length) box.createDiv({ cls: "tg-empty", text: "Nothing to draw: add rows as task,start,end,group" });
  else {
    const { svg, scale } = ganttSvg(g, chosen.get(source) ?? null, g.today ?? localToday());
    const tools = box.createDiv({ cls: "tg-tools" });
    for (const s of SCALES) {
      const b = tools.createEl("button", { cls: s === scale ? "tg-scale is-active" : "tg-scale", text: s[0].toUpperCase() + s.slice(1) });
      // Live Preview: a click on the chart must not open the block's code.
      b.addEventListener("mousedown", (e) => e.stopPropagation());
      b.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        chosen.set(source, s);
        renderGantt(source, el);
      });
    }
    // The SVG is built as text (shared with SimpleMarkdownEditor); parsed, not set as HTML.
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    const scroll = box.createDiv({ cls: "tg-scroll" });
    scroll.appendChild(document.importNode(doc.documentElement, true));
    // Scrolling sideways keeps the task names in view.
    scroll.addEventListener("scroll", () => fixGanttLabels(scroll));
  }
  for (const e of g.errors) box.createDiv({ cls: "tg-error", text: e });
}
