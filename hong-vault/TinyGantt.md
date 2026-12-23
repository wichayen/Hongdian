# TinyGantt

A `tinygantt` block is drawn as a timeline. Try **Day**, **Week**, **Month** and **Year** above the chart,
hover a bar for its dates, and change a date below to see the chart follow.

```tinygantt
title: Project plan
task,start,end,group
Survey current boards,2026-12-28,2027-01-22,Check first
Draft support contract,2027-01-04,2w,In proposal
Kick-off review,2027-01-25,,Milestones
Add partner list,2027-02-26,2027-04-02,If replies are late
```

- `task,start,end,group`: one row per task. The end day is included.
- An end can be a length: `10d`, `2w`.
- No end: a milestone (the diamond).
- Each group has its own colour, named in the legend.
- Optional lines before the rows: `title:`, `scale: week` (`day`, `week`, `month`, `year`), `today: 2027-01-10`.

Columns in another order, with a header row naming them, and a cell with a comma in quotes:

```tinygantt
scale: day
group,task,start,end
Build,"Board, rev B",2027-01-04,2027-01-08
Build,Firmware,2027-01-06,1w
Test,Bring-up,2027-01-13,2027-01-15
```
