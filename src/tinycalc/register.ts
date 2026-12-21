// Register reset value from a bit table: rows that start with "bit" give each column's bit
// position, and the "RST" row below a bit row gives those bits' reset values (0, 1, (0) or
// (1)). A register may be split over several bit rows (31..16, then 15..0).

import { CalcError, type Value } from "./values";
import { type Table, plain } from "./table";

const WIDTHS = [8, 16, 32, 64];

/** "bits 3, 8-15" */
function bitList(bits: number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < bits.length; ) {
    let j = i;
    while (j + 1 < bits.length && bits[j + 1] === bits[j] + 1) j++;
    parts.push(i === j ? `${bits[i]}` : `${bits[i]}-${bits[j]}`);
    i = j + 1;
  }
  return `${bits.length === 1 ? "bit" : "bits"} ${parts.join(", ")}`;
}

export function resetValue(table: Table): Value {
  const reset = new Map<number, bigint>();
  let positions: (number | null)[] | null = null; // the bit of each column, from the last bit row
  let bitRows = 0;
  for (const row of [table.header, ...table.rows]) {
    const label = plain(row[0] ?? "").toLowerCase();
    if (label === "bit") {
      bitRows++;
      positions = row.slice(1).map((cell) => {
        const text = plain(cell);
        if (text === "") return null;
        if (!/^[0-9]+$/.test(text)) throw new CalcError("register", `"${text}" in a bit row is not a bit number`);
        return Number(text);
      });
    } else if (label === "rst" && positions) {
      positions.forEach((bit, i) => {
        if (bit === null) return;
        const text = plain(row[i + 1] ?? "");
        const m = /^\(?([01])\)?$/.exec(text);
        if (!m) throw new CalcError("register", `bit ${bit} has reset value "${text}"; use 0, 1, (0) or (1)`);
        if (reset.has(bit)) throw new CalcError("register", `bit ${bit} appears twice`);
        reset.set(bit, BigInt(m[1]));
      });
    }
  }
  if (!bitRows) throw new CalcError("register", 'the table has no "bit" row');
  if (!reset.size) throw new CalcError("register", 'the table has no "RST" row under a "bit" row');

  const top = Math.max(...reset.keys());
  const missing = Array.from({ length: top + 1 }, (_, b) => b).filter((b) => !reset.has(b));
  if (missing.length) throw new CalcError("register", `${bitList(missing)} ${missing.length === 1 ? "has" : "have"} no reset value`);

  let v = 0n;
  for (const [bit, r] of reset) v |= r << BigInt(bit);
  const width = WIDTHS.find((w) => w > top) ?? Math.ceil((top + 1) / 4) * 4;
  return { t: "int", v, hex: true, width };
}
