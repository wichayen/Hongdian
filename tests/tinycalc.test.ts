import { test } from "node:test";
import assert from "node:assert/strict";
import { calcBlock, runBlock } from "../src/tinycalc/block";

/** The result (or error) of a one-line block. */
const calc = (line: string) => {
  const [row] = runBlock(line);
  return row.error ?? row.value;
};

const check = (cases: [string, string][]) => {
  for (const [line, want] of cases) assert.equal(calc(line), want, line);
};

test("tinycalc: arithmetic and precedence", () => {
  check([
    ["10 + 20", "30"],
    ["50 - 10", "40"],
    ["100 / 4", "25"],
    ["10 / 4", "2.5"],
    ["10 % 3", "1"],
    ["2 + 3 * 4", "14"],
    ["(10 + 20) * 2", "60"],
    ["2 ^ 8", "256"],
    ["2 ^ 3 ^ 2", "512"],
    ["-2 ^ 2", "-4"],
    ["2 ^ -1", "0.5"],
    ["--3", "3"],
    ["0.1 + 0.2", "0.3"],
    ["1.5e3 + 1", "1501"],
    [".5 * 4", "2"],
  ]);
});

test("tinycalc: number formats; hex in, hex out", () => {
  check([
    ["0xFF", "0xFF"],
    ["0x10 + 1", "0x11"],
    ["0x1000 + 4 * 0x10", "0x1040"],
    ["0b1111_0000", "240"],
    ["0o377", "255"],
    ["0x0000_00ff", "0xFF"],
    ["1_000_000", "1000000"],
    ["16 - 0x20", "-0x10"],
  ]);
});

test("tinycalc: 64-bit integers stay exact", () => {
  check([
    ["2 ^ 64 - 1", "18446744073709551615"],
    ["0xFFFF_FFFF_FFFF_FFFF + 1", "0x10000000000000000"],
    ["9007199254740993 * 3", "27021597764222979"],
    ["0xFFFFFFFFFFFFFFFF / 0xFFFFFFFF", "0x100000001"],
  ]);
});

test("tinycalc: text and &", () => {
  check([
    ['"CTRL" & "-" & "REG"', "CTRL-REG"],
    ['"REG_" & 0x10', "REG_0x10"],
    ['"A" & 1 + 2', "A3"],
    ['"10" + 5', "15"],
    ['"say \\"hi\\""', 'say "hi"'],
    ['"a # b" # a comment', "a # b"],
  ]);
});

test("tinycalc: errors", () => {
  check([
    ["10 / 0", "Arithmetic error: division by zero"],
    ["10 % 0", "Arithmetic error: modulo by zero"],
    ["1.5 / 0", "Arithmetic error: division by zero"],
    ["2 ^ 100000", "Arithmetic error: the result is larger than 4096 bits"],
    ["(-8) ^ 0.5", "Arithmetic error: the result is not a real number"],
    ["1 +", "Syntax error: the expression is incomplete"],
    ["(1 + 2", 'Syntax error: missing ")"'],
    ["1 2", "Syntax error: unexpected number"],
    ["1 = 2", 'Syntax error: unexpected "="'],
    ["1 $ 2", 'Syntax error: unexpected character "$"'],
    ['"open', "Syntax error: text is missing its closing quote"],
    ["0xFG", "Conversion error: 0xFG is not a valid number"],
    ["0b102", "Conversion error: 0b102 is not a valid number"],
    ['"abc" * 2', 'Conversion error: "abc" is not a number'],
    ["FOO(1, 2)", "Unsupported function: FOO() is not a TinyCalc function"],
    ["X + 1", "Undefined variable: X is not defined"],
    ["A1", "Reference error: A1 needs a table above it in the block"],
    ["RESET()", "Reference error: RESET() needs a register table above it in the block"],
    ["A1 = 3", "Reference error: A1 is a table cell, so it cannot be a variable name"],
  ]);
});

