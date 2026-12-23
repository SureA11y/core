# RULE_HELPERS.md — `ctx.helpers` Reference (Canonical, repo-derived)

This is the full reference for `ctx.helpers`, the object every rule's `runInPage(ctx)`
receives (`const { helpers } = ctx`, per [`RULE_AUTHORING.md`](./RULE_AUTHORING.md) §6).
It exists because that doc's own helpers section only calls out the dozen or so most
common ones — the underlying object (`createDomHelpers()` in `src/core/dom-helpers.js`)
holds about 85 helpers plus the `dom`, `contrast` and `aria` namespaces, and several of them replace logic a new rule would otherwise
duplicate (often incorrectly — see the naming helpers below).

Read [`RULE_AUTHORING.md`](./RULE_AUTHORING.md) first for the rule contract itself
(module shape, `runInPage` constraints, occurrence reporting). This doc only covers
what each helper does and when to reach for it.

All helpers below are called as `helpers.<name>(...)` from inside `runInPage`. None of
them may be assigned to a module-scope variable and closed over — same
serialization constraint as everything else in `runInPage` (§1 of `RULE_AUTHORING.md`).

---

## 0) `dom`: reading the DOM safely

`helpers.dom` reads DOM properties and calls DOM methods in a way a page's named form controls and images can't redirect (`src/core/safe-dom.js`): `dom.parentNode(el)`, `dom.getAttribute(el, 'role')`, `dom.get(document, 'title')`, `dom.call(walker, 'nextSibling')`. Every rule reads the DOM through it; see [`RULE_AUTHORING.md`](./RULE_AUTHORING.md) §1.2 for why and how.

## 1) Query & traversal

### `queryAll(selector)` → `Element[]`

Plain `querySelectorAll(selector)` across the resolved context root(s), deduped, with
self-match included (a root element matching `selector` itself is returned, which
`querySelectorAll` alone never does). Light DOM only, and it applies neither
`excludeSelectors` (global or rule-scoped) nor the hidden-content filter: a rule that
reports what it finds should query with `queryAllSmart`, which applies both.

### `queryAllDeep(selector)` → `Element[]`

`queryAll` across the context root(s), also descending into open shadow roots (BFS over
discovered `shadowRoot`s), and leaving out excluded elements (`excludeSelectors`, global
or rule-scoped), unlike `queryAll`. It ignores `includeShadowDom` and the hidden-content
policy: it's the traversal `queryAllSmart` builds on. A rule that must know whether an
excluded element is what it finds (to say a page scrolls because of one, say) walks the
shadow roots itself.

### `queryAllSmart(selector, opts?)` → `Element[]`

**The one almost every rule should use.** Honors `engineOptions.includeShadowDom`
(shadow-aware by default), applies the default hidden-content policy (filters out
`display:none`/`hidden`/etc., content in an `[inert]` subtree, and the page behind an
open modal dialog, which the browser makes inert, unless `includeHiddenElements:true`),
and applies any rule-scoped `excludeSelectors`. A rule about how content looks (text
spacing, orientation, a moving `<marquee>`) or about the markup itself (duplicate ids)
passes `queryAllSmart(selector, { inert: true })` to keep inert content, which is still
drawn and still in the markup; the page behind a modal stays out. See `RULE_AUTHORING.md` §6.1 — write rules assuming
open shadow roots are in scope and let this helper honor the caller's choice.

`queryAllSmart(selector, { excluded: true })` keeps the elements `excludeSelectors` leaves
out, for a rule that reads the whole page as context, as `heading-order` reads a page's
outline: it must report nothing on them (`isExcluded` tells which), and the engine drops
what it does report there.

`queryAllSmart(selector, { internalsRoles: true })` also returns the custom elements whose
`ElementInternals` give them a role the selector's role attribute selectors name
(`this.attachInternals().role = 'button'`, with no role attribute naming another): no
attribute carries that role, so CSS can't find them. Each part of the selector list that is
only a role attribute selector (`[role~="button" i]`, `[role="button"]`) adds its role, and a
bare `[role]` adds every such element; other parts add nothing. The result stays in tree
order, and the hidden-content policy applies as usual. A rule that applies to a role whatever
gave it (a name rule, a landmark, a heading) passes it, and resolves the role with
`aria.getAuthorRole`; a rule that ACT scopes to the role attribute (an _explicit_ role, as
`aria-required-attr` and `aria-required-children` are) leaves it out. Internals are reached
as `getCustomElementInternals(el)` reaches them, and the elements are found once per scan.

`queryAllSmart(selector, { listenerTypes: ['click'] })` also returns the elements the opt-in
listener hook (`listenerHookScript()`, see
[`INTEGRATION.md`](./INTEGRATION.md#seeing-listeners-added-from-script-the-listener-hook))
saw a listener of one of those types on, added with `addEventListener` or set as an `on…`
property: a rule that selects `[onclick]` gets an element given a click listener from script
too. Without the hook it adds nothing and costs nothing. The result stays in tree order, and
the hidden-content policy applies as usual. The elements are found in one walk of the scope
per scan and type list (`getListenerElements(types)` returns them directly).

```js
const nodes = helpers.queryAllSmart ? helpers.queryAllSmart('img') : helpers.queryAll('img');
```

### `queryAllSource(selector)` → `Element[]`

The same query as `queryAllSmart` (shadow roots per `includeShadowDom`, context scope,
`excludeSelectors`) with no hidden-content filter: elements inside `hidden`,
`display:none`, closed `<details>` and the like are returned whatever
`includeHiddenElements` says. Only for rules that judge the markup itself rather than
what is rendered, such as a standard's tests on the generated source.
`<template>` content is not in the DOM tree and stays out. A WCAG rule should not use
it: hidden content is not presented to users.

### `getDoctypeInfo()` → `{ kind, name, publicId, systemId }`

The document's doctype, classified by HTML version. `kind` is one of:

| `kind`      | Doctype                                                                                            |
| ----------- | -------------------------------------------------------------------------------------------------- |
| `'html5'`   | name `html`, no public id, and no system id or `about:legacy-compat`                               |
| `'xhtml10'` | a public id of XHTML 1.0 (strict, transitional or frameset)                                        |
| `'xhtml11'` | any other W3C XHTML public id: XHTML 1.1, XHTML Basic, XHTML 1.1 plus MathML (and SVG), XHTML+RDFa |
| `'html4'`   | a W3C or IETF HTML public id: HTML 2.0, 3.2, 4.0, 4.01, HTML 4.01+RDFa                             |
| `'other'`   | any other doctype, including one whose name is not `html`                                          |
| `'none'`    | no doctype                                                                                         |

Public ids are compared without regard to case, as the HTML parser does. `name`,
`publicId` and `systemId` are the doctype's own values (empty strings when there is
none). For rules whose verdict depends on the HTML version: a requirement that
applies to HTML5 only, or `lang` read as `lang` or `xml:lang` by version. Whether a
doctype is valid at all is not this helper's question.

### `composedParent(node)` → `Node | null`

One step up the _flat tree_: `assignedSlot` first (a slotted node's rendered parent is
its slot, not its light-DOM `parentNode`), then `parentNode`, then `.host` once you're
at a `ShadowRoot`. Use this instead of `parentNode`/`closest` for any ancestor walk that
must work correctly across shadow boundaries and slots.

### `flatChildNodes(el)` → `Node[]`

`el`'s child elements and text nodes in the flat tree, as the page renders them: a shadow
host's are its shadow root's, and a `<slot>` stands for the nodes assigned to it
(flattened through nested slots), or for its own children, its fallback content, when none
is. Any assigned node, white-space text included, keeps the fallback from rendering, as in
browsers. What the list and definition-list rules read a list's children by.

### `flatChildElements(el)` → `Element[]`

The elements of `flatChildNodes(el)`.

### `flatParentElement(node)` → `Element | null | undefined`

The element `node` renders in: its parent element in the flat tree, through an assigned
slot and past any `<slot>` or shadow root on the way (`composedParent`, climbed until an
element that is not a `<slot>`). `undefined` for a child of a shadow host that no slot
takes, which is not rendered; `null` at the top.

### `buildSimpleSelector(el, fallbackTag)` → `string`

A short, non-unique selector for an element: `#id`, else a `data-testid`/`data-test`/
`data-cy`/`data-qa` attribute selector, else `tag[name="..."]`, else just the tag name.
Cheap; not guaranteed unique. Prefer `reportOccurrence` (§6 below) over building
selectors by hand — see the perf note there.

### `buildSelector(el)` → `string`

The engine's real, best-effort-unique CSS selector builder (cached per element per
run). Used internally by `reportOccurrence`'s finalization; rules generally don't need
to call this directly.

### `cssEscape(value)` → `string`

