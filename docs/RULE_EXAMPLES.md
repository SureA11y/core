# Rule examples

Hand-authored `Passed`/`Failed` (or, for manual rules, `Flagged`/`Not applicable`)
example pairs for every one of core's rules, meant to feed a future rule-page
docs site that shows worked examples alongside each rule's description. Companion to [`RULE_CATALOG.md`](./RULE_CATALOG.md),
which carries each rule's title, WCAG mapping, applicability, and expectation —
this file adds one illustrative pair per rule, plus an extra `Flagged (cantTell)`
example where a rule's outcome is tiered. A profile's rules have theirs in the
profile.

Every example is checked against the built engine in Chromium by
`npm run rule-examples:outcomes:check`, which CI runs: a snippet without `<html>` is
wrapped in a page (its leading `<title>`, `<meta>`, `<link>` and `<style>` go in the
head), and the rule's outcome must match the label. A label may be followed by
more text on its line, such as "(in a browser)", for a reader's benefit. Known disagreements are recorded in
`scripts/data/rule-examples-outcomes.json` and can only shrink, as with the fixture-marker
check (`scripts/generate-fixture-markers.js`); after fixing one, run
`npm run rule-examples:outcomes` to update the record. `npm run rule-examples:coverage:check`
checks that every rule has a section.

Manual rules (`type: 'manual'`) never return `fail`: what needs a person is
`Flagged (cantTell)`. Most of them show `Passed` for the case that needs no
judgment, and the rest, which judge every target they find, show
`Not applicable`. A few automatic rules also never reach `fail` in practice;
each says so where it applies.

## accesskeys

**Passed**
```html
<a href="/a" accesskey="a">A</a>
<a href="/b" accesskey="b">B</a>
```
Every `accesskey` value on the page is unique.

**Failed**
```html
<a href="/s1" accesskey="s">S1</a>
<a href="/s2" accesskey="s">S2</a>
```
Two elements share the same `accesskey` value ("s"), which most browsers resolve unpredictably.

## area-alt-present

**Passed**
```html
<img src="image.png" alt="" usemap="#nav">
<map name="nav">
  <area href="/x" shape="rect" coords="0,0,40,24" alt="Go to green">
</map>
```
The `<area>` is a link inside a used map and has a non-empty `alt`.

**Failed**
```html
<img src="image.png" alt="" usemap="#nav">
<map name="nav">
  <area href="/x" shape="rect" coords="0,0,40,24">
</map>
```
The `<area>` is a link (has `href`) in a used map but has no `alt`.

## area-alt-quality

*Manual, and like its siblings below, flags every applicable element with a detected text alternative for review — it isn't selective about which ones look wrong. The flagged example shows a case where review genuinely matters, not a case the rule specifically detected as bad.*

**Flagged (cantTell)**
```html
<img src="office-map.png" usemap="#floorplan">
<map name="floorplan">
  <area href="/rooms/12" shape="rect" coords="0,0,40,24" alt="Room 12">
</map>
```
The area has a non-empty text alternative in a used image map, worth confirming "Room 12" is accurate for that region. An `aria-label`, `aria-labelledby` or `title` is asked about the same way, and each occurrence lists the sources it found.

**Not applicable**
```html
<map name="unused">
  <area href="/rooms/12" shape="rect" coords="0,0,40,24" alt="Room 12">
</map>
```
No `<img usemap>` references this map, so the area is never hit-tested or rendered — out of scope.

## aria-allowed-attr

**Passed**
```html
<div role="checkbox" aria-checked="true"></div>
```
`aria-checked` is one of the states role="checkbox" supports.

**Flagged (cantTell)**
```html
<div role="checkbox" aria-valuenow="1"></div>
```
`aria-valuenow` belongs to range widgets, not role="checkbox": a WAI-ARIA violation. The checkbox keeps its name, role and state without it, so whether WCAG 4.1.2 fails depends on what the attribute was meant to convey.

## aria-allowed-role

*Despite being `type: 'automatic'`, this rule never returns `fail` — no ACT rule and no WCAG mapping exist for it, so a disallowed role is raised for review rather than decided outright.*

**Passed**
```html
<nav role="navigation">...</nav>
```
`role="navigation"` is permitted on `<nav>` by the ARIA-in-HTML spec (it's also the element's implicit role).

**Flagged (cantTell)**
```html
<nav role="tab">...</nav>
```
`role="tab"` is not one of the roles ARIA-in-HTML permits on `<nav>`.

## aria-braille-equivalent

**Passed**
```html
<button aria-braillelabel="SAVE">Save changes</button>
```
The braille label supplements a real accessible name ("Save changes"); non-braille assistive technology still gets a name.

**Flagged (cantTell)**
```html
<button aria-braillelabel="SAVE"></button>
```
`aria-braillelabel` is the only naming mechanism present; non-braille assistive technology gets no accessible name at all.

## aria-checked-state-mismatch

**Passed**
```html
<input type="checkbox" checked aria-checked="true">
```
`aria-checked` matches the control's real checked state.

**Flagged (cantTell)**
```html
<input type="checkbox" checked aria-checked="false">
```
The checkbox is actually checked, but `aria-checked="false"` tells assistive technology the opposite.

## aria-conditional-attr

**Passed**
```html
<input type="text" aria-invalid="true" aria-errormessage="err1">
<span id="err1">Enter a valid email address.</span>
```
`aria-invalid="true"` means `aria-errormessage` is actually exposed to assistive technology.

**Flagged (cantTell)**
```html
<input type="text" aria-errormessage="err1">
<span id="err1">Enter a valid email address.</span>
```
Without `aria-invalid` set to a non-`"false"` value, `aria-errormessage` is never exposed — the reference is currently inert.

## aria-deprecated-role

**Passed**
```html
<ul role="list"><li>Item</li></ul>
```
`role="list"` is current, non-deprecated ARIA.

**Flagged (cantTell)**
```html
<div role="directory"><a href="/a">Item</a></div>
```
`role="directory"` is deprecated in WAI-ARIA in favor of `role="list"`; still valid markup, but discouraged.

## aria-expanded-state-mismatch

**Passed**
```html
<button aria-expanded="false" aria-controls="shipping">Shipping</button>
<div id="shipping" hidden>Orders ship within two working days.</div>
```
The panel is hidden, as `aria-expanded="false"` says.

**Flagged (cantTell)**
```html
<button aria-expanded="false" aria-controls="shipping">Shipping</button>
<div id="shipping">Orders ship within two working days.</div>
```
`aria-expanded="false"` tells a screen reader the panel is closed, but it is shown. A person checks whether the panel is open, or whether the control only expands content that stays in view.

## aria-hidden-body

**Passed**
```html
<body>Hi</body>
```
The document `<body>` is not `aria-hidden`.

**Failed**
```html
<body aria-hidden="true">Hi</body>
```
Hiding `<body>` removes the entire page from the accessibility tree at once.

## aria-hidden-focus

**Passed**
```html
<div aria-hidden="true">
  <p>Decorative text</p>
</div>
```
Nothing inside the hidden subtree is focusable, so hiding it from assistive tech leaves no dead focus stop.

**Failed**
```html
<div aria-hidden="true">
  <a href="/x">Link</a>
</div>
```
The link stays in the tab order even though `aria-hidden` removes it from the accessibility tree.

## aria-owns-valid

**Passed**
```html
<ul role="list" aria-label="Steps" aria-owns="step-2"><li>Choose a size</li></ul>
<div role="listitem" id="step-2">Pay</div>
```
The list owns one element that no other `aria-owns` names.

**Failed**
```html
<div role="list" aria-label="Today" aria-owns="task"></div>
<div role="list" aria-label="Tomorrow" aria-owns="task"></div>
<div role="listitem" id="task">Call the bank</div>
```
Two lists claim the same item. The browser gives it to only one of them, so the other list's structure is lost.

## aria-prohibited-attr

**Passed**
```html
<div role="generic"></div>
```
role="generic" cannot be named, and none of the naming attributes are present.

**Failed**
```html
<div role="generic" tabindex="0" aria-label="Something"></div>
```
`aria-label` is set on a control whose role WAI-ARIA prohibits from being named, and nothing else names it.

**Flagged (cantTell)**
```html
<div role="generic" aria-label="Something"></div>
```
The role can't be named, but nothing shows that the element is a control or that its label is needed.

## aria-prohibited-children

**Passed**
```html
<ul role="menubar">
  <li role="menuitem">File</li>
  <li role="menuitem">Edit</li>
</ul>
```
Both owned children are roles menubar's spec allows.

**Failed**
```html
<div role="table">
  <div role="row"><div role="cell">x</div></div>
  <div role="button">Not a valid table child</div>
</div>
```
role="table" only allows row (or rowgroup) children; the button is a disallowed owned child.

## aria-required-attr

**Passed**
```html
<div role="checkbox" aria-checked="true"></div>
```
role="checkbox" requires `aria-checked`, and it's present.

**Failed**
```html
<div role="checkbox"></div>
```
role="checkbox" requires `aria-checked`; it's missing entirely.

## aria-required-children

**Passed**
```html
<ul role="list"><li>Item</li></ul>
```
The list role owns at least one `listitem`-role child.

**Flagged (cantTell)**
```html
<div role="list"></div>
```
An empty `role="list"` owns no required child role — announced as a list with no items, which is what it is, but worth a look.

## aria-required-parent

**Passed**
```html
<div role="tablist">
  <div role="tab">Overview</div>
</div>
```
role="tab" requires an ancestor (or `aria-owns` owner) with role="tablist", and one is present.

