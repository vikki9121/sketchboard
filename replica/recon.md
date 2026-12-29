# Recon map: Excalidraw (web)

Scope: the free web app at excalidraw.com: infinite canvas editor, local save, export, libraries, shareable links, live collaboration. Excalidraw+ (cloud workspace, presentations, AI) is mapped only as should/could rows.
For: the user's own use (personal tool). Not for sale.
Date: 2026-12-29

> Read this first: Excalidraw is MIT licensed and self-hostable (public docs and Docker image exist). If the goal is "a whiteboard I control", forking or self-hosting is far cheaper than a rebuild. This map is for a clean-room rebuild, so it is built from public docs and reviews, not from the code.

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | marketing / app | https://excalidraw.com/ | page needs JavaScript. Fetched copy gave only the title "Free, collaborative whiteboard", so no screenshots were taken |
| 2 | pricing page | https://plus.excalidraw.com/pricing | Free vs Plus ($6/user/mo annual); gating tells us what is premium |
| 3 | Plus / teams page | https://plus.excalidraw.com/excalidraw-for-teams | presentations, PDF and PPTX export, libraries stored in browser vs server |
| 4 | how to start | https://plus.excalidraw.com/how-to-start | shortcuts, command palette (Cmd/Ctrl+/), search (Cmd/Ctrl+F), link (Cmd/Ctrl+K); free drawings kept in LocalStorage, shared drawings E2EE |
| 5 | feature list (public README) | https://github.com/excalidraw/excalidraw/ | README text only. No source read |
| 6 | blog | https://plus.excalidraw.com/blog/one-year-of-excalidraw | encryption, libraries directory, file system integration |
| 7 | third-party how-to | https://www.lilachbullock.com/how-to-use-excalidraw/ | two link kinds: live room and read-only; frames as slides |
| 8 | sharing guide | https://community.sketch-your-mind.com/t/sharing-your-work-via-excalidraw/1613 | link is a snapshot, later edits do not update it |
| 9 | reviews | https://www.producthunt.com/products/excalidraw/reviews | loved: shortcuts, library, dark mode, E2EE. Missing: tables, standard icons. Collab did not autosave |

| 10 | the live app, viewed in the built-in browser | https://excalidraw.com/ | 2026-12-29. Opened menus and dialogs, drew one local rectangle. No account, no link created, no session started. 8 screenshots in `screens/`. No JS or network read |

Not done: no sign-in to any account, no walkthrough video. Screens marked (observed) were seen on 2026-12-29; those marked (inferred) come from docs and reviews. Not opened on purpose: the "Start session" and "Export to Link" buttons, because they send data to Excalidraw's servers.

## Core loop

Open the page, sketch a hand-drawn-style diagram with shapes, arrows and text, then share it as a link or export it, with no account.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Canvas editor | `/` | draw and edit the scene | top toolbar (lock-tool toggle, hand, select, rectangle, diamond, ellipse, arrow, line, draw, text, sticky note, eraser, more tools), floating left properties panel (stroke, background, settings, duplicate, delete, more), bottom-left zoom % + minimap + undo/redo, bottom-right help and encryption badge, top-right Share and sidebar buttons | empty with welcome screen and storage warning (observed), filled with selection handles and the flowchart hint (observed), dark mode (inferred) |
| S02 | Main menu | hamburger top-left | Open (Ctrl+O), Save to..., Export image (Ctrl+Shift+E), Live collaboration, Command palette (Ctrl+/), Find on canvas (Ctrl+F), Help (?), Reset the canvas, links to Excalidraw+, GitHub, X, Discord, Sign up, Preferences, Theme (light/dark/system), language, canvas background colour | menu list | open (observed) |
| S02b | More tools menu | three-dot button in toolbar | Insert image (9), Frame tool (F), Web Embed, Draw to shape (Shift+X), Laser pointer (K), Bucket fill (B), Generate: Text to diagram (AI), Mermaid to Excalidraw, Wireframe to code (AI) | menu list | open (observed) |
| S03 | Export image dialog | menu or Ctrl+Shift+E | export PNG or SVG, or copy | live preview on the left; right panel: PNG/SVG switch, file name, scale 1x/1.25x/2x/3x, Background toggle, Dark mode toggle, Include drawing data toggle, Download PNG and Copy buttons | default (observed) |
| S04 | Share dialog | Share button top-right | start live session or export a read-only link | one modal: "Live collaboration" blurb on end-to-end encryption + Start session button, divider "Or", "Shareable link" + Export to Link button | not shared (observed), sharing, link created, error "couldn't create share link" (inferred) |
| S05 | Live collaboration session | URL with room id and key in the hash | multi-user editing | collaborator cursors and names, username prompt, laser pointer | joining, active, disconnected (inferred) |
| S06 | Read-only shared link view | URL with `#json=` id and key | open a snapshot copy of a scene | same canvas, loaded scene | loading, loaded, bad or missing key (inferred) |
| S07 | Right sidebar (Library) | sidebar button top-right | save and reuse element groups, import public libraries | sidebar with 4 tab icons (search, library, plus two more I did not open), three-dot menu, empty text "No items added yet", Browse libraries button | empty (observed), filled (inferred) |
| S08 | Command palette | Cmd/Ctrl+/ | run actions by name | search input, result list | open, no match (inferred) |
| S09 | Find in scene | Cmd/Ctrl+F | text search on canvas | search input, match list | none, matches (inferred) |
| S10 | Help / shortcuts | help icon bottom right, or ? | links (Documentation, blog, issue tracker, YouTube) and keyboard shortcuts in Tools and Editor columns | modal | open (observed) |
| S11 | Link editor | Cmd/Ctrl+K on an element | link to an element or URL | URL input | open (inferred) |
| S12 | Text-to-diagram / AI (Plus-leaning) | menu (inferred) | generate diagram from text | prompt box | Unknown. Marked guess |

