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