`value` as a CSS identifier, escaped as `CSS.escape()` escapes it (CSSOM's "serialize an
identifier"), in jsdom too, which has no `CSS.escape`: a leading digit, a dot, a colon or a
control character, which would otherwise end or change the selector. For a selector a rule
builds by hand from an id or a class (`'#' + helpers.cssEscape(id)`), so it names the element
it was built from. CSS reads a NUL or a lone surrogate as U+FFFD, so an id holding one names
no element however it is escaped: check the selector with `dom.matches(el, selector)` before
reporting it. An occurrence's own `selector` needs none of this: `reportOccurrence` builds it.

### `buildShadowHostSelectors` (internal)

For an element in a shadow tree, the selectors of the shadow hosts that lead to it,
outermost first, each resolved in the tree that holds it; `null` for an element in the
document. The engine adds them to an occurrence as `shadowHostSelectors` when it
finalizes a reported element. Rules don't call it.

### `getOuterHtmlSnippet(el)` → `string`

`el.outerHTML`, truncated to 2000 characters (with a trailing `…`) and cached per
element per run. `reportOccurrence` (§6 below) already fills in an occurrence's `html`
from the reported element, so most rules never call this directly — it's for the rare
case where a rule needs the HTML snippet itself, not just an occurrence carrying it.

### `isExcluded(el)` → `boolean`

Whether `el` or one of its ancestors matches the currently effective `excludeSelectors`
(global config ∪ the active rule's own `engineOptions.rules[ruleId].excludeSelectors`).
The ancestors are shadow-including: from a shadow root the walk goes on at its host, so
everything in an excluded host's shadow tree is excluded, however deeply nested.
`queryAllSmart` already applies this filtering for you; reach for `isExcluded` directly
only if a rule walks the DOM some other way (e.g. following `composedParent`, or a
`querySelectorAll` on the whole document) and still needs to respect exclusions on nodes
found off that path. A rule that forgets has its occurrences on excluded elements dropped
by the engine, which says so in the result (`excludedOccurrences`, and `error`), so the
miss shows up; `tests/excluded-areas.test.js` holds core's own rules to it.

### `buildStructuralPath(node, selector)` → `number[] | null`

Sibling-index path from the document root to `node` (or, given only a `selector`,
re-resolves the element first — the same fallback `reportOccurrence` triggers, and the
same one `perfStats.counters['structuralPath.selectorFallback']` counts, per
`RULE_AUTHORING.md` §4.3). Rules don't normally call this either — it's what backs
`selector`/`structuralPath` finalization for reported occurrences.

---

## 2) Eligibility & visibility

These answer "is this node in scope" from different angles. They are easy to reach for
the wrong one, so the distinctions matter:

### `isAccTreeEligible(node)` → `{ eligible, reasons[] }`

Whether a node is eligible for the accessibility tree, per an ordered set of checks
(display/visibility, `hidden`, `inert`, closed `<details>`, template content, etc.).
Deliberately keeps a focusable-but-`aria-hidden` element _eligible_ — see the header
comment on `isIncludedInAccessibilityTree` below for why. Under `engineOptions.embeddedAriaHidden` (a
document shown in a frame under `aria-hidden="true"`), every element is read as under an
`aria-hidden` ancestor, and under `engineOptions.embeddedInert` (one under `[inert]`), as
inert.

### `isHiddenContent(el, opts?)` → `boolean`

Whether the default hidden-content policy leaves `el` out: the same filter
`queryAllSmart` applies to what it finds (`display:none`, `hidden`, the content of a
closed `<details>` other than its first `<summary>`, content under
`content-visibility:hidden` or `hidden="until-found"` (not on an inline element, which
`until-found` doesn't hide), an `[inert]` subtree and the
button a customizable `<select>` draws itself with, the page behind an open modal
dialog; every element under `engineOptions.embeddedInert`). `isHiddenContent(el, { inert: true })` keeps inert content, as
`queryAllSmart` does with the same option. Inert content takes no focus and no click
and is out of the accessibility tree, so a rule about either leaves it out with this
one exclusion rather than deciding it alone; it is still drawn, so the contrast scan
judges it. For a rule that reaches elements another way, such as a container's
descendants or the other side of a relationship, so that content the page does not
show is not counted: a link in a collapsed panel takes no focus. Always `false` under
`includeHiddenElements:true`.

### `isIncludedInAccessibilityTree(el)` → `boolean`

The narrower question most accessible-name rules actually want: `isAccTreeEligible`,
minus anything eligible only because of an `ariaHiddenOverridden*` reason. ACT scopes
name-computation rules (button-name, link-name, etc.) to elements genuinely included in
the accessibility tree; a focusable element hidden by `aria-hidden` is a real
issue, but it's `aria-hidden-focus`'s issue (WCAG 4.1.2), not a naming rule's — so
naming rules should check this, not `isAccTreeEligible`, to avoid double-flagging the
same element under the wrong rule.

### `isDomVisibleEligible(node, ctx, opts)` → `{ eligible, reasons[], metrics }`

Style/geometry-only visibility (not accessibility-tree membership): `display`,
`visibility`, size/position, opacity, etc. `opts.visibilityMode` (`'styleOnly'` |
`'styleAndGeometry'`), `opts.disableGeometry`, `opts.ignoreOpacity` tune what's checked.
Use when a rule cares about visual rendering specifically, not AT exposure. An `<area>` is
drawn by the image that uses its map, so neither its own `display` (`none` in HTML's default
style sheet, which jsdom follows and Chromium doesn't) nor its `<map>`'s hides it, as in
`isAccTreeEligible`.

### `getEligibilityInfo(node, ctx, opts)` → `{ eligible, reasons[], targetSet, accEligible }`

A single wrapper choosing between the two above via `opts.targetSet` (`'acc'` |
`'dom'`, default `'dom'`). **This is also the shape `RULE_AUTHORING.md` §7 requires every
occurrence to carry** as `data.visibilityFilter` — call this once per element and pass
its result straight through.

### `getVisibilityHintsInfo(el, ctx, opts)` → `{ hints[], metrics, flags[] }`

Style-only visibility _hints_ for triage/diagnostics (`opacityZero`, `clipped`, etc.) —
explicitly does **not** decide eligibility; a rule's own logic still owns the outcome.
`clipped` is `isClipHidden` below. Without a layout (jsdom), whose CSS parser turns a
space-separated `clip: rect(0 0 0 0)` into `auto`, the clip is read as declared, from every
style sheet of the element's tree core can read: a `<style>` element's text, the text
`engineOptions.styleSheetTexts` gives for a sheet, the sheets they `@import`, and the parsed
rules of a sheet with no text to read. The declaration that applies is the cascade's:
`!important` first, then the `style` attribute over any rule, then cascade layers,
specificity and order, counting only rules whose `@media` and `@supports` apply.
`metrics.clip` is that value.

### `computedStyle(el)` → `CSSStyleDeclaration | object`

An element's computed style, read once per scan and shared by every rule, so a rule reads
it through this rather than the page's `getComputedStyle`. An empty object where the style
can't be read. Without a layout (jsdom), an element of a formula (`<math>`) has the style
of the element around the formula: jsdom can't compute a formula's style, and reading it
throws. A browser computes it, and it is read as any other.

Also without a layout, the properties core reads to tell whether an element is shown
(`display`, `visibility`, `position`, `clip-path`, `opacity`, `width`, `height`,
`overflow`, `overflow-x`, `overflow-y`, `content-visibility`, `pointer-events`, `left`,
`top`, `text-indent`, `transform`, `scale` and `contain`) take the rules jsdom 29's
`getComputedStyle` leaves out: those inside `@layer`, `@supports` and `@container`, and
those nested in another at-rule. jsdom 31 applies them itself, and is left to. Where the declaration that wins the cascade for the
element is one of those, its value is read in place of jsdom's, by property
(`cs.display`, `cs['clip-path']`, `getPropertyValue('display')`); `visibility`,
`pointer-events` and `text-indent` come down to an element that declares none. `@media` is
taken as jsdom takes it (only `all` and `screen` apply), `@supports` holds for a property
test and for a `selector()` that parses, and `@container` doesn't apply without a layout.
A value of `revert`, `revert-layer` or with `var()` leaves jsdom's. Only the document's own
style sheets count, as for jsdom; `clip` is read by `isClipHidden`'s own reader below.

### `isClipHidden(style)` → `boolean`

Whether a clip leaves nothing of a box visible, from a computed style or from declared
values (`{ clip, clipPath, position }`, or `'clip-path'` as a property name). It decides
the forms visually hidden text uses: an empty `clip: rect()` on an absolutely or fixed
positioned box (`rect(0 0 0 0)`, or the `rect(1px, 1px, 1px, 1px)` WordPress uses; `clip`
does nothing on other boxes), a `clip-path: inset()` whose insets meet (`inset(50%)`,
`inset(0 50% 0 50%)`), and a `circle()` or `ellipse()` of radius 0. A clip that leaves part
of the box, such as `rect(0, 100px, 50px, 0)` or `inset(0 50% 0 0)`, or that cannot be
decided without the box's size, such as `inset(10px)`, is not hidden. Use it rather than
matching the values yourself, so every rule agrees on what visually hidden means.

### `isElementClipHidden(el, style)` → `boolean`

`isClipHidden` for an element, given its computed style: where that style reads no hiding
clip, the `clip` as declared is tried too. jsdom's CSS parser drops a space-separated
`rect()` (`rect(0 0 0 0)` computes as `auto`), the form most visually hidden classes are
written in, so a rule that reads only the computed style misses them without a browser. The
declared value is read from the style attribute and the style sheets core can read, by the
cascade, as `getVisibilityHintsInfo` and `isVisuallyHidden` read it. A browser computes the
clip, so there it decides as `isClipHidden` does. Use it whenever an element is at hand;
keep `isClipHidden` for a style with no element behind it, such as a focused-state overlay.

### `containingBlockOf(el)` → `Element | null`

The box an element's position is resolved against, and whose overflow can clip it: CSS
Overflow 3 clips content "whose containing block is the box or a descendant of it". For a
static, relative or sticky element, its parent box; for an absolutely positioned one, the
nearest positioned ancestor or one that holds fixed boxes; for a fixed one, the nearest
ancestor holding fixed boxes (a `transform`, `translate`, `rotate`, `scale`, `perspective`,
`filter` or `backdrop-filter`, `contain: paint` or `layout`, or a `will-change` of those);
`null` for the viewport. Boxes with `display: contents` are passed over, and the walk follows
the flat tree. Walk it, not `parentElement`, to find what clips an element: an absolutely
positioned popup escapes an `overflow: hidden` box that isn't on its chain (#110).
`text-spacing-content-loss` and `target-size-minimum` use it.

### `isVisuallyHidden(el, opts?)` → `boolean`

Whether an element's box is drawn so that nothing in it can be seen, though it is
rendered and stays in the accessibility tree: fully transparent, clipped away
(`isClipHidden`, reading the `clip` as declared where jsdom doesn't compute it, as
`getVisibilityHintsInfo` does), or at most 1×1 px with its overflow hidden. Those are the screen-reader-only
patterns; the result holds for the whole subtree. For "is this text on screen?", as
`label-in-name` asks of a control's visible label (#93). `{ ignoreOpacity: true }` leaves
transparency out, for a rule about content a script may fade in, as `p-as-heading` is.

### `readViewportContent(content)` → `{ values, userScalable, maximumScale }`

A `<meta name="viewport">` `content` attribute, read as browsers read it (CSS Viewport's
parsing algorithm, as Chromium implements it): whitespace separates settings as `,` and
`;` do, spaces around `=` are allowed, a name with no value takes the empty value, a later
setting replaces an earlier one, and case doesn't matter. `values` maps each name to its
lowercase value. `userScalable` is `false` when zoom is blocked (`no`, an unparsable or
empty value, a number between -1 and 1), `true` otherwise, `undefined` when absent.
`maximumScale` is the cap as a number (`yes` is 1; `no`, unparsable and empty values are
0; `device-width` and `device-height` are 10), `null` for a negative value, which browsers
ignore, and `undefined` when absent. The two viewport rules share it so they agree.

### `getTextBoundaryKind(el)` → `'inline' | 'inline-box' | 'block'`

How an element breaks the text around it, from its computed `display`: `'inline'` breaks
nothing (`<b>Down</b>load` reads "Download"); `'inline-box'` (`inline-block`,
`inline-flex`, …) adds a space in an accessible name but no break in visible text;
`'block'` starts a new line in visible text and adds a space in a name. A `<br>` is
`'block'`; absolute or fixed positioning, a float and being a flex or grid item make a
box block-level, as browsers compute it (jsdom doesn't); `display: contents` and `none`
are `'inline'`. Use it when joining the text of several elements, so pieces split across
inline tags aren't spaced apart.

### `isWholeDocumentScope()` → `boolean`

`true` unless `engineOptions.fragment: true` was set, or `contextSelector` scoped the
run narrower than the whole document. Required for any rule checking a page-wide,
one-per-document property (`<title>`, `<html lang>`, landmark structure) — gate it with
an `applicability(ctx)` export using this, per [`RULE_AUTHORING.md`](./RULE_AUTHORING.md) §2 (the rules that use it are listed in §11.2), or the
rule will wrongly fault a scoped subtree for lacking something it was never meant to
have.

### `isTopLevelDocument()` → `boolean`

Whether the document is a page of its own, not one shown in a frame (an `<iframe>` or
`<frame>` of another page): `true` when its window is the top window
(`window.self === window.top`), `false` in a frame, including one whose top window can't be
read. `engineOptions.topLevelDocument`, when set, decides instead, for a page a test runner
shows in a frame of its own. A rule about the page itself (its `<title>`, its language, its
viewport, its level-one heading, main landmark, bypass mechanism or landmark structure) adds
it to its `applicability(ctx)` next to `isWholeDocumentScope()`: a framed document's title
and language are the top page's, a browser ignores its viewport `<meta>`, and it sits in the
top page's landmarks.

### `isModalDialogOpen()` → `boolean`

`true` while a modal dialog is open: a `<dialog>` that matches `:modal` (opened with
`showModal()`), in the document or in an open shadow root. A `<dialog>` opened with the
`open` attribute or `show()` is not modal, `aria-modal="true"` or not, in a browser and under
jsdom alike; jsdom can't open a modal dialog, so there none is open, unless
`engineOptions.assumeModal` takes an open `<dialog aria-modal="true">` as one. The rest of
the document is inert then, and `isAccTreeEligible` already leaves it out (reason
`modalInert`). Also
`true` while a script-made modal is shown: an element whose `role` attribute is `dialog` or
`alertdialog`, with `aria-modal="true"`, drawn (no `display: none`, `[hidden]` or
`visibility: hidden` on it or above it) and not inside or on `aria-hidden="true"` or
`inert`. Only this helper counts such a dialog: `aria-modal` makes nothing inert, so the
page behind it is not `modalInert` and every other rule keeps judging it. A rule
about the page's own structure (a level-one heading, a main landmark, a bypass
mechanism, content in landmarks) adds this to its `applicability(ctx)` next to
`isWholeDocumentScope()`, since the scan saw the dialog, not the page. A rule about a
document property a modal does not hide (`<title>`, `<html lang>`, the viewport) does
not.

### `getOpenModalDialogs()` → `Element[]`

The modal `<dialog>` elements open in the document and its open shadow roots (the document's first, then each shadow root's): those that match
`:modal` (opened with `showModal()`). Under jsdom, which can't open one, none, or with
`engineOptions.assumeModal`, those open with `aria-modal="true"`. The page outside them is
what `isModalInert` names and `isAccTreeEligible` leaves out with reason `modalInert`. A
script-made modal (`role="dialog"` with `aria-modal="true"`) is not one: it makes nothing
inert. Worked out once per run.

### `isModalInert(el)` → `boolean`

Whether `el` is behind an open modal dialog, which the browser makes inert: a dialog from
`getOpenModalDialogs()` is open and `el` is in none of them (by the flat tree, so a shadow
root's content inside the dialog, and what the page slots into it, counts as in it) and
contains none (`<body>` or a wrapper around the dialog is not blocked). With several open,
only the topmost one, the one opened last, is live: a dialog under it is inert with all it
holds, as in the browser. That holds for a modal dialog inside another too: with the inner one
on top, the outer one's content around it is inert. No DOM API gives the top layer's order, so
the topmost is the one the browser hit-tests at each dialog's centre; where that can't tell (no
layout), every open one counts. `false` for anything
that isn't an element and while no modal dialog is open. Core's own view of modal blocking:
`isAccTreeEligible` gives such an element reason `modalInert`, the default hidden-content
policy leaves it out, and `getFocusableInfo` says it takes no focus (flag `modalInert`). A
rule or pack that works out focus or tab order itself (which links a keyboard user reaches,
in what order) asks this instead of deciding modality on its own, so it counts what core
counts. Content under `[inert]` is another matter, which `getFocusableInfo` covers (flag
`inert`).

### `getDocumentRoots()` → `(Document | ShadowRoot)[]`

The document, then each open shadow root in it, nested ones included, found once per run
and shared with the engine's own reads (the style sheets, the open modal dialogs). A rule
that must search the whole page, shadow trees included, runs its `querySelectorAll` on each.
A closed shadow root is not in it.

### `animationsAtScanStart()` → `Array<{ target, pseudoElement, kind, name, currentTime, delay, duration, iterations, endTime, changes }>`

The animations running on a time-based timeline when the scan started. The engine moves each to
a fixed point while the rules run (a finite one to its end, so it no longer shows in
`document.getAnimations()`), and restores it after; this is the list from before. `kind` is
`css-animation`, `css-transition` or `script`; `name` the animation name or transitioned
property; times are in milliseconds, `iterations` and `endTime` `null` for one that never ends.
`target` is the animated element (a pseudo-element's animation names its element and
`pseudoElement`). `changes` maps each property its keyframes change to the values it takes (up
to eight), `{}` when they change nothing (the same value throughout, or only custom properties)
and `null` when they can't be read; a property missing from the first or last keyframe, or
added to the value under it, counts as changing. Each call returns fresh copies. `[]` without `getAnimations` (jsdom). The
runner adds it to `helpers` for the scan (`src/core/dom-runner.js`), so it is not in
`createDomHelpers()`'s object; `moving-content-pausable` reads it.

### `paintContainedByContentVisibility(el)` → `boolean`

Whether `el` clips what overflows it only for its `content-visibility: auto`. Such an element
has paint containment, on screen or off, so it clips its content as `contain: paint` does, yet
its computed `contain` says `none`. For the scan, the engine lays each one out as it renders
near the viewport, `content-visibility: visible` with that containment set in its style
attribute, so its computed style during the scan no longer names `auto`; this says which
elements those are. `false` for one whose own `contain` already had paint containment, and
everywhere without a layout (jsdom). The runner adds it to `helpers` for the scan
(`src/core/dom-runner.js`); `text-spacing-content-loss` reads it to say what cuts the text off.

### `hasTruncatedAncestorWalk` (internal)

Whether the walk up from a node stopped at its limit, 10,000 nodes with the node itself
(`hasTruncatedAncestorWalk.limit`), short of the root. Result normalization makes a fail on
such an element a question (`ancestorWalkLimit` in [`OUTPUT_SCHEMA.md`](./OUTPUT_SCHEMA.md)).
Not something a rule calls directly.

---

## 3) Accessible naming & labeling

Naming is layered — each function below builds on the ones above it — and several exist
specifically to replace a naive reimplementation that gets an edge case wrong. Reach for
the highest-level one that answers your actual question before dropping to a primitive.

### `getAriaLabelInfo(el)` → `{ present, value, mechanism, flags[] }`

Just `aria-label`, trimmed, presence-checked.

### `getAriaLabelledByInfo(el, ctx, opts)` → `{ present, value, mechanism, refsCount, missing[], flags[] }`

Resolves `aria-labelledby` through `getTextFromIdRefs` (recursive, accname-aligned — see
§4 below), not raw `textContent`. When the attribute gives no id, it reads the references a
script set as elements (`el.ariaLabelledByElements`), as browsers do; see `getReflectedRefs`.

### `getAriaNameInfo(el, ctx, opts)` → `{ present, value, mechanism, flags[] }`

ARIA-only name with correct precedence: `aria-labelledby` (if it resolves non-empty)
wins over `aria-label`. Use this rather than checking the two attributes yourself when
you specifically want "does ARIA name this," excluding native `<label>`/content/title.

### `getLandmarkNameInfo(el, ctx)` → `{ present, value, mechanism, flags[] }`

Landmark-role naming (`nav`/`main`/`region`/`banner`/`contentinfo`, etc.): ARIA name,
then `title` — landmark roles don't get a name from content, and `title` must be
included or two landmarks distinguished only by `title` both read as unnamed and get
flagged as duplicates. Shared by every landmark rule; use this rather than
reimplementing landmark naming in a new landmark rule.

### `getLandmarkRole(el, ctx)` → `string`

The landmark role `el` exposes to assistive technology (`banner`, `complementary`,
`contentinfo`, `form`, `main`, `navigation`, `region`, `search`), or `''` for none.
Implicit roles follow HTML-AAM: `<header>`/`<footer>` lose theirs inside sectioning
content or `<main>`, an unnamed `<aside>` loses its role inside sectioning content, and
`<search>` is `search`. An explicit role is the one `aria.getExplicitRole` resolves (§7): the first token that
names a known role, in any case, so `role="foo navigation"` is `navigation`; a role
attribute that names no known role leaves the element its implicit role. `region`
and `form` need a name (`getLandmarkNameInfo`) however the element got the role, since
Core-AAM says not to expose either as a landmark without one, and browsers don't.
`helpers.landmarkCandidateSelector` matches every element this can give a role to; query
with it rather than listing landmark tags yourself.

### `getAccessibleNameInfo(el, ctx, opts)` → `{ present, value, mechanism, flags[] }`

The general-purpose accessible name: ARIA name (`aria-labelledby`, `aria-label`) → a
native `<label>`, for labelable elements only (a `<label for>` pointing at a link or a
`div` names nothing, as in browsers) → `alt`, for `img`, `area` and `input[type=image]`
only → for an SVG element, its first child `<title>` (mechanism `svg-title`; none for a
presentational one) → `title` (flagged `title-used` — see the policy note in the source; `title` is
accepted per spec but is a weak mechanism in practice). It never reads the content, so for
an element named from its content it answers whether a name exists, not which one: use
`getNameFromContentInfo` for that. This is what almost every naming rule should call.

### `getAccessibleDescriptionInfo(el, ctx, opts)` → `{ present, value, mechanism, flags[] }`

`aria-describedby` (via `getTextFromIdRefs`), then optionally `title` if
`opts.allowTitle === true`.

### `getTextAlternativeInfo(el, ctx, opts)` → `{ present, value, mechanism, requiredMechanism, flags[] }`

Mechanism-aware text alternative for elements with a _specific required_ mechanism:
`alt` for `img`/`area`/`input[type=image]` (missing `alt` is flagged even when an
accessible name exists elsewhere — that's still a real alt-text violation), fallback
content or ARIA/`title` for `<canvas>`. Use this for alt-text-shaped rules, not
`getAccessibleNameInfo`, when the rule cares which mechanism was used, not just whether
a name exists.

### `getTextAlternativeSignal(el, text)` → `{ altSignal, length?, limit? } | null`

Whether a text alternative looks like something other than a description, for the
quality rules that review one (`img-alt-quality`, `area-alt-quality`,
`input-image-alt-quality`). `text` is the alternative to judge, such as an `<img>`'s
`alt` or a control's name; `el` supplies its language and, through `src`, its own file
name. The first match, in this order: `file-name` (an image file name, a camera or
screenshot name such as `IMG_1234`, or `text` equal to the element's own file name, with
or without its extension when that looks like a file name), `url`, `symbols` (text with
no letter or digit, such as "★★★★☆"), `placeholder` (a generic word such as "image",
"logo" or "TBD"),
`redundant-prefix` ("image of…", "photo of…"; 「…の写真」 in Japanese) and `too-long`
(over 150 characters, with `length` and `limit`). `null` for ordinary text, and for empty
text. Word lists exist for en, de, es, fr and ja: English always, plus the element's own
language (nearest `lang`, across shadow roots). A signal says what to look at; it never
decides an outcome, and these rules stay `cantTell`.

### `describeTextAlternativeSignal(signal, element)` → `{ summary, hint, i18n } | null`

The message for a `getTextAlternativeSignal` result: English `summary` and `hint`, plus
`i18n.summaryKey`/`hintKey` (`textAlternative_summary_cantTell<Signal>`) and
`i18n.params` (`element`, and `length` for `too-long`) to translate them. `element` is
how the summary names the element: `'img'`, `'area'`, `'input type="image"'`. Each hint
says when the text is fine after all. `null` for no signal.

### `quoteText(value, max = 120)` → `string`

Page text as a message quotes it: cut to `max` characters with an ellipsis, never
splitting a surrogate pair. Use it for any label, name, address or attribute value a
summary, a hint, `i18n.params` or `data.details` quotes, so a 1 MB value doesn't copy
itself whole into every result and report.

### `getContentNameInfo(el, ctx, opts)` → `{ present, value, mechanism, flags[] }`

Recursive "name from content" (accname step 2F): walks children using each child's
_own_ accessible name (not just literal text), so `<a href="…"><img alt="Company
Name"></a>` and `<button><span aria-label="Close"></span></button>` both name correctly.
A plain `TreeWalker(SHOW_TEXT)` walk misses both. An SVG element with a `<title>` child
speaks for itself through that title (SVG-AAM), after its own `aria-labelledby` and
`aria-label`, so `<button><svg><title>Search</title></svg></button>` is named "Search".
A control inside the content speaks with its value, not its name (accname step 2C): a
textbox its value, a combobox or listbox its chosen options, a range its
`aria-valuetext`, `aria-valuenow` or value, so "Remind me in `<input value="3">` days"
reads "Remind me in 3 days". The same holds in a `<label>` and in an `aria-labelledby`
target. Pass `opts.skipNode` to leave out the control a label is being read for: its
own value is not part of its label.
Pieces join as Chromium joins them: text in inline elements as written
(`<b>Down</b>load` is "Download"), with a space around an element that isn't
`display: inline` (`getTextBoundaryKind`) and around a piece that is a name of its own
(`alt`, `aria-label`, an SVG title).
Each element's `::before` and `::after` text joins its content (accname step 2F.ii,
flagged `generated-content-used`), read from the pseudo-element's computed `content`: the
alternative text after `/` where there is one (`content: "→" / ""` gives nothing), else
its strings and `attr()` values. Images without an alternative, counters and quotation
marks give no text, and icon-font glyphs (private-use characters) are dropped. jsdom
computes no pseudo-element styles, so there generated content is left out.

### `getNameFromContentInfo(el, ctx, opts)` → `{ present, value, mechanism, flags[] }`

The accessible name of an element whose role takes its name from its content (a link, a
button, a heading...), in accname order: whatever `getAccessibleNameInfo` finds before
`title` (ARIA naming, and a `<label>` or `alt` where the element takes one), then the
content (`getContentNameInfo`, mechanism `'content'`, `::before` and `::after` text
included), and `title` only when the content is empty. `getAccessibleNameInfo` leaves the
content out and ends with `title`, so trying it first and the content second names
`<a title="Read more">Annual report</a>` "Read more"; call this instead when the name's
value matters, not just its presence. A title the content supersedes is flagged
`title-superseded-by-content`. Content of only non-breaking spaces or icon-font glyphs is
not empty (accname 2F), so the title does not name the element either: it comes back
unnamed (`present: false`), flagged `blank-content`. Whether the role allows name from
content is the caller's to decide.

### `getAssociatedLabelElements(el)` → `Element[]`

Real `<label>` element(s) associated with `el` — a `<label for="id">` in its own tree (§4) pointing at it,
plus a wrapping `<label>` whose first labelable descendant it is. **Does not call the
native `.labels`/`.control` API** — in this project's supported jsdom runtime,
`.labels` is an expensive whole-document walk per element (`.control` resolution is
another one), which used to dominate whole-engine runtime on form-heavy pages. Use this
whenever a rule needs the actual label element(s), not just a yes/no.

### `getAssociatedLabelsNameInfo(el, ctx, opts)` → `{ present, value, mechanism, flags[] }`

The name `el`'s associated labels (`getAssociatedLabelElements`) give it: each label's
text alternative, in document order, joined by spaces, as HTML-AAM says for every
labelable element. Each label is read as accname reads it: its `aria-labelledby` (not
when the label is reached inside another `aria-labelledby`), then its `aria-label`, its
content with `el` left out (`getContentNameInfo`, so an embedded control gives its
value), then its `title`. An empty label adds nothing. `mechanism` is `'label'`;
`flags` has `'labels-joined'` when more than one label contributed.
`getAccessibleNameInfo` and `getNativeHostNameInfo` use it for their label step; a rule
that checks the label step on its own (a name-from-author-only role on a labelable
element) calls it directly rather than reading labels itself.

### `getSvgChildText(el, tag)` → `string`

The text of an SVG element's first direct child `<title>` (`tag` `'title'`) or `<desc>`
(`'desc'`), wherever it is among the children, white space collapsed. SVG-AAM names an
SVG element by "a direct child title element" and describes it by "a direct child desc
element", in no particular position; the first one counts, as in browsers, so an empty
first `<title>` before another gives `''`. `''` too when there is none, and for an
element outside the SVG namespace. The element's role is not looked at. A `<title>`
inside a group is a child of the group, not of the element.

### `getNativeHostNameInfo(el, ctx, opts)` → `{ present, value, mechanism }`

The name an element gets from its HTML host markup rather than from ARIA: an associated
`<label>` on a labelable element, the first child `<legend>` of a `<fieldset>`, the first
child `<caption>` of a `<table>`, and, only with `opts.placeholder: true`, the
`placeholder` of a text-like `<input>` or a `<textarea>` (HTML-AAM's last name source).
`mechanism` is `'label'`, `'legend'`, `'caption'`, `'placeholder'` or `'none'`. For rules
on name-from-author-only roles (`role="textbox"`, `"slider"`, `"radiogroup"`, …) whose
ARIA check does not read host markup, although the browser still computes it.

### `labelContributesAccessibleName(labelEl)` → `boolean`

Whether a `<label>` element itself carries text that would name its control: own
ARIA name, else rendered content (`getContentNameInfo`, so `aria-hidden`/`display:none`
descendants are correctly excluded), else its own `title`. Shared by
`form-control-single-label` and `form-control-programmatic-label-present` so they agree
on what "a label with content" means.

### `getLabelMethod(el, ctx, opts)` → `{ method, value }`

Which mechanism actually labels `el` — `'label'` | `'aria-labelledby'` |
`'aria-label'` | `'title'` | `'placeholder'` | `'none'` — checked in that precedence
order.

### `getLabelStrength(method)` → `'strong' | 'medium' | 'weak' | 'none'`

Policy classification of a `getLabelMethod` result (`label`/`aria-labelledby` →
strong, `aria-label` → medium, `title`/`placeholder` → weak). Deterministic and
intentionally tweakable in one place rather than per rule.

### `hasAccessibleName(el)` → `boolean`

Back-compat convenience: `!!getAccessibleNameInfo(el).value`.

---

## 4) IDREF resolution

Backs `aria-labelledby`/`aria-describedby` and any other space-separated ID-reference
attribute.

An ID reference resolves in the referring element's own tree: the shadow root it is in,
or the document. IDs are scoped to their tree (HTML's labeled control is "an element in
the tree" with that ID), so a reference never crosses a shadow boundary, either way.
Each helper below takes the element carrying the reference as its last argument, `from`;
without it, the IDs resolve in the document, which is right only for an element in the
document itself.

### `getElementByIdInTree(from, id)` → `Element | null`

The first element with that id in `from`'s own tree. Use it instead of
`dom.getElementById(document, id)` for any single ID reference (`headers`, one
`aria-owns` token, an `aria-labelledby` target read by hand).

### `ligatureIconText(style, text, doc)` → `boolean`

Whether the font in `style` (an element's or a pseudo-element's computed style) draws
`text` as one ligature glyph, as an icon font does: a ligature name of three characters or
more (`lightbulb`, `arrow_back`), about 1em wide, where its characters drawn one by one are
clearly wider or draw nothing. Measured in a canvas of `doc`, so it needs a real layout and
is `false` under jsdom. Where the font has not loaded, the word and its characters are drawn
in the fallback alike, and it is `false`. Only text whose `font-family` names a web font the
page has loaded is measured; any other is `false` without a measurement.

### `ariaOwnersOf(el)` → `Element[]`

The elements in `el`'s own tree whose `aria-owns` names it, in tree order, leaving out
`el` itself and elements inside it, ownerships a browser ignores. An element with an
owner is that owner's child in the accessibility tree, not its DOM parent's.

### `resolveIdRefs(idrefString, ctx, opts, from)` → `{ refs: Element[], missing: string[], flags[] }`

Splits and resolves a space-separated ID list to elements (deduped, cached per tree).
`opts.maxRefs` truncates deterministically (adds `'truncated'` to `flags`).

### `getTextFromIdRefs(idrefString, ctx, opts, from)` → `{ text, refsCount, missing[], flags[] }`

Resolves refs, then computes **each target's own text alternative** recursively
(accname-aligned — a referenced element's name is recomputed, not read as raw
`textContent`), joins with spaces. This is what `getAriaLabelledByInfo`/
`getAccessibleDescriptionInfo` call internally.

### `getTextFromElements(els, ctx, opts)` → `{ text, refsCount, missing[], flags[] }`

The same, for elements already in hand: a reference set from script as an element
(`getRefElements`) may have no id to name it by.

### `cssRulesOf(sheet)` → `CSSRuleList | null`

A style sheet's rules: its own `cssRules`, or, for a sheet the page can't read (another
origin's, whose `cssRules` throws), the rules of the text `engineOptions.styleSheetTexts` gives for
its URL, parsed apart from the page. `null` when neither can be had, which a rule reads as
"could not be checked". The sheet's own `media` list can still be read and still applies.

### `cssConditionApplies(ruleOrSheet)` → `boolean`

Whether a style sheet or an `@import`, `@media` or `@supports` rule applies to the page as it is
drawn now: its media list matches (`window.matchMedia`) and its `@supports` condition holds
(`CSS.supports`). A disabled sheet applies to nothing, and an `@starting-style` block applies only
to the first frame of a transition, so neither does. Without `matchMedia` (jsdom), only a media
list that names nothing but media other than the screen (`print`, `speech`) is known not to
apply. Anything else, `@container` among them, is taken to apply. A rule that reads declarations
from style sheets rather than from computed styles skips the sheets and rules for which this is
`false`: an `@media print` rule changes nothing on the screen the scan checks.

### `selectorIndex(parts)` → `{ candidates(el) }`

An index of selectors (each one complex selector, without a comma) for a rule that matches many
elements against many of a page's style rules. `candidates(el)` gives the indices, in the order
given, of the selectors that may match `el`: those whose element part names an id, class or tag
`el` has and whose ancestors' parts name ids, classes or tags its ancestors have, and every
selector it can't read that way (a pseudo-class only, an escape, a namespace) or that doesn't
parse, since matching that one throws for any element. Match `el` against those only, with
`dom.matches`: the results are the same as matching every selector, and a page with thousands of
rules costs elements times the rules that could apply instead of elements times rules. Names are
compared without case, which can only add candidates. Build it once per run and set of rules.

### `getStyleSheets()` → `Array<{ sheet, root }>`

Every style sheet that styles the page, with the root it applies in: the document's, linked
and adopted (`document.adoptedStyleSheets`), then those of each open shadow root, its `<style>`
and `<link>` sheets and its adopted ones. A rule that reads the page's CSS walks these rather
than `document.styleSheets` alone, and matches a shadow root's rules against that root's
elements. The shadow roots are found once per run. Read each sheet's rules through
`cssRulesOf`.

### `getReflectedRefs(el, attr)` → `Element[]`

The elements a script set for an element-reference attribute through HTML's ARIA reflection
(`el.ariaLabelledByElements = [label]` for `'aria-labelledby'`; also `aria-describedby`,
`aria-controls`, `aria-owns`, `aria-details`, `aria-errormessage`, `aria-flowto`, and
`aria-activedescendant` through `ariaActiveDescendantElement`). The content attribute then reads
`""`, so a rule that reads only the attribute sees no reference. The browser's getter already
leaves out elements the element can't refer to (inside a shadow root, or detached). `[]` where
the DOM has no reflection (jsdom), nothing was set, or the attribute is absent: Chromium also
reflects the misspelled `aria-labeledby`, which is no ARIA attribute and names nothing.

### `getRefElements(el, attr, ctx)` → `Element[]`

The elements an ID-reference attribute points at: those its ids name (`resolveIdRefs`), or,
where it gives no id, those a script set as element references (`getReflectedRefs`). A rule
that follows `aria-controls`, `aria-errormessage` or another reference reads it through this,
so references set either way count the same.

### `getCustomElementInternals(el)` → `{ status, internals }`

A defined custom element's `ElementInternals`, where the engine can reach them: `status` is
`'readable'` (with `internals`), `'unreadable'` (a defined custom element whose internals no
script can reach) or `'none'` (not a defined custom element, one that disables internals, or one
an early internals hook saw attach none). In order:

1. Not a defined custom element in its own document's registry, or one whose class lists
   `'internals'` in `disabledFeatures`: `'none'`.
2. The internals hook's registry in the element's own window (`internalsHookScript()`, see
   [`INTEGRATION.md`](./INTEGRATION.md#reading-private-elementinternals-the-internals-hook)),
   used only where it has the hook's shape: what it holds for the element, when that is an
   `ElementInternals`, is `'readable'`.
3. A property the component keeps them on (`_internals`, `internals`, `internals_`,
   `__internals`), holding an `ElementInternals`: `'readable'`.
4. An early hook (installed before the page's scripts, and still the realm's `attachInternals`)
   saw every call, so an element it has no record of: `'none'`.
5. Otherwise `'unreadable'`, with a late hook or none.

### `getInternalsNameInfo(el, ctx, opts)` → `{ status, value }`

The name a custom element gives itself through `ElementInternals` (`internals.ariaLabel`, or
`internals.ariaLabelledByElements`), where its own `aria-label` and `aria-labelledby` leave the
default in place. `status` is `'named'` (with `value`), `'unnamed'`, `'unknown'` (a defined
custom element whose internals no script can reach) or `'none'` (not a defined custom element, or
its own attributes decide). Internals are reached as `getCustomElementInternals(el)` reaches
them: through the internals hook, or a property the component keeps them on. `getAriaNameInfo` and `getAccessibleNameInfo` already use it: a `'named'` result
is the name, with mechanism `'internals'`, and `'unknown'` adds the flag `internalsUnreadable`.

### `getInternalsStateInfo(el, attr)` → `{ status, value }`

The same for a state or property (`'aria-checked'` reads `internals.ariaChecked`): `'set'`,
`'unset'`, `'unknown'` or `'none'`.

### `getInternalsRoleElements()` → `{ el, role }[]`

The custom elements in the scanned part of the page whose `ElementInternals` give them a role
(`internals.role`, read as the role attribute is) that their role attribute doesn't override,
in tree order, hidden ones included. Found once per scan. For a rule that looks for such a
role inside a container or beside one, where no CSS selector can name it:
`aria-required-children` finds owned elements this way.

### `mayHaveUnreadRole(el)` → `boolean`

Whether a custom element may have a role no script can read: its internals are private, or its
class is not defined yet. `aria-prohibited-attr` asks about such an element instead of failing it.

### `isNoOpHandler(code)` → `boolean`

Whether an inline handler's code only does nothing (`return false`, `void(0)`,
`event.preventDefault()`), so it offers no function.

### `internalsQuestion(el, kind, attr)` → occurrence fields

What a rule reports, through `helpers.reportOccurrence(el, fields)`, for an element whose name
(`kind` `'name'`), role (`kind` `'role'`, with the attribute the role would allow as `attr`) or
state (`kind` an attribute) may come from internals no script can read: a
`cantTell` with reason code `name_internals`, `role_internals` or `state_internals`, in every locale.

### `getTextFromIdRefsIdrefEligible(idrefString, ctx, opts, from)` → `{ text, refsCount, missing[], excluded[], flags[] }`

Same, but under IDREF eligibility rules specifically: hidden/`aria-hidden`/collapsed
targets are still included (IDREF targets aren't scoped by visibility the way rendered
content is — see the `root` note in the source), only `inert` targets are excluded.
`excluded` lists `{ id, reasons }` for anything dropped.

---

## 5) Role & focusability

### `getRoleInfo(el, ctx, opts)` → `{ role, source, flags[] }`

The explicit role, resolved as `aria.getExplicitRole` does (flags `'presentation'` for
`presentation`/`none`, `'multiple-roles'` if the attribute lists several tokens), else, unless
`opts.disallowImplicit`, the role a custom element's internals give it (`source: 'internals'`,
see `aria.getInternalsRole`), else a small, deliberately minimal implicit-role mapping
(`a[href]`→`link`, `button`→`button`, `input[type=checkbox]`→`checkbox`, etc.). An input's role
is `aria.getInputRole(el)`'s, as HTML-AAM maps it: a number input is a `spinbutton`, a text,
search, telephone, URL or email input whose `list` names a `<datalist>` a `combobox`, and the
password, date, time, color and file inputs have no ARIA role.

### `isPresentationalRoleIgnored(el)` → `boolean`

Whether `el`'s `role="none"` or `role="presentation"` is ignored, as WAI-ARIA's presentational
roles conflict resolution has browsers do when the element can take focus or carries a global
ARIA attribute (`aria.hasGlobalAriaAttr`): it keeps its implicit role then, so an
`<h1 role="none" aria-label="…">` is still a heading. As in Chromium, the four globals WAI-ARIA
1.2 deprecates (`aria-disabled`, `aria-errormessage`, `aria-haspopup`, `aria-invalid`) don't
count here: with only those, the element stays presentational. `false` for any other role.

### `getEventListenerInfo(target, types)` → `{ hook, listens }`

What the opt-in listener hook (`listenerHookScript()`) knows of a target's listeners of any of
`types` (`['keydown', 'keyup', 'keypress']`): `hook` is `'none'` without a hook, else `'early'`
or `'late'`; `listens` is whether the hook saw such a listener on the target (an element, the
document or the window) and it was not removed. `listens: false` proves there is none only for
an early hook, which saw every listener. Inline handler attributes are the markup's, read by
the rule itself. The recorded types are `click`, the key, focus and blur events (`focusin` and
`focusout` too), the mouse events `mouse-only-event-handlers` names, and `paste`.

### `getLiveRegionRecord()` → `{ early, announcements, findings, dropped } | null`

What the opt-in live-region hook (`liveRegionHookScript()`, see
[`INTEGRATION.md`](./INTEGRATION.md#seeing-what-live-regions-are-given-the-live-region-hook))
recorded in the scanned window while the page ran, read once per scan; `null` without a hook.
`announcements` are the texts shown live regions reachable by assistive technology were given
(`{ text, politeness, time, element }`); `findings` are the regions given their text in a way
that is commonly not announced (`{ code, text, time, element }`, `code` being
`LIVE_REGION_INSERTED_WITH_CONTENT` or `LIVE_REGION_SHOWN_AND_FILLED`). `element` may no longer
be on the page. `dropped` counts the entries past each list's limit of 500. Changes made in the
current task are included.

### `getFocusableInfo(el, ctx, opts)` → `{ focusable, tabbable, mechanism, flags[] }`

Platform focusability: whether `el` can receive focus at all, and whether it's in the
default tab order. Native focusability covers links and image-map areas with `href`,
form controls, `<summary>`, editing hosts, `<iframe>`/`<frame>`, and `<audio>`/`<video>`
with `controls`, as Chromium and Firefox both treat them. A `<video>` without controls
(focusable in Firefox only) and `<embed>`/`<object>` (focusable or not depending on what
they embed) are not counted. Nothing under `[inert]` (flag `inert`) or behind an open modal
dialog (flag `modalInert`, see `isModalInert`) takes focus.

### `hasLandmarkScopingAncestor(el, opts)` → `boolean`

Whether `el` sits inside a landmark-scoping ancestor — the role-aware
sectioning-content/`<main>` check backing `<header>`/`<footer>`/`<aside>`'s conditional
implicit roles (their implicit landmark role only applies when _not_ nested inside
certain ancestors). An ancestor counts when it is an `<article>`, `<aside>`, `<nav>` or
`<section>` with no role, or has the role `article`, `complementary`, `navigation` or
`region`. A role attribute decides over the tag, so an `<aside role="dialog">` does not
count. `opts.includeMain` (default `false`) also counts a `<main>` or `role="main"`
ancestor: pass `{ includeMain: true }` for `<header>` and `<footer>`, whose exclusion
list includes `<main>`, and `{ includeMain: false }` for `<aside>`, whose list does not.
The walk stops at the root of the scanned scope, so ancestors outside a
`contextSelector` or fragment never count. Available both as `helpers.hasLandmarkScopingAncestor` and
`helpers.aria.hasLandmarkScopingAncestor` — same function, re-exported at the top level
so landmark-check files don't need to reach into `aria.*` for it.

---

## 6) Attributes, language, reporting, outcomes

### `getAttributeInfo(el, attrName)` → `{ present, value, mechanism, flags[] }`

Generic trimmed-attribute presence/value check. Use for any plain attribute a rule
inspects directly (not one of the naming/ARIA attributes above, which have their own
dedicated helpers).

### `isValidLanguageTag(value)` / `isRegisteredLanguageSubtag(subtag)` → `boolean`

BCP 47 well-formedness **plus** a real IANA subtag-registry check — shape alone accepts
`"eng"` or `"em-US"`, which look like language tags but use an unregistered primary
subtag (the registry only lists a three-letter subtag when no two-letter one exists,
so `"en"` is registered and `"eng"` is not). Use `isValidLanguageTag` for any
`lang`/`xml:lang`-checking rule instead of a regex-only check.

`isValidLanguageTag(value, { codes: 'iso639' })` checks the primary subtag with
`isIso639LanguageCode` instead.

### `isIso639LanguageCode(code)` → `boolean`

Whether a two- or three-letter code is any ISO 639 language code: one the IANA
registry lists, a three-letter ISO 639-2 or ISO 639-3 code of a language that has
a two-letter one (`"eng"`, `"fra"`, `"fre"`, `"ger"`, `"hbs"`), which the registry
leaves out, or a code in the `qaa` to `qtz` range that ISO 639-2 reserves for local
use. For a standard that accepts any ISO 639 code where BCP 47 asks for the
registry's, as RGAA's "Code de langue" does. Case is ignored.

### `getImagesUsingMap(map)` → `Element[]`

The `<img usemap>` elements that use a `<map>`, in tree order; `[]` for a map no
image uses. HTML's hash-name reference: the value starts with `#`, and the text after
it equals the map's `id` or `name` exactly, case included, so `usemap="#Map"` doesn't
use `<map name="map">` and `usemap="#m2"` uses `<map id="m2">`. Only the first map in
the tree with that `id` or `name` is used, and an image uses a map in its own tree
(the document, or the shadow root both are in). Use it for any rule that asks whether
an `<area>` belongs to an image map in use.

### `parseHtmlInteger(value)` → `number | null`

An integer read as HTML's rules for parsing integers read it, as browsers read
`tabindex`: ASCII whitespace, an optional sign, then digits, with anything after
them ignored. So `"-1x"` is -1 and `"1.5"` is 1; `null` when there are no digits
(`"x"`, `""`, or a value starting with a no-break space). Use it for `tabindex` and
any other integer attribute rather than `Number()`, which rejects `"-1x"` and
accepts `"\u00a03"`. A value outside the 32-bit range (above 2147483647 or below
-2147483648) is `null`, as a reflected `long` such as `tabIndex` ignores it: Chromium
leaves `tabindex="2147483648"` unfocusable, as if it were missing.

### `parseHtmlNonNegativeInteger(value)` → `number | null`

An integer read as HTML's rules for parsing non-negative integers read it: as
`parseHtmlInteger`, but `null` for a negative value (`"-0"` is 0), and with no range
limit, which each attribute applies its own way: a `<select>`'s `size`
(`selectSizeOf`), and `colspan` and `rowspan` (`tableCellSpanOf`).

### `selectSizeOf(select)` → `number | null`

A `<select>`'s `size` as Chromium draws it: a non-negative integer up to 4294967295
(an unsigned `long`), `null` where it is missing, not a non-negative integer, or
larger. Chromium draws `size="2147483648"` as a list box, though its `size` property
reads 0, and `size="4294967296"` as a drop-down. A size above 1, or `multiple`, makes
the element a list box rather than a combobox.

### `tableCellSpanOf(cell, attr)` → `number`

A table cell's `colspan` or `rowspan` (`attr`) as HTML's table model and Chromium
read it. `colspan` is 1 where it is missing, not a non-negative integer, or 0, and at
most 1000; `rowspan` is 1 where it is missing or not a non-negative integer, 0 to
span to the end of its row group, and at most 65534. A larger value is clamped to the
limit, not ignored: Chromium spans `colspan="4294967296"` over 1000 columns.

### `hasSkipLinkWording(text)` → `boolean`

Whether a link's text reads as a skip link ("Skip to content", "Aller au contenu",
"Zum Inhalt", "Saltar al contenido", "本文へ"...), in the languages the engine ships.
One list for every rule that looks for a skip link, core's `skip-link` and any a
profile brings, so they recognise the same links; add a phrasing here, not in a
rule.

### `getSamePageFragment(el)` → `string | null`

The fragment a link goes to in its own document, decoded and trimmed (`''` for
`href="#"`), or `null` for a link that leads to another document or has no
fragment. The href is resolved against the document's base URL, as the browser
follows it: under `<base href="/">`, `href="#main"` on `/products/42` leads to
`/#main`, another page, so it gives `null`; a full URL of the page with a fragment
gives the fragment. Use it rather than testing for a leading `#`, for any rule that
looks for a link within the page, as `skip-link` and `bypass-blocks-present` do.

### `getLinkKind(el)` → `'text' | 'image' | 'composite' | 'svg'`

What a link is made of, for a standard that judges text links, image links and SVG links
apart. `svg`: an `<a>` in SVG, whatever it holds. `image`: an `<area>` (a region of an
image), or a link whose content is one or more images and no text. `composite`: content
with both text and an image. `text`: any other link, one whose content is text or that has
no content at all (named by `aria-label`, `aria-labelledby` or `title`). An image is an
`<img>`, an `<svg>`, an `<object>`, a `<canvas>` or an element whose `role` attribute is
`img`; what is inside one is the image's, not the link's. Text is a text node with more than
white space. The content is read in the flat tree, leaving out what the default
hidden-content policy hides (`display: none`, `[hidden]`, …); content hidden only from
assistive technology (`aria-hidden="true"`) is still drawn, and counts. Generated content
(`::before`, `::after`) is not read. `link-name-quality` and `identical-links-same-purpose`
report it as `data.details.linkKind`. The set of kinds is open: a minor release may add one, and a kind never changes meaning.

### `reportOccurrence(node, partial)` → occurrence object

**Use this to build every occurrence.** Attaches the element so the engine fills in
`selector`, `html`, and `structuralPath` centrally — see `RULE_AUTHORING.md` §4.3/§9 for
the full contract and why hand-building these fields yourself is a real (measured:
4 min → <1 s) performance regression on any rule reporting many occurrences.

```js
occurrences.push(
  helpers.reportOccurrence(el, {
    summary: '…',
    hint: '…',
    i18n: { summaryKey: '…', hintKey: '…', params: { element: 'img' } },
    data: { visibilityFilter: eligInfo }
  })
);
```

### `resolveTieredOutcome(failOccurrences, cantTellOccurrences, severity)` → `{ outcome, severity, occurrences }`

For a rule that collects two confidence tiers in one run — some findings confident
enough for `fail`, others only `cantTell` ("needs human review"). Returns `fail` (with
**both** tiers' occurrences, tagged via `occurrenceOutcome`) whenever any fail-tier
finding exists, `cantTell` when only cantTell-tier findings exist, `pass` otherwise.
Reach for this instead of the naive `if (fails.length) return fail(fails); else if
(cantTells.length) return cantTell(cantTells);`, which silently drops every cantTell
finding whenever at least one fail finding also exists on the page.

### `runMemo(name)` → `WeakMap | null`

A `WeakMap` for this scan only, the same for every rule that asks for `name`, and a new
one in the next scan: for work a rule and its variants would each do again on the same
element, such as `target-size-minimum` and `target-size-enhanced` measuring a target's
region. Key it by element and store only what doesn't depend on the rule's settings, scope
or excludes, since every rule of the scan reads it; prefix the name with the rule's id.
`null` if it can't be made: then compute as before.

### `getPerfStats()` / `resetPerfStats()`

Only populated when the engine is run with `perfStats: true`. Not for rule logic —
useful when profiling a new rule's hot paths during development.

---

## 7) Namespaced helper groups

Two larger helper sets are exposed as namespaces rather than flattened, since their
member counts and internal cohesion (contrast math, ARIA validity data) don't fit the
flat `helpers.*` list above:

### `helpers.contrast.*`

Color/contrast math and text-run analysis: `parseCssColorToRgba`, `compositeRgba`,
`relativeLuminance`, `contrastRatio`, `requiredRatio`, `isLargeText`,
`computeEffectiveForeground`/`computeEffectiveBackground`, `getComputabilityBlocker`,
`hasBackgroundImageOrGradient`, `hasBlendMode`, `hasFilter`, `computeOpacityProduct`,
`getTextScan`, `isInactiveUiComponent`, `colorsForced` (whether the colors a rule reads are
forced: the page is shown in forced colors and the scan could not keep it in its own colors)
and `noteForcedColors(occurrences)` (which, when they are, marks each occurrence with
`details.forcedColors: true` and the `contrast_hint_forcedColors` hint, and returns the
array), plus small numeric/formatting utilities
(`clamp01`, `clamp255`, `round2`, `toHex2`, `rgbToHex`, `rgbaToString`, `parsePx`,
`normalizeFontWeight`, `pxToPt`, `fontWeightLabel`), and the painting order the contrast
rules work out (`comparePaintOrder`, `isPinned`): `comparePaintOrder(a, b)` is negative
when `a`'s box is painted before `b`'s, positive when after, `NaN` when it can't be told (another tree), and
`isPinned(el)` says whether `el` is in a fixed or sticky box, which covers the page at
one scroll position only. Three read what a text field or a scaled element shows (`textStyleOf`,
`isPlaceholderText`, `renderedTextScale`):
`textStyleOf(el)` is the computed style that sets the color and font of `el`'s text,
the `::placeholder` style while a text field shows its placeholder (its value is empty)
and `el`'s own otherwise (jsdom computes no pseudo-element styles, so there a placeholder
is never read); `isPlaceholderText(el)` is `true` when the text `el` shows is its
placeholder (the contrast rules fail such text below its ratio when the page chose its
colors, ask about it when that can't be told, and leave it out in the browser's own colors,
reason code `PLACEHOLDER_BELOW_THRESHOLD`; `placeholderColourSource(el)` says whose colors
they are); and `renderedTextScale(el, style)`
is how much larger than its computed font size the page draws `el`'s text: by its
viewBox and transforms for SVG text, by CSS `zoom` otherwise (not the user's browser
zoom), and by `font-size-adjust` for either, and 1 where none applies or can be read,
such as in jsdom (`style` is the text's style when it isn't the element's own, a
placeholder's). `renderedTextSize(el, style)` gives the same as `{ scale, by }`, `by`
listing `'zoom'`, `'svg'` and `'font-size-adjust'` for each that changed the size, and
`fontSizeAdjustScale(el, style)` the `font-size-adjust` part alone: the adjust value over
the font's own aspect (x-height, cap height, `0` width or `水` width over its size, as the
value names), read from a probe in the same font a CSS unit wide; `1` for `none` and
`from-font`, `null` where the aspect can't be read. Two read text drawn
only by an outline (`getOutlineColors`, `measureOutlineOnlyText`): `getOutlineColors(el)`
is `{ colors, complete }`, the colors a visible `-webkit-text-stroke` and `text-shadow`
draw `el`'s glyphs in, `complete` false when one can't be read; and
`measureOutlineOnlyText(el, opts)` measures text drawn by an outline by the best of
those colors, and of its fill when the fill is seen, against a flat background (`{ ratio,
drawn, background, isLargeText, drawnBy, bg }`, or `null` when the background isn't one
opaque color, a color can't be read, or the text is a placeholder whose fill is seen).
The contrast rules fail such text only below the ratio.
A `PSEUDO_ELEMENT_COLOR` blocker from `getComputabilityBlocker` carries the colors of
the one `::first-line` or `::first-letter` that differs from the element's, as
`pseudoColors` (`{ pseudo, color, background, fontSizePx, fontWeightNum }`), where
nothing else blocks the measurement and that pseudo-element draws only colors (no
image, shadow, outline or opacity); `measurePseudoElementText(el, opts)` then measures
the text both ways (`{ own, pseudo }`, each `{ fg, bg, ratio, fontSizePx,
fontWeightNum, isLargeText, paintsText }`, or `null`), so a rule decides where both
colors are on the same side of its ratio, and where the color that falls short
certainly paints some of the text (`paintsText`: the pseudo-element's where the
element's first child is text with a letter or digit, the element's own past a
`::first-letter` where a second letter or digit follows).
`getTextScan`'s result lists, besides `elements`, `generated`: one `{ el, pseudo,
textCount }` per `::before`, `::after` or `::marker` of `el` that draws text, read only
in a browser; `measureGeneratedText(el, pseudo, opts)` measures it in the
pseudo-element's color and font (`{ ok: true, fg, bg, ratio, fontSizePx,
fontWeightNum, same }`), or says what stops it (`{ ok: false, reasonCode, ... }`, the
shape `getComputabilityBlocker` gives), and is `null` where the pseudo-element draws no
text. `isGeneratedNameHost(el)` says whether a style sheet gives `el`'s `::before` or `::after`
content, and `getGeneratedNameText(el, pseudo)` is the text that pseudo-element adds to a name
from content (`{ text, block, glyphs }`, or `null`, as under jsdom); `getContentNameInfo` reads
them.
The rest serve the contrast rules' own decisions. `textFillColor(el)` is the color `el`'s text
is painted in, before opacity (`''` where it can't be told). `paintsBackgroundLayer(cs)` says
whether any `background-image` layer of a computed style draws something, and
`backgroundLayerKinds(cs)` describes each layer. `placeholderColourSource(el)` is `'browser'`
when a field's placeholder colors and background are all the browser's (G148), `'page'` when
the page changed any of them, and `''` when that can't be told; `nativeSelectField(el)` is the
`Field` color Chromium paints a drop-down `<select>` whose background the page left to it, or
`null`. `looksLikeLogo(el)` says whether text looks like part of a logo, and
`contrastSwitchName(doc, helpers, ctx)` names a control that switches the page to higher contrast
(G174), or is `''`: signs the `logoText` and `contrastSwitch` settings act on. The page's color
schemes are `pageColorSchemes()` (`{ supported, current, declared }`, or `null`);
`colorSchemeMeasurable(el, scheme)` says whether `el`'s text can be measured on the canvas of a
scheme the page supports but isn't drawn in now, `colorSchemeUnread(el)` names the scheme an
emulator can't give its colors in (`null` in a browser), and `useNamedCanvas(color)`, which
the runner calls, sets the `contrast.rootCanvasFallback` a scan names as the canvas. That
is the whole namespace, apart from `sharedCache`: a plain object that lives for one scan and lets the contrast
rules reuse per-element work. Treat it as an optimisation, never as data a rule
depends on: a key may be absent, and a rule stores only under keys of its own unless
it computes exactly what that key's other users compute (`contrast-minimum`,
`contrast-enhanced` and `contrast-computable`, and `contrast-minimum`'s variants,
share `__elBgCache`, `__elFgCache` and `__elBlockerCache`,
WeakMaps of each element's effective background, foreground and computability blocker;
a variant with other thresholds keeps its own font and analysis caches, keyed by them). Backs the
`contrast-*` rule family (`contrast-minimum` and its variants, `contrast-enhanced`,
`contrast-computable`) — see `src/core/contrast-helpers.js`
if you're extending that family specifically. `isLargeText(fontSizePx, fontWeightNum,
boldLargeMinPx)` takes an optional third argument, the size from which bold text is large:
WCAG's 14pt when it is left out, 18.5 for a standard that puts it there.

### `helpers.aria.*`

ARIA validity/taxonomy data and checks: `concreteRoles()` (every concrete role, as a new
array), `isValidAriaAttrName`, `getAttrValueType`,
`validateAttrValue`, `getExplicitRole`, `getInternalsRole`, `getAuthorRole`,
`getAllRoleTokens`, `isAbstractRole`,
`isDeprecatedRole`, `isAuthorDiscouragedRole`, `isAuthorProhibitedRole`,
`isDeprecatedAttr`, `getDeprecatedRoleGuidance`, `isKnownRole`, `isValidConcreteRole`,
`getRequiredAttrsForRole`, `getRequiredOwnedRoles`, `getRequiredContextRoles`,
`isRoleAllowedOnElement`, `getContainmentRole`, `getNativeRoleForElement`,
`getRequiredAttrImplicitValue` (the value a required ARIA attribute takes when the
author leaves it out), `hasLandmarkScopingAncestor` (also re-exported flat, see §5),
`getInputRole` (an `<input>`'s implicit role by its type, as HTML-AAM maps it, see
`getRoleInfo`), `hasSuggestionsSource` (whether an input's `list` names a `<datalist>` in its
own tree), `getTableCellRole` (a `<td>`'s role from its nearest table: `cell`, `gridcell` in a
grid or treegrid, `''` in a presentational table; worked out once per table) and
`hasGlobalAriaAttr(el, { exceptDeprecated })` (whether an element carries any of WAI-ARIA's
global states and properties, by presence, not value; with `exceptDeprecated: true` the four
deprecated globals in `DEPRECATED_ATTRS` don't count).

`getExplicitRole(el)` is how a rule reads an element's role: the attribute is a
fallback list, and browsers use "the first token in the sequence of tokens in the role
attribute value that matches the name of any non-abstract WAI-ARIA role" (WAI-ARIA),
matched in any case. It returns that token lower-cased, or `''` when no token names a
known role, which is the same as having no role. So `role="switch checkbox"` is a
switch, `role="foo button"` and `role="BUTTON"` are buttons, and `role="foo"` leaves
the element its implicit role. Select elements by role with `[role~="button" i]` and
keep those whose `getExplicitRole` is `'button'` (`role="link button"` is a link);
`[role="button"]` misses both a fallback list and another case. `npm run lint` flags a
rule that reads `role` itself.

A custom element can also give itself a role through `ElementInternals`
(`this.attachInternals().role = 'button'`). HTML makes that its _default_ role, the one a tag
gives a native element, which the role attribute overrides: it is not an explicit role.
`getInternalsRole(el)` reads it, as the attribute is read, where the internals can be reached
(see `getCustomElementInternals`), and returns `''` otherwise. `getAuthorRole(el)` is the
attribute's role, else that one: the role a rule that applies to a role whatever gave it reads,
with `queryAllSmart(selector, { internalsRoles: true })` to find the elements.
`getNativeRoleForElement` and `getContainmentRole` give a custom element its internals role
where a native element gets its tag's, and `getLandmarkRole` and `hasLandmarkScopingAncestor`
read it too. `getExplicitRole` stays the attribute's role, for the rules ACT scopes to an
explicit role and those that judge the attribute (`aria-roles-valid`, `aria-allowed-role`).
`helpers.landmarkCandidateSelector` is the CSS selector for every element that can be a
landmark, and `ctx.engineTag` the engine's tag (`"a11ycore"`), the one every rule carries in
`meta.tags`. Backs the whole
`aria-*` rule family — check here before hand-rolling role/attribute validity logic in
a new ARIA rule.

---

## 8) Not for rule use

`helpers.__setActiveRuleExcludeSelectors` exists on the object but is engine-internal —
`dom-runner.js` calls it before invoking each rule to scope that rule's
`engineOptions.rules[ruleId].excludeSelectors`. A rule itself never calls it.
