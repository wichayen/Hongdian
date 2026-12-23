# TinyCalc tables

A Markdown table in a `tinycalc` block is shown as a table. `A1` is the first column of the first
row under the header.

## Formulas in cells

A cell that starts with `=` shows its result.

```tinycalc
BASE = 0x4000_0000;
| Register | Offset | Address |
|:--|--:|--:|
| CTRL | 0x00 | =BASE + B1 |
| STATUS | 0x04 | =BASE + B2 |
| IRQ | =B2 + 4 | =BASE + B3 |
```

## Totals over a range

```tinycalc
| Block | LUTs | Registers |
|:--|--:|--:|
| Timer | 120 | 64 |
| UART | 310 | 145 |
| SPI | 205 | 98 |
| **Total** | =SUM(B1:B3) | =SUM(C1:C3) |

LARGEST = MAX(B1:B3)
SHARE = ROUND(LARGEST / B4 * 100, 1)
```

## Reading cells below the table

```tinycalc
| Register | Address |
|---|---|
| CTRL | 0x00 |
| STATUS | 0x04 |

A2 & " is at " & B2
B2 + 4
```

## An error in a cell

Hover over `#ERROR` to see why.

```tinycalc
| Value | Half |
|---|---|
| 10 | =A1 / 2 |
| ten | =A2 / 2 |
```
