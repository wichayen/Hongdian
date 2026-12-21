// Walks a TinyCalc expression tree.

import type { BinaryOp, Node } from "./parse";
import { resetValue } from "./register";
import type { Table } from "./table";
import { CalcError, type Value, format, int, num, numeric, str } from "./values";

/** The variables of one block, and the table that cell references read. */
export class Scope {
  readonly vars = new Map<string, Value>();
  /** Variables whose last assignment failed: using one names the cause, not "not defined". */
  readonly failed = new Set<string>();
  /** The nearest table above the line being worked out. */
  table: Table | null = null;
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
      if (!scope.table) throw new CalcError("reference", `${node.ref} needs a table above it in the block`);
      return scope.table.cell(node.ref);
    case "call":
      return call(node.name, node.args, scope);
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

function call(name: string, args: Node[], scope: Scope): Value {
  switch (name) {
    case "RESET":
      if (args.length) throw new CalcError("function", "RESET() takes no arguments");
      if (!scope.table) throw new CalcError("reference", "RESET() needs a register table above it in the block");
      return resetValue(scope.table);
  }
  throw new CalcError("function", `${name}() is not a TinyCalc function`);
}
