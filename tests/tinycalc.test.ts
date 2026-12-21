import { test } from "node:test";
import assert from "node:assert/strict";
import { runBlock } from "../src/tinycalc/evaluate";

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
    ["A1", "Reference error: table cells such as A1 are not supported yet"],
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
