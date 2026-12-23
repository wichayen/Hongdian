import { test } from "node:test";
import assert from "node:assert/strict";
import { EditorState } from "@codemirror/state";
import { DEFAULT_LABELS, addCaption, addCaptionLink, captionEdits, captionLinkEdits, newCaptionId, parseLabels } from "../src/captions";
import { scan } from "../src/headings";
import { hiddenIds } from "../src/hideIds";
import { applyEdits, headingLinks, linkKey, renameLinks, safeRenames } from "../src/links";
import { numberEdits } from "../src/numbering";
import { headingRenameFilter, headingsRenamed } from "../src/renameFilter";
import { OtherNoteLinks } from "../src/otherNotes";

const number = (text: string, remove = false) => applyEdits(text, numberEdits(scan(text).headings, remove).edits);

test("scan: ATX headings outside front matter, code, math and comments", () => {
  const text = ["---", "# not: front matter", "---", "# Title ##", "```", "# code", "```", "$$", "# math", "$$", "%%", "# comment", "%%", "#tag", "##  Two  ", "#", "    # indented code"].join("\n");
  const s = scan(text);
  assert.deepEqual(
    s.headings.map((h) => [h.level, h.text, text.slice(h.from, h.to)]),
    [
      [1, "Title", "Title"],
      [2, "Two", "Two"],
    ],
  );
  assert.equal(s.skip.length, 4);
});

test("scan: CRLF line ends", () => {
  const text = "# A\r\n\r\n## B\r\n";
  const s = scan(text);
  assert.deepEqual(
    s.headings.map((h) => text.slice(h.from, h.to)),
    ["A", "B"],
  );
});

test("numbering: starts at the top heading, even a single one; levels nest; skipped levels count 0", () => {
  const text = "# Note\n## Intro\n### Part\n## Body\n#### Deep\n## End";
  assert.equal(number(text), "# 1 Note\n## 1.1 Intro\n### 1.1.1 Part\n## 1.2 Body\n#### 1.2.0.1 Deep\n## 1.3 End");
  assert.equal(number("# A\n## B\n# C\n## D"), "# 1 A\n## 1.1 B\n# 2 C\n## 2.1 D");
});

test("numbering: renumbers old numbers, removes them", () => {
  const text = "## 3 A\n## 1.2. B\n### 9 C";
  assert.equal(number(text), "## 1 A\n## 2 B\n### 2.1 C");
  assert.equal(number(number(text), true), "## A\n## B\n### C");
});

test("links: wiki, alias, embed, nested, markdown, block links", () => {
  const text = "[[#Intro]] [[Note#Intro|see]] ![[Note#Top#Intro]] [x](Other%20note.md#Intro%20text) [[#^block]]";
  const links = headingLinks(text);
  assert.deepEqual(
    links.map((l) => [l.path, text.slice(l.from, l.to), l.md]),
    [
      ["", "Intro", false],
      ["Note", "Intro", false],
      ["Note", "Top", false],
      ["Note", "Intro", false],
      ["Other note.md", "Intro%20text", true],
    ],
  );
  assert.equal(linkKey("Intro%20Text"), "intro text");
});

test("links: rename only the links that point at the note", () => {
  const text = "[[#Intro]] [[Other#Intro]] [a](#Intro) `x` \n```\n[[#Intro]]\n```\n";
  const out = applyEdits(text, renameLinks(text, new Map([["intro", "1 Intro: start"]]), (p) => p === "", scan(text).skip));
  assert.equal(out, "[[#1 Intro start]] [[Other#Intro]] [a](#1%20Intro%20start) `x` \n```\n[[#Intro]]\n```\n");
});

test("safeRenames: leaves out ambiguous renames", () => {
  assert.deepEqual([...safeRenames(["A", "B"], ["A2", "B"])], [["a", "A2"]]);
  assert.equal(safeRenames(["A", "A"], ["A2", "A"]).size, 0); // old text shared
  assert.equal(safeRenames(["A", "B"], ["B", "B"]).size, 0); // new text shared
  assert.equal(safeRenames(["A"], [null]).size, 0); // heading gone
});

