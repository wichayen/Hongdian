// The example notes in hong-vault: every link leads somewhere, and every calculation gives what
// the note says. The notes are read as staged in git, so trying things out in the vault does not
// fail the tests.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { captionEdits, captionLinkEdits, parseLabels, DEFAULT_LABELS } from "../src/captions";
import { scan } from "../src/headings";
import { applyEdits, linkKey } from "../src/links";
import { FUNCTIONS } from "../src/tinycalc/functions";
import { calcBlock, runBlock } from "../src/tinycalc/block";
import { ganttSvg, parseGantt } from "../src/tinygantt/gantt";

const DIR = "hong-vault/";
const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" });
const files = git("ls-files", "-z", DIR).split("\0").filter((f) => f.endsWith(".md"));
const notes = new Map(files.map((f) => [f.slice(DIR.length, -3), git("show", `:${f}`).replace(/\r/g, "")]));
const blocks = (text: string) => [...text.matchAll(/^```tinycalc\n([\s\S]*?)^```$/gm)].map((m) => m[1]);

test("vault: every link leads to a note, heading or block that is there", () => {
  for (const [name, text] of notes) {
    const prose = text.replace(/^```[\s\S]*?^```$/gm, "").replace(/`[^`\n]*`/g, "");
    const links = [
      ...[...prose.matchAll(/\[\[([^\]|]*)(?:\|[^\]]*)?\]\]/g)].map((m) => m[1]),
      ...[...prose.matchAll(/\]\(([^)]*)\)/g)].map((m) => decodeURIComponent(m[1]).replace(/\.md(?=#|$)/, "")),
    ];
    for (const link of links) {
      const [path, ...parts] = link.split("#");
      const target = notes.get(path || name);
      assert.ok(target !== undefined, `${name}: ${link}`);
      const keys = scan(target).headings.map((h) => linkKey(h.text.replace(/^[\d.]+ /, "")));
      for (const part of parts) {
        const found = part.startsWith("^") ? target.split("\n").some((l) => l.endsWith(` ${part}`)) : keys.includes(linkKey(part.replace(/^[\d.]+ /, "")));
        assert.ok(found, `${name}: ${link}`);
      }
    }
  }
  for (const name of notes.keys()) if (name !== "Index") assert.ok(notes.get("Index")!.includes(`[[${name}]]`), `${name} is not in Index`);
});

test("vault: the function examples give the results in their comments, and leave none out", () => {
  const text = notes.get("TinyCalc functions")!;
  const lines = blocks(text).flatMap((b) => b.trimEnd().split("\n"));
  for (const line of lines) {
    const [, code, want] = /^(.*\S)\s+# (.*)$/.exec(line)!;
    const [row] = runBlock(code);
    assert.equal(row.error ?? row.value, want, line);
  }
  assert.deepEqual([...new Set(lines.map((l) => l.split("(")[0]))].sort(), Object.keys(FUNCTIONS).sort());
});

test("vault: calculations have errors only where the note shows one", () => {
  for (const [name, text] of notes) {
    const errors = blocks(text).flatMap((b) => calcBlock(b).flatMap((p) => (p.kind === "rows" ? p.rows.flatMap((r) => r.error ?? []) : [...p.errors.values()])));
    assert.equal(errors.length, name === "TinyCalc basics" ? 2 : name === "TinyCalc tables" ? 1 : 0, name);
  }
  assert.equal(runBlock(blocks(notes.get("TinyCalc register")!)[0])[0].value, "0x0000_00FF");
});

test("vault: captions get their numbers, and links in the note show them", () => {
  const labels = parseLabels(DEFAULT_LABELS);
  const number = (name: string) => {
    const text = notes.get(name)!;
    const { headings, skip } = scan(text);
    const c = captionEdits(text, headings, skip, labels);
    return { shown: Object.fromEntries(c.shown), out: applyEdits(text, [...c.edits, ...captionLinkEdits(text, c.shown, labels, (p) => !p, skip)]) };
  };
  assert.deepEqual(number("Captions").shown, { "fig-block": "Figure 1.1", "tab-regs": "Table 1.1", "fig-irq": "Figure 2.1" });
  assert.ok(number("Captions").out.includes("[[#^fig-irq|Figure 2.1]]"));
  assert.ok(number("Captions in Japanese").out.includes("[[#^fig-kousei|図1.1]]と[[#^tab-reg|表1.1]]"));
});

test("vault: every timeline is drawn whole, with errors only where the note shows them", () => {
  for (const [name, text] of notes) {
    for (const m of text.matchAll(/^(?:## ([^\n]*)\n(?:(?!```|## )[^\n]*\n)*)?```tinygantt\n([\s\S]*?)^```$/gm)) {
      const g = parseGantt(m[2]);
      const where = `${name}, ${m[1] ?? "first chart"}`;
      assert.equal(g.errors.length, m[1] === "Rows with a mistake" ? 2 : 0, `${where}: ${g.errors.join("; ")}`);
      assert.ok(g.rows.length > 1, where);
      const { svg } = ganttSvg(g, null, g.today ?? 0);
      assert.equal(svg.split('class="tg-bar"').length - 1, g.rows.length, where);
      assert.equal(svg.includes("tg-today-label"), g.today !== null, `${where}: today is on the chart`);
    }
  }
});
