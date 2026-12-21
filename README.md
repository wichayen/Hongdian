# Hongdian

An Obsidian plugin that numbers headings and keeps the links to them working, and calculates
in `tinycalc` code blocks.

Obsidian updates links when a **file** is renamed, but not when a **heading** changes: edit a
heading's text, or renumber it, and every `[[Note#Heading]]` to it breaks. Hongdian rewrites
those links as the heading changes.

## Features

### Number headings

**Number headings** (command palette, or the ribbon icon) writes outline numbers into the
note's headings:

```markdown
# Spec               # 1 Spec
## Overview          ## 1.1 Overview
## Registers    →    ## 1.2 Registers
### STATUS           ### 1.2.1 STATUS
```

- Numbering starts at the highest heading level in the note: `# 1`, `## 1.1`, `### 1.1.1`.
- A skipped level counts as 0 (`## A` then `#### B` gives `1` and `1.0.1`).
- Numbers already there are replaced, so running it again after adding or moving headings
  renumbers. **Remove heading numbers** takes them off.
- A heading that starts with a number of its own (`## 2024 plans`) is read as numbered: its
  number is replaced.

The headings and the links to them change in one edit: one Ctrl+Z undoes it all.

### Links follow their headings

When a heading's text or number changes, by typing or by **Number headings**, the links to it
get the new text:

| Link | Updated |
|---|---|
| `[[#Heading]]`, `[[#Heading\|shown text]]` | at once, in the same edit |
| `[[Note#Heading]]`, `![[Note#Heading]]`, `[[Note#Parent#Heading]]` in other notes | a moment after you stop typing |
| `[text](Note.md#Heading%20text)` | as Obsidian writes Markdown links |

A link finds its heading as Obsidian does: the same text, ignoring case and punctuation.

Some links are left alone:

- links in code blocks, math blocks and comments;
- links to a heading whose old or new text is shared by another heading in the note, since
  the link could not tell which one it means;
- links to a heading that is deleted.

Both kinds of update can be turned off in the plugin's settings.

### TinyCalc

A `tinycalc` code block shows the results of its lines in place of its code. The note's text
is never changed: switch to source mode to edit the formulas.

````markdown
```tinycalc
# Calculate total address space
WIDTH = 16
SIZE = 2 ^ WIDTH        → WIDTH  16
BASE = 0x4000_0000        SIZE   65536
BASE + 0x04               BASE   0x40000000
"REG_" & "CTRL"                  0x40000004
```                              REG_CTRL
````

- One expression per line; `NAME = expression` sets a variable for the lines below it, in
  the same block. `#` starts a comment.
- Operators, highest first: `^` (power), unary `-`, `* / %`, `+ -`, `&` (joins text).
  `-2 ^ 2` is `-4`.
- Numbers: `255`, `0xFF`, `0b1111_1111`, `0o377`, `3.14`, `1e-3`; `_` may separate digits.
- Integers are exact at any size (64-bit and up). A division that does not come out even
  gives a decimal.
- A result computed from a hex number is shown in hex (`0x1000 + 4` gives `0x1004`).
- Text is written in double quotes (`\"` for a quote). Text that reads as a number can be
  used as one (`"10" + 5` gives `15`).
- A line ending with `;` runs but its result is not shown, for working steps
  (`temp = CONCAT(B1:Q1);`). An error on it is still shown.
- A line with an error shows the error; the other lines still run.
- Variable names may be in any script (`初期値 = BIN2HEX(temp, 32)`).

#### Tables

A block can hold Markdown tables. They are shown as tables, and:

- A cell that starts with `=` is a formula, shown as its result: `| CTRL | =BASE + 0x04 |`.
  It sees the variables set above the table and the table's own cells. Write `\|` for a pipe.
- `A1`, `B2`, `AA10` read a cell of the nearest table above: the column's letter, then the row,
  counted from 1 after the header and separator. `**bold**` and `` `code` `` marks are dropped
  from the text. These names cannot be variables.
- A cell with an error shows `#ERROR`; hover it for the message.

#### Functions

Names are not case-sensitive (`bin2hex` is `BIN2HEX`). Functions that take a list also take
cell ranges (`SUM(A1:A10)`, `CONCAT(B1:Q1, B3:Q3)`); a range is read row by row and its empty
cells are left out.