test("typing in a heading updates the links in the note, in the same transaction", () => {
  const filter = headingRenameFilter({ enabled: () => true, pointsHere: () => (p) => p === "" || p === "Me" });
  let state = EditorState.create({ doc: "## Intro\n\nSee [[#Intro]] and [[Me#Intro|here]], not [[Other#Intro]].", extensions: [filter] });
  const tr = state.update({ changes: { from: 8, insert: "duction" }, userEvent: "input.type" });
  state = tr.state;
  assert.equal(state.doc.toString(), "## Introduction\n\nSee [[#Introduction]] and [[Me#Introduction|here]], not [[Other#Intro]].");
  assert.deepEqual([...tr.effects.filter((e) => e.is(headingsRenamed)).map((e) => [...e.value])[0]], [["intro", "Introduction"]]);
  // Typing elsewhere, and undo/redo, change nothing else.
  const plain = state.update({ changes: { from: state.doc.length, insert: "!" }, userEvent: "input.type" });
  assert.equal(plain.effects.length, 0);
});

test("other notes: renames are chained and written once", async () => {
  const files = new Map([
    ["A.md", "## Intro"],
    ["B.md", "[[A#Intro]] [[C#Intro]] [x](A.md#Intro)"],
    ["C.md", "## Intro"],
  ]);
  const others = new OtherNoteLinks({
    linkingNotes: (p) => (p === "A.md" ? ["A.md", "B.md"] : []),
    resolve: (lp) => (lp.replace(/\.md$/, "") === "A" ? "A.md" : lp.replace(/\.md$/, "") === "C" ? "C.md" : null),
    process: async (p, fn) => void files.set(p, fn(files.get(p)!)),
  });
  others.add("A.md", new Map([["intro", "Intro2"]]));
  others.add("A.md", new Map([["intro2", "Introduction"]]));
  assert.equal(await others.flush(), 1);
  assert.equal(files.get("B.md"), "[[A#Introduction]] [[C#Intro]] [x](A.md#Introduction)");
  // Renamed back to where it started: nothing to do.
  others.add("A.md", new Map([["introduction", "X"]]));
  others.add("A.md", new Map([["x", "Introduction"]]));
  assert.equal(others.waiting, false);
});

const LABELS = ["Figure", "Table"];
/** Numbers a note's captions and the links to them in the same note. */
const caption = (text: string, remove = false, labels = LABELS) => {
  const { headings, skip } = scan(text);
  const c = captionEdits(text, headings, skip, labels, remove);
  return applyEdits(text, [...c.edits, ...captionLinkEdits(text, c.shown, labels, (p) => p === "", skip)]);
};

test("captions: numbered per top heading, each label on its own; again after inserting one", () => {
  const text = "# A\nFigure: one\n## Sub\nTable: t\n**Figure 9.9:** two\n# B\n> Figure 1.xx : three\nTable 7： u";
  const once = "# A\nFigure 1.1: one\n## Sub\nTable 1.1: t\n**Figure 1.2:** two\n# B\n> Figure 2.1 : three\nTable 2.1： u";
  assert.equal(caption(text), once);
  assert.equal(caption(once), once);
  assert.equal(caption(once.replace("# A\n", "# A\nFigure: zero\n")), "# A\nFigure 1.1: zero\nFigure 1.2: one\n## Sub\nTable 1.1: t\n**Figure 1.3:** two\n# B\n> Figure 2.1 : three\nTable 2.1： u");
  assert.equal(caption("Figure: a\nFigure: b"), "Figure 1: a\nFigure 2: b"); // no headings
  assert.equal(caption("Figure: a\n# H\nFigure: b"), "Figure 0.1: a\n# H\nFigure 1.1: b"); // before the first
});

test("captions: sentences, code and other words are not captions; CRLF", () => {
  const text = "# A\nFigure 1.2 shows it\nSee Figure: x\nFigures: x\n```\nFigure: x\n```\n## Table: x";
  assert.equal(caption(text), text);
  assert.equal(caption("# A\r\nFigure: a ^f\r\n[[#^f]]\r\n"), "# A\r\nFigure 1.1: a ^f\r\n[[#^f|Figure 1.1]]\r\n");
});

