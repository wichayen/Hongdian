# TinyCalc basics

A `tinycalc` code block shows its results in place of its code. Click into a block, or switch to
source mode, to edit it. The note's text is never changed.

## Arithmetic

```tinycalc
10 + 20
100 / 4
10 / 4
10 % 3
(10 + 20) * 2
2 ^ 8
```

## Variables and comments

Variables are local to their block. `#` starts a comment.

```tinycalc
# Address space of a 16-bit bus
WIDTH = 16
SIZE = 2 ^ WIDTH
KIB = SIZE / 1024
```

## Hex, binary and 64-bit values

A result computed from hex is shown in hex. Integers stay exact at any size.

```tinycalc
BASE = 0x4000_0000
STATUS = BASE + 0x04
FLAGS = 0b1111_0000
MAX64 = 2 ^ 64 - 1
```

## Text

```tinycalc
NAME = "CTRL"
NAME & "_REG"
"Offset " & 0x10
```

## Hidden lines

A line ending with `;` runs but is not shown: only `AREA` is.

```tinycalc
W = 12;
H = 30;
AREA = W * H
```

## Errors

An error stays on its line; the other lines still run.

```tinycalc
A = 10
B = A / 0
C = B + 1
D = A * 2
```
