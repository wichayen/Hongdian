// Centered tables, as SimpleMarkdownEditor writes them: a line of its own above the table, or
// above its Cult Wide Tables widths comment (which takes only numbers, so the two stay apart):
//
//   <!-- table-align: center -->
//   <!-- col-widths: 220 980 -->
//
//   | a | b |
//   |---|---|
//
// A blank line may come between each. Reading view and Live Preview center the table; Live
// Preview hides the line unless the cursor is on it.
import { type EditorState, type Range, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import type { Edit } from "./links";
import { scanDoc } from "./renameFilter";

export const ALIGN_LINE = "<!-- table-align: center -->";
const ALIGN = /^\s*<!--\s*table-align:\s*center\s*-->\s*$/i;
const WIDTHS = /^\s*<!--\s*col-widths:\s*[0-9.\s]*?\s*-->\s*$/;
const ROW = /^\s*\|/;
const DELIMITER = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

export const isAlignLine = (line: string) => ALIGN.test(line);

/** The line (0-based) of the `table-align` comment of the table whose header is line `header`,
 *  or -1. */
export function alignLineOf(lines: string[], header: number): number {
  const blank = (k: number) => k >= 0 && lines[k].trim() === "";
  let n = header - 1;
  if (blank(n)) n--;
  if (n >= 0 && WIDTHS.test(lines[n])) {
    n--;
    if (blank(n)) n--;
  }
  return n >= 0 && ALIGN.test(lines[n]) ? n : -1;
}

/** The first line (0-based) of the table whose header is line `header`, with the align and widths
 *  comments above it. */
export function tableTop(lines: string[], header: number): number {
  const align = alignLineOf(lines, header);
  if (align >= 0) return align;
  const n = header > 0 && lines[header - 1].trim() === "" ? header - 2 : header - 1;
  return n >= 0 && WIDTHS.test(lines[n]) ? n : header;
}

/** The header line (0-based) of the table that line `at` is in, or that it is a comment of (the
 *  align or widths line above it); -1 when there is none. */
export function tableAt(lines: string[], at: number): number {
  let n = at;
  // From a comment above the table, down to it.
  while (n < lines.length && (ALIGN.test(lines[n]) || WIDTHS.test(lines[n]) || (n > at && lines[n].trim() === ""))) n++;
  if (n >= lines.length || !ROW.test(lines[n])) return -1;
  while (n > 0 && ROW.test(lines[n - 1])) n--;
  return n + 1 < lines.length && DELIMITER.test(lines[n + 1]) ? n : -1;
}

/** Positions of the lines of a text, for edits. */
const starts = (lines: string[]) => {
  const out: number[] = [];
  let pos = 0;
  for (const l of lines) {
    out.push(pos);
    pos += l.length + 1;
  }
  return out;
};

/** The edit that centers the table whose header is line `header` (or, `on` false, does not):
 *  null when it already is so. */
export function centerEdit(text: string, header: number, on: boolean): Edit | null {
  const lines = text.split("\n");
  const at = starts(lines);
  const old = alignLineOf(lines, header);
  if (on === old >= 0) return null;
  if (old >= 0) {
    // The line, and the blank line written under it when the table has no widths.
    let end = old + 1;
    if (end < header && lines[end].trim() === "") end++;
    return { from: at[old], to: end < lines.length ? at[end] : text.length, insert: "" };
  }
  let n = header - 1;
  if (n >= 0 && lines[n].trim() === "" && n - 1 >= 0 && WIDTHS.test(lines[n - 1])) n--;
  const widths = n >= 0 && WIDTHS.test(lines[n]);
  const line = widths ? n : header;
  const indent = /^\s*/.exec(lines[line])![0];
  return { from: at[line], to: at[line], insert: `${indent}${ALIGN_LINE}\n${widths ? "" : "\n"}` };
}

/** Live Preview: the align lines hidden while the cursor is not on them (`on` false: shown). */
export function hideAlignLines(on: (state: EditorState) => boolean) {
  const build = (state: EditorState): DecorationSet => {
    if (!on(state)) return Decoration.none;
    const doc = state.doc;
    const out: Range<Decoration>[] = [];
    for (let n = 1; n <= doc.lines; n++) {
      const line = doc.line(n);
      if (!ALIGN.test(line.text)) continue;
      if (state.selection.ranges.some((r) => r.from <= line.to && r.to >= line.from)) continue;
      if (scanDoc(doc).skip.some(([a, b]) => line.from >= a && line.from < b)) continue; // code
      out.push(Decoration.replace({ block: true }).range(line.from, line.to));
    }
    return Decoration.set(out);
  };
  // A state field: decorations that hide whole lines may not come from a view plugin.
  return StateField.define<DecorationSet>({
    create: build,
    update: (deco, tr) => (tr.docChanged || tr.selection || on(tr.startState) !== on(tr.state) ? build(tr.state) : deco),
    provide: (f) => EditorView.decorations.from(f),
  });
}

export const CENTER_CLASS = "hongdian-table-center";

/** Live Preview: Obsidian draws each table itself; its box gets CENTER_CLASS when the table is
 *  centered. */
export const centerTableWidgets = ViewPlugin.fromClass(
  class {
    constructor(view: EditorView) {
      this.mark(view);
    }
    update(u: ViewUpdate) {
      this.mark(u.view);
    }
    mark(view: EditorView) {
      // After the update has drawn the tables.
      view.requestMeasure({
        read: () => {
          const lines = view.state.doc.toString().split("\n");
          return Array.from(view.contentDOM.querySelectorAll<HTMLElement>(".cm-table-widget"), (el) => {
            let header = -1;
            try {
              header = view.state.doc.lineAt(view.posAtDOM(el)).number - 1;
            } catch {
              // not in the document any more
            }
            return { el, center: header >= 0 && alignLineOf(lines, header) >= 0 };
          });
        },
        write: (found) => {
          for (const { el, center } of found) el.toggleClass(CENTER_CLASS, center);
        },
      });
    }
  },
);