**Failed**
```html
<nav role="tab"></nav>
```
role="tab" has no tablist ancestor or owner anywhere on the page.

## aria-role-name-present

**Passed**
```html
<div role="grid" aria-label="Orders"></div>
```
role="grid" requires an accessible name, and `aria-label` provides one.

**Flagged (cantTell)**
```html
<div role="grid"></div>
```
role="grid" requires an accessible name in WAI-ARIA; none is present. A grid is a container of controls, not a single control, so whether a WCAG criterion fails depends on whether the page shows a title for it that is not tied to it.

## aria-roles-valid

**Passed**
```html
<div role="button">Click</div>
```
"button" is a real, concrete ARIA role.

**Failed**
```html
<div role="buton" tabindex="0">Save</div>
```
"buton" isn't a defined ARIA role token (typo), so a control that takes focus is left with no role.

**Flagged (cantTell)**
```html
<div role="heding">Orders</div>
```
"heding" isn't a defined ARIA role token either, but the element takes no focus: whether losing the heading role fails WCAG depends on whether the page shows it as a heading.

## aria-text

*`text` is no WAI-ARIA role (neither 1.2 nor the 1.3 draft defines it), so `aria-roles-valid` also reports every `role="text"` below as naming no valid role. This rule reads the token itself and asks only about focusable content inside it.*

**Passed**
```html
<span role="text">Plain text with no interactive content.</span>
```
No focusable descendant exists inside the `role="text"` element.

**Failed**
```html
<span role="text">Some text with <a href="#">a link</a> inside it.</span>
```
`role="text"` is meant to have the content read as a single flat string, but the nested link is still focusable and interactive underneath it.

## aria-valid-attr

*Despite being `type: 'automatic'`, this rule never returns `fail` — an aria-* attribute the spec doesn't define is inert, so nothing about the element's exposed name, role, or value actually changes.*

**Passed**
```html
<button aria-label="Save">Save</button>
```
`aria-label` is a real, defined ARIA attribute.

**Flagged (cantTell)**
```html
<button aria-labeledby="x">Save</button>
```
`aria-labeledby` is a typo (the real attribute is `aria-labelledby`) and is silently ignored by assistive technology.

## aria-valid-attr-value

**Passed**
```html
<div aria-hidden="true"></div>
```
"true" is a valid value for the boolean-typed `aria-hidden`.

**Failed**
```html
<div role="checkbox" tabindex="0" aria-checked="yes">Subscribe</div>
```
`aria-checked` is tristate; "yes" isn't a valid token, so the checkbox's checked state is not stated.

**Flagged (cantTell)**
```html
<div aria-hidden="yes"></div>
```
`aria-hidden` is boolean-typed; "yes" isn't a valid boolean token. It carries no control's state, so whether a WCAG criterion fails depends on the page.

## autocomplete-valid

**Passed**
```html
<input autocomplete="email">
```
"email" is a recognized autofill field-name token.

**Failed**
```html
<input autocomplete="emial">
```
"emial" is a typo, not a recognized autofill token.

## avoid-inline-spacing

**Passed**
```html
<p style="letter-spacing:2px !important">Spaced text</p>
```
The forced letter-spacing is above the WCAG 1.4.12 minimum metric.

**Failed**
```html
<p style="line-height:1.2 !important">The toy brought back fond memories of being lost in the rain forest.</p>
```
`!important` forces line-height below the 1.5 minimum, and the page's own styles can't override it.

**Flagged (cantTell)**
```html
<p style="line-height:1 !important">Opening hours</p>
```
The text is short enough to fit on one line, so it may never wrap, and the criterion applies only to text that wraps.

## binary-control-name-present

**Passed**
```html
<div role="switch" tabindex="0" aria-checked="false" aria-label="Bluetooth"></div>
```
`aria-label` gives the switch an accessible name.

**Failed**
```html
<div role="switch" tabindex="0" aria-checked="false"></div>
```
The switch has no name from any supported mechanism.

## button-name-present

**Passed**
```html
<button>Save</button>
```
The button's text content is its accessible name.

**Failed**
```html
<button></button>
```
The button has no text content, `aria-label`, or `aria-labelledby`.

## bypass-blocks-present

**Passed**
```html
<body>
  <nav>Site nav</nav>
  <main>Primary content</main>
</body>
```
A main landmark exists, a recognized bypass mechanism.

**Flagged (cantTell)**
```html
<body>
  <nav>Site nav</nav>
  <div>Primary content, no landmark, no heading, no skip link.</div>
</body>
```
No main landmark, working skip link, or visible heading was detected — a review prompt, not a fail, since the engine can't confirm from one snapshot whether the page truly lacks a bypass mechanism.

## canvas-text-alternative-present

**Passed**
```html
<canvas>Chart summary</canvas>
```
Fallback content between the tags provides a text alternative.

**Failed**
```html
<canvas></canvas>
```
No fallback content and no accessible name.

## canvas-text-alternative-quality

*Manual; flags every applicable element with a detected text alternative for review, not only the ones that look wrong.*

**Flagged (cantTell)**
```html
<canvas width="400" height="200">Bar chart</canvas>
```
The fallback text "Bar chart" is present but generic — worth confirming it conveys the actual data, not just the chart type.

**Not applicable**
```html
<canvas width="400" height="200"></canvas>
```
No fallback content, ARIA name, or title exists to review; that's `canvas-text-alternative-present`'s failure instead.

## click-handler-keyboard-operable

**Passed**
```html
<span role="button" tabindex="0" onclick="save()" onkeydown="if (event.key === 'Enter' || event.key === ' ') save()">Save</span>
```
The span takes focus and its key handler runs the same action as the click.

**Failed**
```html
<div role="button" onclick="openPanel()">Open the panel</div>
```
The element says it is a button and runs a click handler, but keyboard focus can never reach it.

**Flagged (cantTell)**
```html
<span role="button" tabindex="0" onclick="showPreferences()">Manage my cookies</span>
```
The span takes focus, but Enter and Space fire no click on it and it has no inline key handler; a listener added from script would not show in the markup.

## combobox-name-present

**Passed**
```html
<div role="combobox" tabindex="0" aria-label="Country"></div>
```
`aria-label` names the combobox.

**Failed**
```html
<div role="combobox" tabindex="0"></div>
```
No accessible name from any supported mechanism.

## contrast-computable

*This rule is a computability gate: it never returns `fail`, only `pass` (a ratio was computed), `cantTell` (no ratio could be computed at all), or `notApplicable`.*

**Passed**
```html
<p style="background:#ffffff; color:#999999;">Body text</p>
```
Foreground and background are both flat, opaque colors, so a ratio can be computed (whether or not it later passes AA/AAA).

**Flagged (cantTell)**
```html
<p style="background-image:url(texture.png); color:#000000;">Body text</p>
```
A `background-image` behind the text is not a flat color, so no contrast ratio can be computed at all.

## contrast-enhanced

**Passed**
```html
<p style="background:#ffffff; color:#000000;">Body text</p>
```
Black on white is roughly 21:1, well above the AAA 7:1 threshold.

**Failed**
```html
<p style="background:#ffffff; color:#767676;">Body text</p>
```
Gray on white is about 4.6:1 — passes the AA minimum but fails the stricter 7:1 AAA threshold.

## contrast-minimum

**Passed**
```html
<p style="background:#ffffff; color:#767676;">Body text</p>
```
About 4.6:1, above the AA 4.5:1 minimum for normal text.

**Failed**
```html
<div style="background:#ffffff;">
  <div style="opacity:0.5; background:#ffffff;">
    <p style="color:#000000;">Body text</p>
  </div>
</div>
```
50% ancestor (group) opacity over white composites to a flat gray around 4:1, below the AA minimum.

## control-name-title-only

**Passed**
```html
<button title="Save the draft">Save</button>
```
The button's text names it; the `title` is a tooltip.

**Flagged (cantTell)**
```html
<button title="Close"><svg aria-hidden="true" width="12" height="12"></svg></button>
```
The `title` is the button's only name, shown only on mouse hover. A person checks whether it can have visible text, or an `aria-label`.

## css-focus-indicator-suppressed

**Flagged (cantTell)**
```html
<style>.reset-only:focus { outline: none; }</style>
<a class="reset-only" href="/pricing">Pricing</a>
```
`:focus { outline: none; }` removes the focus indicator, and no other rule matching this link draws a replacement.

**Flagged (cantTell)**
```html
<style>a { outline: none; }</style>
<a href="/news">News</a>
```
A rule with no `:focus` still applies while the link has focus, and it outranks the browser's own focus outline (F78). No focus rule draws a replacement.

**Not applicable**
```html
<style>.reset-shadow:focus { outline: none; box-shadow: 0 0 0 3px navy; }</style>
<button class="reset-shadow" type="button">Send</button>
```
The same rule that removes the outline draws a `box-shadow` in its place.

## css-hidden-focus

**Flagged (cantTell)**
```html
<a href="/x" style="opacity:0;">Hidden but tabbable link</a>
```
The link stays in the tab order despite `opacity:0` making it invisible to sighted keyboard users.

**Not applicable**
```html
<a href="/x">Visible link</a>
```
The link is both focusable and visible — nothing to flag.

**Not applicable**
```html
<style>.skip { position: absolute; left: -9999px; } .skip:focus { left: 0; }</style>
<a class="skip" href="#main">Skip to content</a>
```
The link is off-screen at rest, but its `:focus` rule brings it back into view when it takes focus.

## css-orientation-lock

