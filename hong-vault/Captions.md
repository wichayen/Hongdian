# System

Try it:

1. Run **Number headings**. The captions below get numbers, and the links to them follow, here
   and in [[Caption links]].
2. Right-click an empty line and choose **Hongdian → Add Figure**: a new caption, already
   numbered. The ones after it move up by one.
3. Right-click in a sentence and choose **Hongdian → Add link to Figure…**, then pick one.

See [[#^fig-block]] and [[#^tab-regs]]. [[#^fig-block|This link]] has its own text, so it stays.

## Structure

```mermaid
graph LR
  CPU --> BUS --> TIMER
```

Figure: Block diagram ^fig-block

## Registers

Table: Register map ^tab-regs

| Register | Offset |
|---|---|
| CTRL | 0x00 |
| STATUS | 0x04 |

# Timing

```mermaid
sequenceDiagram
  CPU->>TIMER: start
  TIMER-->>CPU: irq
```

Figure: Start and interrupt ^fig-irq

The first part of the number is the top heading's: [[#^fig-irq]].

Not a caption, as it has no colon after the number: Figure 1 shows the blocks.