test("captions: links show the number, unless they have text of their own", () => {
  const text = "# A\nFigure: new\nFigure 1.1: a ^Fig-a\n[[#^fig-a]] [[#^fig-a|Figure 1.1]] [[#^fig-a|see this]] ![[#^fig-a]] [Figure 1.1](#^fig-a) [this](#^fig-a) [[Other#^fig-a]] `[[#^fig-a]]` [[#^none]]\n| [[#^fig-a]] | [[#^fig-a\\|Figure 1.1]] |";
  const want = "# A\nFigure 1.1: new\nFigure 1.2: a ^Fig-a\n[[#^fig-a|Figure 1.2]] [[#^fig-a|Figure 1.2]] [[#^fig-a|see this]] ![[#^fig-a]] [Figure 1.2](#^fig-a) [this](#^fig-a) [[Other#^fig-a]] `[[#^fig-a]]` [[#^none]]\n| [[#^fig-a\\|Figure 1.2]] | [[#^fig-a\\|Figure 1.2]] |";
  assert.equal(caption(text), want);
  // Removed and numbered again: the links follow both ways.
  const bare = caption(want, true);
  assert.ok(bare.includes("Figure: a ^Fig-a\n[[#^fig-a|Figure]]"));
  assert.equal(caption(bare), want);
  // Two captions with one id: links are left.
  assert.equal(caption("Figure: a ^x\nFigure: b ^x\n[[#^x]]"), "Figure 1: a ^x\nFigure 2: b ^x\n[[#^x]]");
});

test("captions: labels from the setting", () => {
  assert.deepEqual(parseLabels(" 図, 表、Figure,,図 "), ["図", "表", "Figure"]);
  assert.equal(caption("# A\n図: a ^z\n表 1：b\n[[#^z]]", false, ["図", "表"]), "# A\n図1.1: a ^z\n表 1.1：b\n[[#^z|図1.1]]");
  assert.equal(caption("Figure: a", false, []), "Figure: a");
});

test("captions: links in other notes", async () => {
  const files = new Map([
    ["B.md", "[[A#^f]] [[A#^f|Figure 1.1]] [[A#^f|mine]] [[C#^f]] [[A#Intro]]"],
    ["D.md", "[[A]]"],
  ]);
  const others = new OtherNoteLinks({
    linkingNotes: () => ["A.md", "B.md", "D.md"],
    resolve: (lp) => `${lp}.md`,
    process: async (p, fn) => void files.set(p, fn(files.get(p)!)),
  });
  others.add("A.md", new Map([["intro", "1 Intro"]]));
  others.addCaptions("A.md", new Map([["f", "Figure 1.2"]]), LABELS);
  assert.equal(await others.flush(), 1);
  assert.equal(files.get("B.md"), "[[A#^f|Figure 1.2]] [[A#^f|Figure 1.2]] [[A#^f|mine]] [[C#^f]] [[A#1 Intro]]");
  assert.equal(others.waiting, false);
});

/** Adds a caption at the "@" in the note; "@" in the result is where the cursor lands. */
const add = (marked: string, label = "Figure") => {
  const at = marked.indexOf("@");
  const text = marked.replace("@", "");
  const { edits, cursor } = addCaption(text, at, label, "new", LABELS, (p) => p === "");
  const out = applyEdits(text, edits);
  return out.slice(0, cursor) + "@" + out.slice(cursor);
};

test("add caption: below an image or a code block, above a table, on a blank line", () => {
  assert.equal(add("# A\n\n![[a@.png]]\ntext"), "# A\n\n![[a.png]]\ntext\n\nFigure 1.1: @ ^new");
  assert.equal(add("# A\n![[a@.png]]\n\ntext"), "# A\n![[a.png]]\n\nFigure 1.1: @ ^new\n\ntext");
  assert.equal(add("# A\n```mermaid\na\n\nb@\n```\ntext"), "# A\n```mermaid\na\n\nb\n```\n\nFigure 1.1: @ ^new\n\ntext");
  assert.equal(add("# A\ntext\n\n| a |\n|---|\n| 1@ |\n", "Table"), "# A\ntext\n\nTable 1.1: @ ^new\n\n| a |\n|---|\n| 1 |\n");
  assert.equal(add("# A\n```tinycalc\n1@\n```", "Table"), "# A\n\nTable 1.1: @ ^new\n\n```tinycalc\n1\n```");
  assert.equal(add("# A\ntext\n@\nmore"), "# A\ntext\n\nFigure 1.1: @ ^new\n\nmore");
  assert.equal(add("# A@\ntext"), "# A\n\nFigure 1.1: @ ^new\n\ntext"); // under the heading, not above it
  assert.equal(add("@"), "Figure 1: @ ^new");
});

