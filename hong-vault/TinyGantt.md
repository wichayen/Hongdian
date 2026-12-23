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

## The shortest chart

No title, header row or groups: just a task, a start and an end.

```tinygantt
Write the spec,2027-01-04,3d
Review it,2027-01-07,2d
Publish,2027-01-11
```

## Two weeks, day by day

`scale: day` shows each date and shades the weekends. `today:` puts the dashed line on a date of
your choice; without it, the line is at the computer's date.

```tinygantt
title: Sprint 12
scale: day
today: 2027-01-13
task,start,end,group
Planning,2027-01-11,1d,Meetings
Timer driver,2027-01-11,4d,Development
UART driver,2027-01-13,5d,Development
Test on the board,2027-01-18,3d,Test
Fix what the test finds,2027-01-20,2d,Development
Demo,2027-01-22,,Meetings
```

## A board, from schematic to release

Lengths in weeks, a milestone at the end of each phase, and a `#` line that is not drawn.

```tinygantt
title: Controller board, rev A
scale: week
task,start,end,group
Schematic,2027-01-04,3w,Design
Layout,2027-01-25,3w,Design
Design review,2027-02-12,,Milestones
# The factory is closed from 15 to 19 February
PCB fabrication,2027-02-22,2w,Manufacturing
Assembly,2027-03-08,1w,Manufacturing
Boards arrive,2027-03-15,,Milestones
Bring-up,2027-03-15,2w,Test
Temperature test,2027-03-29,2w,Test
Release,2027-04-12,,Milestones
```

## A year by month

```tinygantt
title: FPGA project 2027
scale: month
today: 2027-05-17
task,start,end,group
Requirements,2027-01-04,2027-02-12,Plan
RTL design,2027-02-01,2027-06-30,Build
Simulation,2027-03-15,2027-08-13,Verify
Timing closure,2027-07-01,2027-09-15,Build
Lab validation,2027-08-16,2027-11-12,Verify
Production release,2027-12-01,,Milestones
```

## Several years

`scale: year` shows the quarters.

```tinygantt
title: Product roadmap
scale: year
task,start,end,group
Generation 1: sales,2026-04-01,2028-03-31,Generation 1
Generation 1: support only,2028-04-01,2030-03-31,Generation 1
Generation 2: development,2027-04-01,2028-03-31,Generation 2
Generation 2: launch,2028-04-03,,Generation 2
Generation 2: sales,2028-04-03,2030-12-31,Generation 2
```

## Milestones only

```tinygantt
title: Dates to keep
scale: week
Order long-lead parts,2027-01-15
Freeze the schematic,2027-02-05
Send the board files,2027-02-26
Ship the first samples,2027-04-09
```

## Who does what

The group can be anything that should share a colour, such as a team.

```tinygantt
title: Work by team
task,start,end,group
Register map,2027-01-04,1w,Hardware
Driver interface,2027-01-06,1w,Firmware
RTL,2027-01-11,3w,Hardware
Driver,2027-01-13,3w,Firmware
Test plan,2027-01-11,2w,Test
System test,2027-02-03,2w,Test
```

## Thai and Japanese

```tinygantt
title: แผนงาน / 開発計画
scale: week
task,start,end,group
สำรวจความต้องการ,2027-01-04,2w,วางแผน
ออกแบบวงจร,2027-01-18,3w,ออกแบบ
基板設計,2027-02-01,3w,設計
評価,2027-02-22,2w,試験
ส่งมอบ,2027-03-08,,ส่งมอบ
```

## Columns in another order

With a header row naming them. `phase`, `name`, `from` and `to` work too, dates may have `/`, and
a cell with a comma is in quotes.

```tinygantt
scale: day
phase,name,from,to
Build,"Board, rev B",2027/01/04,2027/01/08
Build,Firmware,2027/01/06,1w
Test,Bring-up,2027/01/13,2027/01/15
```

## Rows with a mistake

A row that cannot be read is named under the chart; the others are still drawn.

```tinygantt
task,start,end,group
Good row,2027-01-04,1w,Work
No such date,2027-02-30,1w,Work
Ends before it starts,2027-01-20,2027-01-10,Work
Another good row,2027-01-11,1w,Work
```
