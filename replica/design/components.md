# Components: Sketchboard

Tokens: `tokens.css` (light default, `data-theme="dark"` or system dark). Icons: Lucide (MIT). UI font Inter; canvas handwriting font Caveat (both open licence, bundled with `@fontsource`). No raw hex in components, only `var(--color-*)`.
Names, labels and empty-state copy are written fresh; the accent is teal, a placeholder that replica-brand can change.

## Look in one paragraph
Warm paper background, ink-dark text, one teal accent. Soft rounded corners (10px controls, 16px panels), thin warm-grey borders, light shadows. Toolbar floats at the top centre; properties panel floats on the left; menus and dialogs are plain cards. The canvas text uses a handwriting font; all UI text is Inter.

## ToolButton (toolbar)
  variants  tool (toggle), action (one-shot)
  sizes     36px square (44px on touch)
  states    default, hover (surface bg), active/selected (accent bg, on-accent icon), focus-visible (2px ring), disabled, locked-tool (small lock dot)
  tokens    radius md, icon 20px, tooltip with name and shortcut
  a11y      real <button>, aria-pressed for toggles, aria-label with shortcut, arrow keys move between tools
  used on   S01

## Toolbar
  layout    centred row, 44px high, surface bg, border, shadow card, radius lg; groups divided by a 1px border line
  contents  lock toggle | hand, select, rectangle, diamond, ellipse, arrow, line, draw, text, sticky, eraser | more-tools
  a11y      role="toolbar", roving tabindex
  used on   S01

## PropertiesPanel
  layout    floating left, 232px wide, surface bg, radius lg, shadow card, shows only when a shape or a drawing tool is selected
  sections  Stroke (6 ink swatches + custom), Background (swatches + none), Fill style (segmented), Stroke width (segmented), Roughness (segmented), Corners (segmented), Opacity (slider), Layer order, Duplicate, Delete
  states    single value, mixed values (shows a dash), nothing selected (shows tool defaults)
  a11y      each group has a label; swatches are radio buttons with colour names
  used on   S01

## Swatch
  variants  ink colour, background colour, transparent (checkerboard)
  states    default, hover, selected (2px ring offset 2px), focus-visible, disabled
  size      24px circle or rounded square

## SegmentedControl
  options   2 to 4 icon or text buttons in one pill; one selected (accent bg)
  a11y      role="radiogroup", arrow keys, visible selected state not by colour alone (icon fill changes)

## Slider (opacity)
  states    default, hover, dragging, focus-visible, disabled; shows value as text; step 10

## Toggle (switch)
  states    off, on, focus-visible, disabled; label always visible
  used on   S03 (background, dark mode, include drawing data), S02 (theme)

## TextInput
  states    default, hover, focus (accent border + ring), error (danger border + message), disabled
  border    border-input (meets 3:1)
  used on   S03 file name, S08 command search, S09 find

## Button
  variants  primary (accent), secondary (surface + border), ghost, danger
  sizes     sm 32, md 40, lg 48
  states    default, hover, active, focus-visible, disabled, loading (keeps label for screen readers)
  used on   S03 Download / Copy, S04, S07

## Menu (main menu, context menu, more-tools)
  layout    card, radius lg, shadow pop, 8px padding; item = icon, label, shortcut on the right
  states    item hover and keyboard-highlight (surface bg), disabled, destructive item (danger text, e.g. Reset canvas), submenu
  a11y      role="menu", type-ahead, Esc closes and returns focus to the trigger
  used on   S02, S02b, right-click

## Dialog
  layout    centred card, max 560px, radius lg, shadow pop, backdrop 40% ink; header with title and close button
  states    open, closing; Esc and backdrop click close; focus trapped and restored
  used on   S03 export (two-column on wide screens: preview left, options right; stacked on mobile), S04 share, S10 help

## Sidebar (library and others)
  layout    right drawer 320px, surface bg, border left; tab row at top (search, library, ...), close button
  states    open, closed; empty state with fresh copy and a "Browse libraries" button; filled grid of 3 columns
  used on   S07

## Toast
  variants  info, success, error; bottom-centre, auto-dismiss 4s (errors stay until closed), role="status" or "alert"

## ZoomControls and UndoRedo
  zoom      "−", percent (click resets to 100%), "+"; minimap toggle
  undo/redo two icon buttons, disabled when empty
  used on   S01 bottom-left

## CommandPalette
  layout    dialog with search input on top and result list; arrow keys + Enter; shows shortcut hints
  states    open, no results (fresh copy), loading not needed
  used on   S08

## WelcomeScreen (empty canvas)
  contents  app name in handwriting font, one line saying drawings live in this browser and to save a file, three actions: Open, Help, Save file. Copy written fresh, not copied.
  used on   S01 empty state

## Canvas selection UI
  selection box 1px accent line, 8px square handles (white fill, accent border), rotate handle above; hover outline 1px accent at 50%
  text editor   textarea overlay, same font size and zoom as the element, no border while editing, accent caret

## CollaboratorCursor (phase 3 only)
  pointer arrow in the user's colour + name tag; skip until collaboration is built

## Keyboard and screen reader notes
Every tool has a single-key shortcut shown in its tooltip. Focus order: menu button, toolbar, canvas, panel, bottom controls. All dialogs and menus trap and restore focus. The canvas gets role="application" with an aria-label; actions on the canvas also exist as menu items so they are reachable without a mouse.
