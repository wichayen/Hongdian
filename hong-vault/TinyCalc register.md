# TinyCalc register

A register's reset value from its bit table. Try it: change a reset bit from `(0)` to `1`.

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

How it works:

1. `CONCAT` joins the reset bits of both `RST` rows, from bit 31 to bit 0.
2. `SUBSTITUTE` takes the brackets off `(0)`.
3. `BIN2HEX` turns the 32 bits into 8 hex digits.
4. The last line adds `0x` and the `_` in the middle. The lines above it end with `;`, so only
   this one is shown.