**Passed**
```html
<html>
  <head>
    <title>Page title</title>
    <style>body { background: #fff; }</style>
  </head>
  <body>Hi</body>
</html>
```
No orientation media query rotates the page.

**Failed**
```html
<html>
  <head>
    <title>Page title</title>
    <style>
      @media (orientation: landscape) {
        body { transform: rotate(90deg); }
      }
    </style>
  </head>
  <body>Hi</body>
</html>
```
A landscape media query forces a 90-degree rotation, locking the page to portrait regardless of device orientation.

## definition-list-children-valid

**Passed**
```html
<dl>
  <dt>Term</dt>
  <dd>Definition</dd>
</dl>
```
`<dl>`'s only direct children are `dt`/`dd`.

**Flagged (cantTell)**
```html
<dl>
  <dt>Term</dt>
  <dd>Definition</dd>
  <p>oops</p>
</dl>
```
The `<p>` is a direct child of `<dl>` that isn't `dt`/`dd` (or an allowed wrapper). The term and definition keep their roles, so whether a WCAG criterion fails depends on whether the page shows a pairing the markup breaks.

## deprecated-elements-not-used

**Passed**
```html
<p>Normal content</p>
<blink>Sale</blink>
```
No `<marquee>` anywhere, which satisfies the rule outright; there is no separate not-applicable case. `<blink>` is not reported, since no browser makes it blink.

**Flagged (cantTell)**
```html
<marquee>Breaking news</marquee>
```
`<marquee>` scrolls its content and gives the user no way to pause, stop, or hide it; whether the page adds its own control is for a person to check. This rule never fails.

## dialog-name-present

**Passed**
```html
<div role="dialog" aria-label="Confirm deletion">
  <p>Are you sure?</p>
</div>
```
`aria-label` names the dialog.

**Flagged (cantTell)**
```html
<div role="dialog">
  <p>Body text only.</p>
</div>
```
No accessible name, which WAI-ARIA requires; visible body text doesn't count toward a dialog's name. A dialog is not a single control, so whether a WCAG criterion fails depends on whether it shows a title that is not tied to it.

## dlitem-parent-valid

**Passed**
```html
<dl>
  <dt>Term</dt>
  <dd>Definition</dd>
</dl>
```
Both `dt` and `dd` are inside a `<dl>` ancestor.

**Flagged (cantTell)**
```html
<div>
  <dt>orphan</dt>
</div>
```
`<dt>` has no `<dl>` ancestor at all. It keeps its term role, so whether a WCAG criterion fails depends on whether the page shows it paired with a definition.

## duplicate-id

*A duplicate id maps to SC 4.1.1, which WCAG 2.2 removed and which W3C's 2023 errata to 2.0 and 2.1 count as always satisfied for HTML, so under any WCAG target the defect is `cantTell` (with a `wcagVersionScope` field) instead of `fail`, as the flagged example below shows. It fails only under a profile whose standard keeps 4.1.1, such as `en301549-v3.2.1`.*

**Passed**
```html
<div id="section-1">First</div>
<div id="section-2">Second</div>
```
Each element has a distinct id.

**Flagged (cantTell)**
```html
<div id="section-1">First</div>
<div id="section-1">Second</div>
```
The id `section-1` is used by two elements in the same tree, breaking `<label for>`, fragment links, and `getElementById`.

## duplicate-id-aria

*Despite being `type: 'automatic'`, this rule never returns `fail` — which element an `aria-labelledby`/`aria-describedby` reference resolves to first is well-defined, but whether that's the intended target depends on author intent, which markup doesn't carry.*

**Passed**
```html
<span id="lbl">Name</span>
<input type="text" aria-labelledby="lbl">
```
The id `lbl` is unique, so the reference resolves unambiguously.

**Flagged (cantTell)**
```html
<span id="lbl">Name</span>
<span id="lbl">Duplicate</span>
<input type="text" aria-labelledby="lbl">
```
`aria-labelledby="lbl"` resolves to the first element with that id — whether that's the intended target is an authoring question the markup can't answer.

## embed-text-alternative-present

**Passed**
```html
<embed src="sales-chart.svg" type="image/svg+xml" aria-label="Quarterly sales chart">
```
`aria-label` gives the embed an accessible name.

**Failed**
```html
<embed src="sales-chart.svg" type="image/svg+xml">
```
No accessible name and no fallback content.

**Not applicable**
```html
<embed src="report.pdf" type="application/pdf">
```
A PDF, like an HTML page or a Flash file, renders no non-text content of its own, so 1.1.1 asks nothing of the embed (ACT 8fc3b6), as for an `<object>` of the same resource.

## embed-text-alternative-quality

*Manual; flags every applicable element with a detected text alternative for review, not only the ones that look wrong.*

**Flagged (cantTell)**
```html
<embed src="report.pdf" type="application/pdf" title="Quarterly report PDF">
```
A `title` is present — worth confirming it identifies the document well enough for someone who can't see the embedded viewer.

**Not applicable**
```html
<embed src="report.pdf" type="application/pdf">
```
No aria-label, resolved aria-labelledby, or title exists to review; that's `embed-text-alternative-present`'s failure instead.

## empty-heading

**Passed**
```html
<h2>Section title</h2>
```
The heading has visible text content.

**Failed**
```html
<h2></h2>
```
The heading has no accessible name at all — nothing for a screen reader to announce.

## empty-table-header

**Passed**
```html
<table><tr><th>Name</th></tr></table>
```
The header cell has visible text content.

**Flagged (cantTell)**
```html
<table><tr><th></th></tr></table>
```
The header cell has no text content and no accessible name.

## focus-not-obscured-enhanced

**Passed** (in a browser)
```html
<style>html { scroll-padding-bottom: 60px; } footer { position: fixed; bottom: 0; left: 0; right: 0; height: 60px; background: #fff; }</style>
<p style="height: 1000px">Article</p>
<p><a href="/next">Next article</a></p>
<p style="height: 1000px"></p>
<footer>Site footer</footer>
```
The page's `scroll-padding-bottom` is as tall as the fixed footer, so focus scrolls the link clear of it before it can be hidden, even in part.

**Flagged (cantTell)** (in a browser)
```html
<style>.chat { position: fixed; bottom: 0; left: 0; width: 40px; height: 60px; background: #036; }</style>
<p style="height: 1000px">Article</p>
<p><a href="/next" style="display: inline-block; width: 200px">Next article</a></p>
<p style="height: 1000px"></p>
<div class="chat">Chat</div>
```
The chat button stays in place over the bottom of the window, which the page still counts as in view, so the link can take focus with part of it hidden behind the button.

## focus-not-obscured-minimum

**Passed** (in a browser)
```html
<style>html { scroll-padding-bottom: 60px; } footer { position: fixed; bottom: 0; left: 0; right: 0; height: 60px; background: #fff; }</style>
<p style="height: 1000px">Article</p>
<p><a href="/next">Next article</a></p>
<p style="height: 1000px"></p>
<footer>Site footer</footer>
```
The page's `scroll-padding-bottom` is as tall as the fixed footer, so focus scrolls the link clear of it.

**Flagged (cantTell)** (in a browser)
```html
<style>footer { position: fixed; bottom: 0; left: 0; right: 0; height: 60px; background: #fff; }</style>
<p style="height: 1000px">Article</p>
<p><a href="/next">Next article</a></p>
<p style="height: 1000px"></p>
<footer>Site footer</footer>
```
The fixed footer covers the bottom 60px of the window, which the page still counts as in view, so the link can take focus there entirely hidden behind it, as the next link often does while tabbing down a page.

## focus-order-semantics

**Flagged (cantTell)**
```html
<div role="heading" tabindex="0">Fake focusable heading</div>
```
A heading role has no interactive behavior, so making it tabbable is unusual and worth a look.

**Not applicable**
```html
<div role="button" tabindex="0">Real custom button</div>
```
`role="button"` is an interactive role, so being tabbable is expected.

## form-control-label-quality

*This rule is scoped to fields that already have a visible programmatic label; a field with no visible label at all belongs to `form-control-programmatic-label-present`/`form-control-programmatic-label-quality` instead.*

**Flagged (cantTell)**
```html
<label>Label <input type="text" name="f1"></label>
```
The label text is the placeholder word "Label" itself, not a real description of the field.

**Not applicable**
```html
<label for="e">Email address:</label>
<input id="e" type="text">
```
The label text is a genuine, descriptive name for the field.

## form-control-programmatic-label-present

**Passed**
```html
<label for="email">Full name</label>
<input id="email" type="text">
```
The `<label for>` association gives the input a programmatic label.

**Failed**
```html
<input type="text">
```
No `<label>`, `aria-label`, or `aria-labelledby` — nothing programmatic names the field.

## form-control-programmatic-label-quality

**Passed**
```html
<label for="email">Email address</label>
<input type="text" id="email" placeholder="name@example.com">
```
A persistent `<label>` provides the name; `placeholder` is just a format hint here.

**Flagged (cantTell)**
```html
<input type="text" placeholder="Email address">
```
The control's only name comes from `placeholder`, which disappears once the user starts typing.

**Flagged (cantTell)**
```html
<input type="text" title="Name">
```
The control's only name comes from `title`, which is shown only on hover. Both give the control a name, so WCAG 4.1.2 is met; what is missing is a label shown to everyone, which is SC 3.3.2.

**Flagged (cantTell)**
```html
<input type="search" aria-label="Search">
```
The control's only name comes from `aria-label`, which is never shown on screen. Visible text next to the field, such as a search button, may still tell sighted users what it is for, so this needs a look rather than a fail.

## form-control-single-label

