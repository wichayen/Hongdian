# Hongdian

An Obsidian plugin that numbers headings, figures and tables and keeps the links to them
working, centers tables, calculates in `tinycalc` code blocks and draws timelines from
`tinygantt` code blocks.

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

### Figure and table numbers

**Number headings** also numbers captions: lines that start with `Figure`, `Table`, `図` or
`表` and a colon (`:` or `：`). Type them without a number, and end a caption with a block id (`^name`) to link to it:

```markdown
Figure: Block diagram ^fig-block        Figure 1.1: Block diagram ^fig-block
See [[#^fig-block]].               →    See [[#^fig-block|Figure 1.1]].
```

- Or right-click in the editor and choose **Hongdian → Add Figure** or **Add Table**: the caption goes
  below the image, code block or paragraph there, or above the table, with its number and a block
  id, ready for its title. The captions after it are renumbered; headings are not touched.
- **Add link to Figure…** and **Add link to Table…** in the same menu list the note's captions
  (greyed out when it has none);
  the one you choose is linked at the cursor (`[[#^fig-block|Figure 1.1]]`), or from the selected
  text. A caption without a block id gets one.
- The first number is the top heading the caption is under; the second counts from 1 there, for
  each label on its own. A note without headings gets `Figure 1`, `Figure 2`.
- Run it again after adding or moving a caption: the numbers and the links to them follow, also
  in other notes (`[[Note#^fig-block|Figure 1.1]]`, `[Figure 1.1](Note.md#^fig-block)`).
- A link with text of its own (`[[#^fig-block|this diagram]]`) keeps it. `Figure 1.1` typed as
  plain text is not a link, so it is not updated.
- Live Preview hides the block id of a numbered caption until the cursor is on its line, as
  Reading view does; source mode shows it. Any other `^` in a note is left as it is.
- The block id must be on the caption's line. When two captions share an id, links to it are
  left alone.
- **Remove heading numbers** takes caption numbers off too.
- The settings turn this off, or change the labels. `図` and `表` are numbered without a
  space (`図1.1`).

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

### Centered tables

Put the cursor in a table, right-click, **Hongdian → Align table center** (or run the command
**Align table center**). A line is written above the table:

```markdown
<!-- table-align: center -->
<!-- col-widths: 220 980 -->

| Name | Description |
|---|---|
```

Reading view and Live Preview center the table; Live Preview hides the line unless the cursor
is on it. **Reset table align** takes the line away. A table with column widths from the
[Cult Wide Tables](https://github.com/Saneety/cult-wide-tables) plugin keeps them: the line goes
above its `col-widths` comment, which takes only numbers. SimpleMarkdownEditor writes and reads
the same line.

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

### TinyGantt

A `tinygantt` code block is drawn as a timeline (a Gantt chart). The note's text is never
changed.

````markdown
```tinygantt
title: Project plan
task,start,end,group
Survey current boards,2026-12-28,2027-01-22,Check first
Draft support contract,2027-01-04,2w,In proposal
Kick-off review,2027-01-25,,Milestones
```
````

- Optional lines first: `title:`, `scale:` (`day`, `week`, `month` or `year`; otherwise chosen from the
  span) and `today:` (a date; otherwise the computer's date).
- Then one CSV row per task: `task,start,end,group`. A first row naming the columns is
  optional, and may put them in any order. Quote a cell that has a comma in it.
- Dates are `YYYY-MM-DD`; the end day is included. An end may be a length instead (`10d`, `2w`).
  A row with no end is a milestone (a diamond).
- Rows of one group share a colour, named in the legend. A dashed line marks today. Hover a bar
  for its dates.
- **Day / Week / Month / Year** above the chart change the scale while Obsidian is open.
- A line starting with `#` is a comment. A row that cannot be read is named under the chart.

The same block is drawn by SimpleMarkdownEditor (in the HDLDiagram repository).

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

`hong-vault` has one example note for each feature; start from its `Index` note.

Source:

| File | What |
|---|---|
| `src/headings.ts` | reads a note's headings; finds code, math and comment blocks |
| `src/links.ts` | finds heading links; rewrites them for renamed headings |
| `src/numbering.ts` | heading numbers |
| `src/captions.ts` | figure and table numbers, and the links to them |
| `src/hideIds.ts` | hides captions' block ids in Live Preview |
| `src/renameFilter.ts` | CodeMirror filter: links follow a heading as you type |
| `src/otherNotes.ts` | updates links in other notes |
| `src/tableAlign.ts` | centered tables (`<!-- table-align: center -->`) |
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
