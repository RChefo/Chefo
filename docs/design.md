# Chefo design notes

![Basil, Ember and Saffron concept sketches](directions.png)

The first sketches explored a leaf with code brackets, a chef with a terminal prompt, and a letter C drawn with a pan handle. **Ember** ties the name to the act of writing code even at small sizes. The chef’s toque, persimmon shell and dark visor work without a surrounding tile. The full illustration adds a laptop and coffee only where there is room.

## Workbench

The toolbar gives file search a permanent place by default. The previous back, forward, split and command palette actions remain available, and the layout is still editable. The activity rail uses custom line glyphs, an inset frame and a position marker so the current view is recognizable without relying on hue. File tabs and panels use the same rounded shoulders and thin alignment lines.

The two-column Welcome view brings recent projects and walkthroughs alongside local actions. Below 600 pixels of available editor width the actions flow into one column. The illustration yields its space to the text at the smallest widths. Action buttons, keyboard focus, reduced motion, user themes and the standard high-contrast themes remain part of the design.

## Palettes

Ember balances graphite surfaces with a warm accent and muted green, blue and gold syntax tokens. Flour uses cream paper and a much darker accent to keep small text readable.

![Chefo Flour](flour.png)

The SVG masters live in [the product extension](../theia-extensions/product/src/browser/icons/ember.svg) and [brand](../brand/studio.svg). Run `yarn brand` after changing them. It regenerates the welcome illustration, splash, preload, ten-size Windows icon and installer bitmap. Keep generated assets in sync with their sources.