test("tinycalc: a block - variables, comments, blank lines, one row per expression", () => {
  const rows = runBlock(["# Calculate total address space", "WIDTH = 16", "", "SIZE = 2 ^ WIDTH", "SIZE / 1024 # in KiB"].join("\n"));
  assert.deepEqual(rows, [
    { line: 2, name: "WIDTH", value: "16", numeric: true },
    { line: 4, name: "SIZE", value: "65536", numeric: true },
    { line: 5, name: undefined, value: "64", numeric: true },
  ]);
});

test("tinycalc: a failing line does not stop the rest; using its variable names the cause", () => {
  const rows = runBlock("A = 10\nB = A / 0\nC = B + 1\nD = A * 2\nA = 1 +\nA");
  assert.deepEqual(
    rows.map((r) => [r.name, r.error ?? r.value]),
    [
      ["A", "10"],
      ["B", "Arithmetic error: division by zero"],
      ["C", "Undefined variable: B has an error"],
      ["D", "20"],
      ["A", "Syntax error: the expression is incomplete"],
      [undefined, "Undefined variable: A has an error"],
    ],
  );
});

test("tinycalc: names that are not cells, reassignment, CRLF", () => {
  const rows = runBlock('ADDR0 = 0x100\r\nADDR0 = ADDR0 + 4\r\nA0 = "x"\r\nA0 & ADDR0');
  assert.deepEqual(
    rows.map((r) => r.value),
    ["0x100", "0x104", "x", "x0x104"],
  );
});

// The register table from the user's own documents: a 32-bit register in two bit rows.
const REGISTER = `| **bit** | **31** | **30** | **29** | **28** | **27** | **26** | **25** | **24** | **23** | **22** | **21** | **20** | **19** | **18** | **17** | **16** |
| :-----: | :----: | :----: | :----: | :----: | :----: | :----: | :----: | :----: | :----: | :----: | :----: | :----: | :----: | :----: | :----: | :----: |
|   RST   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |
| **bit** | **15** | **14** | **13** | **12** | **11** | **10** | **9**  | **8**  | **7**  | **6**  | **5**  | **4**  | **3**  | **2**  | **1**  | **0**  |
|   RST   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |  (0)   |   1    |   1    |   1    |   1    |   1    |   1    |   1    |   1    |`;

/** The results of the formula lines under a table. */
const under = (table: string, ...lines: string[]) => runBlock([table, "", ...lines].join("\n")).map((r) => r.error ?? r.value);

test("tinycalc: RESET() of a register split over two bit rows", () => {
  assert.deepEqual(under(REGISTER, "初期値 = RESET()", '"初期値：" & 初期値'), ["0x0000_00FF", "初期値：0x0000_00FF"]);
  const [table, rows] = calcBlock(REGISTER + "\n\n初期値 = RESET()");
  assert.equal(table.kind, "table");
  assert.deepEqual(rows.kind === "rows" && rows.rows[0].name, "初期値");
});

test("tinycalc: RESET() widths and register errors", () => {
  const reg = (bits: string, rst: string) => `| bit | ${bits} |\n|---|---|\n| RST | ${rst} |`;
  const row = (n: number, v: (b: number) => string) =>
    reg(
      Array.from({ length: n }, (_, i) => n - 1 - i).join(" | "),
      Array.from({ length: n }, (_, i) => v(n - 1 - i)).join(" | "),
    );
  assert.deepEqual(under(row(8, () => "1"), "RESET()"), ["0xFF"]);
  assert.deepEqual(under(row(16, (b) => (b === 15 ? "(1)" : "0")), "RESET()"), ["0x8000"]);
  assert.deepEqual(under(row(64, (b) => (b === 63 || b === 0 ? "1" : "(0)")), "RESET()"), ["0x8000_0000_0000_0001"]);
  assert.deepEqual(under(row(8, () => "1"), "RESET() + 1"), ["0x100"]);
  assert.deepEqual(under(reg("3 | 1 | 0", "0 | 0 | 0"), "RESET()"), ["Register error: bit 2 has no reset value"]);
  assert.deepEqual(under(reg("7 | 1 | 0", "0 | 0 | 0"), "RESET()"), ["Register error: bits 2-6 have no reset value"]);
  assert.deepEqual(under(reg("1 | 0 | 0", "0 | 0 | 0"), "RESET()"), ["Register error: bit 0 appears twice"]);
  assert.deepEqual(under(reg("1 | 0", "x | 0"), "RESET()"), ['Register error: bit 1 has reset value "x"; use 0, 1, (0) or (1)']);
  assert.deepEqual(under(reg("1 | ...", "0 | 0"), "RESET()"), ['Register error: "..." in a bit row is not a bit number']);
  assert.deepEqual(under("| a | b |\n|---|---|\n| 1 | 2 |", "RESET()"), ['Register error: the table has no "bit" row']);
  assert.deepEqual(under("| bit | 0 |\n|---|---|", "RESET()"), ['Register error: the table has no "RST" row under a "bit" row']);
  assert.deepEqual(under(REGISTER, "RESET(32)"), ["Unsupported function: RESET() takes no arguments"]);
});