**Passed**
```html
<label>Name <input type="text"></label>
```
A single wrapping label; only one labelling mechanism applies.

**Flagged (cantTell)**
```html
<label for="address">Address</label>
<label for="address">Mailing address</label>
<input id="address" type="text">
```
Two separate `label[for]` elements both target the same control. Browsers join them into one name, "Address Mailing address", and only a person can tell whether it still reads well.

## form-group-name-present

**Passed**
```html
<form>
  <fieldset>
    <legend>Shipping method</legend>
    <label><input type="radio" name="ship"> Standard</label>
    <label><input type="radio" name="ship"> Express</label>
  </fieldset>
</form>
```
The radio buttons share a name and sit in a fieldset whose legend says what is being chosen.

**Flagged (cantTell)**
```html
<form>
  <p>Shipping method</p>
  <label><input type="radio" name="ship"> Standard</label>
  <label><input type="radio" name="ship"> Express</label>
</form>
```
The question is only a paragraph above the radio buttons, tied to none of them. A person checks whether each option's label says what is being chosen on its own; it leans fail.

## heading-order

**Passed**
```html
<h1>Title</h1>
<h2>Section</h2>
<h3>Subsection</h3>
```
Each heading level increases by at most one at a time.

**Failed**
```html
<h1>Title</h1>
<h3>Subsection</h3>
```
The heading level jumps from 1 to 3, skipping level 2.

## heading-quality

*Headings with no accessible name at all belong to `empty-heading`, not this rule.*

**Flagged (cantTell)**
```html
<h3>Heading</h3>
<p>We are open Monday through Friday from 10 to 16.</p>
```
The heading text is the generic placeholder word "Heading" itself, not a description of the section.

**Not applicable**
```html
<h3>Opening hours</h3>
<p>We are open Monday through Friday from 10 to 16.</p>
```
The heading names its actual topic.

## html-lang-attr-present

**Passed**
```html
<html lang="en">
  <head><title>Page title</title></head>
  <body>Hi</body>
</html>
```
A non-empty, syntactically valid language tag is declared.

**Failed**
```html
<html>
  <head><title>Page title</title></head>
  <body>Hi</body>
</html>
```
No `lang` attribute at all on `<html>`.

## html-xml-lang-mismatch

**Passed**
```html
<html lang="en-US" xml:lang="en-GB">
```
Primary subtags agree (`en`); regional subtags are allowed to differ.

**Failed**
```html
<html lang="en" xml:lang="fr">
```
`lang` and `xml:lang` declare different primary languages.

## identical-iframes-same-purpose

*Despite being `type: 'automatic'`, this rule never returns `fail` — frames sharing a name but resolving to different URLs can still be legitimately equivalent, and nothing in the markup settles that either way.*

**Passed**
```html
<iframe title="Weather widget" src="https://example.test/weather"></iframe>
<iframe title="Weather widget" src="https://example.test/weather"></iframe>
```
Both frames share the name "Weather widget" and embed the same resource.

**Flagged (cantTell)**
```html
<iframe title="Weather widget" src="https://example.test/weather?city=nyc"></iframe>
<iframe title="Weather widget" src="https://example.test/weather?city=sf"></iframe>
```
Both frames share the same name but resolve to different resources — possibly two legitimately equivalent widgets, possibly a mislabeled frame; the markup alone doesn't settle it.

## identical-links-same-purpose

**Passed**
```html
<a href="/contact">Contact us</a>
<a href="/contact">Contact us</a>
```
Both links named "Contact us" lead to the same page.

**Flagged (cantTell)**
```html
<a href="/articles/1">Read more</a>
<a href="/articles/2">Read more</a>
```
Both links share the accessible name "Read more" but resolve to different destinations.

**Not applicable**
```html
<a href="/articles/1">Read more: Quarterly results</a>
<a href="/articles/2">Read more: Product launch</a>
```
Each link's accessible name is distinct, so there's no same-name group to compare destinations within.

## iframe-focusable-content

**Passed**
```html
<iframe tabindex="-1" width="300" height="150" srcdoc="<p>No focusable content</p>"></iframe>
```
`tabindex="-1"` removes the frame from the tab order, and nothing inside it is focusable either.

**Failed**
```html
<iframe tabindex="-1" width="300" height="150" srcdoc="<a href='/x'>Link inside</a>"></iframe>
```
The host frame is skipped by `tabindex="-1"`, but the link inside it is still reachable by Tab — the browser does not propagate the negative tabindex into the embedded document.

## iframe-name-present

**Passed**
```html
<iframe title="Video player" src="content.html"></iframe>
```
The `title` attribute names the frame.

**Failed**
```html
<iframe src="content.html"></iframe>
```
No `title`, `aria-label`, or `aria-labelledby`.

## iframe-title-unique

