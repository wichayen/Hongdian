# TinyCalc

A `tinycalc` code block shows its results in place of its code. Switch to source mode to
see and edit the formulas.

```tinycalc
10 + 20
50 - 10
100 / 4
(10 + 20) * 2
```

Variables are local to their block:

```tinycalc
# Calculate total address space
WIDTH = 16
SIZE = 2 ^ WIDTH
KIB = SIZE / 1024
```

Hex in, hex out; 64-bit values stay exact:

```tinycalc
BASE = 0x4000_0000
CTRL = BASE + 0x00
STATUS = BASE + 0x04
MAX64 = 2 ^ 64 - 1
```

Text joins with `&`:

```tinycalc
NAME = "CTRL"
NAME & "_" & "REG"
"Offset " & 0x10
```

Errors stay on their line:

```tinycalc
A = 10
B = A / 0
C = B + 1
D = A * 2
```

Tables show as tables; `=` cells are formulas, and `A1`-style names read cells:

```tinycalc
BASE = 0x4000_0000
| Register | Offset | Address |
|:--|--:|--:|
| CTRL | 0x00 | =BASE + B1 |
| STATUS | 0x04 | =BASE + B2 |
| IRQ | =B2 + 4 | =BASE + B3 |

"Last register: " & A3 & " at " & C3
```

A register's reset value, Excel style: join the RST cells, then convert. Lines ending
with `;` run but are not shown:

```tinycalc
| **bit** | **31** | **30** | **29** | **28** | **27** | **26** | **25** | **24** | **23** | **22** | **21** | **20** | **19** | **18** | **17** | **16** |
| :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| RST | (0) | (0) | (0) | (0) | (0) | (0) | (0) | (0) | (0) | (0) | (0) | (0) | (0) | (0) | (0) | (0) |
| **bit** | **15** | **14** | **13** | **12** | **11** | **10** | **9** | **8** | **7** | **6** | **5** | **4** | **3** | **2** | **1** | **0** |
| RST | (0) | (0) | (0) | (0) | (0) | (0) | (0) | (0) | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |

temp = CONCAT(B1:Q1, B3:Q3);
temp = SUBSTITUTE(SUBSTITUTE(temp, "(", ""), ")", "");
hex = BIN2HEX(temp, 32);
初期値 = "0x" & LEFT(hex, 4) & "_" & RIGHT(hex, 4)
```

Functions:

```tinycalc
SUM(10, 20, 30)
DEC2HEX(255, 16)
MASK(15, 8)
GETBITS(0xABCD, 7, 4)
NOT(0x0F, 8)
PADLEFT("FF", 8, "0")
```