test("add caption: renumbers the captions and links around it, not the headings", () => {
  assert.equal(
    add("# A\nSee [[#^b|Figure 1.1]].\n\n![[new.png]]@\n\nFigure 1.1: b ^b\n\n[[#^b]]"),
    "# A\nSee [[#^b|Figure 1.2]].\n\n![[new.png]]\n\nFigure 1.1: @ ^new\n\nFigure 1.2: b ^b\n\n[[#^b|Figure 1.2]]",
  );
  assert.match(newCaptionId("", "Figure"), /^fig-[a-z0-9]+$/);
  assert.match(newCaptionId("", "Table"), /^tab-[a-z0-9]+$/);
  assert.match(newCaptionId("", "図"), /^fig-[a-z0-9]+$/);
});

/** Links to caption `index`; "@" marks the cursor, or "@...@" the selection. */
const link = (marked: string, index: number) => {
  const text = marked.replace(/@/g, "");
  const from = marked.indexOf("@");
  const to = Math.max(from, marked.lastIndexOf("@") - 1);
  const { edits, cursor } = addCaptionLink(text, from, to, index, "new", LABELS, (p) => p === "");
  const out = applyEdits(text, edits);
  return out.slice(0, cursor) + "@" + out.slice(cursor);
};

test("caption list: number, title and id", () => {
  const text = "# A\n**Figure 9:** Block *x* ^Fig-a\nTable : Map";
  const { headings, skip } = scan(text);
  assert.deepEqual(
    captionEdits(text, headings, skip, LABELS).captions.map((c) => [c.shown, c.title, c.id]),
    [
      ["Figure 1.1", "Block *x*", "Fig-a"],
      ["Table 1.1", "Map", null],
    ],
  );
});

test("add link: to a caption with an id, or one that gets an id; selected text is kept", () => {
  assert.equal(link("See @.\n\nFigure 1: a ^fa", 0), "See [[#^fa|Figure 1]]@.\n\nFigure 1: a ^fa");
  assert.equal(link("See @.\n\nFigure: a\nFigure: b  ", 1), "See [[#^new|Figure 2]]@.\n\nFigure 1: a\nFigure 2: b ^new  ");
  assert.equal(link("Figure: a\n\nSee @this one@.", 0), "Figure 1: a ^new\n\nSee [[#^new|this one]]@.");
  assert.equal(link("Figure 1: a ^fa\n\n| x@ |", 0), "Figure 1: a ^fa\n\n| x[[#^fa\\|Figure 1]]@ |");
});

test("add link: never breaks a block id or a number", () => {
  assert.equal(link("Figure 1: a ^fa\nFigure 2: b ^fb@", 0), "Figure 1: a ^fa\nFigure 2: b[[#^fa|Figure 1]]@ ^fb");
  assert.equal(link("Figure 1: a@", 0), "Figure 1: a[[#^new|Figure 1]]@ ^new");
  assert.equal(link("Figure 1: a ^fa\nFigure 9@9: b", 0), "Figure 1: a ^fa\nFigure 2[[#^fa|Figure 1]]@: b");
  assert.equal(link("Figure 1: a ^fa\nFigure@: b", 0), "Figure 1: a ^fa\nFigure 2[[#^fa|Figure 1]]@: b");
  assert.equal(link("@Figure 7: a@\n\nx", 0), "Figure 1: a[[#^new|Figure 1]]@ ^new\n\nx");
});

test("hidden ids: only at the end of a numbered caption, and not on the cursor's line", () => {
  const doc = ["cursor", "Figure 2.3: Timing ^fig-l1hxm7", "size is 2^16", "some text ^note1", "Figure 2.3: plot of x^2", "Figure 2.4 shows ^a", "```", "Figure 1.1: code ^b", "```", "> **Table 1.1:**  ^tab-1  "].join("\n");
  const hidden = (anchor: number) => {
    const state = EditorState.create({ doc, selection: { anchor } });
    return hiddenIds(state, 0, doc.length, LABELS).map(([a, b]) => doc.slice(a, b));
  };
  assert.deepEqual(hidden(0), [" ^fig-l1hxm7", " ^tab-1  "]);
  assert.deepEqual(hidden(doc.indexOf("Timing")), [" ^tab-1  "]);
});

