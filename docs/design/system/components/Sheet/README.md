# Sheet

Edge panel. On mobile the sidebar slides from the left and the inspector rises from the bottom.

- Right or left sheet: full height, `layout-inspector` wide. Bottom sheet: `radius-dialog` top corners and a grip.
- Enter with `spring.gentle`. On touch, a swipe towards its own edge closes it (bottom: down, left: left, right: right). The panel tracks the finger 1:1 and the scrim thins with it; released early it returns, flicked it leaves at the speed of the flick. Inside a scrolled list, the list scrolls first.