*Deprecated since 1.8.0 in favour of [`identical-iframes-same-purpose`](#identical-iframes-same-purpose): this rule reports `notApplicable` on every page, so it has no passing or failing example of its own.*

**Not applicable**
```html
<iframe title="Video player" src="a.html"></iframe>
<iframe title="Video player" src="b.html"></iframe>
```
Formerly a `fail` for the shared title. WCAG 4.1.2 does not require frame names to be unique; `identical-iframes-same-purpose` now raises this pair as `cantTell`, since the two frames share a name but embed different resources.

## image-redundant-alt

**Flagged (cantTell)**
```html
<a href="/"><img alt="Home" src="home.png">Home</a>
```
The image's `alt` text ("Home") duplicates the adjacent visible link text word for word — a screen reader announces it twice.

**Not applicable**
```html
<a href="/"><img alt="Home icon" src="home.png">Home</a>
```
The `alt` text ("Home icon") differs from the adjacent text ("Home").

## image-of-text

*Manual; asks only where markup shows an image likely holds text. Text in an image's pixels is not seen.*

**Flagged (cantTell)**
```html
<input type="image" src="send-button.png" alt="Send">
```
A button drawn as an image nearly always carries its label as text in the image; a `<button>` with real text could do the same.

**Flagged (cantTell)**
```html
<img alt="WCAG Rocks" src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg'><text x='0' y='15'>WCAG Rocks</text></svg>">
```
The SVG's `<text>` is drawn as part of the image, where it can't be restyled as text.

**Not applicable**
```html
<svg xmlns="http://www.w3.org/2000/svg"><text x="0" y="15">WCAG Rocks</text></svg>
```
An inline SVG's text is real text.

## img-alt-decorative

*Manual; flags every applicable element with a detected text alternative for review, not only the ones that look wrong.*

**Flagged (cantTell)**
```html
<img src="quarterly-trend.png" alt="">
```
Marked decorative with `alt=""`, but a filename like "quarterly-trend" suggests this might actually be an informative chart, not decoration.

**Not applicable**
```html
<button aria-label="Close"><img src="x-icon.png" alt=""></button>
```
The button's own `aria-label` already provides the accessible name; the icon's exclusion isn't this element's decorative question to review.

## img-alt-present

**Passed**
```html
<img src="image.png" alt="Green rectangle">
```
A non-empty `alt` is present.

**Failed**
```html
<img src="image.png">
```
No `alt` attribute at all (an empty `alt=""` would instead pass as decorative).

## img-alt-quality

*Manual; flags every applicable element with a detected text alternative for review, not only the ones that look wrong.*

**Flagged (cantTell)**
```html
<img src="chart.png" alt="image">
```
Non-empty alt is present, but "image" restates the element type instead of describing what the chart shows. The finding says the alt is a placeholder or a generic word (`data.details.altSignal: "placeholder"`), as it does for a file name, a web address, an "image of" opening or alt over 150 characters.

**Flagged (cantTell)**
```html
<img src="team.jpg" alt="Our support team at the 2025 meetup">
```
Ordinary alt text gets the general review: only a person can tell whether it describes the image well in context.

**Not applicable**
```html
<img src="border.png" alt="">
```
Empty alt marks the image decorative; that's `img-alt-decorative`'s question, not this rule's.

## input-image-alt-decorative

*Manual; flags every applicable element with a detected text alternative for review, not only the ones that look wrong.*

**Flagged (cantTell)**
```html
<input type="image" src="submit.png" alt="" title="Submit order">
```
Empty alt is unusual on a functional control; a `title` still names it, but worth confirming the empty alt was deliberate.

**Not applicable**
```html
<input type="image" src="submit.png" alt="Submit order">
```
Non-empty alt is `input-image-alt-quality`'s question, not this rule's.

## input-image-alt-present

**Passed**
```html
<input type="image" src="search.png" alt="Search">
```
A non-empty `alt` names the image button.

**Failed**
```html
<input type="image" src="search.png">
```
No `alt` attribute.

## input-image-alt-quality

*Manual; flags every applicable element with a detected text alternative for review, not only the ones that look wrong.*

**Flagged (cantTell)**
```html
<input type="image" src="submit.png" alt="Submit order">
```
Non-empty alt is present on this image button, worth confirming "Submit order" matches what the button actually does. An image button named only by `aria-label`, `aria-labelledby` or `title` is asked about too.

**Not applicable**
```html
<input type="image" src="submit.png" alt="" title="Submit order">
```
Empty alt on a functional control is `input-image-alt-decorative`'s question, not this rule's.

## invalid-field-error-message

**Passed**
```html
<label for="email">Email</label>
<input id="email" aria-invalid="true" aria-errormessage="email-error">
<p id="email-error">Enter an email address, like name@example.com.</p>
```
The field is marked invalid, and the message `aria-errormessage` names is shown and says what is wrong.

**Flagged (cantTell)**
```html
<label for="email">Email</label>
<input id="email" aria-invalid="true" aria-errormessage="email-error">
<p id="email-error" hidden>Enter an email address, like name@example.com.</p>
```
The field is marked invalid, but its error message is hidden. It leans fail: the message tied to the field can't be seen or heard, though the error may still be told in the label or next to the field.

**Flagged (cantTell)**
```html
<label for="age">Age</label>
<input id="age" aria-invalid="true">
<p>Age must be a number.</p>
```
No message is tied to the field. The text next to it may describe the error; a person checks that the user is told, in text, which field is in error and why.

## label-for-valid

**Passed**
```html
<label for="email">Email</label>
<input id="email" type="email">
```
`for` names the input, so the label labels it.

**Failed**
```html
<label for="e-mail">Email</label>
<input id="email" type="email">
```
`for` names no element, so the label labels nothing. A person checks which control it was meant for.

## label-in-name

**Passed**
```html
<button aria-label="Save changes">Save</button>
```
The accessible name ("Save changes") contains the visible text ("Save").

**Failed**
```html
<button aria-label="Submit form">Save</button>
```
The accessible name doesn't contain the visible label text at all.

## label-title-only

*Deprecated since 1.10.0 in favour of [`form-control-programmatic-label-quality`](#form-control-programmatic-label-quality): this rule reports `notApplicable` on every page, so it has no passing or failing example of its own.*

**Not applicable**
```html
<input title="Name">
```
Formerly flagged as `cantTell`. `form-control-programmatic-label-quality` reports this field once, under WCAG 3.3.2: the `title` gives it a name, but not a label that is shown to everyone.

## landmark-banner-is-top-level

**Passed**
```html
<header>Site header</header>
```
The banner is not nested inside any other landmark.

**Failed**
```html
<div role="navigation">
  <div role="banner">Nested banner</div>
</div>
```
A banner landmark nested inside another landmark no longer functions as the page's single top-level header.

## landmark-complementary-is-top-level

**Passed**
```html
<aside>Related links</aside>
```
The complementary landmark is not nested inside any other landmark.

**Flagged (cantTell)**
```html
<nav aria-label="Section navigation">
  <div role="complementary">Related links</div>
</nav>
```
A complementary landmark nested inside a navigation landmark.

## landmark-contentinfo-is-top-level

**Passed**
```html
<footer>Site footer</footer>
```
The contentinfo is not nested inside any other landmark.

**Failed**
```html
<div role="navigation">
  <div role="contentinfo">Nested contentinfo</div>
</div>
```
A contentinfo landmark nested inside another landmark no longer functions as the page's single top-level footer.

## landmark-main-is-top-level

**Passed**
```html
<main>Content</main>
```
The main landmark is not nested inside any other landmark.

**Failed**
```html
<div role="navigation">
  <main>Nested main</main>
</div>
```
The main landmark is nested inside a navigation landmark instead of being top-level.

## landmark-no-duplicate-banner

**Passed**
```html
<body>
  <header>Site header</header>
</body>
```
Only one banner landmark exists.

**Failed**
```html
<body>
  <header>First</header>
  <header>Second</header>
</body>
```
Two top-level `<header>` elements both resolve to the banner role.

## landmark-no-duplicate-contentinfo

**Passed**
```html
<body>
  <footer>Site footer</footer>
</body>
```
Only one contentinfo landmark exists.

**Failed**
```html
<body>
  <footer>First</footer>
  <footer>Second</footer>
</body>
```
Two top-level `<footer>` elements both resolve to the contentinfo role.

## landmark-no-duplicate-main

**Passed**
```html
<body>
  <main>Only one</main>
</body>
```
Only one main landmark exists.

**Failed**
```html
<body>
  <main>First</main>
  <main>Second</main>
</body>
```
Two `<main>` elements are both exposed to assistive technology as main landmarks.

## landmark-one-main

**Passed**
```html
<body>
  <main>Primary content</main>
</body>
```
A `<main>` landmark exists.

**Failed**
```html
<body>
  <header>Site</header>
  <p>Primary content, no landmark.</p>
</body>
```
No `<main>` or `role="main"` anywhere on the page.

## landmark-role-name-present

**Passed**
```html
<div role="region" aria-labelledby="news-h"><h2 id="news-h">Latest news</h2>...</div>
```
The region is named by its visible heading, so it is exposed as a landmark called "Latest news".

**Failed**
```html
<div role="region"><h2>Latest news</h2>...</div>
```
`role="region"` with no name: WAI-ARIA requires one, and without it the element is exposed as a plain container, not a landmark. It fails as a best practice, since no WCAG criterion requires the name.

**Not applicable**
```html
<section><h2>Latest news</h2>...</section>
```
No `role` asks for a landmark. An unnamed `<section>` is not meant to be one.

## landmark-unique

**Passed**
```html
<nav aria-label="Primary">Primary nav</nav>
<nav aria-label="Footer">Footer nav</nav>
```
Each navigation landmark has a distinct accessible name.

**Flagged (cantTell)**
```html
<nav aria-label="Site">First</nav>
<nav aria-label="Site">Second</nav>
```
Two navigation landmarks share the identical accessible name, so a screen reader user can't tell them apart in the landmarks list. A person checks whether their content is identical, the one case where the ARIA Authoring Practices allow a shared name.

**Not applicable**
```html
<nav aria-label="Primary">Primary nav</nav>
<main>Content</main>
```
No landmark role is used more than once.

## link-in-text-block

**Passed**
```html
<p>Read <a href="#" style="text-decoration:underline">this underlined link</a> for more information.</p>
```
The link is underlined, distinguishing it from surrounding text by more than color.

**Failed**
```html
<p style="color:#222222; background:#ffffff;">Read <a href="#" style="text-decoration:none; color:#2a2a2a;">this link</a> for more information.</p>
```
The only difference from surrounding text is a color shift with about 1.1:1 contrast, well under the 3:1 minimum, and no underline or weight/style change.

**Flagged (cantTell)**
```html
<p style="color:#000000;">Read <a href="#" style="text-decoration:none; color:#d00000;">this link</a> for more information.</p>
```
The link's color contrasts with the text by more than 3:1, but color is its only cue. Technique G183 also needs a non-color cue on hover and focus, which a person checks.

## link-line-contrast

**Passed**
```html
<p style="color:#111">Read <a href="/terms" style="color:#111;text-decoration-color:#767676">the terms</a> before you order.</p>
```
The underline is the only mark of the link, and reaches 4.54:1 against the white page.

**Flagged (cantTell)**
```html
<p style="color:#111">Read <a href="/terms" style="color:#111;text-decoration-color:#ccc">the terms</a> before you order.</p>
```
The underline is at 1.6:1, under the 3:1 WCAG 1.4.11 asks of what identifies a control. A person checks whether anything else shows that the text is a link; it leans fail.

## link-name-present

**Passed**
```html
<a href="/x">Read more</a>
```
The link's text content is its accessible name.

**Failed**
```html
<a href="/x"></a>
```
No text content, `aria-label`, or `aria-labelledby`.

## link-name-quality

*A link with no accessible name at all is `link-name-present`'s concern, not this rule's.*

**Flagged (cantTell)**
```html
<a href="/x">Click here</a>
```
"Click here" is a known generic phrase that doesn't describe the link's destination out of context.

**Not applicable**
```html
<a href="/x">Download the 2026 pricing guide</a>
```
The link text is specific and descriptive.

## link-name-quality-link-only

*It runs in a scan that targets AAA. A generic link with no context around it is `link-name-quality`'s finding, which counts toward 2.4.9 too.*

**Flagged (cantTell)**
```html
<p>For the 2026 pricing sheet, <a href="/prices">click here</a>.</p>
```
The sentence says where the link leads, which 2.4.4 accepts, but "click here" alone doesn't, which 2.4.9 asks of the link text (F84).

**Not applicable**
```html
<p>Prices changed. <a href="/prices">Download the 2026 pricing guide</a>.</p>
```
The link text says where it leads on its own.

## list-children-valid

**Passed**
```html
<ul>
  <li>Apple</li>
  <li>Banana</li>
</ul>
```
`<ul>`'s only direct children are `<li>`.

**Failed**
```html
<ul>
  <div>
    <li>Elderberry</li>
  </div>
</ul>
```
A `<div>` between the `<ul>` and its `<li>` leaves the bulleted item in no list.

**Flagged (cantTell)**
```html
<ul>
  <li>Elderberry</li>
  <div>wrapper</div>
</ul>
```
A `<div>` is a direct child of `<ul>` alongside the `<li>`, but it is not drawn as a list item: whether a WCAG criterion fails depends on whether the page shows it as one.

## listbox-name-present

**Passed**
```html
<ul role="listbox" tabindex="0" aria-label="Fruit"></ul>
```
`aria-label` names the listbox.

**Failed**
```html
<ul role="listbox" tabindex="0"></ul>
```
No accessible name from any supported mechanism.

## listitem-parent-valid

**Passed**
```html
<ul>
  <li>Apple</li>
</ul>
```
`<li>` is inside a `<ul>`.

**Failed**
```html
<div>
  <li>Date</li>
</div>
```
`<li>` has no `<ul>`/`<ol>`/`role="list"` ancestor, yet the browser draws it with a bullet: the page shows a list item the markup leaves in no list.

## live-region-announcements

**Passed**
```html
<div role="status"></div>
```
An empty status region, in the page and reachable before any message arrives.

**Flagged (cantTell)**
```html
<div aria-hidden="true"><div role="status"></div></div>
```
The region is hidden from assistive technology, so nothing it is given can be announced. A person checks whether the page uses it for status messages.

## manual-review

*This rule has no `notApplicable` branch at all — it returns `cantTell` unconditionally on every page, including an empty `<body>` — so there is only one example, not a pair.*

**Flagged (cantTell)**
```html
<body>
  <p>Any page content.</p>
</body>
```
Keyboard operability and focus order always need a person driving the page; this rule states that need on every run.

## media-alternative-transcript-evidence

**Not applicable**
```html
<video src="talk.mp4" controls aria-describedby="t1"></video>
<div id="t1">Transcript: Welcome to today's talk...</div>
```
`aria-describedby` binds to text explicitly identified as a transcript — strong evidence.

**Flagged (cantTell)**
```html
<video src="talk.mp4" controls></video>
```
No transcript or text-alternative evidence was found near the media element; the engine can't confirm one doesn't exist elsewhere on the page, so this is conservative, not a fail.

## menuitem-name-present

**Passed**
```html
<div role="menuitem" tabindex="0">Cut</div>
```
Visible text content is a valid name source for role="menuitem".

**Failed**
```html
<div role="menuitem" tabindex="0"></div>
```
No name and no content.

## meta-refresh-no-exceptions

**Passed**
```html
<meta http-equiv="refresh" content="0; URL=/x">
```
A delay of exactly 0 is an immediate redirect; there's nothing to interrupt a user mid-read.

**Failed**
```html
<meta http-equiv="refresh" content="30; URL=/x">
```
At AAA, any positive delay fails, with no exemption for a long delay.

## meta-refresh-timing-absent

**Passed**
```html
<meta http-equiv="refresh" content="90000; URL=/x">
```
A delay over 20 hours (72000s) is exempt under WCAG 2.2.1 Exception 3.

**Failed**
```html
<meta http-equiv="refresh" content="30; URL=/x">
```
A 30-second delay refreshes the page on a timer the user cannot pause, stop, or extend.

## meta-viewport-large

**Passed**
```html
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5">
```
`maximum-scale=5` (500%) already meets the best-practice ceiling this rule checks toward.

**Failed**
```html
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
```
`user-scalable=no` blocks zooming past whatever scale the page loads at, short of the AAA 500% best-practice target.

## meta-viewport-zoom-enabled

**Passed**
```html
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5">
```
`maximum-scale` of 5 (500%) still allows zooming well past the 200% WCAG 1.4.4 requires.

**Failed**
```html
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
```
`user-scalable=no` disables pinch-zoom entirely.

## meter-name-present

**Passed**
```html
<div role="meter" aria-valuenow="80" aria-label="Disk usage"></div>
```
`aria-label` names the meter.

**Failed**
```html
<div role="meter" aria-valuenow="80"></div>
```
No accessible name from any supported mechanism.

## mouse-only-event-handlers

**Flagged (cantTell)**
```html
<div onmouseover="show()" onmouseout="hide()">Hover-only tooltip trigger</div>
```
`onmouseover`/`onmouseout` have no `onfocus`/`onblur` counterpart, so a keyboard user can never trigger this behavior.

**Flagged (cantTell)**
```html
<div onmouseover="show()" onfocus="show()">Menu</div>
```
The `onfocus` handler never runs: the `<div>` cannot take focus.

**Not applicable**
```html
<div onmouseover="show()" onmouseout="hide()" onfocus="show()" onblur="hide()" tabindex="0">Hover + focus pair</div>
```
Each mouse handler is paired with a keyboard-equivalent focus handler.

## focus-not-removed-by-script

**Failed**
```html
<a href="/offers" onfocus="this.blur()">Offers</a>
```
The link removes focus from itself as soon as it receives it, WCAG failure F55's own example: a keyboard user can't stay on it to follow it.

**Flagged (cantTell)**
```html
<button type="button" onfocus="if (locked) this.blur(); track('focus')">Send</button>
```
The handler calls `blur()` among other code, so whether focus is lost depends on the script.

**Not applicable**
```html
<span onfocus="this.blur()">Label</span>
```
The `<span>` cannot take focus, so its handler never runs.

## moving-content-pausable

**Flagged (cantTell)**
```html
<style>@keyframes slide { to { transform: translateX(40px) } }</style>
<p style="animation: slide 2s linear infinite">Breaking news</p>
```
The paragraph moves by itself without end as the page loads; a person checks that a control pauses, stops or hides it.

## nested-interactive-controls-absent

**Passed**
```html
<button>Click me</button>
```
No nested interactive control.

**Failed**
```html
<button>
  <input type="checkbox"> Accept
</button>
```
A `<button>` contains a nested `<input type="checkbox">`, another focusable control. A button's children are presentational, so the checkbox loses its role.

## no-autoplay-audio

**Passed**
```html
<audio autoplay controls src="x.mp3"></audio>
```
Native `controls` gives the user a pause/volume mechanism.

**Flagged (cantTell)**
```html
<audio autoplay src="x.mp3"></audio>
```
The audio autoplays unmuted with no `controls` attribute, giving the user no way to pause or stop it.

**Flagged (cantTell)**
```html
<embed src="welcome.mp3">
```
An `<embed>` or `<object>` that loads sound or video, and any `<bgsound>`, may play as soon as the page loads, and it has no `controls` or `muted` to read. One with `autostart="false"` (or a `<param>` saying so) is not asked about.

## object-text-alternative-present

**Passed**
```html
<object data="chart.svg" type="image/svg+xml">Sales chart for 2024</object>
```
Fallback content between the tags counts as a text alternative.

**Failed**
```html
<object data="chart.svg" type="image/svg+xml"></object>
```
No fallback content and no accessible name.

## object-text-alternative-quality

*Manual; flags every applicable element with a detected text alternative for review, not only the ones that look wrong.*

**Flagged (cantTell)**
```html
<object data="sales-chart.png" type="image/png">Sales chart</object>
```
Fallback text is present — worth confirming "Sales chart" is genuinely equivalent to the image, not just a filler caption.

**Not applicable**
```html
<object data="sales-chart.png" type="image/png"></object>
```
No fallback content, ARIA name, or title exists to review; that's `object-text-alternative-present`'s failure instead.

**Not applicable**
```html
<object data="brochure.pdf" type="application/pdf">Product brochure (PDF)</object>
```
A PDF renders text, not non-text content, so 1.1.1 asks nothing of it (ACT 8fc3b6), as `object-text-alternative-present` has it too.

## option-name-present

**Passed**
```html
<div role="option" tabindex="0">Apple</div>
```
Visible text content is a valid name source for role="option".

**Failed**
```html
<div role="option" tabindex="0"></div>
```
No name and no content.

## p-as-heading

**Flagged (cantTell)**
```html
<style>.fakeHeading { font-weight: bold; font-size: 22px; }</style>
<p class="fakeHeading">Section Title</p>
```
Bold, heading-sized, and short — visually a heading, but marked up as a plain `<p>` with no heading semantics.

**Not applicable**
```html
<p>Just a normal paragraph of body text that is not bold at all.</p>
```
Normal weight and size; nothing visually suggests a heading.

**Flagged (cantTell)**
```html
<div style="font-size: 24px"><span style="font-weight: bold">Our team</span></div>
```
A `<div>` holding only text is checked like a `<p>`, and the bold can come from a styled `<span>` inside it. A `<div>` that holds other blocks, and text inside a button, label or table header, is not asked about.

**Flagged (cantTell)**
```html
<p><strong>Opening hours</strong></p>
<p>Monday to Friday, from nine to five.</p>
```
A bold line at body size that doesn't end as a sentence and comes before plain text reads as a title (`BOLD_SHORT_PARAGRAPH`). A bold sentence ending in a full stop, a run of bold lines such as an address, a bold `<div>`, a bold number and a bold link alone are not asked about at this size.

## page-has-heading-one

**Passed**
```html
<body>
  <h1>Page title</h1>
</body>
```
A level-one heading exists.

**Failed**
```html
<body>
  <h2>Section</h2>
  <p>No top-level heading anywhere on the page.</p>
</body>
```
No `<h1>` or `role="heading" aria-level="1"` exists.

## page-title-patterns

**Flagged (cantTell)**
```html
<title>Home</title>
```
"Home" is one of the conservative generic-title signals this rule reviews.

**Flagged (cantTell)**
```html
<title>Quarterly Sales Report — Q3 2026</title>
```
The title matches none of the low-descriptiveness patterns, but whether it describes the page is still for a person to check (`titleReview`): a title's presence is all that page-title-present claims.

## page-title-present

**Passed**
```html
<html>
  <head><title>Quarterly report</title></head>
  <body>Hi</body>
</html>
```
The document has a non-empty `<title>`.

**Failed**
```html
<html>
  <head></head>
  <body>Hi</body>
</html>
```
No `<title>` element anywhere in the document.

## page-zones-landmark

**Passed**
```html
<body>
  <header><a href="/">Site</a></header>
  <nav class="menu"><a href="/news">News</a> <a href="/contact">Contact</a></nav>
  <main><p>Content</p></main>
  <footer>© Site</footer>
</body>
```
The header, the navigation and the footer are landmarks.

**Flagged (cantTell)**
```html
<body>
  <div class="site-header"><a href="/">Site</a></div>
  <main><p>Content</p></main>
</body>
```
The block named as the page header is not a banner landmark, and the page has none: a person checks whether it is the page header.

**Flagged (cantTell)**
```html
<body>
  <main>
    <header><a href="/">Site</a></header>
    <p>Content</p>
  </main>
</body>
```
The page's `<header>` is inside `<main>`, where it is not a banner landmark, and the page has none.

**Not applicable**
```html
<body>
  <main><p>Content</p></main>
</body>
```
Nothing on the page is named as a zone, and it has no header, footer or search form.

## password-paste-enabled

*This rule never fails — every case is either raised for review or left alone. An `addEventListener`-attached paste handler leaves no trace in markup, so it can't be demonstrated in a static example; the listener hook (`listenerHookScript()`) records such listeners when the page runs it, and an early hook that saw none takes the caution off a cancel-only handler's lean.*

**Flagged (cantTell)**
```html
<label for="p">Password</label>
<input type="password" id="p" onpaste="return false">
```
The inline handler cancels paste outright, blocking a password manager or a copied one-time code.

**Not applicable**
```html
<label for="p">Password</label>
<input type="password" id="p" autocomplete="current-password">
```
No paste handler is attached at all.

## presentation-role-conflict

**Passed**
```html
<div role="presentation">Decorative</div>
```
No conflicting naming attribute is present alongside the presentation role.

**Flagged (cantTell)**
```html
<div role="presentation" aria-label="Conflicting">Content</div>
```
`role="presentation"` asks assistive technology to skip this element, but `aria-label` supplies a name — per WAI-ARIA conflict resolution, the global attribute wins and the presentation role is dropped, so the element (and its name) come back into the tree unexpectedly.

## presentational-children-focusable-absent

**Passed**
```html
<button>Save</button>
```
No presentational content that also happens to be focusable.

**Failed**
```html
<button>
  Save
  <span role="button" aria-label="save options" aria-expanded="false" tabindex="0">▼</span>
</button>
```
The nested `<span>` carries its own interactive role and tab stop inside the button's presentational content.

## progressbar-name-present

**Passed**
```html
<div role="progressbar" aria-valuenow="50" aria-label="Upload progress"></div>
```
`aria-label` names the progress bar.

**Failed**
```html
<div role="progressbar" aria-valuenow="50"></div>
```
No accessible name from any supported mechanism.

## reflow-horizontal-scroll

**Passed (at 320 CSS pixels wide)**
```html
<p>Opening hours today, and the rest of the week from nine to five.</p>
<img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='40'/%3E" width="800" height="40" alt="A wide banner" style="max-width:100%; height:auto;">
```
The text wraps and the image shrinks to the width, so the page scrolls only up and down.

**Flagged (cantTell) (at 320 CSS pixels wide)**
```html
<div style="width:600px">Opening hours today.</div>
```
A box 600 pixels wide sticks out past the edge of a 320 pixel screen, so the page scrolls sideways. The rule asks rather than fails, leaning fail: a person confirms that scrolling sideways shows content that has to fit the width (WCAG 1.4.10).

**Flagged (cantTell) (at 320 CSS pixels wide)**
```html
<table style="width:600px">
  <caption>Opening hours</caption>
  <tr><th>Day</th><th>Opens</th><th>Closes</th></tr>
  <tr><td>Monday</td><td>9:00</td><td>17:00</td></tr>
</table>
```
A data table may scroll sideways, as content that needs two dimensions; a person checks that only the table does. It leans pass: the table has header cells and a caption.

**Not applicable**
```html
<div style="width:600px">Opening hours today.</div>
```
At a usual width (these examples run at 1280 pixels unless they say otherwise), the rule doesn't apply: reflow is checked by laying the page out at 320 CSS pixels wide.

## region

**Passed**
```html
<body>
  <main>
    <p>Everything lives inside a landmark.</p>
  </main>
</body>
```
All page content is contained within a landmark region.

**Failed**
```html
<body>
  <p>Stray paragraph, not inside any landmark.</p>
</body>
```
This paragraph sits directly under `<body>`, outside every landmark.

## resize-text-content-loss

**Passed (at 640 CSS pixels wide)**
```html
<div style="width:200px; height:80px; overflow:hidden">Opening hours today, nine to five.</div>
```
The box hides what overflows it, but its text fits: nothing is cut off at 640 pixels wide, as a 1280 pixel window shows the page at 200% zoom.

**Flagged (cantTell) (at 640 CSS pixels wide)**
```html
<div style="width:200px; height:40px; overflow:hidden">Opening hours today, and the rest of the week from nine in the morning to five in the afternoon, except on public holidays.</div>
```
A box 40 pixels high hides the lines its text wraps to. The rule asks rather than fails, leaning fail: whether the full text is offered another way is for a person to confirm (WCAG 1.4.4).

**Flagged (cantTell) (at 640 CSS pixels wide)**
```html
<div style="width:200px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis">Opening hours today, and the rest of the week from nine to five.</div>
```
The text is shortened with an ellipsis, so part of it isn't shown. It leans fail, unless the full text can be read another way that works with the keyboard.

**Not applicable (at 640 CSS pixels wide)**
```html
<div style="width:200px; height:40px; overflow:auto">Opening hours today, and the rest of the week from nine in the morning to five in the afternoon.</div>
```
A box that scrolls keeps its text reachable, so nothing clips it.

**Not applicable**
```html
<div style="width:200px; height:40px; overflow:hidden">Opening hours today, and the rest of the week from nine in the morning to five in the afternoon.</div>
```
At a usual width (these examples run at 1280 pixels unless they say otherwise), the rule doesn't apply: cut-off text is checked by laying the page out at 640 CSS pixels wide.

## role-img-text-alternative-present

**Passed**
```html
<span role="img" aria-label="Notifications"></span>
```
`aria-label` provides the text alternative.

**Failed**
```html
<span role="img">notifications</span>
```
Text content is not a valid name source for an element with an explicit role="img".

## scope-attr-valid

**Passed**
```html
<table><tr><th scope="col">Name</th></tr></table>
```
"col" is a valid `scope` value.

**Failed**
```html
<table><tr><th scope="column">Name</th></tr></table>
```
"column" is not a valid `scope` value (the correct token is "col").

## scrollable-region-focusable

**Flagged (cantTell)**
```html
<style>.scrollY { overflow-y: auto; height: 3em; }</style>
<div class="scrollY"><p>Plain long text content</p><p>with no interactive children</p><p>at all.</p></div>
```
The region can scroll, but it has no `tabindex` of its own and contains no focusable descendant, so a keyboard user can never reach it to scroll it.

**Not applicable**
```html
<style>.scrollY { overflow-y: auto; height: 100px; }</style>
<div class="scrollY" tabindex="0">Long content, but the region itself is focusable.</div>
```
`tabindex="0"` makes the scrollable region itself reachable by keyboard.

## searchbox-name-present

**Passed**
```html
<div role="searchbox" tabindex="0" aria-label="Search the site"></div>
```
`aria-label` names the searchbox.

**Failed**
```html
<div role="searchbox" tabindex="0"></div>
```
No accessible name from any supported mechanism.

## server-side-image-map-absent

**Passed**
```html
<img src="image.png" usemap="#nav" alt="Site map">
<map name="nav">
  <area href="/x" shape="rect" coords="0,0,10,10" alt="Go">
</map>
```
A client-side image map has no `ismap` attribute, which satisfies the rule outright. (An `<img ismap>` outside a link does nothing and makes the rule not applicable.)

**Flagged (cantTell)**
```html
<a href="/map-handler">
  <img src="image.png" ismap alt="Site map">
</a>
```
`ismap` depends on the browser sending click coordinates to the server, so the map's regions cannot be reached from the keyboard; whether the page offers the same destinations as links is for a person to check. This rule never fails.

## skip-link

**Passed**
```html
<a href="#target">Skip to content</a>
<div id="target">Target content</div>
```
The fragment target exists and is usable.

**Flagged (cantTell)**
```html
<a href="#missing">Skip to main content</a>
```
The link's fragment target doesn't exist anywhere on the page, so activating it goes nowhere.

**Flagged (cantTell)**
```html
<a href="#contenu">Aller au contenu</a>
```
French skip-link wording is recognised as well, and the target is missing.

## slider-name-present

**Passed**
```html
<div role="slider" tabindex="0" aria-label="Volume" aria-valuenow="5" aria-valuemin="0" aria-valuemax="10"></div>
```
`aria-label` names the slider. A native `<input type="range">` is not in this rule's scope; `form-control-programmatic-label-present` checks it.

**Failed**
```html
<div role="slider" tabindex="0" aria-valuenow="5" aria-valuemin="0" aria-valuemax="10"></div>
```
No accessible name from any supported mechanism.

## spinbutton-name-present

**Passed**
```html
<div role="spinbutton" tabindex="0" aria-label="Quantity"></div>
```
`aria-label` names the spinbutton.

**Failed**
```html
<div role="spinbutton" tabindex="0"></div>
```
No accessible name from any supported mechanism.

## summary-name-present

**Passed**
```html
<details>
  <summary>More details</summary>
  <p>Body</p>
</details>
```
Visible text content names the `<summary>`.

**Failed**
```html
<details>
  <summary></summary>
  <p>Body</p>
</details>
```
No text content and no accessible name.

## svg-image-text-alternative-present

**Passed**
```html
<svg width="40" height="24">
  <image href="logo.png"><title>Logo</title></image>
</svg>
```
A `<title>` inside the SVG `<image>` provides the alternative.

**Failed**
```html
<svg width="40" height="24">
  <image href="logo.png"></image>
</svg>
```
The `<image>` has no `<title>` or ARIA name (a `<desc>` would describe it, not name it). Inside an `<svg>` that is named, or has a role whose children are presentational, the `<image>` is part of that one image and out of scope.

## svg-text-alternative-present

**Passed**
```html
<svg role="img"><title>Close</title></svg>
```
`<title>` provides the accessible name for an SVG with an explicit img role.

**Failed**
```html
<svg role="img"></svg>
```
No `<title>` or ARIA name. A `<desc>` alone wouldn't do: it describes the image, it doesn't name it.

## svg-text-alternative-quality

*Manual; flags every applicable element with a detected text alternative for review, not only the ones that look wrong.*

**Flagged (cantTell)**
```html
<svg role="img" viewBox="0 0 24 24"><title>Growth chart</title><path d="M0 0h24v24H0z"/></svg>
```
A `<title>` is present — worth confirming "Growth chart" describes what the chart actually shows, not just that it's a chart.

**Not applicable**
```html
<svg role="img" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>
```
No `<title>`/`<desc>` text, aria-label, or resolved aria-labelledby exists to review; that's `svg-text-alternative-present`'s failure instead.

## symbol-graphic-contrast

**Passed**
```html
<p>Customer rating <span style="color:#7a5c00">★★★★☆</span></p>
```
The rating stars, symbols with no letter or digit, reach 3:1 against the white page.

**Flagged (cantTell)**
```html
<p>Customer rating <span style="color:#f5d76e">★★★★☆</span></p>
```
Gold stars on white are at 1.42:1, under the 3:1 WCAG 1.4.11 asks of a graphic needed to understand the content. A person checks whether they carry information no text beside them gives; it leans fail.

## tab-name-present

**Passed**
```html
<div role="tab" tabindex="0">Apple</div>
```
Visible text content names the tab.

**Failed**
```html
<div role="tab" tabindex="0"></div>
```
No name and no content.

## tabindex

**Passed**
```html
<div tabindex="0">Focusable</div>
```
`tabindex="0"` places the element in the natural tab order without reordering anything.

**Flagged (cantTell)**
```html
<div tabindex="3">Reordered</div>
```
A positive `tabindex` pulls this element out of the document's natural tab order and ahead of everything else, which usually surprises keyboard users.

## table-duplicate-name

**Failed**
```html
<table summary="Sales data">
  <caption>Sales data</caption>
  <tr><td>1</td></tr>
</table>
```
The `summary` attribute repeats the caption text word for word instead of adding anything new.

**Not applicable**
```html
<table summary="Data collected in fiscal year 2025">
  <caption>Sales data</caption>
  <tr><td>1</td></tr>
</table>
```
`summary` provides information the caption doesn't.

## table-fake-caption

**Flagged (cantTell)**
```html
<table>
  <tr><td>Monthly Sales Report</td></tr>
  <tr><td>Jan</td><td>100</td></tr>
  <tr><td>Feb</td><td>200</td></tr>
</table>
```
A lone cell sits alone in the first row above rows that all have multiple cells, and there's no real `<caption>` — it looks like a caption pretending to be a data cell.

**Not applicable**
```html
<table>
  <caption>Monthly Sales Report</caption>
  <tr><td>Title cell</td></tr>
  <tr><td>Jan</td><td>100</td></tr>
</table>
```
The table has a real `<caption>` element.

## table-headers-attr-valid

**Passed**
```html
<table>
  <tr><th id="h1">Name</th></tr>
  <tr><td headers="h1">Apple</td></tr>
</table>
```
`headers="h1"` resolves to a real cell in the same table.

**Failed**
```html
<table>
  <tr><th id="h2">Name</th></tr>
  <tr><td headers="missing">Banana</td></tr>
</table>
```
`headers` references an id that doesn't exist in the table.

## table-th-has-data-cells

**Passed**
```html
<table>
  <tr><th>Name</th></tr>
  <tr><td>Apple</td></tr>
</table>
```
The table has at least one `<td>` for the `<th>` to head.

**Failed**
```html
<table>
  <tr><th>Name</th></tr>
</table>
```
The table has a `<th>` but zero `<td>` anywhere.

**Failed**
```html
<table>
  <tr><th id="country">Country</th><th id="capital">Capital</th></tr>
  <tr><td>Zambia</td><td headers="country">Lusaka</td></tr>
</table>
```
The only cell under "Capital" names another header in its `headers` attribute, so "Capital" heads nothing.

## target-size-enhanced

**Passed**
```html
<button style="width:44px; height:44px; padding:0;">+</button>
```
Meets the 44×44 CSS pixel size of WCAG 2.5.5 on its own.

**Failed**
```html
<button style="width:30px; height:30px; padding:0;">+</button>
```
30×30 meets 2.5.8's 24×24 but not 2.5.5's 44×44, and 2.5.5 has no spacing exception: the button fails however far it is from other targets.

## target-size-minimum

**Passed**
```html
<button style="width:24px; height:24px;">+</button>
```
Meets the 24×24 CSS pixel minimum on its own.

**Failed**
```html
<button style="width:10px; height:10px; padding:0;">A</button><button style="width:10px; height:10px; padding:0; margin-left:5px;">B</button>
```
Both targets are 10×10, under 24×24, and their centres are 15px apart, closer than the 24px the spacing exception needs. (`padding:0` matters: a browser's default button padding makes each one wider.)

## td-has-header

**Passed**
```html
<table>
  <tr><th></th><th>Q1</th><th>Q2</th><th>Q3</th></tr>
  <tr><th>North</th><td>1</td><td>2</td><td>3</td></tr>
  <tr><th>South</th><td>4</td><td>5</td><td>6</td></tr>
  <tr><th>East</th><td>7</td><td>8</td><td>9</td></tr>
</table>
```
Every `<td>` has both an implicit row header (`<th>` earlier in its row) and column header (`<th>` earlier in its column).

**Failed**
```html
<table>
  <tr><th>Name</th><th>Team</th><th>Room</th><td></td></tr>
  <tr><td>Ana</td><td>Sales</td><td>2.01</td><td>Mon</td></tr>
  <tr><td>Bo</td><td>Legal</td><td>2.04</td><td>Tue</td></tr>
  <tr><td>Chen</td><td>IT</td><td>3.10</td><td>Fri</td></tr>
</table>
```
The header row stops one column short: the last column's cells have no row, column, or `headers`-attribute association. A table with no header cell at all is asked about instead, since it may be a layout table, which needs none.

**Flagged (cantTell)**
```html
<table>
  <tr><td>Plan</td><td>Price</td></tr>
  <tr><td>Basic</td><td>10</td></tr>
  <tr><td>Pro</td><td>20</td></tr>
</table>
```
A small table is checked as a large one is, from 2 rows and 2 columns: this one has no header cell, so it is asked about, as a data table without headers or a layout table that needs none. A single row or column is not applicable.

## text-spacing-content-loss

**Passed (in a browser)**
```html
<p>Opening hours today, and the rest of the week from nine to five.</p>
```
The paragraph has no fixed size, so the text grows with the spacing and nothing is lost.

**Failed (in a browser)**
```html
<style>
  .hours { width: 19ch; height: 20px; overflow: hidden; }
</style>
<div class="hours">Opening hours today</div>
```
With line height 1.5, letter spacing 0.12em and word spacing 0.16em, the text wraps to a second line that the box cuts off. In jsdom, which has no layout, the rule reads only the style sheets and asks about spacing forced with `!important`.

## textbox-name-present

**Passed**
```html
<div role="textbox" tabindex="0" aria-label="Search the site"></div>
```
`aria-label` names the textbox.

**Failed**
```html
<div role="textbox" tabindex="0"></div>
```
No accessible name from any supported mechanism.

## tooltip-name-present

**Passed**
```html
<div role="tooltip">Click to save your changes</div>
```
Visible text content names the tooltip.

**Flagged (cantTell)**
```html
<div role="tooltip"></div>
```
No text content and no accessible name, which WAI-ARIA requires. A tooltip is not a control, and an empty one shows nothing that is missing.

## treeitem-name-present

**Passed**
```html
<div role="treeitem" tabindex="0">Apple</div>
```
Visible text content names the tree item.

**Failed**
```html
<div role="treeitem" tabindex="0"></div>
```
No name and no content.

## valid-lang

**Passed**
```html
<p lang="fr">Bonjour</p>
```
"fr" is a syntactically valid BCP 47 language tag.

**Failed**
```html
<p lang="xyz123!!">???</p>
```
The value isn't valid BCP 47 syntax.

## video-caption

**Flagged (cantTell)**
```html
<video src="x.mp4"></video>
```
No `<track>` element at all, so no evidence of captions. A video whose only track is `kind="subtitles"` is asked about too, since subtitles may translate the dialogue without the sound information captions carry.

**Flagged (cantTell)**
```html
<video src="x.mp4"><track kind="captions" src="cap.vtt"></video>
```
A `kind="captions"` track with a real `src` is present, which says captions exist, not that they carry all the dialogue and the sounds that matter (F8): a person checks them.

## video-poster-text-alternative-present

**Passed**
```html
<video poster="poster.png" aria-label="Product demo"></video>
```
`aria-label` names the video element that carries the poster image.

**Flagged (cantTell)**
```html
<h2>Product tour</h2>
<video poster="poster.png" src="tour.mp4" controls></video>
```
The video has a poster but no accessible name. A video is time-based media, whose text alternative only has to identify it (WCAG 1.1.1), so a person checks that something tied to it does; it leans fail, since a screen reader announces it with nothing that identifies it.

## widget-keyboard-focusable

**Passed**
```html
<div role="button" tabindex="0">Save</div>
```
The custom button is in the tab order.

**Flagged (cantTell)**
```html
<div role="button">Save</div>
```
The element says it is a button, but Tab never reaches it. A person checks that a keyboard user can reach it, or what it does, another way.
