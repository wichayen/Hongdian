// Walks a TinyCalc expression tree, and runs a whole block line by line.

import { type BinaryOp, type Node, assignedName, parseLine } from "./parse";
import { CalcError, type Value, format, int, num, numeric, str } from "./values";

/** The variables of one block. */
export class Scope {
  readonly vars = new Map<string, Value>();
  /** Variables whose last assignment failed: using one names the cause, not "not defined". */
  readonly failed = new Set<string>();
}

/** Integer powers larger than this many bits are refused, so a typo cannot hang Obsidian. */
const MAX_POWER_BITS = 4096n;

export function evaluate(node: Node, scope: Scope): Value {
  switch (node.type) {
    case "lit":
      return node.value;
    case "name": {
      const v = scope.vars.get(node.name);
      if (v) return v;
      throw new CalcError("undefined", scope.failed.has(node.name) ? `${node.name} has an error` : `${node.name} is not defined`);
    }
    case "cell":
      throw new CalcError("reference", `table cells such as ${node.ref} are not supported yet`);
    case "call":
      throw new CalcError("function", `${node.name}() is not a TinyCalc function`);
    case "unary": {
      const v = numeric(evaluate(node.arg, scope));
      if (node.op === "+") return v;
      return v.t === "int" ? int(-v.v, v.hex) : num(-v.v);
    }
    case "binary": {
      const a = evaluate(node.left, scope);
      const b = evaluate(node.right, scope);
      return node.op === "&" ? str(format(a) + format(b)) : arithmetic(node.op, a, b);
    }
  }
}

function arithmetic(op: Exclude<BinaryOp, "&">, left: Value, right: Value): Value {
  const a = numeric(left);
  const b = numeric(right);
  if (a.t === "int" && b.t === "int") {
    const hex = a.hex || b.hex;
    switch (op) {
      case "+":
        return int(a.v + b.v, hex);
      case "-":
        return int(a.v - b.v, hex);
      case "*":
        return int(a.v * b.v, hex);
      case "/":
        if (b.v === 0n) throw new CalcError("arithmetic", "division by zero");
        return a.v % b.v === 0n ? int(a.v / b.v, hex) : num(Number(a.v) / Number(b.v));
      case "%":
        if (b.v === 0n) throw new CalcError("arithmetic", "modulo by zero");
        return int(a.v % b.v, hex);
      case "^": {
        if (b.v < 0n) break; // a fraction: computed as decimals below
        const base = a.v < 0n ? -a.v : a.v;
        if (base > 1n && BigInt(base.toString(2).length) * b.v > MAX_POWER_BITS) {
          throw new CalcError("arithmetic", `the result is larger than ${MAX_POWER_BITS} bits`);
        }
        return int(a.v ** b.v, hex);
      }
    }
  }
  const x = Number(a.v);
  const y = Number(b.v);
  if (y === 0 && (op === "/" || op === "%")) throw new CalcError("arithmetic", op === "/" ? "division by zero" : "modulo by zero");
  const r = op === "+" ? x + y : op === "-" ? x - y : op === "*" ? x * y : op === "/" ? x / y : op === "%" ? x % y : x ** y;
  if (Number.isNaN(r)) throw new CalcError("arithmetic", "the result is not a real number");
  if (!Number.isFinite(r)) throw new CalcError("arithmetic", "the result is too large");
  return num(r);
}

export interface Row {
  /** 1-based line in the block. */
  line: number;
  /** The variable assigned on this line. */
  name?: string;
  /** The result as shown. */
  value?: string;
  /** The result is a number (shown right-aligned). */
  numeric?: boolean;
  error?: string;
}

/** Runs a block: one row per line with an expression, in order. A failing line does not stop the rest. */
export function runBlock(source: string): Row[] {
  const scope = new Scope();
  const rows: Row[] = [];
  source.split(/\r?\n/).forEach((text, i) => {
    const name = assignedName(text);
    try {
      const st = parseLine(text);
      if (!st) return;
      const v = evaluate(st.expr, scope);
      if (st.name) {
        scope.vars.set(st.name, v);
        scope.failed.delete(st.name);
      }
      rows.push({ line: i + 1, name: st.name, value: format(v), numeric: v.t !== "str" });
    } catch (e) {
      if (name) {
        scope.vars.delete(name);
        scope.failed.add(name);
      }
      // A formula must never break the note: anything unexpected is shown as an error too.
      const error = e instanceof CalcError ? e.message : `Internal error: ${e instanceof Error ? e.message : String(e)}`;
      rows.push({ line: i + 1, name, error });
    }
  });
  return rows;
}
