# PRD: Typing

- Status: Draft
- Updated: 2026-12-06
- Design: [ADR-0002](../adr/0002-platform.md)

## Problem

- The owner writes English, Swedish, and code all day.
- Stock English layouts hide Swedish letters behind slow sequences or layout
  switches.
- Stock Swedish layouts bury brackets and operators on awkward reaches and move
  letters off Dvorak positions.

## Behavior

- Owner sits at any managed host → the same custom layout is active everywhere.
- Owner types English → letters sit in Dvorak positions, and Caps Lock acts as
  Control.
- Owner types Swedish → `å`, `ä`, and `ö` (and uppercase) are one modifier key
  away without switching layouts.
- Owner writes code → brackets, operators, and symbols sit on a modifier layer
  under and around the home row so hands stay put.
- Owner holds a key down → the key repeats smoothly for cursor motion and opens
  no accent picker.

## Out of scope

- Keyboard firmware or split-keyboard keymaps: this feature covers the host OS
  layout only.
- Other operating systems or phone keyboards: see
  [ADR-0002](../adr/0002-platform.md).
