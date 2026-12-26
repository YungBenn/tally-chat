# Composer

Where the user writes. Multiline input, attach, model picker, effort, output mode, send or stop, and the cost strip under it.

- Rest: `surface-raised`, hairline, `shadow-raised`. Focused: the border becomes a vivid shimmering holo edge, the signature moment of the app.
- Send is a primary icon button with holo only when there is text. While streaming it becomes Stop (secondary, filled stop icon).
- Paused by budget: `surface-sunken`, controls disabled, the budget banner sits above it.
- Effort shows rising bars, one per level; output mode is a small SegmentedControl.
- Under 640px all pickers stay on one row, 2.5rem tall: labels drop to their icons, output mode becomes a menu, and the model name truncates first.
- On home it sits in the middle; sending moves it down to the thread's dock. Under 900px it starts at the bottom, with the three latest threads above it until you type.
- Messages fade out in the 1.5rem above it.