test("default labels: Figure, Table, 図 and 表, each counted on its own", () => {
  const labels = parseLabels(DEFAULT_LABELS);
  assert.equal(
    caption("# A\nFigure: a\n図: b ^b\n表：c\n図：d\nTable: e\n表を見る\n[[#^b]]", false, labels),
    "# A\nFigure 1.1: a\n図1.1: b ^b\n表1.1：c\n図1.2：d\nTable 1.1: e\n表を見る\n[[#^b|図1.1]]",
  );
  assert.match(newCaptionId("", "表"), /^tab-/);
  assert.match(newCaptionId("", "Listing"), /^cap-/);
});

// ---- centered tables (<!-- table-align: center -->)
import { alignLineOf, centerEdit, hideAlignLines, tableAt } from "../src/tableAlign";

test("tables: align line above widths, above the table, with or without blank lines", () => {
  const withWidths = ["<!-- table-align: center -->", "<!-- col-widths: 220 980 -->", "", "| a | b |", "|---|---|", "| 1 | 2 |"];
  assert.equal(alignLineOf(withWidths, 3), 0);
  const alone = ["Text", "", "<!-- table-align: center -->", "", "| a |", "|---|"];
  assert.equal(alignLineOf(alone, 4), 2);
  assert.equal(alignLineOf(["<!-- table-align: center -->", "Text", "| a |", "|---|"], 2), -1); // not this table's
});

test("tables: the table at a line: in its rows, or on a comment above it", () => {
  const lines = ["Text", "", "<!-- table-align: center -->", "<!-- col-widths: 1 2 -->", "", "| a | b |", "|:-:|---|", "| 1 | 2 |", "", "| not | a table |"];
  assert.equal(tableAt(lines, 7), 5);
  assert.equal(tableAt(lines, 5), 5);
  assert.equal(tableAt(lines, 2), 5);
  assert.equal(tableAt(lines, 3), 5);
  assert.equal(tableAt(lines, 0), -1);
  assert.equal(tableAt(lines, 9), -1); // no delimiter row
});

test("tables: center and back, with and without widths, as the editor writes it", () => {
  const plain = "Text\n\n| a |\n|---|\n| 1 |\n";
  const centered = applyEdits(plain, [centerEdit(plain, 2, true)!]);
  assert.equal(centered, "Text\n\n<!-- table-align: center -->\n\n| a |\n|---|\n| 1 |\n");
  assert.equal(applyEdits(centered, [centerEdit(centered, 4, false)!]), plain);
  assert.equal(centerEdit(centered, 4, true), null);

  const sized = "<!-- col-widths: 220 980 -->\n\n| a | b |\n|---|---|\n";
  const c2 = applyEdits(sized, [centerEdit(sized, 2, true)!]);
  assert.equal(c2, "<!-- table-align: center -->\n<!-- col-widths: 220 980 -->\n\n| a | b |\n|---|---|\n");
  assert.equal(applyEdits(c2, [centerEdit(c2, 3, false)!]), sized);
});

test("tables: a caption goes above the align and widths comments, wherever the cursor is", () => {
  const top = "# A\n\n";
  for (const comments of ["<!-- table-align: center -->\n\n", "<!-- table-align: center -->\n<!-- col-widths: 1 2 -->\n\n", "<!-- col-widths: 1 2 -->\n\n"]) {
    const table = comments + "| a |\n|---|\n| 1 |\n";
    for (const line of table.split("\n").slice(0, -1).keys()) {
      const at = table.split("\n").slice(0, line).join("\n").length + (line ? 1 : 0);
      assert.equal(add(top + table.slice(0, at) + "@" + table.slice(at), "Table"), `${top}Table 1.1: @ ^new\n\n${table}`, `line ${line} of ${table}`);
    }
  }
});

test("tables: the align line is hidden, but not in a code block or at the cursor", () => {
  const line = "<!-- table-align: center -->";
  const doc = `x\n\n${line}\n\n| a |\n|---|\n\n\`\`\`\n${line}\n\`\`\``;
  const hide = hideAlignLines(() => true);
  const hidden = (anchor: number) => EditorState.create({ doc, selection: { anchor }, extensions: [hide] }).field(hide).size;
  assert.equal(hidden(0), 1);
  assert.equal(hidden(doc.indexOf(line)), 0);
});