const REGS = "| Register | Address | Description |\n|---|---|---|\n| CTRL | 0x00 | Control Register |\n| **STATUS** | 0x04 | Status Register |";

test("tinycalc: cell references read the nearest table above", () => {
  assert.deepEqual(under(REGS, 'A1 & "-" & B1', "B2 + 4", "A2", "D1", "A3", "B2 * C1"), [
    "CTRL-0x00",
    "0x8",
    "STATUS",
    "Reference error: D1 is outside the table (3 columns, 2 rows)",
    "Reference error: A3 is outside the table (3 columns, 2 rows)",
    'Conversion error: "Control Register" is not a number',
  ]);
  // A later table takes over; lines between see the first one.
  assert.deepEqual(runBlock(`${REGS}\nA1\n| x |\n|---|\n| 42 |\nA1`).map((r) => r.value), ["CTRL", "42"]);
});

test("tinycalc: = cells are formulas, shown as their results", () => {
  const block = ["BASE = 0x4000_0000", "| Register | Offset | Address |", "|:--|--:|--:|", "| CTRL | 0x00 | =BASE + B1 |", '| STATUS | 0x04 | =BASE + B2 |', "| LAST | =B2 + 4 | =BASE + B3 |", "C3 - C1"].join("\n");
  const [vars, table, rows] = calcBlock(block);
  assert.equal(vars.kind, "rows");
  assert.equal(
    table.kind === "table" && table.markdown,
    ["| Register | Offset | Address |", "|:--|--:|--:|", "| CTRL | 0x00 | 0x40000000 |", "| STATUS | 0x04 | 0x40000004 |", "| LAST | 0x8 | 0x40000008 |"].join("\n"),
  );
  assert.deepEqual(rows.kind === "rows" && rows.rows.map((r) => r.value), ["0x8"]);
});

test("tinycalc: formula cell errors - shown in the cell, named by cells that use them", () => {
  const [table] = calcBlock("| a | b | c |\n|---|---|---|\n| =B1 | =A1 | =1/0 |\n| =C1 + 1 | =a b | =x = 1 |");
  assert.ok(table.kind === "table");
  assert.deepEqual(Object.fromEntries(table.errors), {
    A1: "Reference error: B1 has an error",
    B1: "Reference error: circular reference through A1",
    C1: "Arithmetic error: division by zero",
    A2: "Reference error: C1 has an error",
    B2: 'Syntax error: unexpected "b"',
    C2: "Syntax error: a cell formula cannot set a variable",
  });
  assert.match(table.markdown, /\| <span class="tinycalc-cell-error" aria-label="Reference error: B1 has an error">#ERROR<\/span> \|/);
});

test("tinycalc: a table without a separator row, short rows, pipes and Markdown in results", () => {
  const [table] = calcBlock('| a | b |\n| 1 |\n| ="x\\|*y*" | 2 |');
  assert.equal(table.kind === "table" && table.markdown, '| a | b |\n| --- | --- |\n| 1 |  |\n| x\\|\\*y\\* | 2 |');
});
