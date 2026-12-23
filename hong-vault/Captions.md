# System

Run **Number headings**: the captions get numbers, and the links to them follow, here and in
[[Captions links]]. Then add another `Figure:` line above the first one and run it again.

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

The first part is the top heading's number: [[#^fig-irq]].
