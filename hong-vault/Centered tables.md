# Centered tables

## Try it

Right-click in this table and choose **Hongdian → Align table center**. **Reset table align**
puts it back.

| Signal | Width |
| ------ | ----- |
| clk    | 1     |
| data   | 32    |

## A centered table

The line that centers it is hidden in Live Preview. Move the cursor onto it, or switch to source
mode, to see it.

<!-- table-align: center -->

| Register | Offset |
| -------- | ------ |
| CTRL     | 0x00   |
| STATUS   | 0x04   |

## What is written in the note

```markdown
<!-- table-align: center -->

| Register | Offset |
|---|---|
```

## With a caption

The caption goes above the line, so that the table stays centered.

Table: Interrupts ^tab-irq

<!-- table-align: center -->

| Number | Source |
|---|---|
| 0 | Timer |
| 1 | UART |

## With column widths

The widths come from the Cult Wide Tables plugin. Without that plugin, this table is only
centered.

<!-- table-align: center -->
<!-- col-widths: 160 420 -->

| Field | Description |
|---|---|
| EN | Starts the timer |
| IE | Lets it raise an interrupt |
