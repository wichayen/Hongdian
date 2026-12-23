# システム

Try it: run **Number headings**. `図` and `表` are numbered without a space (`図1.1`), and the
colon may be `:` or `：`. Other words can be set under **Caption labels** in the settings.

[[#^fig-kousei]]と[[#^tab-reg]]を参照。

```mermaid
graph LR
  CPU --> バス --> タイマー
```

図：ブロック図 ^fig-kousei

表：レジスタ一覧 ^tab-reg

| レジスタ | オフセット |
|---|---|
| CTRL | 0x00 |
| STATUS | 0x04 |