Plus-only screens (workspace dashboard, scene search Cmd/Ctrl+P, presentations): out of scope except as could rows.

## Flows

```
F01 Quick sketch
    S01 -> pick tool (key shortcut or toolbar) -> draw -> style in properties panel
    happy path clicks: 3 to first shape
    edge: undo/redo, select and group, snap to grid, text inside shape, arrow binding to shapes

F02 Save and reopen locally
    S01 (autosave to browser storage) -> S02 save to disk (.excalidraw JSON) -> S02 open file
    happy path clicks: 2
    edge: browser storage cleared (reviews and docs warn it is not permanent), file picker unsupported

F03 Export image
    S01 -> S02 or shortcut -> S03 -> PNG / SVG / clipboard
    happy path clicks: 3
    edge: selection only vs whole scene, transparent background, embed scene data

F04 Share a snapshot link
    S01 -> S02 -> S04 create link -> copy -> recipient opens S06
    happy path clicks: 3
    edge: later edits do not update the link, backend unavailable, key missing from link

F05 Live collaboration
    S01 -> S04 start session -> copy link -> guest opens S05 -> both edit
    happy path clicks: 3 for host, 1 for guest
    edge: guest sets a name, host stops session, reconnect, simultaneous edits to same element, review complaint: work not saved automatically

F06 Reuse shapes from a library
    S07 browse/add -> drop on S01; or select shapes -> add to library
    happy path clicks: 2
    edge: library import/export, public libraries directory
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| Toolbar tool button | select, rectangle, diamond, ellipse, arrow, line, free-draw, text, image, eraser, hand | default, active, hover, locked tool | S01 |
| Properties panel | stroke, background, fill style (hachure, cross-hatch, solid), stroke width, roughness, edges, font, opacity, layers | default, multi-select mixed values | S01 |
| Canvas element | shapes, arrows (with binding), text, images, free-draw, frames | selected, hovered, editing, locked | S01 |
| Dialog / modal | export, share, help | open, closed | S03 S04 S10 |
| Menu | main menu, context menu | open | S02 |
| Collaborator cursor | with name label, laser pointer | idle, moving | S05 |
| Toast | error, info | visible | S04 |
| Zoom / undo-redo controls | | default, disabled | S01 |
| Theme toggle | light, dark | | S02 |

## Inferred data model

The free app is local-first; most state is a single JSON document, not rows. Entities below matter if the clone adds accounts or a server.

```
Scene       elements[], appState (view, theme, grid), files{} (image blobs by id)
            evidence: README "open format .excalidraw JSON", docs on export
            confidence: high

Element     id, type (rectangle|diamond|ellipse|arrow|line|freedraw|text|image|frame),
            x, y, width, height, angle, style fields (stroke, fill, width, roughness, opacity),
            version, versionNonce (for merging), isDeleted, groupIds, boundElements, link
            evidence: S01 properties panel, collaboration conflict behaviour, link feature (S11)
            confidence: medium (version fields are a guess from how collab must merge)

Library     items[] (each a set of elements)
            evidence: S07, blog post on library
            confidence: high

Room        id, encryption key (kept in URL hash, never sent to server), socket participants
            evidence: S05 URL shape, E2EE claim in README and how-to
            confidence: medium

SharedLink  id, encrypted scene blob, key in URL hash
            evidence: F04, "#json=id,key" form on blog, "snapshot, not live" in sharing guide
            confidence: high

(Plus, optional) User, Workspace, Folder, SceneRecord
            evidence: pricing page "unlimited scenes", "saved on server"
            confidence: guess
```

Relationships: Scene 1-n Element; Scene 0-n image Files; User 1-n Scene (Plus only); Room 1-1 Scene (live copy); SharedLink 1-1 frozen Scene copy.

## Feature matrix

See `features.csv`. 44 rows. Must: 20, should: 8, could: 16, of which 5 are marked skip (cannot be cloned).

## Out of scope (cannot or should not be cloned)

- The hosted collab and share-link backend and its users (you would run your own).
- The public libraries directory content (community-owned art).
- Excalidraw+ hosted workspace, voice hangouts, AI service, and its billing.
- The hand-drawn rendering font and brand assets (use your own font and name).
- Anything from the app's source code: not read for this map.

## Size

Screens 12 (13 with AI), flows 6, entities 5 (2 only if Plus-like accounts are added).
Hard parts: canvas rendering and hit-testing with the sketchy look, arrow binding and element transforms, realtime multi-user merge, end-to-end encryption with key in the URL hash, undo/redo with multiple users.
Size: L for a faithful editor with collaboration; M if collaboration is dropped. Honest alternative: self-host the MIT original (S).
