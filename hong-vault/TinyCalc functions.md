# TinyCalc functions

Every function, one per line. Each comment is the result the line shows: switch to source mode to
compare. Names may be in lower case too.

## Math

```tinycalc
SUM(10, 20, 30)  # 60
MIN(10, 20, 5)  # 5
MAX(10, 20, 5)  # 20
ABS(-10)  # 10
ROUND(3.14159, 2)  # 3.14
CEIL(10.2)  # 11
FLOOR(10.8)  # 10
POW(2, 8)  # 256
SQRT(256)  # 16
LOG2(1024)  # 10
```

## Number conversion

The second number is a width in bits.

```tinycalc
HEX2DEC("FF")  # 255
BIN2DEC("11111111")  # 255
DEC2HEX(255)  # FF
DEC2HEX(255, 16)  # 00FF
DEC2BIN(15, 8)  # 00001111
HEX2BIN("FF")  # 11111111
BIN2HEX("11111111")  # FF
```

## Bitwise

`NOT` needs a width in bits.

```tinycalc
AND(0xFF, 0x0F)  # 0xF
OR(0xF0, 0x0F)  # 0xFF
XOR(0xFF, 0x0F)  # 0xF0
NOT(0x0F, 8)  # 0xF0
LSHIFT(1, 4)  # 0x10
RSHIFT(16, 2)  # 0x4
```

## Register bits

Bit positions start at 0.

```tinycalc
BIT(7)  # 0x80
MASK(15, 8)  # 0xFF00
GETBIT(0xFF, 3)  # 1
GETBITS(0xABCD, 7, 4)  # 0xC
SETBIT(0x00, 7)  # 0x80
CLEARBIT(0xFF, 7)  # 0x7F
```

## Text

Positions in text start at 1.

```tinycalc
CONCAT("A", "B", "C")  # ABC
LEFT("REGISTER", 3)  # REG
RIGHT("REGISTER", 3)  # TER
MID("REGISTER", 3, 3)  # GIS
LEN("REGISTER")  # 8
UPPER("control")  # CONTROL
LOWER("CONTROL")  # control
TRIM("  CTRL  ")  # CTRL
REPLACE("REG_A", 5, 1, "B")  # REG_B
SUBSTITUTE("REG_A", "A", "B")  # REG_B
REPEAT("0", 4)  # 0000
FIND("B", "ABC")  # 2
PADLEFT("FF", 8, "0")  # 000000FF
PADRIGHT("REG", 6, "_")  # REG___
```