| Group | Functions |
|---|---|
| Math | `SUM` `MIN` `MAX` (lists), `ABS` `ROUND(x, digits)` `CEIL` `FLOOR` `POW` `SQRT` `LOG2` |
| Conversion | `HEX2DEC` `BIN2DEC` (number out), `DEC2HEX` `DEC2BIN` `HEX2BIN` `BIN2HEX` (text out, optional bit width: `DEC2HEX(255, 16)` is `00FF`) |
| Bitwise | `AND` `OR` `XOR` (lists), `NOT(x, width)` `LSHIFT` `RSHIFT` |
| Register bits | `BIT(n)` `MASK(msb, lsb)` `GETBIT(x, n)` `GETBITS(x, msb, lsb)` `SETBIT` `CLEARBIT` |
| Text | `CONCAT` (list), `LEFT` `RIGHT` `MID` `LEN` `UPPER` `LOWER` `TRIM` `REPLACE` `SUBSTITUTE` `REPEAT` `FIND` `PADLEFT` `PADRIGHT` |

Text positions start at 1, bit positions at 0. Bitwise and bit functions take whole numbers of 0
or more, at any width, and give hex.

A register's reset value from its bit table:

````markdown
```tinycalc
| **bit** | **31** | **30** | ... | **16** |
| :-----: | :----: | :----: | :-: | :----: |
|   RST   |  (0)   |  (0)   | ... |  (0)   |
| **bit** | **15** | **14** | ... | **0**  |
|   RST   |  (0)   |  (0)   | ... |   1    |

temp = CONCAT(B1:Q1, B3:Q3);                            # RST rows, bit 31 to 0
temp = SUBSTITUTE(SUBSTITUTE(temp, "(", ""), ")", "");  # (0) → 0
hex = BIN2HEX(temp, 32);                                # 000000FF
初期値 = "0x" & LEFT(hex, 4) & "_" & RIGHT(hex, 4)      # 0x0000_00FF: the only line shown
```
````

## Install

Until the plugin is in the community list, install it with
[BRAT](https://github.com/TfTHacker/obsidian42-brat) (add `wichayen/Hongdian`), or by hand:
copy `main.js`, `manifest.json` and `styles.css` from the
[latest release](https://github.com/wichayen/Hongdian/releases/latest) into
`<vault>/.obsidian/plugins/hongdian/`, then turn on **Hongdian** under Settings → Community
plugins.

## Develop

```powershell
npm install
npm test              # unit tests
npm run build         # main.js
npm run install-demo  # build, then install into hong-vault (open it in Obsidian to try)
```

`hong-vault` has two notes that link to each other's headings, and a `TinyCalc` note.

Source:

| File | What |
|---|---|
| `src/headings.ts` | reads a note's headings; finds code, math and comment blocks |
| `src/links.ts` | finds heading links; rewrites them for renamed headings |
| `src/numbering.ts` | heading numbers |
| `src/renameFilter.ts` | CodeMirror filter: links follow a heading as you type |
| `src/otherNotes.ts` | updates links in other notes |
| `src/tinycalc/values.ts` | TinyCalc values, number literals, errors, display |
| `src/tinycalc/parse.ts` | TinyCalc lexer and parser (no `eval`) |
| `src/tinycalc/evaluate.ts` | evaluates expressions; calls functions |
| `src/tinycalc/ops.ts` | arithmetic shared by operators and functions |
| `src/tinycalc/functions.ts` | the function library |
| `src/tinycalc/table.ts` | tables in a block: cells, ranges, `=` formulas, Markdown output |
| `src/tinycalc/block.ts` | runs a block: tables and formula lines, in order |
| `src/tinycalc/render.ts` | shows a block's results |
| `src/main.ts` | the plugin: commands, settings, Obsidian wiring |

## Release

1. Set the version in `package.json`, `manifest.json` and `versions.json`.
2. Commit, then tag it with the bare version (`0.1.0`, no `v`) and push the tag.

The workflow tests, builds and publishes the release with `main.js`, `manifest.json` and `styles.css`.

## License

MIT
