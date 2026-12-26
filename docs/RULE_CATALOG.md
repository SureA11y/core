# Rule catalog

Generated from the compiled engine's own catalog (`getChecksCatalog()`/`getRulesCatalog()`) and each rule's source header. Run `node scripts/generate-rule-catalog.js` after `npm run build` to regenerate this file whenever rules change. Do not hand-edit.

**155 rules total: 104 automatic (decide deterministically; can return `fail` when they check a WCAG requirement, or a best practice whose failure is itself a barrier), 51 manual (a person judges what they find; never `fail`, and `pass` only when nothing needs judging). 125 carry at least one formal WCAG Success Criterion mapping.**

The tables below are an index; [rule reference](#rule-reference) carries each rule's description, what it applies to and what it expects.

A rule with a **Margin** line measures a value against a threshold, and its check result's `margin` says how close the closest element came while still meeting it (see [`OUTPUT_SCHEMA.md`](./OUTPUT_SCHEMA.md#a-check-result-checksresultsi)). Unlike the fields below, it is a stable contract.

Under **What a finding reports**, a rule lists the fields its findings carry in `data.details` besides `reasonCode`, and what each one means. They help to read and reproduce a finding, but apart from `reasonCode` (and the few fields [`API_STABILITY.md`](./API_STABILITY.md) names, such as the contrast size fields) they are not a stable contract (see [`OUTPUT_SCHEMA.md`](./OUTPUT_SCHEMA.md#an-occurrence-occurrencesi)): a field may be renamed or dropped in a minor release, so do not build on them.

See [`OUTPUT_SCHEMA.md`](./OUTPUT_SCHEMA.md) for what `type`/`confidence`/`severity` mean on a scan result, and [`WCAG_CONFORMANCE.md`](./WCAG_CONFORMANCE.md) for how these roll up to an SC-level conformance claim. For WCAG-facet-level coverage-gap tracking (which parts of an SC are and aren't automatable yet), see `coverage/coverage-report.md` instead: that one is organized by facet, this one by rule.

## Automatic rules (104), can return `fail`

| Rule ID | Title | WCAG SC | Level | Confidence | Default severity |
|---|---|---|---|---|---|
| [`accesskeys`](#accesskeys) | accesskey values must be unique | — | — | high | minor |
| [`area-alt-present`](#area-alt-present) | &lt;area&gt; must have an accessible name | 1.1.1 | A | high | critical |
| [`aria-allowed-attr`](#aria-allowed-attr) | aria-* attributes must be permitted for the element’s role | 4.1.2 | A | medium | moderate |
| [`aria-allowed-role`](#aria-allowed-role) | Explicit role must be permitted for its host element | — | — | high | moderate |
| [`aria-braille-equivalent`](#aria-braille-equivalent) | aria-braillelabel/aria-brailleroledescription must have a non-braille equivalent | 4.1.2 | A | high | moderate |
| [`aria-conditional-attr`](#aria-conditional-attr) | aria-errormessage requires aria-invalid to be set to a non-false value | 4.1.2 | A | high | moderate |
| [`aria-deprecated-role`](#aria-deprecated-role) | role attribute should not use a deprecated or author-discouraged ARIA role | 4.1.2 | A | high | moderate |
| [`aria-hidden-body`](#aria-hidden-body) | The document &lt;body&gt; must not be aria-hidden | 1.3.1, 4.1.2 | A | high | critical |
| [`aria-hidden-focus`](#aria-hidden-focus) | ARIA hidden elements must not be focusable | 4.1.2 | A | high | serious |
| [`aria-owns-valid`](#aria-owns-valid) | aria-owns must give each element one owner, and never an ancestor of the owner | 1.3.1 | A | high | moderate |
| [`aria-prohibited-attr`](#aria-prohibited-attr) | ARIA naming attributes must not be used on roles that prohibit them | 4.1.2 | A | high | moderate |
| [`aria-prohibited-children`](#aria-prohibited-children) | Container roles must not own a child with a disallowed role | 1.3.1 | A | medium | moderate |
| [`aria-required-attr`](#aria-required-attr) | Roles with a required ARIA state/property must carry it | 4.1.2 | A | high | serious |
| [`aria-required-children`](#aria-required-children) | Container roles must own at least one required child role | 1.3.1 | A | medium | moderate |
| [`aria-required-parent`](#aria-required-parent) | Roles requiring a specific context role must be in that context | 1.3.1 | A | medium | moderate |
| [`aria-role-name-present`](#aria-role-name-present) | ARIA roles that require an accessible name have one | 4.1.2 | A | high | serious |
| [`aria-roles-valid`](#aria-roles-valid) | role attribute must be a valid, non-abstract ARIA role | 1.3.1, 4.1.2 | A | high | serious |
| [`aria-text`](#aria-text) | role="text" elements should have no focusable descendants | — | — | high | moderate |
| [`aria-valid-attr`](#aria-valid-attr) | aria-* attributes must be real, defined ARIA attributes | 4.1.2 | A | high | moderate |
| [`aria-valid-attr-value`](#aria-valid-attr-value) | aria-* attribute values must match their declared type | 4.1.2 | A | high | serious |
| [`autocomplete-valid`](#autocomplete-valid) | autocomplete attribute must be a valid autofill value | 1.3.5 | AA | high | moderate |
| [`avoid-inline-spacing`](#avoid-inline-spacing) | Inline style must not keep users from increasing text spacing | 1.4.12 | AA | high | moderate |
| [`binary-control-name-present`](#binary-control-name-present) | Binary controls have an accessible name | 4.1.2 | A | high | serious |
| [`button-name-present`](#button-name-present) | Buttons have an accessible name | 4.1.2 | A | high | critical |
| [`canvas-text-alternative-present`](#canvas-text-alternative-present) | &lt;canvas&gt; must provide a text alternative | 1.1.1 | A | high | serious |
| [`click-handler-keyboard-operable`](#click-handler-keyboard-operable) | Click handlers on elements that are not native controls must work by keyboard | 2.1.1, 2.1.3 | A, AAA | medium | critical |
| [`combobox-name-present`](#combobox-name-present) | Comboboxes have an accessible name | 4.1.2 | A | high | serious |
| [`contrast-computable`](#contrast-computable) | Color contrast is computable for rendered text | 1.4.3, 1.4.6 | AA, AAA | high | serious |
| [`contrast-enhanced`](#contrast-enhanced) | Text meets enhanced color contrast (AAA) | 1.4.6 | AAA | high | serious |
| [`contrast-minimum`](#contrast-minimum) | Text meets minimum color contrast (AA) | 1.4.3 | AA | high | serious |
| [`css-orientation-lock`](#css-orientation-lock) | CSS must not lock the page to a single orientation | 1.3.4 | AA | high | critical |
| [`definition-list-children-valid`](#definition-list-children-valid) | Description lists must be structured correctly | 1.3.1 | A | high | moderate |
| [`deprecated-elements-not-used`](#deprecated-elements-not-used) | Scrolling &lt;marquee&gt; content must be possible to pause, stop, or hide | 2.2.2 | A | high | serious |
| [`dialog-name-present`](#dialog-name-present) | Dialogs have an accessible name | 4.1.2 | A | high | moderate |
| [`dlitem-parent-valid`](#dlitem-parent-valid) | Description-list items must be inside a description list | 1.3.1 | A | high | moderate |
| [`duplicate-id`](#duplicate-id) | IDs must be unique | 4.1.1 | A | high | minor |
| [`duplicate-id-aria`](#duplicate-id-aria) | IDs referenced by ARIA must be unique | 4.1.2 | A | high | serious |
| [`embed-text-alternative-present`](#embed-text-alternative-present) | &lt;embed&gt; must provide a text alternative | 1.1.1 | A | high | serious |
| [`empty-heading`](#empty-heading) | Headings must not be empty | — | — | high | minor |
| [`empty-table-header`](#empty-table-header) | Table header cells must not be empty | — | — | high | serious |
| [`focus-not-removed-by-script`](#focus-not-removed-by-script) | A script must not remove focus from an element as it receives it | 2.1.1, 2.1.3, 2.4.13, 2.4.7 | A, AAA, AAA, AA | medium | critical |
| [`form-control-programmatic-label-present`](#form-control-programmatic-label-present) | Form controls must have a programmatic label | 1.3.1, 3.3.2, 4.1.2 | A | medium | serious |
| [`form-control-single-label`](#form-control-single-label) | Form controls should not have multiple labels | 3.3.2 | A | high | moderate |
| [`heading-order`](#heading-order) | Heading levels must not skip a level | — | — | high | moderate |
| [`html-lang-attr-present`](#html-lang-attr-present) | Page language is declared | 3.1.1 | A | high | serious |
| [`html-xml-lang-mismatch`](#html-xml-lang-mismatch) | lang and xml:lang must not disagree | 3.1.1 | A | high | moderate |
| [`identical-iframes-same-purpose`](#identical-iframes-same-purpose) | Frames with the same name embed the same resource | 4.1.2 | A | medium | moderate |
| [`iframe-focusable-content`](#iframe-focusable-content) | Frames with tabindex="-1" must not contain focusable content | 2.1.1, 2.1.3 | A, AAA | high | critical |
| [`iframe-name-present`](#iframe-name-present) | Frames have an accessible name | 4.1.2 | A | high | moderate |
| [`iframe-title-unique`](#iframe-title-unique) | Frame title uniqueness (deprecated) | 4.1.2 | A | high | minor |
| [`img-alt-present`](#img-alt-present) | &lt;img&gt; must have an alt attribute | 1.1.1 | A | high | serious |
| [`input-image-alt-present`](#input-image-alt-present) | &lt;input type="image"&gt; must have an alt attribute | 1.1.1, 4.1.2 | A | high | critical |
| [`invalid-field-error-message`](#invalid-field-error-message) | Fields marked invalid should have a shown error message | 3.3.1 | A | high | serious |
| [`label-for-valid`](#label-for-valid) | A label’s for attribute should name a control it can label | — | — | high | minor |
| [`label-in-name`](#label-in-name) | Label in Name: accessible name contains visible text | 2.5.3 | A | high | serious |
| [`landmark-banner-is-top-level`](#landmark-banner-is-top-level) | Banner landmark must be top-level | — | — | high | minor |
| [`landmark-contentinfo-is-top-level`](#landmark-contentinfo-is-top-level) | Contentinfo landmark must be top-level | — | — | high | minor |
| [`landmark-main-is-top-level`](#landmark-main-is-top-level) | Main landmark must be top-level | — | — | high | minor |
| [`landmark-no-duplicate-banner`](#landmark-no-duplicate-banner) | Page must not have more than one banner landmark | — | — | high | minor |
| [`landmark-no-duplicate-contentinfo`](#landmark-no-duplicate-contentinfo) | Page must not have more than one contentinfo landmark | — | — | high | minor |
| [`landmark-no-duplicate-main`](#landmark-no-duplicate-main) | Page must not have more than one main landmark | — | — | high | minor |
| [`landmark-one-main`](#landmark-one-main) | Page should have a main landmark | — | — | high | minor |
| [`landmark-role-name-present`](#landmark-role-name-present) | Region and form roles must have an accessible name | — | — | high | minor |
| [`link-in-text-block`](#link-in-text-block) | Links in text blocks must be distinguishable from surrounding text without relying on color alone | 1.4.1 | A | high | serious |
| [`link-name-present`](#link-name-present) | Links have an accessible name | 2.4.4, 2.4.9, 4.1.2 | A, AAA, A | high | critical |
| [`list-children-valid`](#list-children-valid) | Lists must only directly contain list items | 1.3.1 | A | high | moderate |
| [`listbox-name-present`](#listbox-name-present) | Listboxes have an accessible name | 4.1.2 | A | high | serious |
| [`listitem-parent-valid`](#listitem-parent-valid) | List items must be inside a list container | 1.3.1 | A | high | moderate |
| [`menuitem-name-present`](#menuitem-name-present) | Menu items have an accessible name | 4.1.2 | A | high | critical |
| [`meta-refresh-no-exceptions`](#meta-refresh-no-exceptions) | Page must not use a timed meta refresh (AAA) | 2.2.4, 3.2.5 | AAA | high | serious |
| [`meta-refresh-timing-absent`](#meta-refresh-timing-absent) | Page must not use a timed meta refresh | 2.2.1, 2.2.4, 3.2.5 | A, AAA, AAA | high | serious |
| [`meta-viewport-large`](#meta-viewport-large) | Viewport meta tag should allow zooming up to 500% | — | — | high | serious |
| [`meta-viewport-zoom-enabled`](#meta-viewport-zoom-enabled) | Viewport meta tag must not disable zoom | 1.4.4 | AA | high | serious |
| [`meter-name-present`](#meter-name-present) | Meters have an accessible name | 1.1.1 | A | high | serious |
| [`nested-interactive-controls-absent`](#nested-interactive-controls-absent) | Interactive controls must not be nested | 4.1.2 | A | high | serious |
| [`object-text-alternative-present`](#object-text-alternative-present) | &lt;object&gt; must provide a text alternative | 1.1.1 | A | high | serious |
| [`option-name-present`](#option-name-present) | Options have an accessible name | 4.1.2 | A | high | serious |
| [`page-has-heading-one`](#page-has-heading-one) | Page should have a level-one heading | — | — | high | minor |
| [`page-title-present`](#page-title-present) | Page has a non-empty title | 2.4.2 | A | high | moderate |
| [`presentational-children-focusable-absent`](#presentational-children-focusable-absent) | Roles with presentational children must not contain focusable content | 4.1.2 | A | high | serious |
| [`progressbar-name-present`](#progressbar-name-present) | Progress bars have an accessible name | 1.1.1 | A | high | serious |
| [`region`](#region) | Page content should be inside a landmark region | — | — | high | minor |
| [`role-img-text-alternative-present`](#role-img-text-alternative-present) | [role="img"/"graphics-symbol"/"graphics-document"] must have an accessible text alternative | 1.1.1 | A | high | serious |
| [`scope-attr-valid`](#scope-attr-valid) | scope attribute must have a valid value | — | — | high | minor |
| [`searchbox-name-present`](#searchbox-name-present) | Searchboxes have an accessible name | 4.1.2 | A | high | serious |
| [`server-side-image-map-absent`](#server-side-image-map-absent) | Server-side image maps must have a keyboard-operable alternative | 2.1.1, 2.1.3 | A, AAA | high | critical |
| [`slider-name-present`](#slider-name-present) | Sliders have an accessible name | 4.1.2 | A | high | serious |
| [`spinbutton-name-present`](#spinbutton-name-present) | Spinbuttons have an accessible name | 4.1.2 | A | high | serious |
| [`summary-name-present`](#summary-name-present) | Summary elements have an accessible name | 4.1.2 | A | high | serious |
| [`svg-image-text-alternative-present`](#svg-image-text-alternative-present) | SVG &lt;image&gt; must have a text alternative | 1.1.1 | A | medium | serious |
| [`svg-text-alternative-present`](#svg-text-alternative-present) | &lt;svg&gt; must provide a text alternative | 1.1.1 | A | high | serious |
| [`tab-name-present`](#tab-name-present) | Tabs have an accessible name | 4.1.2 | A | high | serious |
| [`table-duplicate-name`](#table-duplicate-name) | Table caption must not duplicate its summary attribute | — | — | high | minor |
| [`table-headers-attr-valid`](#table-headers-attr-valid) | Table cell "headers" attribute must reference valid header cells | 1.3.1 | A | high | serious |
| [`table-th-has-data-cells`](#table-th-has-data-cells) | &lt;th&gt; elements must describe at least one data cell | 1.3.1 | A | high | moderate |
| [`target-size-enhanced`](#target-size-enhanced) | Pointer targets must be at least 44x44px large | 2.5.5 | AAA | medium | moderate |
| [`target-size-minimum`](#target-size-minimum) | Pointer targets must be at least 24x24px large, or leave sufficient distance to other targets | 2.5.8 | AA | medium | serious |
| [`td-has-header`](#td-has-header) | Data cells in tables must have an associated header | 1.3.1 | A | high | serious |
| [`text-spacing-content-loss`](#text-spacing-content-loss) | Text stays readable when the user increases text spacing | 1.4.12 | AA | medium | serious |
| [`textbox-name-present`](#textbox-name-present) | Textboxes have an accessible name | 4.1.2 | A | high | serious |
| [`tooltip-name-present`](#tooltip-name-present) | Tooltips have an accessible name | 4.1.2 | A | high | moderate |
| [`treeitem-name-present`](#treeitem-name-present) | Tree items have an accessible name | 4.1.2 | A | high | serious |
| [`valid-lang`](#valid-lang) | Element lang attribute must be syntactically valid | 3.1.2 | AA | high | moderate |
| [`video-poster-text-alternative-present`](#video-poster-text-alternative-present) | &lt;video&gt; poster must have a text alternative | 1.1.1 | A | medium | moderate |

## Manual rules (51), never `fail`

| Rule ID | Title | WCAG SC | Level | Confidence | Default severity |
|---|---|---|---|---|---|
| [`area-alt-quality`](#area-alt-quality) | &lt;area&gt; text alternative must be appropriate (manual review) | 1.1.1 | A | medium | serious |
| [`aria-checked-state-mismatch`](#aria-checked-state-mismatch) | Native checkbox/radio aria-checked should match its actual state | 4.1.2 | A | medium | serious |
| [`aria-expanded-state-mismatch`](#aria-expanded-state-mismatch) | aria-expanded should match whether the controlled content is shown | 4.1.2 | A | medium | moderate |
| [`bypass-blocks-present`](#bypass-blocks-present) | Page must provide a way to bypass repeated blocks | 2.4.1 | A | medium | moderate |
| [`canvas-text-alternative-quality`](#canvas-text-alternative-quality) | &lt;canvas&gt; text alternative must be appropriate (manual review) | 1.1.1 | A | medium | serious |
| [`control-name-title-only`](#control-name-title-only) | A button or link should not take its name only from its title | — | — | medium | minor |
| [`css-focus-indicator-suppressed`](#css-focus-indicator-suppressed) | Focus indicator must not be removed without a replacement | 1.4.11, 2.4.13, 2.4.7 | AA, AAA, AA | medium | serious |
| [`css-hidden-focus`](#css-hidden-focus) | Focusable elements must not be visually hidden | 2.4.7 | AA | low | serious |
| [`embed-text-alternative-quality`](#embed-text-alternative-quality) | &lt;embed&gt; text alternative must be appropriate (manual review) | 1.1.1 | A | medium | serious |
| [`focus-not-obscured-enhanced`](#focus-not-obscured-enhanced) | No part of a focused element should be hidden | 2.4.12 | AAA | low | serious |
| [`focus-not-obscured-minimum`](#focus-not-obscured-minimum) | A focused element must not be entirely hidden | 2.4.11 | AA | low | serious |
| [`focus-order-semantics`](#focus-order-semantics) | Elements added to the tab order should have interactive semantics | — | — | medium | minor |
| [`form-control-label-quality`](#form-control-label-quality) | Form field labels should be descriptive and distinguishable | 2.4.6 | AA | medium | serious |
| [`form-control-programmatic-label-quality`](#form-control-programmatic-label-quality) | Form controls should have a label shown on screen | 3.3.2 | A | medium | serious |
| [`form-group-name-present`](#form-group-name-present) | Radio buttons and checkboxes that share a name should be in a named group | 1.3.1 | A | medium | serious |
| [`heading-quality`](#heading-quality) | Heading text should be descriptive, not a placeholder | 2.4.6 | AA | medium | moderate |
| [`identical-links-same-purpose`](#identical-links-same-purpose) | Links with the same accessible name should lead to the same destination | 2.4.9 | AAA | low | minor |
| [`image-of-text`](#image-of-text) | Text should be real text, not an image of text | 1.4.5 | AA | low | moderate |
| [`image-redundant-alt`](#image-redundant-alt) | Image alt text must not duplicate adjacent visible text | — | — | medium | minor |
| [`img-alt-decorative`](#img-alt-decorative) | Excluded &lt;img&gt;/&lt;canvas&gt;/&lt;svg&gt; must be decorative (manual review) | 1.1.1 | A | medium | critical |
| [`img-alt-quality`](#img-alt-quality) | &lt;img&gt; alt text must be appropriate (manual review) | 1.1.1 | A | medium | serious |
| [`input-image-alt-decorative`](#input-image-alt-decorative) | &lt;input type="image"&gt; with alt="" must be appropriate (manual review) | 1.1.1 | A | medium | serious |
| [`input-image-alt-quality`](#input-image-alt-quality) | &lt;input type="image"&gt; text alternative must be appropriate (manual review) | 1.1.1 | A | medium | serious |
| [`label-title-only`](#label-title-only) | Title-only form labels (deprecated) | — | — | medium | minor |
| [`landmark-complementary-is-top-level`](#landmark-complementary-is-top-level) | Complementary landmark must be top-level | — | — | medium | minor |
| [`landmark-unique`](#landmark-unique) | Landmarks with the same role must have unique names | — | — | medium | minor |
| [`link-line-contrast`](#link-line-contrast) | The line that sets a link apart should have a contrast of at least 3:1 | 1.4.11 | AA | medium | moderate |
| [`link-name-quality`](#link-name-quality) | Link text should be descriptive, not generic | 2.4.4, 2.4.9 | A, AAA | medium | serious |
| [`link-name-quality-link-only`](#link-name-quality-link-only) | A link's text should say where it leads on its own | 2.4.9 | AAA | medium | serious |
| [`live-region-announcements`](#live-region-announcements) | Live regions should be able to announce status messages | 4.1.3 | AA | medium | moderate |
| [`manual-review`](#manual-review) | Manual review: keyboard navigation and focus order | 2.1.1, 2.4.3, 2.4.7 | A, A, AA | medium | critical |
| [`media-alternative-transcript-evidence`](#media-alternative-transcript-evidence) | Time-based media: transcript or text alternative evidence | 1.2.1 | A | low | serious |
| [`mouse-only-event-handlers`](#mouse-only-event-handlers) | Pointer-only event handlers should have a keyboard-reachable equivalent | 2.1.1, 2.1.3 | A, AAA | low | critical |
| [`moving-content-pausable`](#moving-content-pausable) | Content that moves by itself should be possible to pause, stop or hide | 2.2.2 | A | low | serious |
| [`no-autoplay-audio`](#no-autoplay-audio) | Autoplaying audio should provide a pause/stop or volume-control mechanism | 1.4.2 | A | low | serious |
| [`object-text-alternative-quality`](#object-text-alternative-quality) | &lt;object&gt; text alternative must be appropriate (manual review) | 1.1.1 | A | medium | serious |
| [`p-as-heading`](#p-as-heading) | Text styled to look like a heading should probably be a real heading | 1.3.1 | A | low | moderate |
| [`page-title-patterns`](#page-title-patterns) | Page title patterns that may be insufficiently descriptive | 2.4.2 | A | medium | moderate |
| [`page-zones-landmark`](#page-zones-landmark) | The page's header, navigation, search and footer are landmarks | — | — | medium | minor |
| [`password-paste-enabled`](#password-paste-enabled) | Authentication fields must not block pasting | 3.3.8 | AA | medium | serious |
| [`presentation-role-conflict`](#presentation-role-conflict) | Presentational role must not conflict with a global ARIA attribute or focusability | — | — | medium | minor |
| [`reflow-horizontal-scroll`](#reflow-horizontal-scroll) | Content reflows at 320 CSS pixels wide without scrolling sideways | 1.4.10 | AA | medium | serious |
| [`resize-text-content-loss`](#resize-text-content-loss) | Text is not cut off at 640 CSS pixels wide (200% zoom) | 1.4.4 | AA | medium | serious |
| [`scrollable-region-focusable`](#scrollable-region-focusable) | Scrollable regions with no focusable content should be keyboard-focusable | 2.1.1, 2.1.3 | A, AAA | low | serious |
| [`skip-link`](#skip-link) | Skip link must have a resolvable, usable target | — | — | medium | moderate |
| [`svg-text-alternative-quality`](#svg-text-alternative-quality) | &lt;svg&gt; text alternative must be appropriate (manual review) | 1.1.1 | A | medium | serious |
| [`symbol-graphic-contrast`](#symbol-graphic-contrast) | Symbols used as a graphic should have a contrast of at least 3:1 | 1.4.11 | AA | medium | serious |
| [`tabindex`](#tabindex) | tabindex should not be greater than 0 | — | — | medium | moderate |
| [`table-fake-caption`](#table-fake-caption) | A table's first row should not stand in for a real &lt;caption&gt; | 1.3.1 | A | low | minor |
| [`video-caption`](#video-caption) | Prerecorded video should provide complete captions | 1.2.2 | A | low | serious |
| [`widget-keyboard-focusable`](#widget-keyboard-focusable) | Widgets should be reachable with the keyboard | 2.1.1, 2.1.3 | A, AAA | medium | critical |

## Composite (WCAG-SC rollup) rules (43)

Composite rules aren't individually authored. They're generated rollups over the atomic rules above, one per WCAG Success Criterion with automatable coverage. See [`WCAG_CONFORMANCE.md`](./WCAG_CONFORMANCE.md) for rollup semantics.

| Composite ID | Title | Description | WCAG SC | Level | # atomic rules rolled up |
|---|---|---|---|---|---|
| `wcag-1.1.1-non-text-content` | Non-text content: text alternatives | Rollup of checks ensuring non-text content has an appropriate text alternative. | 1.1.1 | A | 21 |
| `wcag-1.2.1-audio-only-video-only-prerecorded` | Audio-only and video-only (prerecorded): transcript | Rollup of checks for transcript availability for prerecorded audio-only/video-only media. | 1.2.1 | A | 1 |
| `wcag-1.2.2-captions-prerecorded` | Captions (Prerecorded) | Rollup of checks for captions-track evidence on prerecorded video. | 1.2.2 | A | 1 |
| `wcag-1.3.1-info-and-relationships` | Info and Relationships | Rollup of checks ensuring information, structure, and relationships conveyed through presentation are programmatically determinable. | 1.3.1 | A | 17 |
| `wcag-1.3.4-orientation` | Orientation | Rollup of checks ensuring content does not restrict its view to a single display orientation. | 1.3.4 | AA | 1 |
| `wcag-1.3.5-identify-input-purpose` | Identify Input Purpose | Rollup of checks ensuring the autocomplete attribute correctly identifies input purpose. | 1.3.5 | AA | 1 |
| `wcag-1.4.1-use-of-color` | Use of Color | Rollup of checks ensuring color is not used as the only visual means of conveying information. | 1.4.1 | A | 1 |
| `wcag-1.4.10-reflow` | Reflow | Rollup of checks ensuring content can be shown at 320 CSS pixels wide without scrolling in two directions. | 1.4.10 | AA | 1 |
| `wcag-1.4.11-non-text-contrast` | Non-text Contrast | Rollup of checks ensuring the visual information needed to identify user interface components and their states, and the parts of graphics needed to understand them, has a contrast of at least 3:1. | 1.4.11 | AA | 3 |
| `wcag-1.4.12-text-spacing` | Text Spacing | Rollup of checks ensuring text spacing can be increased without losing content. | 1.4.12 | AA | 2 |
| `wcag-1.4.2-audio-control` | Audio Control | Rollup of checks for a pause/stop or volume-control mechanism on autoplaying audio. | 1.4.2 | A | 1 |
| `wcag-1.4.3-contrast-minimum` | Contrast: minimum | Rollup of checks for minimum text contrast. | 1.4.3 | AA | 2 |
| `wcag-1.4.4-resize-text` | Resize Text | Rollup of checks ensuring the viewport meta tag does not prevent users from zooming text up to 200%, and asking about text cut off at 640 CSS pixels wide. | 1.4.4 | AA | 2 |
| `wcag-1.4.5-images-of-text` | Images of Text | Rollup of checks asking whether images that markup shows likely to hold text could use real text instead. | 1.4.5 | AA | 1 |
| `wcag-1.4.6-contrast-enhanced` | Contrast: enhanced | Rollup of checks for enhanced text contrast. | 1.4.6 | AAA | 2 |
| `wcag-2.1.1-keyboard` | Keyboard | Rollup of checks ensuring functionality is operable through a keyboard interface. | 2.1.1 | A | 8 |
| `wcag-2.1.3-keyboard-no-exception` | Keyboard (No Exception) | Rollup of checks ensuring functionality is operable through a keyboard interface with no exceptions (AAA). | 2.1.3 | AAA | 7 |
| `wcag-2.2.1-timing-adjustable` | Timing Adjustable | Rollup of checks ensuring the page does not impose a timed refresh the user cannot control. | 2.2.1 | A | 1 |
| `wcag-2.2.2-pause-stop-hide` | Pause, Stop, Hide | Rollup of checks ensuring moving, blinking, or auto-scrolling content can be paused, stopped, or hidden. | 2.2.2 | A | 2 |
| `wcag-2.2.4-interruptions` | Interruptions | Rollup of checks ensuring automatic context changes only happen at the user's request (AAA). | 2.2.4 | AAA | 2 |
| `wcag-2.4.1-bypass-blocks` | Bypass Blocks | Rollup of checks ensuring the page provides a way to bypass repeated blocks of content. | 2.4.1 | A | 1 |
| `wcag-2.4.11-focus-not-obscured-minimum` | Focus Not Obscured (Minimum) | Rollup of checks ensuring an element that takes keyboard focus is not entirely hidden by content the page puts over it. | 2.4.11 | AA | 1 |
| `wcag-2.4.12-focus-not-obscured-enhanced` | Focus Not Obscured (Enhanced) | Rollup of checks ensuring no part of an element that takes keyboard focus is hidden by content the page puts over it (AAA). | 2.4.12 | AAA | 1 |
| `wcag-2.4.13-focus-appearance` | Focus Appearance | Rollup of checks ensuring the keyboard focus indicator is large enough and contrasts enough with its unfocused state (AAA). | 2.4.13 | AAA | 2 |
| `wcag-2.4.2-page-titled` | Page titled | Rollup of checks ensuring documents have a meaningful page title. | 2.4.2 | A | 2 |
| `wcag-2.4.3-focus-order` | Focus order | Rollup of checks ensuring focus moves through content in a meaningful order. | 2.4.3 | A | 1 |
| `wcag-2.4.4-link-purpose-in-context` | Link Purpose (In Context) | Rollup of checks flagging links with no accessible name, or whose text alone is a known non-descriptive/generic phrase. | 2.4.4 | A | 2 |
| `wcag-2.4.6-headings-and-labels` | Headings and Labels | Rollup of checks flagging headings whose text is a placeholder rather than a description of the content that follows. | 2.4.6 | AA | 2 |
| `wcag-2.4.7-focus-visible` | Focus visible | Rollup of checks ensuring keyboard focus is not hidden and remains perceivable. | 2.4.7 | AA | 4 |
| `wcag-2.4.9-link-purpose-link-only` | Link Purpose (Link Only) | Rollup of checks ensuring a link's purpose can be identified from the link alone: it has an accessible name that is not a generic phrase, and links with the same accessible name serve the same purpose (AAA). | 2.4.9 | AAA | 4 |
| `wcag-2.5.3-label-in-name` | Label in name | Rollup of checks ensuring that when a control has a visible text label, the accessible name contains that visible label text. | 2.5.3 | A | 1 |
| `wcag-2.5.5-target-size-enhanced` | Target Size (Enhanced) | Rollup of checks ensuring pointer targets are at least 44 by 44 CSS pixels, or meet an exception (AAA). | 2.5.5 | AAA | 1 |
| `wcag-2.5.8-target-size-minimum` | Target size: minimum | Rollup of checks ensuring pointer targets meet minimum size requirements. | 2.5.8 | AA | 1 |
| `wcag-3.1.1-language-of-page` | Language of page | Rollup of checks ensuring the page language is specified. | 3.1.1 | A | 2 |
| `wcag-3.1.2-language-of-parts` | Language of Parts | Rollup of checks ensuring elements whose language differs from the page default declare it correctly. | 3.1.2 | AA | 1 |
| `wcag-3.2.5-change-on-request` | Change on Request | Rollup of checks ensuring context changes only happen at the user's request (AAA). | 3.2.5 | AAA | 2 |
| `wcag-3.3.1-error-identification` | Error Identification | Rollup of checks ensuring a field marked invalid has an error message, shown in text. | 3.3.1 | A | 1 |
| `wcag-3.3.2-labels-or-instructions` | Labels or Instructions | Rollup of checks ensuring form controls have unambiguous labeling. | 3.3.2 | A | 3 |
| `wcag-3.3.8-accessible-authentication-minimum` | Accessible Authentication (Minimum) | Rollup of checks ensuring an authentication step leaves the mechanisms that help a user through it in place. | 3.3.8 | AA | 1 |
| `wcag-4.1.1-parsing` | Parsing | Rollup of checks ensuring id values are unique. WCAG 2.0/2.1 only: SC 4.1.1 was removed in WCAG 2.2, so this composite carries the wcag22-removed tag. | 4.1.1 | A | 1 |
| `wcag-4.1.2-aria-validity` | Name, role, value: ARIA validity | Rollup of checks that ARIA role and attribute usage conforms to the WAI-ARIA specification (valid roles, valid attributes, valid values, required attributes, unique ARIA-referenced ids). | 4.1.2 | A | 14 |
| `wcag-4.1.2-name` | Name, role, value: accessible name | Rollup of checks that common interactive elements expose a non-empty accessible name. | 4.1.2 | A | 24 |
| `wcag-4.1.3-status-messages` | Status Messages | Rollup of checks that live regions can present status messages to assistive technology without receiving focus. | 4.1.3 | AA | 1 |

## Rule reference

Every atomic rule, alphabetically. "Applies to" is the rule's precondition (when it returns `notApplicable`), and "Expectation" is the condition it decides once it does apply.

### `accesskeys`

**accesskey values must be unique**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Checks that no two elements on the page share the same accesskey attribute value.

**Applies to.** Applies whenever two or more elements carry a non-empty accesskey attribute: only then can two of them collide.

**Expectation.** Every accesskey value on the page is unique. Duplicate accesskeys make keyboard-shortcut activation ambiguous: only one of the elements sharing the key can actually be reached by it, and which one is browser/platform-dependent.

**What a finding reports.**

- `accesskey`: the shared key, in lower case.
- `duplicateCount`: how many elements on the page share it, this one included.
- `others`: the other elements with this key, the first three, as the message names them (`<button> "Save"`).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ACCESSKEY_DUPLICATE` | fail | This element's accesskey value is also used by another element on the page, so the shortcut may not reach it. | WCAG 2.1.1 (best practice); HTML accesskey attribute (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `duplicateKey` | Another element on the page has the same accesskey, so the shortcut may reach that one instead. | The element can still be reached and used in other ways; only its keyboard shortcut is unreliable. |

### `area-alt-present`

**&lt;area&gt; must have an accessible name**

automatic · WCAG 1.1.1 (A) · confidence high · default severity critical

Checks that &lt;area&gt; elements have a non-empty accessible name via alt, aria-label/aria-labelledby, or title.

**Applies to.** Applies to &lt;area&gt; elements that: 1) are in a &lt;map&gt; that is referenced by an &lt;img usemap&gt; (as HTML matches it: "#" and the map's id or name, case-sensitive), AND 2) carry a non-empty href (an &lt;area&gt; with no href is not a hyperlink at all per the HTML spec, and has nothing for this rule to name), AND 3) the referencing &lt;img&gt; is actually rendered (hidden/display:none/ visibility exclude it; aria-hidden does not, since &lt;area&gt; is not a DOM descendant of &lt;img&gt;), AND 4) the &lt;area&gt; itself is eligible in the accessibility tree. hidden, display:none and inert on the &lt;area&gt; or its &lt;map&gt; do not exclude it: neither element generates a box, so a real browser's image-map hit-testing ignores all three there (verified against Chromium and Firefox); only those mechanisms on a genuine ancestor of the whole &lt;img&gt;+&lt;map&gt; pairing do.

**Expectation.** Each applicable &lt;area&gt; element has a non-empty accessible name, from alt, aria-label/aria-labelledby, or title. An &lt;area&gt; in a used map is always a link, so alt="" is not decorative here as it is on &lt;img&gt;: an empty alt fails the same as a missing one unless another mechanism names it.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_MISSING` | fail | An &lt;area&gt; link in an image map that is in use has no alt attribute and no name from aria-label, aria-labelledby or title. | WCAG 1.1.1; H24; F65; HTML area alt (MUST) |
| `TEXT_ALTERNATIVE_EMPTY` | fail | An &lt;area&gt; link in an image map that is in use has an empty alt and no name from aria-label, aria-labelledby or title, so the link has no name. | WCAG 1.1.1; H24; HTML area alt (MUST) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| critical | `unnamedLink` | A link area of an image map has no alt text and no name from aria-label, aria-labelledby or title. | The link has no name and no text of its own, so a screen reader user cannot tell where it leads or choose it from the other links. |

### `area-alt-quality`

**&lt;area&gt; text alternative must be appropriate (manual review)**

manual · WCAG 1.1.1 (A) · confidence medium · default severity serious

Flags &lt;area&gt; elements with a non-empty text alternative (alt, aria-label, aria-labelledby or title) for human review of appropriateness. Says when the name looks like a file name, a web address, a placeholder, an "image of" opening or is very long.

**Applies to.** Applies to &lt;area&gt; elements that get a non-empty text alternative from any source: aria-labelledby (resolving to text), aria-label, alt or title. The &lt;area&gt; must carry a non-empty href (otherwise it is not a hyperlink at all per the HTML spec) and belong to a &lt;map&gt; that an &lt;img usemap&gt; actually references ("#" and the map's id or name, case-sensitive, as HTML matches it); an &lt;area&gt; in an unused map is out of scope. The referencing &lt;img&gt; must actually be rendered (hidden/display:none/ visibility exclude it; aria-hidden does not, since &lt;area&gt; is not a DOM descendant of &lt;img&gt;), and the &lt;area&gt; itself must be eligible: hidden, display:none and inert on the &lt;area&gt; or its &lt;map&gt; do not exclude it, since neither generates a box and a real browser's image-map hit-testing ignores all three there (verified against Chromium and Firefox); only those mechanisms on a genuine ancestor of the whole &lt;img&gt;+&lt;map&gt; pairing do. role="presentation"/"none" takes an element out unless it is focusable.

**Expectation.** Human review is required to confirm that the provided text alternative is accurate and appropriate. Each occurrence lists every source present (data.details.sources), so the reviewer checks each one: a title or aria-label that is not the name still reaches some users. The name is also checked for what the img-alt-quality rule checks in an alt (helpers.getTextAlternativeSignal): a file name, a web address, only symbols, a placeholder or generic word, an opening that says it is an image, or more than 150 characters. Such a name gets its own summary and hint; the finding stays `cantTell`.

**What a finding reports.**

- `reasonCode`: `TEXT_ALTERNATIVE_REVIEW`, whatever the signal.
- `name`: the text alternative the area ends up with, taken from the first source in `sources`.
- `sources`: each source of text the area has, in the order they are used for the name: `aria-labelledby`, `aria-label`, `alt`, `title`.
- `altSignal`, and `length` and `limit` for `too-long`: what made the name look like something other than a description, as for img-alt-quality. Absent when the name is ordinary.
- `alt` (an area with an alt attribute): the alt text.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_REVIEW` | cantTell | An &lt;area&gt; link has a text alternative, and a person checks that it says where the link leads. It leans fail when the name is a file name or a placeholder word. | WCAG 1.1.1 (not settled); H24 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `notDescriptive` | The link's text alternative does not say where the link leads. | A screen reader user can't tell where the link goes, or tell it from the map's other links, without following it. |

### `aria-allowed-attr`

**aria-* attributes must be permitted for the element’s role**

automatic · WCAG 4.1.2 (A) · confidence medium · default severity moderate

Checks that every recognized aria-* attribute present on an element with an explicit role is either globally supported or supported by that role.

**Applies to.** Applies to elements carrying at least one recognized, non-global aria-* attribute, judged against the role they actually have: an explicit valid role, else the implicit role of their tag, else, for the elements HTML-AAM maps to no role at all, nothing. A custom element with no role attribute naming a role is judged against the role its ElementInternals give it (this.attachInternals().role), its default role, as a native element is judged against its tag's.

**Expectation.** Every recognized aria-* attribute present is either: (a) globally supported on any element (the "global" ARIA states/properties, e.g. aria-label/aria-hidden/aria-describedby), or (b) explicitly listed as a required or supported state/property for the element's role. An attribute ARIA deprecated (rather than prohibited) on the role is still allowed: it is reported as CANTTELL, so the author decides, not as a not-allowed FAIL. The same goes for an element with no role: an attribute ARIA 1.2 made no longer global (`aria-disabled`, `aria-errormessage`, `aria-haspopup`, `aria-invalid`) is CANTTELL there too. An attribute the role does not support is reported at CANTTELL as well, not FAIL. It is a WAI-ARIA violation, but the element keeps the name, role and state it has without the attribute: `<button aria-valuenow="1">Save</button>` is still a button named Save. ACT 5c01ea maps this to WAI-ARIA, and to SC 1.3.1 and 4.1.2 only as secondary requirements "less strict" than the rule. Whether SC 4.1.2 fails depends on whether the element is a control whose state or value the page meant the attribute to convey and conveys no other way (a toggle button given aria-checked instead of aria-pressed); a person settles that.

**What a finding reports.**

- `attr`: the aria-* attribute that is not allowed, or deprecated, on the element.
- `role` (an element with a role): the role it was judged against, explicit or implicit. Absent when the element has no role at all.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_ATTR_NOT_ALLOWED` | cantTell | An aria-* attribute that the element's role, explicit or implicit, neither requires nor supports, and that is not global. A WAI-ARIA violation; whether it also fails SC 4.1.2 depends on what the attribute was meant to convey. | WAI-ARIA 1.2 supported states and properties; ACT 5c01ea; WCAG 4.1.2 (not settled) |
| `ARIA_ATTR_NOT_ALLOWED_ROLELESS` | cantTell | A role-specific aria-* attribute on an element that has no role at all, so nothing supports it and assistive technology ignores it. A WAI-ARIA violation; whether it also fails SC 4.1.2 depends on what the attribute was meant to convey. | WAI-ARIA 1.2 supported states and properties; HTML-AAM; ACT 5c01ea; WCAG 4.1.2 (not settled) |
| `ARIA_ATTR_DEPRECATED` | cantTell | An aria-* attribute that ARIA deprecates on the element's role, or that ARIA 1.2 stopped making global, used on an element with no role; it is still allowed. | WAI-ARIA 1.2 deprecated states and properties; WCAG 4.1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `notSupported` | An aria-* attribute that the element's role does not support, or a role-specific one on an element with no role. | Assistive technology may ignore the attribute, so a screen reader user can miss the state or property it gives, though the element keeps its role and name. |
| minor | `deprecated` | An aria-* attribute that WAI-ARIA deprecates on the element's role, or no longer makes global, on an element with no role. | The attribute is still supported, so nothing is lost today; support may end in a later version. |

### `aria-allowed-role`

**Explicit role must be permitted for its host element**

automatic · no formal WCAG SC mapping · confidence high · default severity moderate

Checks that an explicit role="" attribute is one of the roles the ARIA-in-HTML specification permits for the host element (e.g. role="tab" is not permitted on &lt;nav&gt;).

**Applies to.** Applies to elements with an explicit, valid, non-abstract role, where the host element/attribute combination has an asserted permitted-roles constraint in the ARIA in HTML specification's table of permitted roles.

**Expectation.** The explicit role is one of the roles the ARIA-in-HTML specification permits for that host element. Reported at CANTTELL rather than FAIL: ARIA-in-HTML's permitted-roles table is an author conformance requirement with no ACT rule and no WCAG mapping in any source. The role the author asked for is still the role assistive technology exposes, so whether the combination harms anyone depends on the widget, not on the table.

**What a finding reports.**

- `role`: the explicit role that is not permitted on the host element.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_ROLE_NOT_ALLOWED_FOR_ELEMENT` | cantTell | An explicit role that ARIA in HTML does not permit on that element, which assistive technology still exposes. It leans fail when the element takes keyboard focus and the role is not a widget role, and pass when the role is none or presentation on a focusable element, which browsers ignore. | ARIA in HTML (MUST) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `roleNotAllowed` | An explicit role that ARIA in HTML does not allow on the element. | Assistive technology announces the role given, which can conflict with how the element behaves, so a screen reader user may expect it to act otherwise; its content stays reachable. |

### `aria-braille-equivalent`

**aria-braillelabel/aria-brailleroledescription must have a non-braille equivalent**

automatic · WCAG 4.1.2 (A) · confidence high · default severity moderate

Checks that elements using aria-braillelabel also have a regular accessible name, and elements using aria-brailleroledescription also have aria-roledescription.

**Applies to.** Elements with a non-empty `aria-braillelabel` and/or non-empty `aria-brailleroledescription` attribute.

**Expectation.**

Per the ARIA specification, `aria-braillelabel` is a Braille-specific SUPPLEMENT to (not a replacement for) the element's regular accessible name, and `aria-brailleroledescription` is a supplement to `aria-roledescription`. An element must therefore also have:

- a non-empty accessible name from a non-braille mechanism, if it declares `aria-braillelabel`;
- a non-empty `aria-roledescription`, if it declares `aria-brailleroledescription`.

Using either braille-specific attribute as the ONLY naming mechanism leaves non-braille assistive technology (most screen readers, voice control, etc.) with no accessible name/role description at all. Reported at CANTTELL rather than FAIL: aria-brailleroledescription without aria-roledescription reaches no user at all, and a missing accessible name is the naming rules' decision for the roles that require one. The braille attribute being unpaired is worth surfacing, but it is not itself a criterion failing.

**What a finding reports.**

- `attr`: the braille attribute that has no equivalent: `aria-braillelabel` or `aria-brailleroledescription`.
- `requires`: what the element also needs: "an accessible name" for `aria-braillelabel`, `aria-roledescription` for `aria-brailleroledescription`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `BRAILLE_ATTR_WITHOUT_EQUIVALENT` | cantTell | An element with aria-braillelabel but no other accessible name, or with aria-brailleroledescription but no aria-roledescription, so the braille text supplements nothing. It leans pass for aria-brailleroledescription, which browsers do not expose without aria-roledescription, and fail for aria-braillelabel on a role that requires a name. | WAI-ARIA 1.3 aria-braillelabel; WAI-ARIA 1.3 aria-brailleroledescription; WCAG 4.1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `brailleOnly` | aria-braillelabel on an element with no other accessible name, or aria-brailleroledescription without aria-roledescription. | A screen reader user listening by speech, or using braille where it isn't supported, gets no label or role description from it. |

### `aria-checked-state-mismatch`

**Native checkbox/radio aria-checked should match its actual state**

manual · WCAG 4.1.2 (A) · confidence medium · default severity serious

Flags a native &lt;input type="checkbox"&gt;/&lt;input type="radio"&gt; whose explicit aria-checked value disagrees with its actual checked/indeterminate state, for manual review.

**Applies to.** Native `<input type="checkbox">` / `<input type="radio">` elements that carry an explicit `aria-checked` attribute.

**Expectation.** `aria-checked` is redundant on a native checkbox/radio (the role's checked state is already exposed natively), but when an author sets it explicitly it should agree with the element's actual state, otherwise assistive technology is told something different from what a sighted user perceives.

**What a finding reports.**

- `ariaChecked`: the state `aria-checked` announces: `true`, `false`, or `mixed` (a checkbox only). A value that is not one of these counts as `false`.
- `actualState`: the state the control is really in: `true`, `false`, or `mixed` for an indeterminate checkbox.
- `type`: `checkbox` or `radio`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_CHECKED_STATE_MISMATCH` | cantTell | A native checkbox or radio button whose aria-checked says a different state from the one the control is in; a script may still set them to agree. It leans pass: browsers expose the native state, not aria-checked. | WCAG 4.1.2 (not settled); ARIA in HTML; HTML-AAM input |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `stateMismatch` | Assistive technology reports the state aria-checked gives, not the one the checkbox or radio button is in. | A screen reader user is told the wrong state, so may leave the wrong choice unless they confirm it some other way. |

### `aria-conditional-attr`

**aria-errormessage requires aria-invalid to be set to a non-false value**

automatic · WCAG 4.1.2 (A) · confidence high · default severity moderate

Checks that elements with aria-errormessage also have aria-invalid set to "true", "grammar", or "spelling"; otherwise the error message is dropped from the accessibility tree.

**Applies to.** Elements with a non-empty `aria-errormessage` attribute.

**Expectation.** Per the ARIA specification, `aria-errormessage` is only exposed to assistive technology when `aria-invalid` is present with a value other than `"false"` (i.e. `"true"`, `"grammar"`, or `"spelling"`). An element with `aria-errormessage` but `aria-invalid` absent or `"false"` silently drops the error message from the accessibility tree, authors almost always intend it to be exposed. Any other value (aria-invalid="yes") is read as "true", as WAI-ARIA 1.2 requires of a value not in its list, so the message is exposed and the element passes; the value itself is `aria-valid-attr-value`'s finding. Reported at CANTTELL rather than FAIL: aria-errormessage is only exposed once aria-invalid is set, so the reference is currently inert. Whether that costs the user anything depends on whether the message is conveyed some other way (visible text next to the field, aria-describedby), which static markup does not settle.

**What a finding reports.**

- `ariaInvalid`: the element's `aria-invalid` value, lowercased; an empty string when the attribute is absent.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_ERRORMESSAGE_WITHOUT_TRUTHY_INVALID` | cantTell | An element with aria-errormessage whose aria-invalid is absent or false, so the error message is not exposed. It leans fail when the message it names is shown with text and is not also in aria-describedby, and pass when it is in aria-describedby. | WAI-ARIA 1.2 aria-errormessage; WCAG 4.1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `errorMessageNotExposed` | aria-errormessage on an element whose aria-invalid is absent or false. | The error message is not tied to the field for assistive technology, so a screen reader user may not hear it on the field, though it can still be found on the page. |

### `aria-deprecated-role`

**role attribute should not use a deprecated or author-discouraged ARIA role**

automatic · WCAG 4.1.2 (A) · confidence high · default severity moderate

Checks that an explicit role="" attribute does not use a role deprecated by the WAI-ARIA specification, or one reserved for user-agent-internal use (e.g. role="generic").

**Applies to.** Applies to any element whose role attribute's first (used) token is a valid, non-abstract ARIA role that authors should not explicitly declare, either because WAI-ARIA has deprecated it (e.g. "directory", superseded by role="list") or because it is reserved for user-agent- internal use (role="generic", which ARIA 1.2 §5.4 says authors SHOULD NOT use in content).

**Expectation.**

The role in use is neither deprecated nor reserved. Graded by the strength of the rule ARIA states:

- CANTTELL at SHOULD NOT, which leaves the usage conforming, so the author decides whether it matters: a deprecated role ("directory") or one reserved for user agents ("generic").
- FAIL at MUST NOT. No ARIA 1.2 or 1.3 role carries an author MUST NOT outside the abstract roles, so this outcome is reserved for a later revision promoting a role to that strength.

Distinct, atomic decision from aria-roles-valid (existence/ abstractness): a role can be valid and non-abstract while still being discouraged in explicit author use.

**What a finding reports.**

- `role`: the deprecated or reserved role in use.
- `guidance`: advice on what to use instead, as English text.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_ROLE_DEPRECATED` | cantTell | An explicit role that WAI-ARIA has deprecated, such as directory; it still works, and a replacement role is suggested. | WAI-ARIA 1.2 directory; WCAG 4.1.2 (not settled) |
| `ARIA_ROLE_AUTHOR_DISCOURAGED` | cantTell | An explicit role that WAI-ARIA reserves for user agents and says authors should not use, such as generic. It leans pass when the element is a plain container (div, span, b, i and the like) whose native role is already generic. | WAI-ARIA 1.2 generic (SHOULD); WCAG 4.1.2 (not settled) |
| `ARIA_ROLE_AUTHOR_PROHIBITED` | fail | An explicit role that WAI-ARIA says authors must not use; no current concrete role is listed, so this code is not given yet. | WAI-ARIA 1.2 role definitions (MUST); WCAG 4.1.2 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `deprecatedRole` | An explicit role that WAI-ARIA has deprecated, such as directory. | The role is still supported, so nothing is lost today; support may end in a later version. |
| moderate | `reservedRole` | An explicit role that WAI-ARIA reserves for browsers, such as generic, or says authors must not use. | It can replace the element's own role with one that tells a screen reader user nothing about what the element is, though its content stays reachable. |

### `aria-expanded-state-mismatch`

**aria-expanded should match whether the controlled content is shown**

manual · WCAG 4.1.2 (A) · confidence medium · default severity moderate

Flags an element whose aria-expanded value disagrees with whether the elements its aria-controls names are shown, for manual review.

**Applies to.**

Elements the page shows with `aria-expanded="true"` or `aria-expanded="false"` and an `aria-controls` that names at least one element in the same tree. Left out:

- a combobox, whose `aria-controls` names its popup, often kept in the page while it is collapsed;
- controlled elements that contain the element itself (a tree item naming its own group's parent).

**Expectation.**

`aria-expanded` tells assistive technology whether the content the element controls is shown. When it says the opposite of what the page shows, a screen reader user is told a panel is closed while it is open, or the other way round.

- `aria-expanded="false"`, and every element `aria-controls` names is shown: cantTell (`EXPANDED_FALSE_CONTROLLED_SHOWN`).
- `aria-expanded="true"`, and every element `aria-controls` names is hidden: cantTell (`EXPANDED_TRUE_CONTROLLED_HIDDEN`).
- Otherwise: pass.

An element counts as hidden when it is out of the accessibility tree: `display: none`, `visibility: hidden`, `hidden`, a closed `<details>`, `content-visibility: hidden`, `inert` or `aria-hidden="true"` on it or an ancestor, and, in a browser, a box of its own collapsed to no height or width with its overflow clipped (an accordion panel animated with `height: 0`). A panel collapsed some other way (a transform, an ancestor's height) counts as shown, and the content a control expands may stay in view while collapsed (a paragraph cut to two lines by `line-clamp`), which is why a finding is a question.

**What a finding reports.**

- `ariaExpanded`: `true` or `false`, as the attribute says.
- `controlledCount`: how many elements `aria-controls` names that were compared.
- `controlled`: each of them, `{ element }` (`#menu`), and for hidden content what hides it, `hiddenBy` (`display: none`, `hidden`, `aria-hidden="true"`...) with `hiddenByElement` when an ancestor carries it.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `EXPANDED_FALSE_CONTROLLED_SHOWN` | cantTell | An element says aria-expanded="false" while every element its aria-controls names is shown. It leans fail when the element is not visually hidden and each element it controls is shown in full: not clamped, cut by a max-height, moved by a transform, visually hidden or, in a browser, off screen to the side. | WAI-ARIA 1.2 aria-expanded; WCAG 4.1.2 (not settled) |
| `EXPANDED_TRUE_CONTROLLED_HIDDEN` | cantTell | An element says aria-expanded="true" while every element its aria-controls names is hidden. It leans fail when each element it controls is not displayed at all (display: none or the hidden attribute), which no animation is midway through. | WAI-ARIA 1.2 aria-expanded; WCAG 4.1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `stateMismatch` | aria-expanded says the opposite of whether the content it controls is shown. | A screen reader user is told the content is open when it is not, or closed when it is, and has to look for it, though it can still be reached. |

### `aria-hidden-body`

**The document &lt;body&gt; must not be aria-hidden**

automatic · WCAG 1.3.1, 4.1.2 (A) · confidence high · default severity critical

Checks that &lt;body&gt; does not have aria-hidden="true", which would remove the entire page from the accessibility tree.

**Applies to.** Always applicable to any HTML document with a &lt;body&gt; element, independent of contextSelector/root scoping, this is a whole- document concern, matching page-title-present's pattern of evaluating document.body directly rather than the scoped root.

**Expectation.** Neither &lt;body&gt; nor the &lt;html&gt; element has aria-hidden="true". On either, it asks for the whole page to be hidden (Chromium ignores it there; other browsers and assistive technologies may not). Hiding the document body removes the entire page's content and structure from the accessibility tree at once, both 1.3.1 (Info and Relationships: the page's structure becomes entirely non-determinable) and 4.1.2 (Name, Role, Value: nothing in the document exposes a role/name/value any longer) apply.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_HIDDEN_BODY` | fail | The &lt;body&gt; has aria-hidden="true", which removes the whole page from the accessibility tree. | WCAG 1.3.1; WCAG 4.1.2; WAI-ARIA 1.2 aria-hidden |
| `ARIA_HIDDEN_HTML` | fail | The &lt;html&gt; element has aria-hidden="true", which asks for the whole page to be removed from the accessibility tree. | WCAG 1.3.1; WCAG 4.1.2; WAI-ARIA 1.2 aria-hidden |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| critical | `pageHidden` | The &lt;body&gt; or &lt;html&gt; element has aria-hidden="true". | The whole page is hidden from assistive technology, so a screen reader user cannot perceive any of its content. |

### `aria-hidden-focus`

**ARIA hidden elements must not be focusable**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that aria-hidden="true" elements are not focusable and do not contain focusable descendants.

**Applies to.** Applies to elements that have aria-hidden="true", the value read in any case and with surrounding whitespace ignored (aria-hidden="TRUE" hides content in browsers too).

**Expectation.** No element with aria-hidden="true" may itself be focusable, and no focusable element may exist within an aria-hidden="true" subtree.

**What a finding reports.**

- `metrics.focusableTotal`: how many focusable elements the hidden element holds, counting itself if it is focusable.
- `metrics.focusableDescendants`: how many of those are inside it.
- `metrics.rootIsFocusable`: whether the hidden element itself can take focus.
- `offenders`: up to 5 of the focusable elements. Each item gives its `tag`, its `tabindex`, its `href` (a link), its `type` (an input) and its `visibilityHints`. `metrics.offendersCaptured` is how many are listed.
- `metrics.visibilityHints`: ways the focusable elements are made invisible while still taking focus: `opacityZero`, `offscreen`, `clipped`, `zeroSizeOverflowHidden`. Such an element is a focus stop a sighted keyboard user cannot see.
- `metrics.modalOpen`: whether a modal dialog was open elsewhere on the page, which turns the finding into one to review.
- `runtimeProbe`: `null` unless focusing the one focusable element moved focus straight out of the hidden element. Then it holds `redirected: true`, the tag and id of the element focus moved to (`redirectedToTag`, `redirectedToId`) and `focusTrace`, the elements focus passed through. A hidden focus sentinel that hands focus on like this is reported for review.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ariaHiddenSelfFocusable` | fail | An element with aria-hidden="true" can itself take keyboard focus, which screen readers then do not announce. | WCAG 4.1.2; ACT 6cfa84; WAI-ARIA 1.2 aria-hidden |
| `ariaHiddenContainsFocusable` | fail | An element with aria-hidden="true" contains elements that can take keyboard focus, which screen readers then do not announce. | WCAG 4.1.2; ACT 6cfa84; WAI-ARIA 1.2 aria-hidden |
| `ariaHiddenSelfAndDescendantsFocusable` | fail | An element with aria-hidden="true" can take keyboard focus and also contains other elements that can. | WCAG 4.1.2; ACT 6cfa84; WAI-ARIA 1.2 aria-hidden |
| `ariaHiddenFocusable_modalOpen_needsReview` | cantTell | Focusable content inside aria-hidden="true" while a modal dialog is open elsewhere; it is fine if the dialog keeps focus inside it. | WCAG 4.1.2 (not settled); ACT 6cfa84; WAI-ARIA 1.2 aria-modal |
| `ariaHiddenFocusable_runtimeRedirect_needsReview` | cantTell | The one focusable element inside aria-hidden="true" passed focus straight on to another element when focused, as a focus trap sentinel does. | WCAG 4.1.2 (not settled); ACT 6cfa84; WAI-ARIA 1.2 aria-hidden |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `focusableHidden` | An element that can take keyboard focus has aria-hidden="true", or is inside an element that has it. | Keyboard focus reaches it but screen readers announce nothing, so a screen reader user lands on something silent and has to work out what it is some other way. |

### `aria-owns-valid`

**aria-owns must give each element one owner, and never an ancestor of the owner**

automatic · WCAG 1.3.1 (A) · confidence high · default severity moderate

Checks that no element is named by more than one aria-owns, and that no aria-owns names the element itself or one of its ancestors.

**Applies to.** Elements the page shows with an `aria-owns` naming at least one element in the same tree.

**Expectation.**

WAI-ARIA: an element has only one owner, so its id is in no more than one `aria-owns`, and an element cannot own one that contains it.

- An element named by two or more `aria-owns`: fail (`ARIA_OWNS_DUPLICATE`), reported on the element owned. The browser gives it to one owner, by order, so the structure the other owners state is lost.
- An `aria-owns` naming the element itself or one of its ancestors, or one that closes a cycle (the element named, what it contains and what they own in turn come back, through aria-owns, to own the owner, directly or not, which makes the owner a descendant of it): cantTell (`ARIA_OWNS_ANCESTOR`), reported on the owner. The ownership is impossible (it would make a cycle) and is ignored, so the structure the document itself states still stands: the WAI-ARIA violation is certain, but a relationship the page shows is lost only if it differs from that structure, which a person settles.
- Otherwise: pass.

**What a finding reports.**

- `ownerCount`: for `ARIA_OWNS_DUPLICATE`, how many elements name the owned element in `aria-owns`.
- `ownedId`: the id named.
- `cycle`: for `ARIA_OWNS_ANCESTOR`, `true` when the ownership closes a cycle through aria-owns rather than naming a document ancestor.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_OWNS_DUPLICATE` | fail | An element named in the aria-owns of two or more elements, so the browser gives it to one owner and the structure the others state is lost. | WCAG 1.3.1; WAI-ARIA 1.2 aria-owns (MUST) |
| `ARIA_OWNS_ANCESTOR` | cantTell | An aria-owns that names the element itself or one of its ancestors, in the document or through a cycle of aria-owns, an ownership that is ignored, leaving the document's own structure. A WAI-ARIA violation; whether it also fails SC 1.3.1 depends on the relationship the page shows. | WAI-ARIA 1.2 aria-owns (MUST); WCAG 1.3.1 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `ownershipLost` | An element is named in two or more aria-owns, or an aria-owns names its own element or an ancestor of it. | The browser drops the stated ownership, so a screen reader user meets the element under another parent than the one meant, though its content stays reachable. |

### `aria-prohibited-attr`

**ARIA naming attributes must not be used on roles that prohibit them**

automatic · WCAG 4.1.2 (A) · confidence high · default severity moderate

Checks that aria-label/aria-labelledby are not present on WAI-ARIA roles whose specification explicitly prohibits ARIA naming (e.g. generic, emphasis, strong, paragraph).

**Applies to.** Applies to (a) elements whose explicit, valid role is one of the ARIA 1.2 roles with a documented "Prohibited ARIA States and Properties" list for naming attributes (pure text-semantics / non-naming structural roles: caption, code, deletion, emphasis, generic, insertion, mark, none, paragraph, presentation, strong, subscript, suggestion, superscript, time), plus a native element with no valid explicit role whose implicit role (HTML-AAM) is one of them: &lt;caption&gt; (caption), &lt;p&gt; (paragraph), &lt;code&gt; (code), &lt;strong&gt; (strong), &lt;em&gt; (emphasis), &lt;time&gt; (time), &lt;del&gt; and &lt;s&gt; (deletion), &lt;ins&gt; (insertion), &lt;sub&gt; (subscript), &lt;sup&gt; (superscript), &lt;mark&gt; (mark), and (b) elements with no role at all: native HTML tags verified to carry no implicit role other than generic (such as &lt;div&gt;, &lt;span&gt;, &lt;b&gt; and &lt;small&gt;), or any autonomous custom element (a hyphenated, author-defined tag per the Custom Elements spec), or an &lt;a&gt; without href, which HTML-AAM maps to generic. In both cases, only elements that also carry aria-label or aria-labelledby, and that are in the accessibility tree: aria-hidden content has no name to lose. A custom element whose ElementInternals give it a role (this.attachInternals().role) is judged by that role, its default role: one of the roles above puts it in (a), any other keeps it out of (b). Where that role can't be known (the internals are private, or the element is not defined yet), it stays in (b) and is asked about.

**Expectation.** Prohibited attributes must not be present on (a); for (b), the naming attribute is at best unreliable (nothing accessible-name-aware to hang it off) and at worst silently ignored by assistive technology. A roleless element whose own content already gives it a name is reported as CANTTELL, since the attribute may be a deliberate override; one with no other source for a name FAILs where something shows it is a control, and is CANTTELL otherwise, or where it is a custom element whose role can't be known: WCAG 4.1.2 asks a role of a control, and what else the element is for, such as an icon (WCAG 1.1.1), a person has to see. A click handler that does something, a tabindex of 0 or more, or a misspelled role of a control shows it is one. The same holds for (a): an element whose own text already names it loses nothing WCAG requires for certain when the prohibited label is ignored, so the WAI-ARIA violation is reported at CANTTELL (ACT kb1m8s maps it to WAI-ARIA, with SC 1.3.1 only as a secondary requirement); without such text it FAILs where something shows it is a control, and is CANTTELL otherwise. A role description on generic or on an element with no role refines no control, so it is a WAI-ARIA violation reported at CANTTELL whatever the content. Inside a control named from its content (a link, a button, a tab...), the label may be part of that control's name: it is CANTTELL where the control has no aria-label or aria-labelledby and its text lacks a word of the label, and not reported otherwise.

**What a finding reports.**

- `attr`: the naming attribute found, `aria-label` or `aria-labelledby`.
- `role`: the role that prohibits it; `null` on an element with no role.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_ATTR_PROHIBITED` | fail, cantTell | Aria-label or aria-labelledby on an element whose role cannot be named, such as paragraph, generic or presentation, or a role description on generic. It fails on a control with no other source for a name, and is asked about where its own text already names it, or for a role description. | WAI-ARIA 1.2 prohibited states and properties (MUST); ACT kb1m8s; WCAG 4.1.2 |
| `ARIA_ATTR_PROHIBITED_CONTROL_UNKNOWN` | cantTell | A naming attribute on an element whose role cannot be named, with no text of its own, where nothing shows whether it is a control. It leans fail when the element draws an image: what the label says of it may reach nobody who can't see it. | WCAG 4.1.2 (not settled); WCAG 1.1.1 (not settled); ACT kb1m8s; WAI-ARIA 1.2 prohibited states and properties |
| `ARIA_ATTR_PROHIBITED_ROLELESS` | fail, cantTell | A naming attribute on a control with no role and no other source for a name (fail), or a role description on an element with no role (cantTell: it refines no control). | WAI-ARIA 1.2 generic (MUST); HTML-AAM; ACT kb1m8s; WCAG 4.1.2 |
| `ARIA_ATTR_PROHIBITED_ROLELESS_NEEDS_REVIEW` | cantTell | A naming attribute on an element with no role whose own text gives it a name, so the attribute may be a deliberate override. It leans pass when the label's words already appear, in order, in the element's text, and fail when the label has words the text lacks. | WCAG 4.1.2 (not settled); ACT kb1m8s; WAI-ARIA 1.2 generic |
| `ARIA_ATTR_PROHIBITED_ROLELESS_CONTROL_UNKNOWN` | cantTell | A naming attribute on an element with no role and no text of its own, where nothing shows whether it is a control. It leans fail when the element draws an image: what the label says of it may reach nobody who can't see it. | WCAG 4.1.2 (not settled); WCAG 1.1.1 (not settled); ACT kb1m8s; WAI-ARIA 1.2 generic |
| `ARIA_ATTR_PROHIBITED_NO_HREF` | cantTell | A label on an &lt;a&gt; without href and with no text of its own, where nothing shows whether it is a control. | WCAG 4.1.2 (not settled); F59 (not settled); HTML-AAM |
| `ARIA_ATTR_PROHIBITED_IN_CONTROL` | cantTell | A label on an element that can't be named, inside a link, button or other control named from its content, with a word the control's text lacks. | WCAG 4.1.2 (not settled); ACT kb1m8s; WAI-ARIA 1.2 generic |
| `role_internals` | cantTell | A label on a custom element with no role attribute and no text of its own, which may get a role from its script: its ElementInternals can't be read, or it is not defined yet. | WCAG 4.1.2 (not settled); HTML ElementInternals (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `labelProhibited` | aria-label, aria-labelledby or aria-roledescription on an element whose role, or lack of one, does not allow it. | A screen reader user may not hear the label or role description the attribute gives, though the element's content is still read. |

### `aria-prohibited-children`

**Container roles must not own a child with a disallowed role**

automatic · WCAG 1.3.1 (A) · confidence medium · default severity moderate

Checks that every accessible-tree-owned child of a container role (list, listbox, menu, menubar, radiogroup, rowgroup, table, grid, treegrid, tablist, tree, row) has one of that role's allowed owned roles.

**Applies to.** Applies to elements with an explicit, valid role that is one of the container roles with a documented "required owned elements" entry (the same table aria-required-children uses).

**Expectation.** Every accessible-tree-owned descendant of the container (after pruning role="none"/"presentation" elements, and any "group"/ "rowgroup" wrapper the container's own required-owned set names, as transparent for owned-element matching per WAI-ARIA) has a role from that same required-owned set. Nothing else is a structurally valid direct child of a composite/container role, where "allowed" is the container's required-owned roles plus a small set of roles it may own without being required to (a separator between menu items, a submenu's role="menu" in a menu or menubar, a caption on a grid). The owned elements are the container's children in the accessibility tree: its children in the flat tree, looking through generic wrappers (no role, no name, not focusable), and the elements its aria-owns references. As in aria-required-children, unless the scan leaves shadow DOM out, an element's open shadow root stands in for its light children, and a &lt;slot&gt; for the elements assigned to it; a closed shadow root stays unseen. A roleless wrapper with a name (a title) is a node of its own; it is still descended into to reach the items a component library buries inside it, but once one is found there the rest of that wrapper's subtree is not judged against the container.

**What a finding reports.**

- `containerRole`: the container's role.
- `containerSelector`: a selector for the container.
- `allowedOwnedRoles`: the roles the container may own. Each item is a role name.
- `childRole` (a child with a role): the child's role, which is not one of them; for a link, a button or another control focusable by itself, the role its element has (`link`, `button`). `null` on a child with no role.
- `attr` (a child with no role, or one focusable by itself): what makes it a node of its own: the global aria-* attribute it carries, `tabindex`, or `nativeFocusable` when it can take focus without one (a link, a button).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_PROHIBITED_CHILD` | fail | A container role other than radiogroup owns a child whose role is not one the container may own, such as a button among list items. | WCAG 1.3.1; ACT bc4a75; WAI-ARIA 1.2 required owned elements |
| `ARIA_PROHIBITED_CHILD_ROLELESS` | fail | A container role other than radiogroup owns a child with no role that is still a node of its own, because it carries a global aria-* attribute or can take focus. | WCAG 1.3.1; ACT bc4a75; WAI-ARIA 1.2 required owned elements |
| `ARIA_PROHIBITED_CHILD_RADIOGROUP` | cantTell | A role="radiogroup" owns a child that is not a radio, with or without a role of its own. ACT bc4a75 reads WAI-ARIA 1.2's required owned elements as the only roles a container may own; WAI-ARIA 1.2 itself only requires one radio, and WAI-ARIA 1.3 gives radiogroup no allowed child roles and says it can contain other content. Whether the content breaks the group is a person's to check. | WAI-ARIA 1.3 radiogroup; ACT bc4a75; WCAG 1.3.1 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `childNotAllowed` | A container role owns a child that is not one of the roles it may own, with or without a role of its own. | A screen reader user may get a wrong count or lose the group's structure, though each item's content stays reachable. |

### `aria-required-attr`

**Roles with a required ARIA state/property must carry it**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that elements with an explicit role carry every unambiguous, context-independent required aria-* state/property for that role (e.g. role="checkbox" must have aria-checked).

**Applies to.** Applies to elements with an explicit, valid, non-abstract role that is also one of the small set of roles with a documented, context- independent required state/property (checkbox, combobox, heading, menuitemcheckbox, menuitemradio, meter, radio, scrollbar, separator, slider, switch) -- except when that explicit role is identical to the element's own native/implicit role (ACT 4e8ab6: e.g. &lt;input type="checkbox" role="checkbox"&gt;, which is exempt because the native control's own state exposure already covers it; no aria-checked is required. helpers.aria.getNativeRoleForElement resolves this). A native &lt;input type="checkbox"&gt; or &lt;input type="radio"&gt; with another checkable role (switch, menuitemcheckbox, menuitemradio, or checkbox on a radio and the reverse) is in scope, but its aria-checked counts as supplied: the browser exposes the input's own checked state (HTML-AAM), so it passes without the attribute.

**Expectation.**

Every required state/property for that role is present and non-empty. Graded by whether ARIA supplies a stand-in for the missing attribute:

- FAIL where it does not, so the state is simply not exposed (aria-checked on checkbox/radio/switch/menuitemcheckbox/menuitemradio, aria-valuenow on slider/scrollbar/meter and on a focusable separator).
- CANTTELL where ARIA defines an implicit value the role falls back to (aria-expanded on combobox, aria-level on heading), so the role still exposes a value and only the author knows whether it is the right one.

**What a finding reports.**

- `attr`: the required attribute that is missing or empty.
- `role`: the element's role.
- `implicitValue` (the CANTTELL case): the value ARIA falls back to, `false` for aria-expanded on a combobox, `2` for aria-level on a heading.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_ATTR_REQUIRED_MISSING` | fail | An element whose role requires a state or property it does not have, and for which ARIA gives no default, so the state is not exposed. | WCAG 4.1.2; ACT 4e8ab6; WAI-ARIA 1.2 required states and properties (MUST) |
| `ARIA_ATTR_REQUIRED_MISSING_IMPLICIT` | cantTell | An element whose role requires a state or property it does not have, where ARIA gives a default value, such as level 2 for a heading. It leans fail for a combobox without aria-expanded when the popup its aria-controls names is shown with content, so it is announced collapsed while open. | WAI-ARIA 1.2 required states and properties (exception: implicit value); ACT 4e8ab6; WCAG 4.1.2 (not settled) |
| `state_internals` | cantTell | The element is a custom element that may set the required state through ElementInternals, which no script can read, so whether it is set could not be told. It leans fail when the code of the element's class and the classes it extends never calls attachInternals, and pass when it calls it and names the state's property (such as ariaChecked). | WCAG 4.1.2 (not settled); HTML ElementInternals (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `stateMissing` | An element's role requires a state or property that the element does not have, or that could not be read. | A screen reader user is given no state, or a default that may be wrong, so cannot tell, for example, whether a checkbox is checked without considerable effort. |

### `aria-required-children`

**Container roles must own at least one required child role**

automatic · WCAG 1.3.1 (A) · confidence medium · default severity moderate

Checks that container roles with a documented "required owned elements" entry (list, listbox, menu, radiogroup, table, grid, tablist, tree, row, ...) contain at least one descendant or aria-owns-referenced element with an acceptable owned role.

**Applies to.** Applies to elements with an explicit, valid, non-abstract role that is also one of the container roles with a documented "required owned elements" entry (list, listbox, menu, menubar, radiogroup, rowgroup, table, grid, treegrid, tablist, tree, row). The container needs its explicit role, but an owned element may take its role from a custom element's ElementInternals (this.attachInternals().role), as an owned native element takes its tag's.

**Expectation.** At least one descendant, or one aria-owns-referenced element, has one of the acceptable owned roles for that container role. A descendant another element's aria-owns moves out, with what it holds, is no longer the container's (`helpers.ariaOwnersOf`). A container with none that owns text, directly or through generic wrappers (a &lt;span&gt; or &lt;div&gt; with no role), FAILS: the text sits where its required children belong, as in a list whose items have no role (ACT bc4a75, Failed Example 1). One that owns nothing is asked about (CANTTELL): it conveys nothing false -- an empty role="list" is announced as a list with no items, which is what it is, and a script may fill it. Whether the content a container does own is VALID is aria-prohibited-children's decision, and that rule still fails, so a genuinely misdescribed structure (a role="button" among list items, a tablist of plain buttons) is caught with the same strength as before. The native-HTML equivalents already work this way: nothing in this ruleset fails an empty &lt;ul&gt;, and list-children-valid judges only the children that exist.

**What a finding reports.**

- `role`: the container's role.
- `requiredOwnedRoles`: the roles it needs at least one child with. Each item is a role name.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_REQUIRED_CHILD_TEXT_ONLY` | fail | A container role owns text, directly or through generic wrappers, and none of the roles it requires, such as a list whose items have no role. | WAI-ARIA 1.2 required owned elements (MUST); ACT bc4a75; WCAG 1.3.1 |
| `ARIA_REQUIRED_CHILD_MISSING` | cantTell | A container role owns none of the roles it requires, and no text either, such as an empty list. It leans pass when the container holds no element at all, and fail when it holds content with a name, such as an image with alt text or a button, none of it with a required role. | WAI-ARIA 1.2 required owned elements (MUST); ACT bc4a75; WCAG 1.3.1 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `requiredChildMissing` | A container role owns none of the roles it requires, such as a list without list items. | A screen reader user may get no count or structure for the group. |

### `aria-required-parent`

**Roles requiring a specific context role must be in that context**

automatic · WCAG 1.3.1 (A) · confidence medium · default severity moderate

Checks that roles with a documented "required context role" entry (listitem, option, tab, treeitem, row, cell, ...) have an ancestor or aria-owns owner with an acceptable context role.

**Applies to.** Applies to elements with an explicit, valid, non-abstract role that is also one of the roles with a documented, non-empty "required context role" entry (listitem, option, menuitem, menuitemcheckbox, menuitemradio, tab, treeitem, row, cell, gridcell, columnheader, rowheader, rowgroup). The element needs its explicit role, but its context may take its role from a custom element's ElementInternals (this.attachInternals().role), as a native context takes its tag's.

**Expectation.** The element has an ancestor (DOM containment) or owner (via that ancestor/owner's aria-owns) whose effective role is one of the acceptable context roles for this element's role.

**What a finding reports.**

- `role`: the element's role.
- `requiredContextRoles`: the roles one of which it must sit inside, or be owned by. Each item is a role name.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_REQUIRED_PARENT_MISSING` | fail | An element whose role needs a context role, such as a list item outside a list, has no ancestor or owner with one. | WCAG 1.3.1; ACT ff89c9; WAI-ARIA 1.2 required context role (MUST) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `requiredParentMissing` | An element whose role needs a context role, such as a list item, has no ancestor or owner with one. | A screen reader user loses the group the element belongs to, such as a list and its count, though its content stays reachable. |

### `aria-role-name-present`

**ARIA roles that require an accessible name have one**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that the ARIA roles WAI-ARIA requires an accessible name for expose a non-empty one.

**Applies to.** Applies to elements whose role attribute resolves to one of grid, meter, progressbar, radiogroup or tree (its first token naming a known role, matched in any case: role="foo tree" and role="TREE" count, role="link tree" does not), and that are included in the accessibility tree. Membership is decided by WAI-ARIA's own "Accessible Name Required: True" characteristic, not by whether a role merely permits a name: tablist, toolbar, menu, menubar and scrollbar are name-from-author roles the spec does not require a name for, and are out of scope. meter and progressbar are also covered by meter-name-present and progressbar-name-present, which map to SC 1.1.1; this rule is what gives those two roles their 4.1.2 coverage. A custom element whose ElementInternals give it one of those roles (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it. A variant with the setting roles: 'all' also checks application, marquee, table, tabpanel and treegrid, the other name-from-author roles WAI-ARIA requires a name for: a standard for WAI-ARIA asks it, and a WCAG scan does not, as an unnamed table is common and usually no WCAG failure.

**Expectation.** The element has a non-empty aria-label, an aria-labelledby that resolves to non-empty text, or a non-empty title. Every role in the set is name-from-author-only, so descendant text is not accepted: a labelled child inside a composite widget would otherwise pass the container that has no name of its own. The name the HTML host element gives itself counts too, since the browser still computes it under the role: the first child &lt;legend&gt; of a &lt;fieldset&gt;, the first child &lt;caption&gt; of a &lt;table&gt;, and an associated &lt;label&gt; on a labelable element such as &lt;progress&gt; or &lt;meter&gt;. A missing name is reported at CANTTELL, not FAIL. The requirement is WAI-ARIA's ("Accessible Name Required: True"), and none of these roles is by itself a user interface component in WCAG's sense, "a single control for a distinct function": a grid, tree or radiogroup is a container of controls (its cells, items or radios, each named by its own rule), and a meter or progressbar is no control at all. So a missing name proves the WAI-ARIA violation, not a failure of SC 4.1.2. It can still be one, or a failure of another criterion, depending on the page: a visible question above a radiogroup that is not tied to it, a visible title for a grid that is not tied to it. A person settles that. A meter or progressbar with no text alternative fails SC 1.1.1 through meter-name-present and progressbar-name-present.

**What a finding reports.**

- `role`: the role that needs a name, one of `grid`, `meter`, `progressbar`, `radiogroup` and `tree`. A stable contract, unlike the rest of `data.details`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | cantTell | An element whose role requires an accessible name has none from aria-label, aria-labelledby, title or its host element. A WAI-ARIA violation; whether it also fails a WCAG criterion depends on what the page shows. | WAI-ARIA 1.2 accessible name required (MUST); accname 1.2; WCAG 4.1.2 (not settled) |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `choiceOrValueUnnamed` | A radio group, meter or progress bar has no accessible name, or its name could not be read. | Screen reader users hear the choices or the value but not the question or what is measured, and must work it out from what is around it. |
| moderate | `containerUnnamed` | A grid, tree or other container role WAI-ARIA requires a name for (table, treegrid, tabpanel, application or marquee) has no accessible name, or its name could not be read. | Screen reader users hear what kind of container it is but not what it holds; its items keep their own names, so its content usually tells them. |

**Settings a variant can change.** See [`RULE_SETTINGS.md`](./RULE_SETTINGS.md).

| Setting | Default | Takes | What it changes | Basis |
|---|---|---|---|---|
| `roles` | `"wcag"` | `"wcag"`, `"all"` | The roles checked: wcag, grid, meter, progressbar, radiogroup and tree; or all, those and every other name-from-author role WAI-ARIA 1.2 requires a name for that no other rule owns (application, marquee, table, tabpanel and treegrid). | WAI-ARIA 1.2, "Accessible Name Required: True" |

### `aria-roles-valid`

**role attribute must be a valid, non-abstract ARIA role**

automatic · WCAG 1.3.1, 4.1.2 (A) · confidence high · default severity serious

Checks that an explicit role="" attribute resolves to a real, non-abstract WAI-ARIA role.

**Applies to.** Applies to any element with a non-empty role="" attribute in the composed DOM.

**Expectation.**

At least one role token names a concrete, non-abstract ARIA role. Graded by what the element falls back to when none does:

- FAIL on a roleless host (div, span, custom element) that takes focus or has a click handler that does something, which is left exposed as generic: a control whose role is not programmatically determinable (SC 4.1.2, F59).
- CANTTELL on any other roleless host. The WAI-ARIA violation is certain, but whether losing the role the author meant fails a criterion depends on the page: `<div role="heding">` fails SC 1.3.1 only if it is shown as a heading. ACT 674b10 maps the rule to no WCAG requirement for conformance.
- CANTTELL where the element has a native role (a &lt;button&gt;, &lt;nav&gt;, &lt;a href&gt;), which the accessibility tree keeps using. ACT 674b10 lists 4.1.2 as a secondary requirement only, "satisfied through the implicit role," so the bad token is worth reporting but is not itself the criterion failing.

**What a finding reports.**

- `role`: the first token of the role attribute. No token in it is a known role, or the known ones are all abstract.
- `nativeRole` (the CANTTELL case): the element's native role, which assistive technology keeps using.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_ROLE_INVALID` | fail, cantTell | No token of the role attribute is a known ARIA role; it fails on an element left with no role that takes focus or acts on a click, and is asked about otherwise. Where it keeps its native role, it leans pass when the value is a near misspelling of the native role and fail when it is one of another role. | WAI-ARIA 1.2 role attribute; ACT 674b10; F59; WCAG 1.3.1; WCAG 4.1.2 |
| `ARIA_ROLE_ABSTRACT` | fail, cantTell | The role attribute names only abstract roles, which authors must not use; it fails on an element left with no role that takes focus or acts on a click, and is asked about otherwise. Where it keeps its native role, it leans pass when the native role is a kind of the abstract role named, and fail when it is not. | WAI-ARIA 1.2 abstract roles (MUST); ACT 674b10; F59; WCAG 1.3.1; WCAG 4.1.2 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `roleUnusable` | The role attribute names no known concrete role, only unknown or abstract ones. | The role meant is not exposed, so a screen reader user hears the element as something else or as nothing, and a control left with no role is hard to identify and use. |

### `aria-text`

**role="text" elements should have no focusable descendants**

automatic · no formal WCAG SC mapping · confidence high · default severity moderate

Checks that elements with role="text" contain no focusable descendant (link, button, form control, tabindex, iframe, or contenteditable).

**Applies to.** Elements whose role attribute has the token `text`, matched in any case, before any token naming a WAI-ARIA role, so `role="foo text"` and `role="TEXT"` count while `role="link text"` (a link) does not.

**Expectation.** `role="text"` names no WAI-ARIA role (neither WAI-ARIA 1.2 nor the 1.3 draft defines it; aria-roles-valid reports it), but some assistive technology has read it as asking to treat an element's whole subtree as a single unit of plain text (e.g. text visually split across multiple `<span>`s by styling). That only makes sense when the subtree contains no focusable content: a focusable descendant inside a "this is just text" region is unreachable or confusing for keyboard/AT users.

**What a finding reports.**

- `focusableElement`, `focusableSelector`: the first focusable element inside, as the message names it (`<a> "details"`) and a selector.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ROLE_TEXT_HAS_FOCUSABLE_DESCENDANT` | fail | An element with role="text" contains content that can take keyboard focus. | WAI-ARIA Authoring Practices (best practice) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `focusableInside` | Content inside a role="text" element can take keyboard focus. | A screen reader that honours role="text" may read the control inside as plain text, so its user may not know it is a control, though it can still be reached. |

### `aria-valid-attr`

**aria-* attributes must be real, defined ARIA attributes**

automatic · WCAG 4.1.2 (A) · confidence high · default severity moderate

Checks that every aria-* attribute name present in the DOM is a real attribute defined by the WAI-ARIA specification.

**Applies to.** Applies to any element in the composed DOM that carries at least one attribute whose name starts with "aria-".

**Expectation.** Each aria-* attribute name is a real attribute defined by the WAI-ARIA specification (catches typos / made-up attribute names, which are silently ignored by assistive technology and therefore a real, deterministic defect). Reported at CANTTELL rather than FAIL: an aria-* attribute the spec does not define is inert, so nothing about the element's exposed name, role or value changes because it is there. Where the author meant a real attribute and the element ends up without a name, that absence is the naming rules' decision, not this one's. ACT 5f99a7 maps 1.3.1/4.1.2 as secondary requirements, "less strict" than the rule itself.

**What a finding reports.**

- `attr`: the aria-* attribute name that WAI-ARIA does not define.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_ATTR_INVALID` | cantTell | An aria-* attribute name that WAI-ARIA does not define, such as a typo, which assistive technology ignores. It leans fail when it misspells aria-label or aria-labelledby on an element whose role needs a name and that has none; pass when the correctly spelled attribute is there too, or when the name is near no ARIA attribute (a data hook such as aria-qa). | WAI-ARIA 1.2 states and properties; ACT 5f99a7; WCAG 4.1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `attrUnknown` | An aria-* attribute name that WAI-ARIA does not define, such as a misspelling. | Assistive technology ignores it, so a screen reader user misses the property it was meant to give, though the element and its content are still exposed. |

### `aria-valid-attr-value`

**aria-* attribute values must match their declared type**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that every recognized aria-* attribute has a value conforming to its WAI-ARIA-declared value type (boolean, tristate, token, integer, number, or ID reference).

**Applies to.** Applies to any element carrying at least one recognized aria-* attribute (unrecognized attribute names are aria-valid-attr's concern, not evaluated here).

**Expectation.**

Each attribute's value conforms to its WAI-ARIA-declared value type: boolean ("true"/"false"), tristate ("true"/"false"/"mixed"), a token from a fixed enumerated set, an integer (within the range WAI-ARIA sets for it), a real number, or an ID reference (list) that resolves to an existing element in the document. Boolean, tristate and token values are read in any case, as Chromium reads them (aria-checked="TRUE" is checked). Per ACT 6a7281's own applicability ("any state or property that is NOT empty"), an explicitly empty value, including a bare boolean-style attribute with no "=value" at all, e.g. `aria-checked` alone, is out of scope for every value type, not a violation: a common, deliberate pattern in templated markup (e.g. React conditionally rendering `aria-describedby={hasError ? errorId : ''}`). A value of the wrong type is a WAI-ARIA violation, which ACT 6a7281 says is "not required for conformance to WCAG 2.1 at any level". It is a FAIL only where it leaves a control's user-settable state or value, or the focused item, unstated, which SC 4.1.2 requires to be programmatically determinable: one of aria-checked, aria-pressed, aria-selected, aria-expanded or aria-valuenow on an element with a widget role, or any invalid aria-activedescendant. Anywhere else it is CANTTELL. Some attributes also constrain each other, checked once each is valid on its own:

- On an element whose role is slider, scrollbar, progressbar, meter, separator or spinbutton: `aria-valuemin` greater than `aria-valuemax` fails (`ARIA_VALUE_RANGE_INVERTED`), and so does an `aria-valuenow` outside the range (`ARIA_VALUENOW_OUT_OF_RANGE`), since the browser then gives assistive technology the nearest end of the range instead (Chromium announces 10 for 50 of 0 to 10). The range is the stated one; else a native element's own (a `<progress>`, `<meter>`, range or number input, by its `min` and `max`), as HTML-AAM maps it; else ARIA's defaults of 0 and 100, except on a spinbutton, which has none. With `aria-valuetext`, which is announced in place of the number, the value is not compared.
- `aria-posinset` greater than `aria-setsize` fails (`ARIA_POSINSET_EXCEEDS_SETSIZE`); a set size of -1 (unknown) is left alone.
- `aria-haspopup` whose popup, an element `aria-controls` names (or one inside it), has another role: cantTell (`ARIA_HASPOPUP_ROLE_MISMATCH`), as a script may show another popup. `true` means `menu`. Compared only when a named element has a role.
- `aria-activedescendant` naming an element that is neither inside the element nor inside one it names in `aria-owns` or `aria-controls`: cantTell (`ARIA_ACTIVEDESCENDANT_OUTSIDE`). A combobox is left out, as its options are in the popup it controls.

**What a finding reports.**

- `attr`: the attribute whose value is not valid.
- `value`: its value as written.
- `valueReason`: what is wrong with it. On an ARIA_ATTR_VALUE_INVALID finding (either tier): `expected-true-false`, `expected-true-false-undefined`, `expected-true-false-mixed`, `expected-integer`, `expected-number` or `invalid-token` when it is not of the attribute's type, `integer-out-of-range` when it is below the lowest value ARIA allows, `expected-single-idref` when an attribute taking one id holds several, `idref-not-found` when aria-activedescendant's id matches no element. On a CANTTELL: `idref-list-none-found` when none of the ids in a list matches an element, `idref-controls-not-found` for the same on aria-controls.
- For the constraints between attributes, the values compared: `role`, `valuenow`, `valuemin`, `valuemax` (the range used, defaults included); `posinset`, `setsize`; `haspopup`, `expectedRole`, `popupRole`; `activedescendant`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ARIA_ATTR_VALUE_INVALID` | fail, cantTell | An aria-* attribute whose value is not of the type WAI-ARIA defines for it, is below its lowest allowed value, or, for aria-activedescendant, names no element. It fails where the value leaves a control's state, value or focus unstated: one of aria-checked, aria-pressed, aria-selected, aria-expanded or aria-valuenow on an element with a widget role (explicit or native), or any invalid aria-activedescendant. A native control whose own state browsers expose whatever the attribute says (aria-checked on a checkbox or radio input, aria-selected on an &lt;option&gt;, aria-expanded on a &lt;summary&gt;, with no role attribute) is asked about instead: the state is still stated. Anywhere else (aria-level="abc", aria-live="loud", aria-checked on an element with no widget role) it is asked about: a WAI-ARIA violation whose WCAG effect depends on what the attribute was meant to convey. | WAI-ARIA 1.2 state and property value types; ACT 6a7281; WCAG 4.1.2 |
| `ARIA_ATTR_VALUE_TARGET_ABSENT` | cantTell | An id reference list, such as aria-describedby or aria-controls, none of whose ids matches an element; a script may add it later. It leans fail when an element with the id exists in another document tree (across a shadow root), or one with an id differing only in case or one character, digits aside, exists in the same tree. | WCAG 4.1.2 (not settled); ACT 6a7281; WAI-ARIA 1.2 ID reference list |
| `ARIA_VALUE_RANGE_INVERTED` | fail | A range widget whose aria-valuemin is greater than its aria-valuemax. | WCAG 4.1.2; WAI-ARIA 1.2 aria-valuemin; WAI-ARIA 1.2 aria-valuemax |
| `ARIA_VALUENOW_OUT_OF_RANGE` | fail | A range widget whose aria-valuenow is outside its range, so assistive technology is given the nearest end of the range instead. | WCAG 4.1.2; WAI-ARIA 1.2 aria-valuenow; HTML-AAM |
| `ARIA_POSINSET_EXCEEDS_SETSIZE` | fail | An element whose aria-posinset is greater than its aria-setsize. | WCAG 4.1.2; WAI-ARIA 1.2 aria-posinset (MUST) |
| `ARIA_HASPOPUP_ROLE_MISMATCH` | cantTell | The element aria-controls names has another role than the popup aria-haspopup announces; a script may show another popup. It leans fail when aria-controls names that one element and it is shown, or aria-expanded is true: the popup that is open has another role. | WAI-ARIA 1.2 aria-haspopup (MUST); WCAG 4.1.2 (not settled) |
| `ARIA_ACTIVEDESCENDANT_OUTSIDE` | cantTell | Aria-activedescendant names an element that is neither inside the element nor inside one it owns or controls. | WAI-ARIA 1.2 aria-activedescendant; WCAG 4.1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `valueInvalid` | An aria-* attribute whose value is not valid, is out of range, refers to no element, or names a popup or active element that does not match. | Assistive technology gets no value or a wrong one, so a screen reader user may not learn a control's state, value or related content without considerable effort. |
| moderate | `positionWrong` | An item's aria-posinset is greater than its aria-setsize. | A screen reader user may be told the wrong position or number of items, though the items themselves can still be read. |

### `autocomplete-valid`

**autocomplete attribute must be a valid autofill value**

automatic · WCAG 1.3.5 (AA) · confidence high · default severity moderate

Checks that a non-empty autocomplete attribute is "on"/"off" or a well-formed autofill detail token list.

**Applies to.** Applies to form controls (input, select, textarea) with a non-empty autocomplete attribute. Disabled controls (the disabled attribute, including a control disabled by a disabled fieldset ancestor, or aria-disabled="true") and input types with a fixed value are exempt, as in ACT 73f2c2. So, as there, is a field that is neither visible nor in the accessibility tree, such as a honeypot field a form hides from people to catch bots: out of the accessibility tree (aria-hidden, and not in the tab order) and not visible (not rendered; transparent, clipped away or screen-reader-only, itself or by an ancestor; or positioned far off the page).

**Expectation.** The value is "on"/"off" alone, or a well-formed autofill detail token list: an optional "section-*" token, then an optional "shipping"/"billing" token, then an optional contact-modality token (home/work/mobile/fax/pager), then exactly one recognized field-name token (name, email, street-address, cc-number, tel, ...), optionally followed by "webauthn". A malformed value means the field is not reliably identified for assistive technology that relies on autocomplete to describe the expected input purpose.

**What a finding reports.**

- `value`: the autocomplete value as written, trimmed.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `AUTOCOMPLETE_VALUE_INVALID` | fail | The autocomplete value is neither "on"/"off" nor a well-formed list of autofill tokens, so the field's input purpose is not identified. | WCAG 1.3.5; HTML autocomplete (MUST); H98; F107; ACT 73f2c2 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `purposeUnknown` | A field's autocomplete value is not on, off or a valid list of autofill tokens. | The browser can't fill the field in or tell what it asks for, so a person who relies on autofill must type it all, which takes more effort but stays possible. |

### `avoid-inline-spacing`

**Inline style must not keep users from increasing text spacing**

automatic · WCAG 1.4.12 (AA) · confidence high · default severity moderate

Checks that where inline style forces line-height, letter-spacing or word-spacing with !important, the value already reaches the spacing users must be able to apply (line-height 1.5, letter-spacing 0.12em, word-spacing 0.16em), so the user has nothing left to override.

**Applies to.** Applies to a rendered element with visible text of its own whose style attribute declares line-height, letter-spacing or word-spacing as `!important` with a real value. A CSS-wide keyword (inherit, initial, unset, revert) specifies no spacing of its own and is out of scope.

**Expectation.** Each such declaration already meets WCAG 1.4.12's own metric for that property, as a multiple of the font size: line-height at least 1.5, letter-spacing at least 0.12, word-spacing at least 0.16. A forced value that already satisfies the criterion leaves the user nothing to override.

**What a finding reports.**

- `properties`: the spacing properties the finding is about. Each item is `line-height`, `letter-spacing` or `word-spacing`. On a FAIL, or on text that may never wrap, they are the ones forced below the metric; on `INLINE_SPACING_NOT_RESOLVABLE`, the ones whose value could not be worked out.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `INLINE_SPACING_IMPORTANT` | fail | The element's style attribute forces line-height, letter-spacing or word-spacing with !important below the spacing users must be able to apply, on text that wraps. | WCAG 1.4.12; ACT 78fd32; ACT 24afc2; ACT 9e45ec; CSS Cascade important declarations |
| `INLINE_SPACING_NO_SOFT_WRAP` | cantTell | Spacing forced below the metric on text that does not appear able to wrap, which the criterion may not cover. It leans pass: the ACT rules apply only to text that can wrap. | WCAG 1.4.12 (not settled); ACT 78fd32; ACT 24afc2; ACT 9e45ec |
| `INLINE_SPACING_SHORT_TEXT` | cantTell | Spacing forced below the metric on text short enough to fit on one line, which may never wrap. It leans fail when the text is drawn on more than one line, and pass when it is drawn on one and estimated at under half of 320 pixels; without layout, no lean. | WCAG 1.4.12 (not settled); ACT 78fd32; ACT 24afc2; ACT 9e45ec |
| `INLINE_SPACING_NOT_RESOLVABLE` | cantTell | Spacing set with !important whose value could not be worked out, so whether it meets the metric is unknown. | WCAG 1.4.12 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `spacingBlocked` | An inline style forces a line, letter or word spacing below the values a reader must be able to set, with !important. | People who widen text spacing to read, as many with dyslexia do, can't widen it for this text with tools that restyle the page, though it stays readable as it is. |

### `binary-control-name-present`

**Binary controls have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that checkbox, radio, and switch controls expose a non-empty accessible name.

**Applies to.** Applies to elements whose role attribute resolves to checkbox, radio or switch (the first token naming a known role, matched case-insensitively, so role="foo switch" and role="SWITCH" count) that are included in the accessibility tree. A native &lt;input type="checkbox"&gt;/&lt;input type="radio"&gt; is in scope only when it carries one of those roles explicitly; without a role attribute it belongs to form-control-programmatic-label-present. A custom element whose ElementInternals give it one of those roles (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The control has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, or from title. A native checkbox or radio additionally accepts an associated &lt;label&gt;, the labels API, a wrapping &lt;label&gt;, or label[for], with at most four labels read for determinism, and any other element accepts its own subtree text, those roles being name-from-content.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | The checkbox, radio or switch has no accessible name from aria-label, aria-labelledby, title, a label or its content. | WCAG 4.1.2; F68; accname 1.2; ACT e086e5 |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `nameMissing` | The checkbox, radio button or switch has no accessible name, or its name could not be read. | Screen reader users can't tell what choice it sets without working it out from what is around it, and speech input users can't call it by name. |

### `button-name-present`

**Buttons have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity critical

Checks that buttons expose a non-empty accessible name.

**Applies to.** Applies to &lt;button&gt;, &lt;input type="button"&gt;, &lt;input type="submit"&gt;, &lt;input type="reset"&gt; and elements whose role attribute resolves to button (its first known, non-abstract token, in any case, so role="foo button" counts and role="link button" does not), where the element is included in the accessibility tree. role="presentation"/"none" takes an element out of scope unless a global ARIA attribute or focusability restores its role, per presentational roles conflict resolution. A native button whose role attribute names another role whose name a rule of its own checks (link, tab, checkbox, radio, switch, menuitem, menuitemcheckbox, menuitemradio, option, combobox, listbox, searchbox, textbox, slider, spinbutton, treeitem, meter, progressbar, grid, radiogroup, tree, dialog, alertdialog, tooltip, form, region, heading, img, graphics-document, graphics-symbol) is left to that rule, as ACT 97a4e1 applies to role button only. One given a role no rule names (gridcell, separator...) stays here, and its message names that role. A custom element whose ElementInternals give it the button role (this.attachInternals().role), with no role attribute naming another, counts as a native element with that role does.

**Expectation.** The element has a non-empty accessible name. A programmatic name is taken first (aria-labelledby, aria-label, an associated &lt;label&gt;, title). Failing that, an &lt;input&gt; button falls back to its value attribute, and type="submit"/type="reset" fall back to the user agent's own "Submit"/"Reset" default, which is why those two are never nameless. Failing both, a button whose role is name-from-content falls back to its subtree text, counting each descendant's own name (an &lt;img alt&gt;, aria-label, an &lt;svg&gt;'s &lt;title&gt; child, or title) rather than only text nodes.

**What a finding reports.**

- `refs.accessibleName`: what the lookup of a programmatic name (aria-labelledby, aria-label, &lt;label&gt;, title) found. Its `mechanism` is the source it stopped at, `none` when there was none, and its `flags` say why a naming attribute that is there gave no name, for example `aria-label-empty` or `aria-labelledby-empty-or-unresolvable`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | The button has no accessible name from its naming attributes, a label, title, an input's value or its content. | WCAG 4.1.2; F68; accname 1.2; HTML-AAM 4.1.1; ACT 97a4e1 |
| `name_closedContent` | cantTell | The button may take its name from content inside a closed shadow root, which no script can read, so whether it has a name could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |
| `name_contentTooDeep` | cantTell | The button's content is nested too deeply for its name to be worked out, so whether it has a name could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| critical | `nameMissing` | The button has no accessible name, or its name could not be read. | The button has no name, so a screen reader user can't tell what it does before pressing it, and speech input users can't call it by name. |

### `bypass-blocks-present`

**Page must provide a way to bypass repeated blocks**

manual · WCAG 2.4.1 (A) · confidence medium · default severity moderate

Checks that the page has at least one recognized mechanism to bypass blocks of repeated content: a main landmark, a working skip link, or a heading.

**Applies to.** Applicable to any HTML document with a &lt;body&gt; element that is a page of its own (a document shown in a frame is not: the page's blocks and the way past them are the top document's): "bypass blocks" is a whole-page concern, matching aria-hidden-body / page-title-present's pattern of evaluating the document directly rather than a scoped root. Not while a modal dialog is open: the rest of the page is inert then, so the scan sees the dialog, not the page, and the result says so with `data.reason: 'modalDialogOpen'`. A custom element whose ElementInternals give it the main or heading role (this.attachInternals().role) counts as a &lt;main&gt; or a heading does.

**Expectation.** At least one of the following recognized WCAG 2.4.1 techniques is present: (a) a main landmark (&lt;main&gt;, or an element whose role attribute resolves to main: the first real role token, in any case), ARIA11: a screen reader user can jump straight to it, bypassing everything before it (nav, header, repeated blocks) in one step; (b) a working skip link, technique G1: an &lt;a href="#id"&gt; (or legacy &lt;a name="id"&gt;) whose name reads as a skip link in one of the shipped languages (helpers.hasSkipLinkWording, as skip-link uses), that stays on the page once its href is resolved against the document's base URL (under &lt;base href&gt;, "#main" can lead to another page; a full URL of the page with a fragment stays), and whose target resolves to a real element in the link's own tree (light DOM or the same shadow root), outside any navigation or complementary landmark (&lt;nav&gt;, &lt;aside&gt;, or the role): a link to the menu or a sidebar skips to no main content. Not required to be positioned before a &lt;nav&gt; or be keyboard-focus-order-first; (c) at least one heading (&lt;h1&gt;-&lt;h6&gt;, or a role resolving to heading) that is both included in the accessibility tree AND visible (not off-screen, clipped, opacity:0, zero-size-overflow-hidden, or drawn wholly above the top of the page or left of its start, where no scrolling reaches), and outside any navigation or complementary landmark, technique H69: heading navigation is itself a standards-recognized bypass mechanism (e.g. a screen reader's "jump by heading" command), but ACT 047fe0's own Expectation requires visibility too, since a screen-reader-only heading leaves sighted keyboard users with no equivalent way to locate the start of non-repeated content. H69 puts headings at the start of each section of content: one inside the navigation heads the repeated block, and jumping to it skips nothing (ACT 047fe0, Failed Example 4).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `BYPASS_MECHANISM_ABSENT` | cantTell | No main landmark, working skip link or visible heading was found, so a person checks whether the page needs a way to bypass repeated content and offers one. It leans fail when a navigation block with links comes before the page's own text and no same-page link leads past it, and pass when nothing focusable comes before that text and the page has no header, navigation, sidebar or footer. | WCAG 2.4.1 (not settled); G1; ARIA11; H69; ACT cf77f2 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `noBypass` | The page repeats blocks of content before its main content and offers no way to skip them. | Keyboard and screen reader users must move through the repeated content on every page to reach the main content: usable, but with extra effort. |

### `canvas-text-alternative-present`

**&lt;canvas&gt; must provide a text alternative**

automatic · WCAG 1.1.1 (A) · confidence high · default severity serious

Checks that &lt;canvas&gt; elements provide a text alternative via fallback content or an accessible name.

**Applies to.** Applies to &lt;canvas&gt; elements included in the accessibility tree. Hidden elements are excluded whether or not they are focusable.

**Expectation.**

Each applicable &lt;canvas&gt; provides a text alternative via fallback content or an accessible name, with two exceptions:

- role="img" (the first token of the role attribute that names a known role, matched case-insensitively) makes the canvas's children presentational and its name comes from the author only, so fallback content does not count: aria-labelledby, aria-label or title must name it.
- role="none"/"presentation" (resolved the same way) marks the canvas decorative, and it passes. The role is ignored (presentational role conflict) when the canvas is focusable or carries aria-label/aria-labelledby, and the canvas is then judged like any other.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_MISSING` | fail | A &lt;canvas&gt; has no fallback content with text and no name from aria-label, aria-labelledby or title. | WCAG 1.1.1; HTML canvas (MUST); accname 1.2 |
| `ROLE_IMG_NAME_MISSING` | fail | A &lt;canvas&gt; with role="img" has no name from aria-label, aria-labelledby or title; its fallback content does not count, since the img role makes it presentational. | WCAG 1.1.1; WAI-ARIA 1.2 img role (MUST); accname 1.2 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `noTextAlternative` | A &lt;canvas&gt; has no name from aria-label, aria-labelledby or title, and no fallback content with text, or has role="img", which makes that content not count. | A screen reader user gets no text for what the canvas draws, so its content is lost to them unless nearby text says the same. |

### `canvas-text-alternative-quality`

**&lt;canvas&gt; text alternative must be appropriate (manual review)**

manual · WCAG 1.1.1 (A) · confidence medium · default severity serious

Flags &lt;canvas&gt; elements with a detected text alternative for human review of equivalence and appropriateness.

**Applies to.** Applies to &lt;canvas&gt; elements that already carry a text alternative: fallback content inside the element, an ARIA name, or a title. A &lt;canvas&gt; with none of those has no alternative whose quality could be judged; that's canvas-text-alternative-present's failure. The element must be included in the accessibility tree, and role="presentation"/"none" takes it out of scope unless it is focusable, which restores its role.

**Expectation.** Human review is required to confirm that the provided text alternative is accurate and appropriate.

**What a finding reports.**

- `reasonCode`: `TEXT_ALTERNATIVE_REVIEW`.
- `value`: the text alternative to review. When the fallback content has no text of its own but holds an image with alt text or an element with an aria-label, this is the placeholder `fallback-content`.
- `mechanism`: where the text alternative comes from: `canvas-fallback` (content inside the &lt;canvas&gt;), `aria-labelledby`, `aria-label` or `title`.
- `flags`: notes on how the text alternative was found, such as `title-used` when only the title attribute provides it.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_REVIEW` | cantTell | A &lt;canvas&gt; has a text alternative, and a person checks that it conveys what the canvas shows. It leans fail when the text that names it is only a note that the browser does not support canvas (English wording), or is a file name or a placeholder word. | WCAG 1.1.1 (not settled); ACT qt1vmo |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `notEquivalent` | The canvas's text alternative does not convey what it shows or does. | A screen reader user does not get what the canvas conveys, unless nearby text says the same. |

### `click-handler-keyboard-operable`

**Click handlers on elements that are not native controls must work by keyboard**

automatic · WCAG 2.1.1, 2.1.3 (A, AAA) · confidence medium · default severity critical

Checks that an element that is not a native control and has a click handler (an inline onclick, or a click listener the listener hook saw) can take keyboard focus and that a key handler on it, an ancestor or a descendant receives its keys, so a keyboard user can run what a click runs.

**Applies to.**

Elements the page renders with a non-empty inline `onclick` attribute, or, where the page runs the listener hook (`listenerHookScript`), with a click listener added from script (`addEventListener('click', …)` or the `onclick` property) on the element itself, except:

- `<html>` and `<body>`, where a click handler serves the whole page;
- a handler made only of statements that do nothing (`return false`, `void(0)`, `void 0`, `event.preventDefault()`): it offers no function;
- an element with `aria-disabled="true"`, on itself or an ancestor: a disabled control offers no function to operate;
- native controls, whose own keyboard behaviour reaches the user: a link or area with `href`, `button`, `input` other than hidden, `select`, `textarea`, `option`, `summary`, `label` (it activates its control, which takes focus itself), `iframe`, `embed`, `audio` or `video` with `controls`, and an editing host (`contenteditable`);
- an element containing, in the flat tree (its shadow root and slotted content included), a control whose keyboard activation fires `click` (a link or area with `href`, `button`, `summary`, or an input of type button, submit, reset, image, checkbox or radio) that is in the tab order: the control's click bubbles to the handler, so this is event delegation and the keyboard already runs it;
- an element that cannot take focus, has no descendant that can, has no widget role, no `cursor: pointer` and is not drawn as a control (see below): nothing tells the user it is clickable, and such a handler often only tracks clicks or stops their propagation.

**Expectation.**

A keyboard user can run what the click runs. Chromium fires `click` on Enter or Space for native controls only: a `<span role="button" tabindex="0" onclick>` gets focus but does nothing on either key.

- The element, or one of its flat-tree descendants, is in the tab order, and an inline key handler (`onkeydown`, `onkeyup`, `onkeypress`) is on it, an ancestor or a descendant, so key events from the focused element can reach one: pass.
- The element or a descendant is in the tab order, but no inline key handler is there: cantTell (`CLICK_HANDLER_NO_KEY_HANDLER`), check that Enter and Space do what a click does.
- The element or a descendant can take focus, but only with `tabindex="-1"`, and no ancestor has a key handler: cantTell (`CLICK_HANDLER_NOT_IN_TAB_ORDER`). Tab never reaches it; a script may move focus there, as a roving tabindex does.
- With the listener hook, a key listener added from script on the element or a descendant counts as an inline key handler does. One only on an ancestor, a shadow root the element is in, the document or the window may handle the element's keys or only others': cantTell (`CLICK_HANDLER_KEY_LISTENER_ABOVE`).
- The element is in the tab order, its role is button, link, checkbox, switch, tab, menuitem, menuitemcheckbox or menuitemradio, and a hook installed before the page's scripts saw no key listener on it, a descendant, an ancestor, a shadow root it is in, the document or the window, nor is an inline key handler there: fail (`CLICK_HANDLER_NO_KEY_LISTENER`). No key event reaches a handler, so Enter and Space do nothing. Unless a focus or focusin listener is on it, an ancestor, a shadow root it is in, the document or the window: it may add the key listener once the element has focus, or, for a tab, show its panel on focus, so cantTell (`CLICK_HANDLER_FOCUS_LISTENER`).
- Neither it nor a descendant can take focus, and its role is button, link, checkbox or switch: fail (`CLICK_HANDLER_CONTROL_NOT_FOCUSABLE`). The element says it is a control, and Tab never reaches it, as in WCAG failure F42 for scripted links. Unless an ancestor carries `aria-activedescendant` or an inline key handler, or is a focusable composite widget (grid, treegrid, listbox, menu, menubar, tree, tablist, toolbar, radiogroup, combobox), which may operate it without moving focus to it: then cantTell.
- Neither it nor a descendant can take focus, with another widget role, `cursor: pointer`, or drawn as a control without either: short visible text (40 characters and six words at most, no block content; text hidden or visually hidden, as a screen-reader-only span is, left out) with padding, in a box set apart by a border, a box-shadow, a background color or a gradient of its own, as "Add to cart" on a colored `<div onclick>`, or a close or menu symbol alone (✕, ×, ☰): cantTell (`CLICK_HANDLER_NOT_FOCUSABLE`). One drawn so inside a native control in the tab order (a styled `<span>` in a `<button>`) is part of that control's look, and is left out. An option of a combobox's list or a cell of a grid is often operated from the element that keeps focus, and the action may be offered by another control of the page.

**What a finding reports.**

- `role`: the element's ARIA role, or `''` for none.
- `focusable`: whether the element itself can take focus.
- `styledAsControl` (`CLICK_HANDLER_NOT_FOCUSABLE`): `true` when the element is asked about only because it is drawn as a control.
- `controlCue` (with `styledAsControl`): what draws it so: `border`, `shadow`, `glyph` (a close or menu symbol) or `background` (a color or a gradient).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `CLICK_HANDLER_NO_KEY_LISTENER` | fail | A button, link, checkbox, switch, tab or menu item with a click handler is in the tab order, but no key handler, key listener or focus listener is anywhere its key events go, so Enter and Space do nothing. | WCAG 2.1.1; WCAG 2.1.3 |
| `CLICK_HANDLER_CONTROL_NOT_FOCUSABLE` | fail | A button, link, checkbox or switch with a click handler cannot take focus, nor can anything inside it, and nothing above it operates it. | WCAG 2.1.1; WCAG 2.1.3; F42 |
| `CLICK_HANDLER_NO_KEY_HANDLER` | cantTell | An element with a click handler is in the tab order, but no key handler is seen; whether Enter and Space do what a click does is for a person to check. It leans fail when a hook installed before the page's scripts saw no key or focus listener on the element, anything around it, the document or the window, and nothing inside it takes focus. | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled) |
| `CLICK_HANDLER_NOT_IN_TAB_ORDER` | cantTell | An element with a click handler takes focus only from script (tabindex="-1"), so Tab never reaches it. It leans fail when, as above, an early hook saw no key or focus listener anywhere its key events go; it leans pass when another item of the same role in the composite widget around it is in the tab order (a roving tabindex) and the hook did not show that no key listener exists. | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled) |
| `CLICK_HANDLER_KEY_LISTENER_ABOVE` | cantTell | An element with a click handler is in the tab order, and the only key listener is above it, which may or may not handle its keys. It leans pass when the nearest ancestor with a key listener is a composite widget the element is an item of (a tab in its tablist). | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled) |
| `CLICK_HANDLER_FOCUS_LISTENER` | cantTell | A control (button, link, checkbox, switch, tab or menu item) with a click handler is in the tab order with no key listener, but a focus listener may add one once it has focus, or, for a tab, show its panel on focus. It leans fail when the only focus listeners are on the document or the window, none on the element, an ancestor or a shadow root it is in. | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled) |
| `CLICK_HANDLER_NOT_FOCUSABLE` | cantTell | An element with a click handler that cannot take focus, with a widget role, a pointer cursor or a control's look (a short label in a padded box with a border, a shadow or a background of its own, or a close or menu symbol); whether the action is offered by keyboard elsewhere is for a person to check. It leans pass when an ancestor keeps focus for it (aria-activedescendant, or a focusable composite widget), and fail when it has no widget role, shows a pointer cursor or is drawn as a control by a border, a shadow or a symbol, and nothing above it takes focus or handles keys. One set apart only by a background (a colored badge or tag in a sentence) gets no lean. | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| critical | `notOperable` | An element with a click action can't take keyboard focus, or Enter and Space reach no handler, so the keyboard can't run the action. | A person using only a keyboard can't trigger this action on the element. |

### `combobox-name-present`

**Comboboxes have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that elements with role="combobox" expose a non-empty accessible name.

**Applies to.** Applies to elements whose role attribute resolves to combobox: its first token naming a known role, matched in any case, is combobox, so role="foo combobox" and role="COMBOBOX" count while role="link combobox" (a link) does not. The element must be included in the accessibility tree. An element with the matching implicit role but no role attribute is out of scope. A custom element whose ElementInternals give it the role (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, or from title. role="combobox" is name-from-author-only, so subtree text is never accepted: text sitting inside a custom combobox widget is not reliably exposed as its name. On a labelable element (&lt;input role="combobox"&gt;) an associated &lt;label&gt; counts as well. On a text-like &lt;input&gt; or a &lt;textarea&gt;, the placeholder counts last (HTML-AAM's final name source): a placeholder-only label is a 3.3.2 question, not a missing name.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | The combobox has no accessible name from aria-label, aria-labelledby, title, an associated label or a placeholder. | WCAG 4.1.2; F68; accname 1.2; HTML-AAM 4.1.1; WAI-ARIA 1.2 combobox role; ACT e086e5 |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `nameMissing` | The combobox has no accessible name, or its name could not be read. | Screen reader users can't tell what the combobox asks for without working it out from what is around it, and speech input users can't call it by name. |

### `contrast-computable`

**Color contrast is computable for rendered text**

automatic · WCAG 1.4.3, 1.4.6 (AA, AAA) · confidence high · default severity serious

Determines whether sufficient information is available to compute the color contrast for visible text (e.g., no gradients/images/blend modes that make background indeterminate).

**Applies to.** Applies to every visible text node in scope that holds a letter or a digit (ACT afw4f7), or that holds only currency signs (Unicode Sc, such as € $ £ ¥) or 〒, with punctuation and spaces, where the nearest visible character beside it on its line, not past a block boundary (an element whose computed display is not inline: in a browser a flex or grid item, a float and an absolutely positioned box too, which jsdom computes as inline), a line break or a link's text unless that text's nearest character is a digit, is a letter or a digit: "€" in &lt;span&gt;€&lt;/span&gt;45,00, or "$" in &lt;span&gt;$&lt;/span&gt;&lt;a href&gt;45&lt;/a&gt;, is read with its price, so it is text. Plus the label of &lt;input type="button"&gt;/[type="submit"]/[type="reset"], which is rendered from the value attribute and so is invisible to a text-node walk, and the text a form field shows: the current value of a &lt;textarea&gt; or of an &lt;input&gt; that shows text (text, search, email, url, tel, password, number, the date and time types), or, while the value is empty, its placeholder, in the ::placeholder color, font, opacity and background (only where the browser computes that style; jsdom does not). The text of a drop-down &lt;select&gt; (no `multiple`, a size of 1 or none, not `appearance: base-select`) counts as the select's, drawn by the closed control in its colors, font and background: its shown option, and any other option with the select's colors. In a browser, so is the text a ::before or ::after `content` generates (strings, attr() as the browser resolves it, counters), and a list item's ::marker text (a number or a letter, or a string; a bullet or an image isn't text), each judged in the pseudo-element's color and font, on its element; jsdom computes no pseudo-element styles, so there it is left out. Text counts only when its element is DOM-visible under the run's visibility mode, is not clipped out of sight by the sr-only technique (clip or clip-path, a clip-path polygon of no area among them), is drawn at all in a browser (not in a box clipping its overflow to a pixel or less, nor shrunk by a transform below a pixel), and belongs neither to a disabled control nor to the label of one, WCAG's inactive-user-interface-component exception. aria-disabled="true" (as an attribute or through ElementInternals) counts only on a user interface component (an element whose role is a widget role, a native control, or a focusable element) or on an ancestor of the one the text is in: on a plain &lt;span&gt; or &lt;div&gt; with no control it exempts nothing. Ancestors are those of the flat tree: a shadow host that is a control with aria-disabled exempts the text of its shadow root. A label is a &lt;label&gt; naming the control, or any element aria-labelledby names it with, where every element naming it so is inactive: a control, or a group whose controls, at least one, are all inactive (role group or radiogroup, a &lt;fieldset&gt;, or a &lt;div&gt;, &lt;span&gt; or custom element with no role). The title of a dialog, form or region whose fields are all disabled is still measured. Subtrees excluded via engineOptions.excludeSelectors are skipped, and open shadow roots are walked as roots in their own right.

**Expectation.** Both sides of the contrast calculation can be established from CSS for every applicable text node: an effective background resolving to an opaque color, and a parsable foreground color. Where either cannot be, a background image or gradient (a gradient of one color is that color, and a layer that paints nothing under the text, such as a 1px underline, is left out; a box in the top layer, such as a modal dialog, lies over its ::backdrop, whose image, gradient or filter counts as an ancestor's would), mix-blend-mode, a filter (other than drop-shadow() alone over an opaque background under all of the text, which hides the shadow) or backdrop-filter, a text-shadow (which may add contrast this engine has no glyph-rendering model to account for; one that leaves opaque text at 7:1 or more however its colors mix with a flat background is measured by that background), a -webkit-text-stroke outline (drawn in its own color, often most of the glyph), a ::first-line or ::first-letter in a color of its own (where the color that falls short may paint none of the text: which words a first line holds depends on line breaks, and a first letter may be in another element), opacity on an ancestor, or on the text's own element over a background of its own, that can't be resolved against what lies behind it, a root background that never becomes opaque where the page's canvas can't be known (in a frame, under forced colors; elsewhere text is measured on the canvas, see contrast-minimum), a color that does not parse, or an option of a drop-down &lt;select&gt;, other than the shown one, with a color, background or opacity of its own (SELECT_OPTION_COLOR: it is shown only in the list the select opens, which the platform draws in those colors or in its own), or, in an emulator such as jsdom, a text color that can't be worked out in the color scheme the page is drawn in (COLOR_SCHEME_NOT_RENDERED), the result is cantTell naming the blocker. This rule is the one that reports that uncertainty, which is what lets contrast-minimum and contrast-enhanced stay silent on the same text instead of guessing at a ratio. One exception: text drawn by a stroke or a shadow, every color of which, its fill included when seen, is below the AA ratio against a flat background, fails contrast-minimum and contrast-enhanced, and is not asked about here.

**What a finding reports.**

- `blockerProperty`, `blockerValue` (a CSS effect in the way): the CSS property that blocks the calculation and its value, for example `mix-blend-mode`, `filter`, `text-shadow`, `-webkit-text-stroke` or `opacity`.
- `blockerSelector` (a CSS effect in the way): a selector for the element that has it, which may be an ancestor of the text.
- `blockerNoLayout` (`BACKGROUND_OVERLAP` without a layout): true where the paint may lie under the text and, with no layout, where it lies could not be measured.
- `backgroundFillType` (a background image or gradient): `image`, `gradient`, `imageAndGradient`, or `unknown`.
- `background`, `backgroundAlpha` (a background that never becomes opaque, or a color that does not parse): the background color as far as it could be worked out, as an `rgba()` string, and its opacity from 0 to 1.
- `eligibleTextCount` (the pass): how many text nodes were checked.
- `assumptionsCount`, `assumptionsApplied` (the pass): how many text nodes needed an assumption to get a background, and which ones were made. Each item is a code; `ROOT_CANVAS_FALLBACK` means a page background that never becomes opaque was taken to sit on the canvas color the scan names (`contrast.rootCanvasFallback`), or, with the `auditorAssist` mode where the page's own canvas can't be known (in a frame, under forced colors), on that color, white by default. Text measured on the canvas the page's color scheme gives it needs none.
- `generatedBy` (generated text that can't be measured): `::before`, `::after` or `::marker`, the pseudo-element whose text is asked about; the selector names its element. `GENERATED_TEXT_UNREADABLE` is content whose text can't be read (a counter in a style of the page's own), `GENERATED_TEXT_POSITIONED` a pseudo-element taken out of the flow with no opaque background of its own.
- `typography.fontSizePx`, `typography.fontSizePt` (each text asked about): the font size as drawn, in CSS pixels and in points, as contrast-minimum reports it: the computed size times CSS zoom, an SVG scale or font-size-adjust. `typography.declaredFontSizePx` and `typography.sizeScaledBy` where it is drawn at another size than its font-size.
- `typography.fontWeight`, `typography.fontWeightLabel`: the computed font weight as a number (400, 700) and as written.
- `typography.isBold`, `typography.isLargeText`: whether the text counts as bold (700 or more), and as large text by core's definition (24px, or 14pt and bold), the size that only needs 3:1. Generated text has its pseudo-element's font, at its computed size.
- The typography fields are a stable contract, as they are in contrast-minimum, unlike the rest of `data.details`.
- `forcedColors` (every occurrence, when the colors measured were forced): `true`, and the hint says to check the page again with forced colors off. A scan under forced colors measures the page's own colors, so this is there only where it could not keep the page in them.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ALL_TEXT_COMPUTABLE` | pass | Both colors could be worked out for all the text, so contrast-minimum and contrast-enhanced measure every ratio; whether each reaches it is theirs to say. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `BACKGROUND_IMAGE_OR_GRADIENT` | cantTell | A background image or gradient lies behind the text, or an inset box-shadow paints under part of it, so the color it sits on could not be worked out. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `BACKGROUND_OVERLAP` | cantTell | Another element paints under the text, so the background it sits on could not be worked out; or the text is in a box that stays in place as the page scrolls (position: fixed against the viewport, or sticky, which sticks while the page scrolls), with no opaque background between the text and that box, inclusive, so what lies under it changes with the scroll position (`blockerProperty` `position`). It is asked about whatever the scroll position is when the page is scanned, but for a sticky box with no other content along the path it can move, which is measured. For SVG text, a shape painted before it in its &lt;svg&gt; is the paint: with a layout, a solid &lt;rect&gt;, &lt;circle&gt; or &lt;ellipse&gt; covering all of the text is measured as its background. Without a layout (jsdom), no geometry is guessed: SVG text after a drawn shape that paints (a fill or a stroke; not hidden by display or visibility, as attributes or in CSS) in its &lt;svg&gt;, and text whose own element, or the element that gives it its background, has a ::before or ::after that the style sheets give content, a position of absolute or fixed and a background, and do not hide, are asked about here, with `blockerNoLayout` true and a message saying that no layout was there to measure where the paint lies. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `BACKGROUND_NOT_COMPUTABLE` | cantTell | The background behind the text could not be worked out. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `BACKGROUND_NOT_OPAQUE_AT_ROOT` | cantTell | No element behind the text, up to the root, has an opaque background, and the canvas under it can't be known: in a frame, where the page around it may show through, or under forced colors, where it is the user's palette. Elsewhere the text is measured on the canvas its color scheme gives the page, and not asked about. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `BACKGROUND_UNPARSABLE` | cantTell | A background color behind the text does not parse. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `FOREGROUND_UNPARSABLE` | cantTell | The text color does not parse. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `BACKGROUND_FILTER_OR_BACKDROP_FILTER` | cantTell | A filter or backdrop- filter changes the colors drawn, or a mask fades the text and its background by amounts that vary, so the declared colors are not what is on screen. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `MIX_BLEND_MODE` | cantTell | A mix-blend-mode blends the text or its background with what is behind it, so the colors on screen could not be worked out. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `ANCESTOR_OPACITY` | cantTell | An ancestor with opacity below 1 fades the text and its background together, in a way that could not be resolved against what lies behind it. It leans fail when, before any fading, its opaque text color is below the AA ratio against the first opaque background behind it. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `ELEMENT_OPACITY` | cantTell | The text's own element has opacity below 1 over a background of its own, which could not be resolved against what lies behind it. It leans fail when, before any fading, its opaque text color is below the AA ratio against that background. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `TEXT_SHADOW` | cantTell | A text-shadow may add or take away contrast the colors alone do not show, so the ratio is for a person to measure. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `TEXT_STROKE` | cantTell | A -webkit-text-stroke draws the text in a color of its own, so the ratio is for a person to measure. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `PSEUDO_ELEMENT_COLOR` | cantTell | A ::first-line or ::first-letter has a color of its own, and the color that falls short of the ratio may paint none of the text: which words a ::first-line holds depends on line breaks, and a ::first-letter's letter may be in another element, or be all the text there is. Where nothing else is in the way and the text's own colors and the pseudo-element's agree, both reaching or both missing the AA ratio and the AAA ratio, or the color that falls short certainly paints some of the text (the pseudo-element's where the element's text starts with text of its own), contrast-minimum and contrast-enhanced decide it and it is not asked about here. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `SELECT_OPTION_COLOR` | cantTell | An option of a drop-down select, other than the shown one, has colors of its own and is drawn only in the list the platform opens. It leans fail when the option's opaque color is below the AA ratio against its opaque background (or the select's), and pass when it reaches the AAA ratio. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `GENERATED_TEXT_UNREADABLE` | cantTell | Text a ::before, ::after or ::marker generates could not be read, such as a counter in a style of the page's own. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `GENERATED_TEXT_POSITIONED` | cantTell | A ::before or ::after with text is taken out of the flow without an opaque background of its own, so what lies behind it is unknown. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `COLOR_SCHEME_NOT_RENDERED` | cantTell | The page is drawn in a color scheme (`blockerValue`: `light` or `dark`) whose colors for this text the scan can't read. An emulator such as jsdom computes the light scheme's colors and applies no prefers-color-scheme rule: on a page drawn in light, text such a rule reaches; on a page drawn in dark (`color-scheme: dark`), text whose color, or a background behind it, a prefers-color-scheme rule, a custom property or system color, or the browser's own form-control colors set. The dark scheme's CanvasText and LinkText, and light-dark() and the CanvasText, LinkText and Canvas the page gives a text color, are worked out (Chromium's colors). A browser computes the colors it draws. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |
| `ENGINE_EXCEPTION` | cantTell | The rule stopped on an internal error; the text is to be measured by hand. | WCAG 1.4.3 (not settled); WCAG 1.4.6 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `notMeasured` | The text's contrast could not be worked out from its colors and what lies behind it. | If the text falls short, it could be as hard to read as text below 3:1, which many people with low vision can't read without help. |

### `contrast-enhanced`

**Text meets enhanced color contrast (AAA)**

automatic · WCAG 1.4.6 (AAA) · confidence high · default severity serious

Checks that visible text has a contrast ratio of at least 7:1 (normal) or 4.5:1 (large), when contrast is computable from CSS.

**Applies to.** Applies to the visible text contrast-computable applies to, see that rule for the eligibility gates, narrowed to text whose background and foreground are actually computable. Eligible text that is not computable leaves this rule notApplicable rather than cantTell: reporting that uncertainty belongs to contrast-computable, so the two never report the same text twice. A currency sign or 〒 beside letters or digits on its line ("€" in &lt;span&gt;€&lt;/span&gt;45,00) is text here, at the text ratio, and a failure on it says that it is read with the price beside it.

**Expectation.** Every computable text node reaches the ratio SC 1.4.6 requires for its size: 4.5:1 for large text, 7:1 for everything else. Text is large at 24px or more, or at 14pt (about 18.667px) or more when the computed font weight is 700 or higher. Text drawn by a -webkit-text-stroke or a text-shadow is left to contrast-computable, except where every color it is drawn in, its fill among them unless the fill draws nothing (transparent, or the color of its background), is below the ratio against a flat background: no reading of it can then meet the criterion, and it fails, measured by the best of those colors (`drawnBy`: `textStroke` or `textShadow`). Margin (`contrast-ratio`): of the text that reaches its ratio, the element closest to it, with the ratio unrounded against the one its size requires; `context.largeText` says which. Only text within 10% of its ratio counts as close, so text further above it gives no margin. `measuredCount` counts the elements whose contrast was computed. Text part of which a ::first-line or ::first-letter paints in a color of its own is measured in both colors: where both reach their ratio it passes, where both fall short it fails (`pseudoElementColor` names the pseudo-element). Where they disagree, a color that falls short fails the text where it certainly paints some of it, measured in that color and its own font size (a drop cap may be large text): the pseudo-element's where the element's text starts with text of its own (there is a first letter, and a first line, whichever words it holds), the element's own past a ::first-letter where a second letter follows. Otherwise it is left to contrast-computable. Text with no opaque background behind it, up to the root, is measured on the canvas the browser paints under the page, in the color scheme the page is drawn in, and, on a page that supports light and dark, in the other where its colors can't change with the scheme, as contrast-minimum describes. Normal-size text whose background can't be worked out still fails when its color can't reach 7:1 on any background (`CONTRAST_UNREACHABLE_ANY_BACKGROUND`, `metrics.bestRatio`: its ratio against white or black, whichever is higher). A field's placeholder below its ratio (`PLACEHOLDER_BELOW_THRESHOLD`) fails when the page chose its colors: the placeholder's color, opacity or background, or the field's background, differ from the browser's own, read in a blank frame. A placeholder left in the browser's own colors is taken to meet the ratio (WCAG G148), and when that can't be told it is a `cantTell` occurrence.

**What a finding reports.**

- `metrics.ratio` (a FAIL): the text's contrast ratio, for example 4.5 for 4.5:1, unrounded, against `metrics.threshold` (7, or 4.5 for large text).
- `colors.foregroundHex`, `colors.backgroundHex` (a FAIL): the text and background colors the ratio was computed from, as hex (the text in the -webkit-text-fill-color it is painted in, `color` unless set). A semi-transparent text color is first blended onto the background.
- `selectField` (a drop-down select in the browser's own background): `backgroundHex`, its computed background, and `fieldHex`, the Field color Chromium paints it in. The text is measured against both and the lower ratio is reported.
- `colors.foregroundRgba`, `colors.backgroundRgba` (a FAIL): the same colors as `rgba()` strings.
- `typography.fontSizePx`, `typography.fontSizePt` (a FAIL): the font size as drawn (the computed size times CSS zoom, or for SVG text its viewBox and transform scale, and times what font-size-adjust scales the font by), in CSS pixels and in points.
- `typography.declaredFontSizePx`, `typography.sizeScaledBy` (a FAIL drawn at another size): the computed font-size, and what drew it otherwise (`zoom`, `svg`, `font-size-adjust`). Where that puts the text on the other side of the large-text line, the hint says so (`contrast_hint_drawnSize`).
- `typography.fontWeight`, `typography.fontWeightLabel`, `typography.isBold` (a FAIL): the computed font weight as a number, `bold` (700 or more) or `normal`, and whether it counts as bold.
- `typography.isLargeText` (a FAIL): whether the text counts as large, which sets the threshold.
- `backgroundFillType` (a FAIL on a gradient every color of which falls short): `gradient`. `metrics.ratio` and `colors.backgroundHex` are then those of its color with the best contrast.
- The ratio, threshold and typography fields above are a stable contract, unlike the rest of `data.details`.
- `assumptionsApplied`, `assumedRootCanvasColor` (a FAIL): `null` unless the page background never became opaque and was taken to sit on a canvas color: one the scan names (`contrast.rootCanvasFallback`), or, with the `auditorAssist` mode where the page's own canvas can't be known (in a frame, under forced colors), the fallback. Then `assumptionsApplied` is `["ROOT_CANVAS_FALLBACK"]` and `assumedRootCanvasColor` is that color. Text on the canvas the page's color scheme gives it is measured on that canvas, with neither.
- `colorScheme` (a FAIL on the canvas of a page that supports light and dark): `'light'` or `'dark'`, the scheme in which the text falls short, where it passes in the other; absent where it falls short in every scheme measured.
- `colorSchemesChecked` (a FAIL, and the pass): the schemes the text on the canvas was measured in, where the page supports both and one could not be measured.
- `generatedBy` (a FAIL on generated text): `::before`, `::after` or `::marker`, the pseudo-element whose text is measured; the selector names its element, and the colors and font are the pseudo-element's.
- `eligibleTextCount`, `computableTextCount` (the pass, and the result's own `data.details` when it is notApplicable because no text was computable, which lists no occurrence): how many text nodes were in scope, and how many of those had colors that could be worked out. The pass repeats both under `metrics`.
- `forcedColors` (every occurrence, and that notApplicable result's details, when the colors measured were forced): `true`, and the hint says to check the page again with forced colors off. A scan under forced colors measures the page's own colors, so this is there only where it could not keep the page in them.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ALL_ABOVE_THRESHOLD` | pass | All the computable text reaches the enhanced ratio its size requires. | WCAG 1.4.6; G17; G18; ACT 09o5cg |
| `BELOW_THRESHOLD` | fail | Text below the enhanced ratio its size requires, including text drawn by an outline or a shadow every color of which, its fill included when seen, is below it. | WCAG 1.4.6; G17; G18; ACT 09o5cg |
| `PLACEHOLDER_BELOW_THRESHOLD` | fail, cantTell | A field's placeholder below its ratio. It fails when the page chose its colors, and is asked about when that can't be told; in the browser's own colors it is not reported. | WCAG 1.4.6; G148 |
| `SYMBOLIC_CHARACTER_BELOW_THRESHOLD` | cantTell | A symbol that is not a letter or a digit, below the ratio; whether it is text the criterion covers is for a person. | WCAG 1.4.6 (not settled) |
| `CONTRAST_UNREACHABLE_ANY_BACKGROUND` | fail | Normal-size text whose background could not be worked out (an image or gradient, other paint under it, or no opaque background where the page's canvas can't be known, as in a frame), in a color that cannot reach 7:1 against any background: even white or black, the best there are, give it less (relative luminance between 0.1 and 0.3). Large text never gives it, since every color reaches 4.5:1 against one of them. | WCAG 1.4.6; G17; ACT 09o5cg |
| `ENGINE_EXCEPTION` | cantTell | The rule stopped on an internal error; the text is to be measured by hand. | WCAG 1.4.6 (not settled) |
| `UNKNOWN` | fail | Text below its ratio whose finding lost its details; a safeguard, not expected in a normal scan. | WCAG 1.4.6 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `meetsMinimum` | The text meets the minimum ratio for text its size, 4.5:1 or 3:1 for large text, but not the enhanced ratio. | Most people, those with low vision included, can read text at the minimum contrast; more contrast only makes it easier. |
| moderate | `reachesThreeToOne` | The text reaches 3:1, but not 4.5:1, the minimum ratio for text that is not large. | It can still be read, but with effort for people with low vision: it reaches 3:1, the contrast required of large text and of graphics. |
| serious | `belowThreeToOne` | The text is below 3:1. | Many people with low vision can't read it without zooming in or changing its colors: it is below 3:1, the lowest contrast required of any text. |
| serious | `notMeasured` | The contrast the text is seen at is not known: its background could not be worked out, or the measurement was lost or not completed. | If the text falls short, it could be as hard to read as text below 3:1, which many people with low vision can't read without help. |

**Margin.** `contrast-ratio`, in a ratio: the value must reach the threshold, and the result's `margin` names the element that came closest while meeting it, if it is within 10% of the threshold.

### `contrast-minimum`

**Text meets minimum color contrast (AA)**

automatic · WCAG 1.4.3 (AA) · confidence high · default severity serious

Checks that visible text has a contrast ratio of at least 4.5:1 (normal) or 3:1 (large), when contrast is computable from CSS.

**Applies to.** Applies to the visible text contrast-computable applies to, see that rule for the eligibility gates, narrowed to text whose background and foreground are actually computable. Eligible text that is not computable leaves this rule notApplicable rather than cantTell: reporting that uncertainty belongs to contrast-computable, so the two never report the same text twice. Without a layout (jsdom), text whose background needs one to place (SVG text after a drawn shape in its &lt;svg&gt;, text under a positioned ::before or ::after that paints) is not computable, and is left to contrast-computable: no geometry is guessed. A currency sign or 〒 beside letters or digits on its line ("€" in &lt;span&gt;€&lt;/span&gt;45,00) is text here, at the text ratio, and a failure on it says that it is read with the price beside it; symbol-graphic-contrast leaves it out. Where the sign and its neighbour are separate flex or grid items, or one floats or is absolutely positioned, a browser computes a block boundary between them and the sign is a graphic; jsdom computes no such display, and reads them as one run.

**Expectation.** Every computable text node reaches the ratio SC 1.4.3 requires for its size: 3:1 for large text, 4.5:1 for everything else. Text is large at 24px or more, or at 14pt (about 18.667px) or more when the computed font weight is 700 or higher. Text drawn by a -webkit-text-stroke or a text-shadow is left to contrast-computable, except where every color it is drawn in, its fill among them unless the fill draws nothing (transparent, or the color of its background), is below the ratio against a flat background: no reading of it can then meet the criterion, and it fails, measured by the best of those colors (`drawnBy`: `textStroke` or `textShadow`). Margin (`contrast-ratio`): of the text that reaches its ratio, the element closest to it, with the ratio unrounded against the one its size requires; `context.largeText` says which. Only text within 10% of its ratio counts as close, so text further above it gives no margin. `measuredCount` counts the elements whose contrast was computed. Text part of which a ::first-line or ::first-letter paints in a color of its own is measured in both colors: where both reach their ratio it passes, where both fall short it fails (`pseudoElementColor` names the pseudo-element). Where they disagree, a color that falls short fails the text where it certainly paints some of it, measured in that color and its own font size (a drop cap may be large text): the pseudo-element's where the element's text starts with text of its own (there is a first letter, and a first line, whichever words it holds), the element's own past a ::first-letter where a second letter follows. Otherwise it is left to contrast-computable. contrast-computable decides what to ask about at WCAG's ratios. At ratios of this rule's own (a variant's settings), text in two colors that disagree only at those ratios, and text drawn by an outline or a shadow whose best color reaches them but not WCAG's AA ratio, are asked about here (`PSEUDO_ELEMENT_COLOR`, `TEXT_STROKE`, `TEXT_SHADOW`), since no other rule would. Text drawn by an outline whose best color lies between WCAG's AA ratio and a higher ratio of the variant's fails here and is asked about by contrast-computable too: two answers to two requirements, the variant's and WCAG 1.4.3. A field's placeholder below its ratio (`PLACEHOLDER_BELOW_THRESHOLD`) fails when the page chose its colors: the placeholder's color, opacity or background, or the field's background, differ from the browser's own, read in a blank frame. A placeholder left in the browser's own colors is taken to meet the ratio (WCAG G148), and when that can't be told it is a `cantTell` occurrence. A placeholder its ::placeholder style hides, with visibility, an opacity that paints nothing or a transparent color, shows no text and is left out, as other text drawn nowhere is. A ligature name an icon font draws as one pictured glyph ("lightbulb" in Material Icons, or in a font of the page's own, told by what it draws: helpers.ligatureIconText) is no text either; where the font didn't load, the word shows and is measured. Text with no opaque background behind it, up to the root, is measured on the canvas the browser paints under the page, in either contrast mode: the Canvas color of the color scheme the page is drawn in, which the page's own color-scheme (on the root, or in &lt;meta name="color-scheme"&gt;) decides, as CSS Color Adjustment 1 defines it. A page that declares no scheme is drawn in light, on white, whatever the user prefers; one that declares only dark is drawn on the dark canvas. In a browser the colors are read from the page; an emulator (jsdom), which resolves no system color, takes Chromium's (#121212 for the dark canvas, #ffffff for the text a dark scheme gives). A canvas the scan names, when `contrast.rootCanvasFallback` gives one, is measured in its place. Where the canvas can't be known (in a frame, where the page around it may show through; under forced colors, where it is the user's palette) the text is left to contrast-computable, or measured on the fallback with the `auditorAssist` mode. A page that supports both schemes (`light dark`) is drawn in the one the user prefers. The scan sees that one (in a browser, as it is drawn; jsdom draws light), and its text is measured there and, where its colors can't change with the scheme, in the other too, on that scheme's canvas: not where a rule in a prefers-color-scheme query, a light-dark() value or a system color (other than the scheme's own text and link colors, where no rule colors the text) reaches the text's color or a background behind it. It fails where it fails in either scheme measured, and passes where it passes in each.

**What a finding reports.**

- `metrics.ratio` (text below the threshold): the text's contrast ratio against its background (4.5 for 4.5:1), against `metrics.threshold`, the ratio its size requires.
- `colors.foregroundHex`, `colors.backgroundHex` (text below the threshold): the text color (the -webkit-text-fill-color it is painted in, `color` unless set) and the background color behind it, as hex, after any transparency is blended in. `colors.foregroundRgba` and `colors.backgroundRgba` give the same two colors in `rgba()` form.
- `selectField` (a drop-down select in the browser's own background): `backgroundHex`, its computed background, and `fieldHex`, the Field color Chromium paints it in. The text is measured against both and the lower ratio is reported.
- `typography.fontSizePx`, `typography.fontSizePt` (text below the threshold): the font size as drawn, in CSS pixels and in points: the computed size times CSS zoom, or for SVG text its viewBox and transform scale, and times what font-size-adjust scales the font by (its adjust value over the font's own aspect, read in a browser). This is the size the large-text threshold is judged on, as WCAG's "size when the content is delivered".
- `typography.declaredFontSizePx`, `typography.sizeScaledBy` (text below the threshold, drawn at another size): the computed font-size, and what drew it otherwise (`zoom`, `svg`, `font-size-adjust`). Where that puts the text on the other side of the large-text line, the hint says so (`contrast_hint_drawnSize`).
- `typography.fontWeight`, `typography.fontWeightLabel` (text below the threshold): the computed font weight as a number (400, 700) and as written.
- `typography.isBold`, `typography.isLargeText` (text below the threshold): whether the text counts as bold, and as large text, the size that only needs 3:1.
- `backgroundFillType` (text below the threshold, on a gradient every color of which falls short): `gradient`. `metrics.ratio` and `colors.backgroundHex` are then those of its color with the best contrast.
- The ratio, threshold and typography fields above are a stable contract, unlike the rest of `data.details`.
- `assumptionsApplied`, `assumedRootCanvasColor` (text below the threshold): `null` unless the page sets no opaque background and the text was measured on a canvas color the scan names (`contrast.rootCanvasFallback`), or, with the `auditorAssist` mode where the page's own canvas can't be known (in a frame, under forced colors), on the fallback (white by default). Then `assumptionsApplied` is `['ROOT_CANVAS_FALLBACK']` and `assumedRootCanvasColor` is that color.
- `colorScheme` (text below the threshold, on the canvas of a page that supports light and dark): `'light'` or `'dark'`, the scheme in which it falls short, where it passes in the other, and the hint names it; the ratio and colors are that scheme's. Absent where it falls short in every scheme measured (then reported in the scheme the page is drawn in) and on a page with one scheme.
- `colorSchemesChecked` (text below the threshold, and the pass): the schemes the text on the canvas was measured in, `['light']` or `['dark']`, where the page supports both and one could not be measured. A binding can scan again with the browser in the other scheme. Absent where every scheme the page supports was measured.
- `generatedBy` (generated text below the threshold): `::before`, `::after` or `::marker`, the pseudo-element whose text is measured; the selector names its element, and the colors and font are the pseudo-element's.
- `eligibleTextCount`, `computableTextCount` (the pass, and the result's own `data.details` when it is notApplicable because no text was computable, which lists no occurrence): how many text nodes the rule looked at, and how many of them had colors it could compute. Repeated under `metrics` on a pass.
- `forcedColors` (every occurrence, and that notApplicable result's details, when the colors measured were forced): `true`, and the hint says to check the page again with forced colors off. A scan under forced colors measures the page's own colors, so this is there only where it could not keep the page in them.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ALL_ABOVE_THRESHOLD` | pass | All the computable text reaches the ratio its size requires. | WCAG 1.4.3; G18; G145; ACT afw4f7 |
| `BELOW_THRESHOLD` | fail | Text below the ratio its size requires, including text drawn by an outline or a shadow every color of which, its fill included when seen, is below it. | WCAG 1.4.3; G18; G145; ACT afw4f7 |
| `PLACEHOLDER_BELOW_THRESHOLD` | fail, cantTell | A field's placeholder below its ratio. It fails when the page chose its colors, and is asked about when that can't be told; in the browser's own colors it is not reported. | WCAG 1.4.3; G148 |
| `SYMBOLIC_CHARACTER_BELOW_THRESHOLD` | cantTell | A symbol that is not a letter or a digit, below the ratio; whether it is text the criterion covers is for a person. | WCAG 1.4.3 (not settled) |
| `LOGO_TEXT_BELOW_THRESHOLD` | cantTell | Text that looks like part of a logo, below its ratio, asked about with the `logoText: 'ask'` setting: logo text has no contrast requirement, and whether this is logo text is for a person. By default such text fails (`BELOW_THRESHOLD`, with a hint that logo text is exempt). | WCAG 1.4.3 (exception: logotypes) |
| `CONTRAST_SWITCH_OFFERED` | cantTell | Text below its ratio on a page with a control that switches to higher contrast, asked about with the `contrastSwitch: 'ask'` setting: whether the switch is easy to find and brings the text to its ratio is for a person. By default such text fails (`BELOW_THRESHOLD`, with a hint naming the switch). | WCAG 1.4.3 (not settled); G174 |
| `SEMIBOLD_BELOW_THRESHOLD` | cantTell | Text of weight 600 to 699, between the bold large-text size and 24px, that reaches the large-text ratio but not the other, asked about with the `semiBold: 'ask'` setting: whether it reads as bold, and so is large text, is for a person. By default it is normal text and fails (`BELOW_THRESHOLD`). | WCAG 1.4.3 (not settled) |
| `PSEUDO_ELEMENT_COLOR` | cantTell | Text part of which a ::first-line or ::first-letter paints in a color of its own, one of whose colors reaches the ratio and the other not, given only at ratios other than WCAG's (a variant's settings) where the two agree at WCAG's AA and AAA ratios, so contrast-computable doesn't ask; which words each color paints depends on line breaks. | WCAG 1.4.3 (not settled) |
| `TEXT_STROKE` | cantTell | Text drawn by a -webkit-text-stroke whose best color reaches the ratio, given only at ratios other than WCAG's where that color is below WCAG's AA ratio, so contrast-computable doesn't ask; whether the letters are seen in that color is for a person. | WCAG 1.4.3 (not settled) |
| `TEXT_SHADOW` | cantTell | The same for text drawn by a text-shadow. | WCAG 1.4.3 (not settled) |
| `BACKGROUND_IMAGE_OR_GRADIENT` | cantTell | Text on a gradient that reaches the ratio against some of its colors and not others, given only at ratios other than WCAG's where the whole gradient gives one answer at WCAG's, so contrast-computable doesn't ask. | WCAG 1.4.3 (not settled) |
| `ENGINE_EXCEPTION` | cantTell | The rule stopped on an internal error; the text is to be measured by hand. | WCAG 1.4.3 (not settled) |
| `UNKNOWN` | fail | Text below its ratio whose finding lost its details; a safeguard, not expected in a normal scan. | WCAG 1.4.3 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `reachesThreeToOne` | The text is below the ratio its size needs, but reaches 3:1. | It can still be read, but with effort for people with low vision: it reaches 3:1, the contrast required of large text and of graphics. |
| serious | `belowThreeToOne` | The text is below 3:1. | Many people with low vision can't read it without zooming in or changing its colors: it is below 3:1, the lowest contrast required of any text. |
| serious | `notMeasured` | The contrast the letters are seen at is not known: they are drawn by an outline or a shadow whose best color reaches the ratio, or the measurement was lost or not completed. | If the text falls short, it could be as hard to read as text below 3:1, which many people with low vision can't read without help. |

**Margin.** `contrast-ratio`, in a ratio: the value must reach the threshold, and the result's `margin` names the element that came closest while meeting it, if it is within 10% of the threshold.

**Settings a variant can change.** See [`RULE_SETTINGS.md`](./RULE_SETTINGS.md).

| Setting | Default | Takes | What it changes | Basis |
|---|---|---|---|---|
| `boldLargeMinPx` | `null` | a number above 0, or `null` | The size, in CSS pixels, from which bold text counts as large and needs only largeTextRatio. null is WCAG's 14pt (about 18.67px). | WCAG 1.4.3, "large scale" text |
| `largeTextRatio` | `3` | a number above 0 | The contrast ratio large text needs. | WCAG 1.4.3: 3:1 (1.4.6: 4.5:1) |
| `normalTextRatio` | `4.5` | a number above 0 | The contrast ratio other text needs. | WCAG 1.4.3: 4.5:1 (1.4.6: 7:1) |
| `logoText` | `"fail"` | `"fail"`, `"ask"`, `"exempt"` | Text that looks like part of a logo (an id or class naming a logo, or the site's brand, on the text, up to two levels above it or on its link; or the banner's first link to the home page, holding an image or the site's name) below its ratio: fail, with a hint that logo text is exempt; ask (cantTell, LOGO_TEXT_BELOW_THRESHOLD); or exempt (not reported). | WCAG 1.4.3 exception: "Text that is part of a logo or brand name has no contrast requirement" |
| `contrastSwitch` | `"fail"` | `"fail"`, `"ask"` | Text below its ratio on a page with a control that switches to higher contrast (its name holds "contrast", in any of five languages): fail, with a hint naming the switch; or ask (cantTell, CONTRAST_SWITCH_OFFERED). | WCAG technique G174, a control that switches to sufficient contrast |
| `semiBold` | `"normal"` | `"normal"`, `"ask"` | Text of weight 600 to 699, between the bold large-text size and 24px, that reaches largeTextRatio but not normalTextRatio: normal text, as for any weight under 700; or ask (cantTell, SEMIBOLD_BELOW_THRESHOLD) whether it reads as bold. | WCAG 1.4.3 "large scale" text: WCAG says bold without a number |

### `control-name-title-only`

**A button or link should not take its name only from its title**

manual · no formal WCAG SC mapping · confidence medium · default severity minor

Flags a button or link whose only accessible name is its title attribute, shown only on mouse hover, for manual review.

**Applies to.** Buttons and links in the accessibility tree with a non-empty `title` attribute: `<a href>`, `<area href>`, `<button>`, `<input>` of type `button`, `submit`, `reset` or `image`, and elements whose role attribute, or ElementInternals, give them the button or link role.

**Expectation.**

Accessible Name Computation takes a title as the name only when nothing else names the element: author naming (`aria-labelledby`, `aria-label`), an image button's `alt`, an input button's `value`, or, for buttons and links, their content.

- Something other than the title names the control: pass. The title is its description, a tooltip.
- The title is its only name: cantTell (`NAME_FROM_TITLE_ONLY`).

The name is valid, so 4.1.2 is met, but a title is shown only on mouse hover: not on touch screens, not when the control takes focus from the keyboard, and not as text a person using speech input can read and say. Check whether the control can be given visible text, or an `aria-label` when it shows only an icon, with the title kept as a tooltip if wanted.

**What a finding reports.**

- `role`: the control's role, `button` or `link`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `NAME_FROM_TITLE_ONLY` | cantTell | The button or link takes its only name from its title, which is shown only on mouse hover. | accname 1.2 (best practice) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `titleOnlyName` | The button's or link's only name is its title. | Sighted keyboard, touch and speech input users never see the name, so they must guess what the control does from its icon. |

### `css-focus-indicator-suppressed`

**Focus indicator must not be removed without a replacement**

manual · WCAG 1.4.11, 2.4.13, 2.4.7 (AA, AAA, AA) · confidence medium · default severity serious

Flags elements in the tab order whose focus outline is removed, by a :focus/:focus-visible rule or by a rule with no state such as a { outline: none }, with no replacement indicator (border, box-shadow, background, ...) in any focus rule matching them.

**Applies to.** Elements in sequential focus navigation (tabbable and rendered) on a page whose accessible stylesheets contain at least one rule that removes the outline. With no such rule anywhere, every element keeps the user agent's own indicator and there is nothing to check.

**Expectation.**

No element is matched by a rule that removes the outline (`outline: none`, `outline: 0`, `outline-color: transparent`, ...) unless some focus rule matching it draws a replacement: a border, box-shadow, background, color change, a positive outline of its own, or a `::before`/`::after` decoration. The removing rule is either a `:focus`/`:focus-visible` rule, or a rule with no state at all (`a { outline: none }`, `* { outline: 0 }`): an author declaration outranks the user agent's focus outline whatever its specificity, so it removes the indicator in the focused state too (WCAG F78). A `:focus-within` or `:has(:focus)` state is read the same way, as it holds while the element has focus: `:focus-within` on the element itself or on an ancestor (`main:focus-within a`), and `:has()` of a focus state on an ancestor where the element matches its argument (`main:has(a:focus) a`). A state on a sibling (`+`, `~`) says nothing about the element's focus, and `:not(:focus-within)` stops holding once it has focus: neither counts.

- The page's style sheets and those it adopts are read against the elements in the document's own tree: as CSS Scoping has it, their selectors do not reach into a shadow root. Each open shadow root's sheets, adopted ones included, are read against the elements in that root only. Every open shadow root's sheets are read before the candidates are looked for, so a page with no removing rule in any of them ends there.
- Rules that reach across a shadow tree's edge are read on the element they style (CSS Scoping): `::part(x)` in a sheet of the tree a host is in, on the elements of the host's shadow tree whose `part` names x; `::slotted(sel)` in a shadow root's sheet, on the light elements assigned to its slots; `:host` and `:host(sel)` alone in a shadow root's sheet, on its host. Each removes the outline in the focused state where it names that element's focus (`::part(x):focus`, `::slotted(button:focus)`, `:host(:focus)`) or names no state, and draws a replacement where it names the focus. A part reached through `exportparts`, and a state other than focus, are not read.
- A rule that removes it only under `:not(:focus-visible)` keeps it for keyboard focus and is not counted; nor is the focus-visible polyfill's form of it, `:not(.focus-visible)` under `.js-focus-visible`, or `:not([data-focus-visible-added])` under `[data-js-focus-visible]`.

**What a finding reports.**

- `suppressingSelectors`: the selector of each style sheet rule that removes the element's outline, one item per selector.
- `styleSheet` or `styleElementIndex`: when those rules are all in one style sheet, its href as written, or the position of its &lt;style&gt; element among the page's, from 1.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `FOCUS_INDICATOR_SUPPRESSED` | cantTell | A style sheet rule removes the element's focus outline and no focus rule draws a replacement; whether the page shows focus another way is for a person to check. It leans fail when every style sheet could be read, no :focus-within or :has(:focus) rule around the element draws a change, no inline focus or blur handler is on it or an ancestor, the removing rule doesn't name focus-visible, and the listener hook, when it ran, saw no focus listener for it. | WCAG 1.4.11 (not settled); WCAG 2.4.7 (not settled); WCAG 2.4.13 (not settled); F78; ACT oj04fd |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `noIndicator` | With its outline removed, the element shows no visible change when it takes focus. | A sighted keyboard user can't see where focus is, and has to guess which element they are about to use. |

### `css-hidden-focus`

**Focusable elements must not be visually hidden**

manual · WCAG 2.4.7 (AA) · confidence low · default severity serious

Checks that keyboard-focusable elements are not visually hidden by CSS techniques that can leave them in the tab order.

**Applies to.** Applies to elements that are tabbable (keyboard-focusable) but are visually hidden via CSS techniques that can leave them in the tab order.

**Expectation.** No element should be tabbable while visually hidden (e.g., opacity:0, clipped, off-screen). An element that CSS brings back into view when it takes focus is not hidden while focused, and is not flagged: the usual skip-link pattern (`.skip { position: absolute; left: -9999px } .skip:focus { left: 0 }`), or a hiding rule that stops applying on focus (`.visually-hidden-focusable:not(:focus) { clip: rect(0 0 0 0) }`). A focus rule nested in another (`.skip { &:focus { top: 0 } }`) counts as written out; a shadow root's `::slotted(a:focus)` counts for the elements assigned to its slots; one whose focus is inside `:has()` counts, for its subject, as `:focus-within` does. A focus rule that isn't `!important` doesn't override an `!important` declaration that hides the element.

**What a finding reports.**

- `metrics.visibilityHints`: how the element is hidden while it can take focus: `opacityZero`, `offscreen`, `clipped` (a clip or clip-path to nothing, or a transform or scale drawing it with no area, as `scale(0)`) or `zeroSizeOverflowHidden` (no size, with overflow hidden) by its own styles; when they show it, `outOfReach` (a container is positioned off screen, or is fixed and clips its content where its px lengths put it wholly outside the viewport, or, in a browser, the box focus would show lies where no scrolling reaches) or `containerClipped` (a container is clipped to nothing, has no size with overflow hidden, or is scaled to nothing, or, in a browser, the element lies wholly outside a container with `overflow: clip`, which focus doesn't scroll).
- `runtimeProbe`: `null` unless focusing the element moved focus straight to another element (`cssHiddenTabbable_runtimeRedirect_needsReview`). Then it holds `redirected: true` and the tag and id of the element focus moved to (`redirectedToTag`, `redirectedToId`). Only the first three hidden elements are tried this way.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `cssHiddenTabbable_needsFocusStateVerification` | cantTell | An element in the tab order is hidden by CSS and no focus rule brings it into view, so a keyboard user may not see where focus is. It leans fail when the element is out of view where it lies: `outOfReach` (a container is positioned off screen, or, in a browser, the element's box lies where no scrolling reaches, whether its own position or a container's puts it there), `offscreen` (its own styles position it off screen; a text-indent that moves only its text leaves its box and focus ring in view, and doesn't lean) or `containerClipped` (a container clips it to nothing); no focus rule brings it into view; and no script is known to react to its focus (no `onfocus` or `onfocusin` attribute on it or a container, and no focus listener the listener hook saw). Without the hook, the lean says a script may still show it. Hidden by its own opacity, clip or lack of size alone (`opacityZero`, `clipped`, `zeroSizeOverflowHidden`), it gets no lean: a custom checkbox hides its input that way and draws focus on the box beside it. A checkbox or radio input gets none either way, as such a control may also move its input off screen and show focus on its label. | WCAG 2.4.7 (not settled) |
| `cssHiddenTabbable_runtimeRedirect_needsReview` | cantTell | An element in the tab order is hidden by CSS, but focusing it moved focus straight to another element, as a focus trap's sentinel does; whether focus can stay on it is for a person to check. | WCAG 2.4.7 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `focusNotShown` | The element takes keyboard focus while hidden, and nothing shows it when it is focused. | A sighted keyboard user loses track of focus: they can't see where it is or what pressing a key will do. |

### `css-orientation-lock`

**CSS must not lock the page to a single orientation**

automatic · WCAG 1.3.4 (AA) · confidence high · default severity critical

Checks that no @media (orientation: portrait|landscape) rule sets a transform: rotate(...) on the page, a known technique for defeating device orientation, and asks about any such rule that hides the page's main content.

**Applies to.** Any accessible (same-document, non-cross-origin) stylesheet, inline `<style>` blocks and same-origin `<link>` stylesheets already loaded into `document.styleSheets`, sheets adopted by the document, and those of each open shadow root, whose rules are matched against that root's elements.

**Expectation.** No `@media (orientation: portrait)` or `@media (orientation: landscape)` block sets a `transform`/`-webkit-transform`/`rotate` rotation of approximately 90 degrees (mod 180, i.e. ~90 or ~270), the well-known technique for visually forcing one orientation regardless of the device's actual orientation, which defeats WCAG 1.3.4's requirement that content not restrict its view to a single display orientation unless that orientation is essential. Such a rotation is judged on the visible elements its selector matches (ACT b33eff), visibility judged without the rotation itself: it fails where one of them holds the page's content (as defined below for hidden content), and any other element turned that way is asked about (cantTell): an arrow pointing to a panel beside it in one orientation and below it in the other locks nothing. A rule that turns no visible element, or only a pseudo-element, has nothing to judge. A second shape is asked about (cantTell): an orientation media block that hides the page's content with `display: none` or `visibility: hidden`, the usual form of WCAG F100 (content replaced by a "rotate your device" message in one orientation). The hidden element counts as the page's content when it is `html` or `body`, the `main` landmark, an ancestor of it, or, on a page without a main landmark, an element holding at least half of the body's text. Where the page has no &lt;main&gt; and no role="main", a custom element whose ElementInternals give it the main role (this.attachInternals().role) is the main landmark. Whether the orientation is essential, and whether the page stays usable, is left to a person.

**What a finding reports.**

- `mediaText` (a rotation or hidden content): the media query that holds the rule, such as `(orientation: portrait)`. A rotation of an element that doesn't hold the page's content is reported against that element (ORIENTATION_MEDIA_ROTATES_ELEMENT).
- `selectorText` (a rotation or hidden content): the selector of the style rule that rotates or hides. Empty when it could not be read.
- `unreadableSheetCount` (`STYLESHEETS_NOT_READABLE`): how many style sheets could not be read, usually because they come from another origin.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ORIENTATION_MEDIA_ROTATE_TRANSFORM` | fail | An orientation media query rotates an element holding the page's content by about 90 degrees, locking the page to one orientation. | WCAG 1.3.4; ACT b33eff; CSS Media Queries orientation |
| `ORIENTATION_MEDIA_ROTATES_ELEMENT` | cantTell | An orientation media query rotates by about 90 degrees an element that does not hold the page's content; whether that restricts the view is for a person to judge. It leans pass when the element holds no words or named images, and fail when it holds text and covers half the viewport or more. | WCAG 1.3.4 (not settled); ACT b33eff |
| `ORIENTATION_MEDIA_HIDES_CONTENT` | cantTell | An orientation media query hides the page's content; whether the page stays usable in that orientation, or one orientation is essential, is for a person to judge. It leans fail when the same block shows a short message about turning the device, and pass when it shows other elements with at least half as much text. | WCAG 1.3.4 (not settled); F100 |
| `STYLESHEETS_NOT_READABLE` | cantTell | Some style sheets could not be read, so whether they lock the orientation could not be told. It leans pass when every unreadable sheet comes from a web-font host. | WCAG 1.3.4 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| critical | `contentHidden` | A style rule for one orientation hides the page's content. | People whose device is fixed in that orientation, as on a wheelchair mount, cannot reach the content at all. |
| serious | `pageRotated` | A style rule for one orientation turns the element holding the page's content a quarter turn. | People whose device is fixed in that orientation can only read and use the page sideways, with considerable effort. |
| moderate | `partRotated` | A style rule for one orientation turns a quarter turn an element that does not hold the page's content. | Only that part shows sideways for people whose device is fixed in that orientation; the rest of the page reads as usual. |
| critical | `notChecked` | Some style sheets could not be read. | A style sheet that could not be read may hide or turn content for people whose device is fixed in one orientation. |

### `definition-list-children-valid`

**Description lists must be structured correctly**

automatic · WCAG 1.3.1 (A) · confidence high · default severity moderate

Checks that &lt;dl&gt; elements only directly contain &lt;dt&gt;/&lt;dd&gt; groups (optionally wrapped in one &lt;div&gt;), &lt;script&gt;, &lt;template&gt;, or &lt;style&gt;.

**Applies to.** Applies to &lt;dl&gt; elements that have at least one direct element child or non-whitespace text directly inside them.

**Expectation.** Every direct element child is &lt;dt&gt;, &lt;dd&gt;, &lt;script&gt;, &lt;template&gt;, &lt;style&gt;, or a &lt;div&gt; whose own children are drawn from that same set (a single level of wrapping div is allowed, matching how authors commonly group dt/dd pairs). Non-whitespace text directly inside the &lt;dl&gt; or a wrapping &lt;div&gt; is an invalid child too. If the flattened set contains any &lt;dt&gt; or &lt;dd&gt; at all, it must contain BOTH (an unbalanced dt-without-dd or dd-without-dt is invalid), and read in order it must be groups of one or more &lt;dt&gt; followed by one or more &lt;dd&gt;: a &lt;dd&gt; before the first &lt;dt&gt; has no term, and a &lt;dt&gt; after the last &lt;dd&gt; has no definition. A flattened set with neither (an empty list, or one holding only &lt;script&gt;, &lt;template&gt; or &lt;style&gt;) is not a violation: the pairing is required only of a list that has items. Any other direct or wrapped child breaks the description-list semantics assistive technologies rely on. Every finding is reported at CANTTELL, not FAIL. HTML-AAM gives &lt;dt&gt; and &lt;dd&gt; their term and definition roles wherever they sit, so what a broken content model loses is the pairing of terms with definitions, which only the &lt;dl&gt;'s structure and order state. That is a WCAG failure (SC 1.3.1) only where the page shows the pairing, and H40 is only a sufficient technique: a person settles it.

**What a finding reports.**

- `invalidChildren`: the children that do not belong in the list, one tag name per child (`#text` for text placed directly inside). Empty when the problem is a missing or misordered `<dt>`/`<dd>`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `DL_INVALID_CHILD` | cantTell | The list holds an element, or text, that is not a dt/dd group, a single wrapping div, script, template or style. | H40; HTML dl element content model (MUST); WCAG 1.3.1 (not settled) |
| `DL_NO_DT_DD` | cantTell | The list has terms with no definition, or definitions with no term. | H40; HTML dl element content model (MUST); WCAG 1.3.1 (not settled) |
| `DL_DT_DD_ORDER` | cantTell | A definition comes before the first term, or the last term has no definition after it. | H40; HTML dl element content model (MUST); WCAG 1.3.1 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `unpaired` | The description list holds something other than terms and their descriptions, a term with no description, or a description before any term. | A screen reader user may not be told which description belongs to which term, though the text usually makes the pairs clear. |

### `deprecated-elements-not-used`

**Scrolling &lt;marquee&gt; content must be possible to pause, stop, or hide**

automatic · WCAG 2.2.2 (A) · confidence high · default severity serious

Asks, for each obsolete &lt;marquee&gt; element, whether the page offers a way to pause, stop, or hide its auto-scrolling content, since the element itself has none.

**Applies to.** Applies to any scan scope; whether it contains a &lt;marquee&gt; element is always an answerable question. &lt;marquee&gt; is an obsolete, non-standard HTML element that browsers still render as auto-scrolling text, with no built-in user mechanism to pause, stop, or hide it.

**Expectation.** Each &lt;marquee&gt; is reported as cantTell: the scrolling itself is certain, but a page can offer its own pause or stop control (a button calling the element's stop() method, for example), and then failure F16 does not apply. Whether such a control exists is for a person to check. A scope with no &lt;marquee&gt; passes; there is no separate not-applicable case.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `MARQUEE_PAUSE_MECHANISM_UNKNOWN` | cantTell | A &lt;marquee&gt; scrolls its content, and whether the page offers a control to pause, stop or hide it is for a person to check. It leans pass when scrollamount is 0 or a control is named for pausing, stopping or hiding, and fail when there is no such control and no inline script that could stop it, unless it scrolls only once. | WCAG 2.2.2 (not settled); F16 |
| `MARQUEE_STOPS_ONLY_ON_HOVER` | cantTell | A &lt;marquee&gt; scrolls its content and stops only while the pointer is over it (its own onmouseover or onmouseenter calls this.stop(), or a handler or inline script listening only for hover stops it: addEventListener, an onmouseover property, or jQuery's .hover(), .on('mouseenter') or .on('mouseover'), also when added inside a DOMContentLoaded or load listener), which keyboard and touch users cannot do; whether the page offers another way to pause, stop or hide it is for a person to check. Given in place of `MARQUEE_PAUSE_MECHANISM_UNKNOWN` when that code would lean fail. It leans fail. | WCAG 2.2.2 (not settled); F16 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `cannotStop` | A marquee scrolls its content with no way to pause, stop or hide it, or stops only while the pointer is over it. | Text that keeps moving is hard to read and pulls attention from the rest of the page, which people with attention or reading difficulties can then use only with considerable effort. |

### `dialog-name-present`

**Dialogs have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity moderate

Checks that dialogs (elements with role="dialog" or role="alertdialog", and native &lt;dialog&gt; elements) expose a non-empty accessible name.

**Applies to.** Applies to elements included in the accessibility tree whose role is dialog or alertdialog: an element whose role attribute resolves to one of those roles (the first token that names a concrete ARIA role wins, so role="alertdialog dialog" is an alertdialog), and a native &lt;dialog&gt; whose role attribute is absent or names no concrete role (its implicit role is dialog). A closed &lt;dialog&gt; is hidden and so not in scope. A custom element whose ElementInternals give it one of those roles (this.attachInternals().role), with no role attribute naming another, counts as a native element with that role does.

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, or from title. Both roles are name-from-author-only, so the heading or body text inside the dialog is not accepted as its name unless aria-labelledby points at it. A missing name is reported at CANTTELL, not FAIL. WAI-ARIA requires it ("Authors MUST provide an accessible name for a dialog"), but a dialog is not itself a user interface component in WCAG's sense, "a single control for a distinct function": its controls are, and each is named by its own rule. So the missing name proves the WAI-ARIA violation, not a failure of SC 4.1.2. It can still be a WCAG failure where the dialog shows a visible title that is not tied to it (that relationship is then not programmatically determinable, SC 1.3.1); a person settles that.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | cantTell | The dialog or alertdialog has no accessible name from aria-label, aria-labelledby or title. A WAI-ARIA violation; whether it also fails a WCAG criterion depends on what the page shows. | WAI-ARIA 1.2 dialog role (MUST); WAI-ARIA 1.2 alertdialog role; accname 1.2; WCAG 4.1.2 (not settled); WCAG 1.3.1 (not settled) |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `nameMissing` | The dialog or alert dialog has no accessible name, or its name could not be read. | Screen reader users hear that a dialog opened but not what it is about, and must read its content to find out. |

### `dlitem-parent-valid`

**Description-list items must be inside a description list**

automatic · WCAG 1.3.1 (A) · confidence high · default severity moderate

Checks that &lt;dt&gt;/&lt;dd&gt; elements are contained by a &lt;dl&gt;, directly or via one wrapping &lt;div&gt;.

**Applies to.** Applies to &lt;dt&gt;/&lt;dd&gt; elements that have a parent element in the flat tree, as the page renders it: a &lt;dt&gt;/&lt;dd&gt; slotted into a shadow &lt;dl&gt;&lt;slot&gt;&lt;/slot&gt;&lt;/dl&gt; is in that list, and a &lt;slot&gt; in between is seen through. A &lt;dt&gt;/&lt;dd&gt; a shadow host doesn't slot is not rendered and is left out.

**Expectation.** The parent is &lt;dl&gt;, or the parent is a &lt;div&gt; whose own parent is &lt;dl&gt; (a single level of wrapping div is allowed, matching how authors commonly group dt/dd pairs). A &lt;dt&gt;/&lt;dd&gt; used outside a real description-list container keeps its term or definition role, but no list pairs it with the definition or term that goes with it. Every finding is reported at CANTTELL, not FAIL. HTML-AAM gives &lt;dt&gt; and &lt;dd&gt; their term and definition roles wherever they sit, so what a broken content model loses is the pairing of terms with definitions, which only the &lt;dl&gt;'s structure and order state. That is a WCAG failure (SC 1.3.1) only where the page shows the pairing, and H40 is only a sufficient technique: a person settles it.

**What a finding reports.**

- `parentElement`: the tag name of the element's parent, the container it is in instead of a `<dl>`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `DLITEM_INVALID_PARENT` | cantTell | A dt or dd is not inside a dl, either directly or through one wrapping div. | H40; HTML dt and dd elements contexts (MUST); WCAG 1.3.1 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `notInList` | A dt or dd is not inside a dl, directly or through one div. | A screen reader user is not told that the term and its description belong together, though the text usually makes it clear. |

### `duplicate-id`

**IDs must be unique**

automatic · WCAG 4.1.1 (A) · confidence high · default severity minor

Checks that every non-empty id attribute value is unique within its own document or shadow tree.

**Applies to.** Applies to any element carrying a non-empty id attribute. Visibility is irrelevant. A duplicate id breaks the same lookups whether the element renders or not, which is why ACT 3ea0c8 evaluates hidden elements too.

**Expectation.** No other element in the same tree carries the same id value, compared exactly as written (id="a " and id="a" are different ids). Ids are scoped per document tree and per shadow tree, so the same id inside two different shadow roots is not a duplicate.

**What a finding reports.**

- `reasonCode`: `DUPLICATE_ID_IN_SHADOW_TREE` when the elements are in one shadow tree, which script builds and the page's served markup does not hold; `DUPLICATE_ID` otherwise. Both fail the same way.
- `id`: the duplicated id.
- `count`: how many elements in the same tree carry it.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `DUPLICATE_ID` | fail, cantTell | Two or more elements in the same tree have the same id; it is asked about under WCAG 2.2, which removed 4.1.1, and under 2.0 and 2.1, whose 2023 errata count 4.1.1 as always satisfied for HTML and XML. It fails only under a standard's own profile that keeps 4.1.1's text (EN 301 549 V3.2.1). | WCAG 4.1.1; WCAG 2.1 F77; ACT 3ea0c8; HTML id attribute (MUST) |
| `DUPLICATE_ID_IN_SHADOW_TREE` | fail, cantTell | Two or more elements in one shadow tree have the same id; it is graded as DUPLICATE_ID is. | WCAG 4.1.1; WCAG 2.1 F77; ACT 3ea0c8; HTML id attribute (MUST) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `sharedId` | Two or more elements in the same tree have the same id. | Most uses of an id don't affect access; an in-page link to it may land on the first element, not the one meant. |

### `duplicate-id-aria`

**IDs referenced by ARIA must be unique**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that any id value referenced by an ARIA ID-reference attribute (aria-labelledby, aria-describedby, aria-owns, aria-controls, aria-activedescendant, aria-flowto, aria-errormessage, aria-details) is unique in the document.

**Applies to.** Applies when the document contains at least one non-empty aria-labelledby, aria-describedby, aria-owns, aria-controls, aria-activedescendant, aria-flowto, aria-errormessage, or aria-details attribute (i.e. at least one ARIA ID reference exists to resolve).

**Expectation.** For every id value referenced by one of those attributes, exactly one element in the document carries that id. A duplicate does not break the reference: it resolves to the first element in tree order, so the name is still computed. Whether that element is the intended target depends on author intent, which markup does not carry, so the outcome is cantTell.

**What a finding reports.**

- `id`: the duplicated id an ARIA attribute refers to.
- `duplicateCount`: how many elements in the document carry that id.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `DUPLICATE_ID_ARIA_REFERENCED` | cantTell | An id that an ARIA attribute refers to is on more than one element, so the reference goes to the first, which may not be the one meant. It leans pass when only aria-labelledby, aria-describedby or aria-errormessage refer to the id and every element carrying it has the same text; and fail when an element referring to it sits nearer a later copy than the first, as in repeated components. | HTML id attribute (MUST); WAI-ARIA 1.2 ID reference; WCAG 4.1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `referenceAmbiguous` | An id that an ARIA attribute refers to is on more than one element. | The reference goes to the first element with the id, so a screen reader user may hear the wrong name, description or relationship. |

### `embed-text-alternative-present`

**&lt;embed&gt; must provide a text alternative**

automatic · WCAG 1.1.1 (A) · confidence high · default severity serious

Checks that &lt;embed&gt; elements provide a text alternative via an accessible name.

**Applies to.** Applies to &lt;embed&gt; elements that are exposed to assistive technologies. Elements otherwise hidden from the accessibility tree remain applicable if they are tabbable or referenced by IDREF relationships (per engine eligibility checks). role="presentation"/role="none" are excluded only when not focusable. An embed whose `type` attribute, or failing that its `src` URL's file extension, names a resource that is not an image, audio or video (an HTML page, a PDF, plain text) is excluded too: it renders no non-text content, so 1.1.1 asks nothing of it (ACT 8fc3b6's applicability, as object-text-alternative-present applies it to &lt;object&gt;). A Flash embed (`type="application/x-shockwave-flash"`, or with no type a `src` URL ending in `.swf`) is excluded for the same reason: no current browser runs Flash (support ended in 2021), so it draws nothing. An embed whose type cannot be told from markup stays in scope. The classification is the shared `helpers.embedsNonMedia`, the object rule's.

**Expectation.**

Each applicable &lt;embed&gt; provides a text alternative via:

- an accessible name (aria-labelledby/aria-label), OR
- a title attribute (best-effort fallback).

Note: &lt;embed&gt; does not support fallback content in HTML, so this rule does not check children.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_MISSING` | fail | An &lt;embed&gt; has no name from aria-label, aria-labelledby or title. | WCAG 1.1.1; accname 1.2 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `noTextAlternative` | An &lt;embed&gt; that may show an image, audio or video has no name from aria-label, aria-labelledby or title. | A screen reader user gets no text for what the embedded content shows, so it is lost to them unless nearby text says the same. |

### `embed-text-alternative-quality`

**&lt;embed&gt; text alternative must be appropriate (manual review)**

manual · WCAG 1.1.1 (A) · confidence medium · default severity serious

Flags &lt;embed&gt; elements with a detected name for human review of appropriateness.

**Applies to.** Applies to &lt;embed&gt; elements that already carry a text alternative: a non-empty aria-label, an aria-labelledby that resolves to non-empty text, or a non-empty title. An aria-labelledby pointing at a missing id resolves to nothing and so is not a text alternative to review; that element is embed-text-alternative-present's failure. The element must be included in the accessibility tree, and role="presentation"/"none" takes it out of scope unless it is focusable, which restores its role.

**Expectation.** Human review is required to confirm that the provided text alternative is accurate and appropriate.

**What a finding reports.**

- `reasonCode`: `TEXT_ALTERNATIVE_REVIEW`.
- `ariaLabel`, `title`: the element's `aria-label` and `title`, or null when it has none.
- `ariaLabelledBy`: the ids in the element's `aria-labelledby`, or null when it has none.
- `ariaLabelledByText`: the text those ids point at, or null. Only looked up when the element has no `aria-label`, since `aria-label` then gives the name.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_REVIEW` | cantTell | An &lt;embed&gt; has a text alternative, and a person checks that it describes the embedded content. It leans fail when its name is the embedded file's name (or looks like a file name) or a placeholder word. | WCAG 1.1.1 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `notDescriptive` | The text alternative of the embedded content does not say what it is. | A person who can't see the embedded content is not told what it is, and has to explore it to find out, where it can be explored at all. |

### `empty-heading`

**Headings must not be empty**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Checks that heading elements (&lt;h1&gt;-&lt;h6&gt; or role="heading") have a non-empty accessible name.

**Applies to.** Applies to elements with a heading role: native &lt;h1&gt;-&lt;h6&gt;, or any element whose role attribute resolves to heading (the first token naming a known role, matched case-insensitively, so role="foo heading" counts). A native heading keeps its role when no token is a known role, and loses it to any other resolved role. A native &lt;hx&gt; marked role="none" or "presentation" is still a heading when it can take focus or carries a global ARIA attribute, as WAI-ARIA's presentational roles conflict resolution has browsers ignore that role then. A custom element whose ElementInternals give it the heading role (this.attachInternals().role), with no role attribute naming another, counts as a native element with that role does.

**Expectation.** The heading has a non-empty accessible name: aria-label, aria-labelledby, visible text content not hidden from assistive technology, or (as a last resort) a title attribute. An empty heading is announced as "heading, level N" with nothing else, which is confusing when navigating by heading. Reported at FAIL although no WCAG criterion is claimed: an empty heading is itself the barrier, as the ACT rule ffd0e9 treats it. A heading whose name may come from content no script can read (a closed shadow root, content nested too deep, a custom element naming itself through ElementInternals) is asked about instead, as the *-name-present rules do.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `HEADING_EMPTY` | fail | A heading exposed to assistive technology has no accessible name. | ACT ffd0e9; WAI-ARIA 1.2 heading role (best practice) |
| `name_closedContent` | cantTell | The heading may take its name from content in a closed shadow root, which no script can read. | accname 1.2 (not settled); ACT ffd0e9 (not settled) |
| `name_contentTooDeep` | cantTell | The heading's content is nested too deeply to work out a name from it. | accname 1.2 (not settled); ACT ffd0e9 (not settled) |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `noName` | A heading has no accessible name. | A screen reader user moving by headings lands on one that announces nothing, a wasted step that hides no content. |

### `empty-table-header`

**Table header cells must not be empty**

automatic · no formal WCAG SC mapping · confidence high · default severity serious

Checks that table header cells (&lt;th&gt;, or any element with role="columnheader"/"rowheader") have visible text content. A header named only via aria-label/aria-labelledby is also flagged, since real screen-reader/browser support for that is inconsistent.

**Applies to.** Applies to &lt;th&gt; elements that don't carry a conflicting explicit role, plus any element (native &lt;th&gt; or not) whose role resolves to columnheader or rowheader. The role attribute is a fallback list: its first known, non-abstract token, in any case, is the role, so role="foo columnheader" counts, and a &lt;th role="foo"&gt; (no known token) keeps its implicit header role. A &lt;th&gt; that explicitly restates role="columnheader"/"rowheader" is still covered, but a &lt;th role="presentation"&gt; (no longer meaningfully a header) is correctly excluded, and an ARIA-role-only header (e.g. a &lt;div role="columnheader"&gt; in a role="grid"/role="table" widget) is caught too. A custom element whose ElementInternals give it the columnheader or rowheader role (this.attachInternals().role), with no role attribute naming another, counts as a native element with that role does.

**Expectation.** The header cell has visible text content. A &lt;th&gt; named only via aria-label/aria-labelledby (no visible text) is ALSO flagged, not treated as equivalent: aria-label support on &lt;th&gt; is inconsistent in practice. NVDA+Firefox and iOS VoiceOver+Safari ignore it entirely (only visible text is announced), JAWS+Chrome/IE11 also only announce visible text in the header cell itself. Visible text is the one mechanism confirmed to work across every tested combination. See https://html5accessibility.com/stuff/2024/05/22/not-so-short-note-on-aria-label-usage-big-table-edition/.

**What a finding reports.**

- `ariaName` (`TABLE_HEADER_NAME_NOT_VISIBLE_TEXT`): the name the header cell gets from `aria-label` or `aria-labelledby` instead of visible text.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TABLE_HEADER_EMPTY` | cantTell | A header cell has no visible text and no name from aria-label or aria-labelledby. When a control or image inside it still names it from its content (a "Select all rows" checkbox), the message quotes that name rather than call the cell nameless. It leans fail when the cell is a &lt;th&gt; holding nothing that could name it (an svg, an element with an ARIA name or title, a control), is not the top-left corner above a column of row headers, and has a data cell with text below it or after it in a table with no spans; otherwise no lean. | HTML table model th element (best practice); WAI-ARIA 1.2 columnheader role (best practice) |
| `TABLE_HEADER_NAME_NOT_VISIBLE_TEXT` | fail | A header cell has no visible text and is named only by aria-label or aria-labelledby, which some screen readers do not read on header cells. | accname 1.2 (best practice) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `unnamed` | The header cell has no name, or only an ARIA name, which some screen readers ignore on header cells. | A screen reader user hears the cells under it without the header that says what they are, and has to work it out from the data. |
| minor | `namedByContent` | The header cell shows no text, but a control or image in it gives it a name. | Screen readers announce the header by that name; only the visible text is missing, which matters little to access. |

### `focus-not-obscured-enhanced`

**No part of a focused element should be hidden**

manual · WCAG 2.4.12 (AAA) · confidence low · default severity serious

Checks that no element in the tab order can take focus with any part of it hidden behind content the page keeps in place, such as a sticky header or footer or a cookie banner.

**Applies to.** What focus-not-obscured-minimum applies to: in a browser, the elements in the tab order that are drawn and scroll with the page, and the `position: fixed` or `sticky` boxes that draw something over it. Without a layout (jsdom), notApplicable.

**Expectation.** No element in the tab order can take focus with any part of it hidden behind such a box, even one it shows through (a semi-transparent or dimming box obscures it, as WCAG's Understanding 2.4.12 says, where focus-not-obscured-minimum lets it pass): where a box covers part of the window the page's `scroll-padding` doesn't take out, an element that reaches under it and can be scrolled there takes focus partly hidden. One finding per box, naming how many elements it can hide entirely and how many in part. A `scroll-padding` on the page at least as large as the box (C43) clears it. Content the user opened and can close without moving focus is allowed, and a script-made modal dialog that leaves the page able to take focus is reported apart, as in focus-not-obscured-minimum. It is focus-not-obscured-minimum run with `obscured: 'partly'` (a variant of it), so a fix to that rule's measuring reaches this one.

**What a finding reports.**

- As focus-not-obscured-minimum's, with `metrics.partlyCount`: how many elements can take focus partly hidden, and not entirely.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `FOCUS_OBSCURED_ENTIRELY` | cantTell | Elements in the tab order can take focus entirely hidden behind a box the page keeps in place over part of the window it counts as in view. It leans fail: the box covers them whatever the user does, unless the user opened it and can close it without moving focus. A box a control marks as opened (`openedByUser`) gets no lean, nor does one the rule could not check because the page did not scroll (`notScrolled`). | WCAG 2.4.12; F110; C43 |
| `FOCUS_OBSCURED_PARTLY` | cantTell | Elements in the tab order can take focus partly hidden behind such a box, none entirely; a box that shows what is under it (translucent, or faded) obscures them in part, never entirely, however much of them it covers. It leans fail, with the same caution, but for a box a control marks as opened. | WCAG 2.4.12; C43 |
| `FOCUS_OBSCURED_BEHIND_MODAL` | cantTell | A script-made modal dialog is open, but elements outside it still take focus, hidden behind the dialog or its backdrop. It leans fail. | WCAG 2.4.12; WAI-ARIA 1.2 aria-modal (not settled); ARIA APG Dialog (Modal) Pattern (best practice) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `entirely` | Elements can take focus entirely hidden behind a box the page keeps in place. | A sighted keyboard user can't see the focused element at all, so can't tell where focus is or what they are about to use. |
| moderate | `partly` | Elements can take focus partly hidden behind such a box, none entirely. | Part of the focused element stays visible, so a sighted keyboard user can usually still tell where focus is, with effort. |
| serious | `behindModal` | A modal dialog is open, and elements behind it can still take focus. | Focus moves to elements under the dialog, so a sighted keyboard user can't see where it is and loses their place. |

### `focus-not-obscured-minimum`

**A focused element must not be entirely hidden**

manual · WCAG 2.4.11 (AA) · confidence low · default severity serious

Checks that no element in the tab order can take focus entirely hidden behind content the page keeps in place, such as a sticky header or footer or a cookie banner.

**Applies to.** Applies, in a browser, to the elements in the tab order that are drawn and scroll with the page, and to the boxes the page keeps in place over it: `position: fixed` or `sticky` boxes that draw something (a background, an image or a picture, an inset box-shadow filling them, or a ::before or ::after positioned over them), such as a sticky header or footer, a cookie banner or a chat widget. A fixed box inside an ancestor that is its containing block (a transform, translate, rotate, scale, perspective, filter or backdrop-filter, transform-style: preserve-3d, layout or paint containment, a container type, or will-change of one of those) is placed against that ancestor and scrolls with it, so it is not kept in place. Without a layout (jsdom) nothing can be measured, and the rule is notApplicable.

**Expectation.** No element in the tab order can take focus entirely hidden behind such a box. A browser scrolls a focused element into view only when it is not already in view, and counts as in view the whole window less the page's `scroll-padding`. So where a fixed or sticky box covers part of the window that `scroll-padding` doesn't take out, an element that fits under it and can be scrolled there takes focus there and stays hidden: as the user tabs down a page, the next link is often already in the strip a footer covers. The rule works out, for each box, which elements can end up entirely under it, then scrolls a few of them there and checks that the box is what the browser draws on top of them, and puts the page back where it was. A sticky box counts only for the elements in its containing block, where it can be. A box hides an element entirely only where it is drawn opaque: under a semi-transparent or dimming box (an `opacity` under 1 on it or a container, or a background color that isn't opaque) the element shows through, so it is not entirely hidden, as WCAG's Understanding 2.4.11 says; 2.4.12 counts it as obscured. One finding per box, naming how many elements it can hide and one of them. A page lists at most 50 boxes, in document order, and checks at most 150 elements; when boxes are left unchecked, the result's own `data.details` says how many boxes could hide an element (`boxCount`), how many are listed (`reportedCount`, at most `maxOccurrences`), how many weren't checked (`uncheckedCount`), and `truncated`. A `scroll-padding` on the page at least as large as the box (technique C43) clears it. Content the user opened and can close without moving focus, such as a chat panel closed with Escape, is allowed to cover the focused element (the criterion's second note); the rule can't tell who opened a box, so it asks. A script-made modal dialog (`aria-modal="true"`) that leaves the page behind it able to take focus is reported apart: focus can then reach elements its backdrop covers. A `<dialog>` opened with `showModal()` makes the page inert, so nothing behind it takes focus. It is the base of focus-not-obscured-enhanced (2.4.12), which asks about an element any part of which can be hidden (`obscured: 'partly'`).

**What a finding reports.**

- `metrics.entirelyCount`: how many elements in the tab order can take focus entirely hidden behind the box.
- `metrics.partlyCount`: with `obscured: 'partly'`, how many can take focus partly hidden, and not entirely.
- `metrics.position`: `fixed` or `sticky`, the box's own or that of the box it is drawn in.
- `metrics.side`: where the box sits, `top`, `bottom` or `middle`, for the `scroll-padding` that would clear it.
- `metrics.coverPx`: the height of the window the box covers that the page still counts as in view, in CSS pixels.
- `metrics.scrollPaddingPx`: the page's `scroll-padding` on that side.
- `metrics.paddingNeededPx`: the `scroll-padding` on that side that would clear the box, from that edge of the window to the box's far side (a box stacked under another counts both).
- `openedByUser`: whether a control marked expanded (`aria-expanded="true"`) names the box, or something in or around it, with `aria-controls`: content the user opened, which may cover the focused element if it closes without moving focus.
- `examples`: up to 5 of the elements it can hide, each `{ tag, text }`.
- `notScrolled`: `true` where the page did not scroll when the rule scrolled an element under the box (a `scrollTo` the page replaced with one that does nothing, say), so nothing was hit-tested. The box is asked about without a lean, and `confirmedBy` is `null`.
- `confirmedBy`: the element the rule scrolled under the box to check that the box is drawn on top of it, as `{ tag, text }`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `FOCUS_OBSCURED_ENTIRELY` | cantTell | A box the page keeps in place covers part of the window the page still counts as in view, so elements in the tab order that fit under it can take focus entirely hidden behind it. It leans fail: the box covers them whatever the user does, unless the user opened it and can close it without moving focus. A box a control marks as opened (`openedByUser`) gets no lean: whether it closes without moving focus is for a person to try. Nor does a box the rule could not check because the page did not scroll (`notScrolled`). | WCAG 2.4.11; F110; C43 |
| `FOCUS_OBSCURED_PARTLY` | cantTell | With `obscured: 'partly'` (focus-not-obscured-enhanced), elements in the tab order can take focus partly hidden behind such a box. It leans fail, with the same caution, but for a box a control marks as opened. | WCAG 2.4.12; C43 |
| `FOCUS_OBSCURED_BEHIND_MODAL` | cantTell | A script-made modal dialog is open, but elements outside it still take focus, hidden behind the dialog or its backdrop. It leans fail: focus leaves the dialog for content no one can see. | WCAG 2.4.11; WAI-ARIA 1.2 aria-modal (not settled); ARIA APG Dialog (Modal) Pattern (best practice) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `entirely` | Elements can take focus entirely hidden behind a box the page keeps in place. | A sighted keyboard user can't see the focused element at all, so can't tell where focus is or what they are about to use. |
| moderate | `partly` | Elements can take focus partly hidden behind such a box, none entirely. | Part of the focused element stays visible, so a sighted keyboard user can usually still tell where focus is, with effort. |
| serious | `behindModal` | A modal dialog is open, and elements behind it can still take focus. | Focus moves to elements under the dialog, so a sighted keyboard user can't see where it is and loses their place. |

**Settings a variant can change.** See [`RULE_SETTINGS.md`](./RULE_SETTINGS.md).

| Setting | Default | Takes | What it changes | Basis |
|---|---|---|---|---|
| `obscured` | `"entirely"` | `"entirely"`, `"partly"` | Which focused elements are asked about: those that can be hidden entirely ('entirely'), or also those that can be hidden in part ('partly'). | WCAG 2.4.11: not entirely hidden (2.4.12: no part hidden) |

### `focus-not-removed-by-script`

**A script must not remove focus from an element as it receives it**

automatic · WCAG 2.1.1, 2.1.3, 2.4.13, 2.4.7 (A, AAA, AAA, AA) · confidence medium · default severity critical

Fails elements in the tab order whose inline onfocus handler only calls blur() on them, and asks about other handlers that call blur(), or focus() on another element, which can remove focus as soon as the element receives it.

**Applies to.** Elements that can take focus, that the page renders, and whose inline `onfocus` handler calls `blur()`, or `focus()` on another element. Without such an element, or in a document where none can take focus, nothing is applicable.

**Expectation.**

WCAG failure F55: a script that removes focus from an element when it receives it leaves a keyboard user unable to reach or operate it, and unable to see where focus is.

- `FOCUS_HANDLER_BLURS_SELF`: fail, on an element in the tab order, when the handler does only that (`this.blur()`, `blur()`, or `blur()` on `event.target` or `event.currentTarget`, by name or in brackets, possibly behind `if (this.blur)`, with at most a `return`), as F55's examples do. Focus goes nowhere: it is dropped, not sent elsewhere. Outside the tab order (tabindex="-1"), where a keyboard user doesn't reach it, it is asked about.

Each other element is asked about (cantTell):

- `FOCUS_HANDLER_CALLS_BLUR` when it calls `blur()` among other code, or on another element, where whether focus is lost depends on the script;
- `FOCUS_HANDLER_MOVES_FOCUS` when it calls `focus()` on another element (`document.body.focus()`), which takes focus away as it arrives, as F55's test checks.

A handler that sends focus somewhere (a focus-trap sentinel, a redirect) is the moves case and is asked about, never failed: the rule reads the handler's text, not what the page does, and a person can confirm it by tabbing to the element.

**What a finding reports.**

- `reasonCode`: `FOCUS_HANDLER_BLURS_SELF`, `FOCUS_HANDLER_CALLS_BLUR` or `FOCUS_HANDLER_MOVES_FOCUS`.
- `handler`: the onfocus attribute's value, whitespace collapsed, up to 120 characters; a longer one is cut and ends in `…`.
- `tabbable`: whether the element is in the tab order. One that is not can still receive focus from a click or a script.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `FOCUS_HANDLER_BLURS_SELF` | fail, cantTell | The element's onfocus handler does nothing but call blur() on it, so focus is removed as it arrives; it fails in the tab order and is asked about outside it. | WCAG 2.1.1; WCAG 2.1.3; WCAG 2.4.7; WCAG 2.4.13; F55 |
| `FOCUS_HANDLER_CALLS_BLUR` | cantTell | The element's onfocus handler calls blur() among other code or on another element; whether focus is lost depends on the script. It leans fail when the element is in the tab order and blur() is called on it as a statement of its own, outside any condition or callback, with no return before it. | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled); WCAG 2.4.7 (not settled); WCAG 2.4.13 (not settled); F55 |
| `FOCUS_HANDLER_MOVES_FOCUS` | cantTell | The element's onfocus handler calls focus() on another element, so focus may move away as it arrives. It leans pass when the element is a focus-trap sentinel (a plain, empty, unnamed element in the tab order, in or beside a dialog, or at the edge of a container holding focusable content), and fail when it is a visible control with a name, in the tab order, that calls focus() as a statement of its own, outside any condition or callback. | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled); WCAG 2.4.7 (not settled); WCAG 2.4.13 (not settled); F55 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| critical | `focusLost` | A script takes focus away from the element as it receives it, with blur() or with focus() on another element. | A person using a keyboard can't keep focus on the element, so they can't operate it or see where they are. |

### `focus-order-semantics`

**Elements added to the tab order should have interactive semantics**

manual · no formal WCAG SC mapping · confidence medium · default severity minor

Flags elements with tabindex &gt;= 0 whose explicit role is a non-interactive structural/document role (e.g. heading, list, note, presentation), for manual review.

**Applies to.** Elements with an explicit `tabindex` of `0` or greater (in the tab order) AND an explicit `role` attribute that resolves to one of a curated set of clearly non-interactive, structural/document roles. The attribute is a fallback list: its first known, non-abstract token, in any case, is the role (role="foo HEADING" is a heading, role="foo" is no role).

**Expectation.** An element placed in the tab order on purpose should communicate why it's focusable: a role like `heading`, `list`, `note`, or `presentation` gives assistive technology no interactive semantic to announce, which is confusing for keyboard users who land on it and get no indication of what activating it (if anything) would do.

**What a finding reports.**

- `tabindex`: the element's `tabindex`, as a number (0 or greater).
- `role`: the non-interactive role the element carries.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TABBABLE_WITH_NON_INTERACTIVE_ROLE` | cantTell | The element is in the tab order but carries a non-interactive role, so a keyboard user who reaches it is not told what it does. It leans pass when the element scrolls (overflow auto or scroll and content measured larger than its box) or is a document inside an application, with no click or key handler; it leans fail when a click or key handler is on it and neither holds. | WCAG 2.4.3 (best practice); WCAG 4.1.2 (best practice) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `noInteractiveRole` | An element in the tab order has a role that is not interactive. | A keyboard user stops on it and is not told what it is: an extra stop that slows them down a little. |

### `form-control-label-quality`

**Form field labels should be descriptive and distinguishable**

manual · WCAG 2.4.6 (AA) · confidence medium · default severity serious

Flags a visible form-field label that is a placeholder ("Label", "Field"), or that repeats another field's label with no visible context (heading, legend, or row) telling the two apart. English placeholders are always recognized, and German, Spanish, French or Japanese ones when the field is in that language.

**Applies to.** Visible form fields: native `input` (excluding hidden and the button-like types), `select`, `textarea`, or an element with one of the ARIA widget roles ACT cc0f0a lists (checkbox, combobox, listbox, menuitemcheckbox, menuitemradio, radio, searchbox, slider, spinbutton, switch, textbox; the first real role token of the role attribute, in any case) that carry a visible programmatic label: a `<label>` association, or the elements `aria-labelledby` points at. A field named only by `aria-label`/`title` has no visible label to judge and is out of scope here (its labelling mechanism is `form-control-programmatic-label-quality`'s concern, its presence `form-control-programmatic-label-present`'s). A custom element whose ElementInternals give it one of those roles (this.attachInternals().role), with no role attribute naming another, counts as a native element with that role does. Finding nothing to ask about, it reports notApplicable, not pass: it applies only to what its check flags, and finding nothing there doesn't show that all is well.

**Expectation.** The visible label text (a) is not a placeholder left in the markup ("label", "field", "enter text", ...), (b) is not shared with another field that no visible context tells apart (the same "Name" twice, with nothing visible on screen saying which is shipping and which is billing), and (c) is the whole of the field's programmatic label, not the visible fragment of a label whose descriptive part is hidden.

**What a finding reports.**

- `label`: the visible label text of the field.
- `sharedWithFields`: on `DUPLICATE_LABEL_TEXT`, the first three of those other fields, as the message names them (`#last (name="last")`).
- `sharedWith`: how many other fields have the same label with nothing visible telling them apart, a count. 0 when no other field shares it.
- `hiddenLabelParts`: how many parts of the field's label are hidden from sight, a count. 0 when the whole label is visible.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `DUPLICATE_LABEL_TEXT` | cantTell | The field's visible label is the same as another field's, with no visible legend, heading or row text telling them apart, nor, for radio buttons and checkboxes, the question their group answers. A label of punctuation alone ("*", ":") has no words to share, and is never another field's. A combobox and its own popup (a listbox it references through aria-controls or aria-owns, or that references the combobox so) are one field, and never each other's duplicate. It leans pass when each field is in a form of its own with the same name, type and action (copies of one widget), and fail when they are fields of one form with different names (not radio buttons or checkboxes); otherwise no lean. | WCAG 2.4.6 (not settled); G131; ACT cc0f0a |
| `PARTIALLY_HIDDEN_LABEL` | cantTell | Part of the field's programmatic label is hidden from sight, so the visible part may not identify the field on its own. | WCAG 2.4.6 (not settled); G131; ACT cc0f0a |
| `PLACEHOLDER_LABEL_TEXT` | cantTell | The field's visible label is generic placeholder text, such as "label" or "enter text", rather than a description of the field. It leans fail when the label is a phrase only a template leaves ("label", "enter text", "untitled"); words that can be a real field's name ("text", "value", "test") have no lean. | WCAG 2.4.6 (not settled); G131; ACT cc0f0a |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `placeholderLabel` | The field's visible label is template text, such as "label" or "enter text", not a description of the field. | No one is told what the field asks for, so a person has to guess what to enter. |
| moderate | `notDistinct` | The field's visible label repeats another field's, or part of its label is hidden from sight. | The label says what kind of field it is, but not which one, so a person has to tell it from its neighbours. |

### `form-control-programmatic-label-present`

**Form controls must have a programmatic label**

automatic · WCAG 1.3.1, 3.3.2, 4.1.2 (A) · confidence medium · default severity serious

Checks that form controls have a programmatic label via &lt;label&gt;, aria-label, aria-labelledby, title, or placeholder.

**Applies to.** Applies to &lt;input&gt;, &lt;select&gt; and &lt;textarea&gt; elements included in the accessibility tree, excluding the input types hidden, submit, reset, button and image, which take their name from a value or alt attribute rather than from a label. A control whose role attribute resolves (first token naming a known role, case-insensitively) to an explicit ARIA widget role is out of scope, button, checkbox, combobox, listbox, textbox, slider and the rest of ROLE_OWNED_ELSEWHERE each have a naming rule of their own, and role="presentation"/"none" removes a control unless it is still tabbable.

**Expectation.** Each applicable control carries a programmatic label by one of the mechanisms helpers.getLabelMethod resolves, in its priority order: an associated &lt;label&gt;, aria-labelledby, aria-label, title, then placeholder. Any of the five satisfies this rule. Whether the weaker two are an appropriate primary label is a separate question, asked by form-control-programmatic-label-quality.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `missing_programmatic_label` | fail | The form field has no programmatic label from a label element, aria-labelledby, aria-label, title or placeholder; aria-placeholder alone does not count. | WCAG 4.1.2; WCAG 1.3.1; WCAG 3.3.2; H44; F68; accname 1.2; HTML-AAM 4.1.1; ACT e086e5 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `labelMissing` | The form field has no programmatic label. | Screen reader users can't tell what the field asks for without working it out from what is around it, and speech input users can't call it by name. |

### `form-control-programmatic-label-quality`

**Form controls should have a label shown on screen**

manual · WCAG 3.3.2 (A) · confidence medium · default severity serious

Flags form controls whose accessible name comes from placeholder, title, aria-label, or aria-labelledby pointing only at hidden text, none of which is a label shown on screen. Prefer a visible &lt;label&gt;, or aria-labelledby pointing at visible text.

**Applies to.**

Applies to labelable native form controls exposed to assistive technologies:

- input (excluding type=hidden|submit|reset|button|image)
- select
- textarea

role="presentation"/"none" are excluded only when not focusable. A control not drawn on screen is excluded: transparent (opacity 0, its own or an ancestor's) or clipped away (as visually hidden text is), as a checkbox hidden behind a styled toggle is. It has no visible label to judge; its visible stand-in does. Only controls that have a programmatic name count: a control with none is form-control-programmatic-label-present's finding, not a question about how good its name is.

**Expectation.**

If a control has a programmatic name, it should not come ONLY from:

- placeholder (non-empty)
- title (non-empty)
- aria-label
- aria-labelledby whose every referenced element is unrendered (hidden, display:none, visibility:hidden)

Prefer an associated &lt;label&gt; or aria-labelledby pointing at visible text.

**What a finding reports.**

- `labelMethod`: where the control's label comes from: `placeholder`, `title`, `aria-label` or `aria-labelledby`.
- `reasonCode`: `label_from_placeholder_primary`, `label_from_title_primary`, `label_from_aria_label_only` or `label_from_hidden_labelledby`.
- `sourceText`: the label text, up to 120 characters.
- `labelledbyTargets` (`label_from_hidden_labelledby`): the elements aria-labelledby points at (`#id`), with `hiddenBy` and, when an ancestor carries it, `hiddenByElement`, for a single target.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `label_from_aria_label_only` | cantTell | The field's name comes from aria-label, which is not shown on screen, so whether a visible label sits next to it needs checking. | WCAG 3.3.2 (not settled); H44 |
| `label_from_hidden_labelledby` | cantTell | The field's name comes from aria-labelledby pointing only at hidden elements, so no label it names is shown on screen. | WCAG 3.3.2 (not settled); H44 |
| `label_from_placeholder_primary` | cantTell | The field's only label is its placeholder, which disappears once someone types. | WCAG 3.3.2 (not settled); H44; HTML-AAM 4.1.1 |
| `label_from_title_primary` | cantTell | The field's only label is its title, which is shown only on mouse hover. | WCAG 3.3.2 (not settled); H44; HTML-AAM 4.1.1 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `placeholderOnly` | The field's only label is its placeholder, which disappears once someone types. | The label shows until someone types; after that, people who see the page must remember it or clear the field to read it again. |
| serious | `noVisibleLabel` | The field shows no label: its name comes only from aria-label, hidden elements or a title. | Screen readers read its name, but people who see the page get no label and have to work out what to enter from what is around it. |

### `form-control-single-label`

**Form controls should not have multiple labels**

automatic · WCAG 3.3.2 (A) · confidence high · default severity moderate

Checks that a form control is associated with at most one &lt;label&gt; (by wrapping or by label[for]).

**Applies to.** Applies to labelable form controls (input, excluding hidden/submit/reset/button/image; select; textarea).

**Expectation.**

At most one &lt;label&gt; that can contribute to the control's accessible name is associated with it, as HTML's labeled control defines: a &lt;label for="..."&gt; whose value is the id of the first element with that id in the label's own tree, or a wrapping &lt;label&gt; without `for` whose first labelable descendant is the control (a label that both wraps and self-references via for counts once). Graded by whether the surplus labels actually compete for the name:

- PASS when an override (aria-labelledby / aria-label) supersedes every native &lt;label&gt;: the labels then contribute nothing to the name, so they cannot be ambiguous. A visible-label-vs-name mismatch is SC 2.5.3 Label in Name's concern, not this rule's.
- CANTTELL when two or more non-empty labels compete and there is no override: browsers join their text, in DOM order, into one name, and only a person can tell whether that joined name still makes sense ("Address Mailing address") or reads as noise.
- CANTTELL when one non-empty label is joined by empty label association(s) and there is no override: the name usually resolves to the real label, but handling of the empty association is not guaranteed across user agents.

All-empty associations with no override are a missing-name case (the sibling rule form-control-programmatic-label-present), not an ambiguity, so this rule stays silent.

**What a finding reports.**

- `labelCount`: how many labels are associated with the control. On the competing-labels case, only the non-empty ones are counted; on the empty-label case, the empty ones are counted too.
- `contributingLabelCount` (the empty-label case): how many of those labels have text, and so give the control its name.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `FORM_FIELD_MULTIPLE_LABELS` | cantTell | Two or more labels with text name the field, and no aria-label or aria-labelledby overrides them; browsers join them into one name, which a person judges. It leans pass when the labels repeat each other (one's words appear in another) or the extra ones only mark the field as required. | HTML-AAM 4.1.1; WCAG 3.3.2 (not settled); WCAG 4.1.2 |
| `FORM_FIELD_EXTRA_EMPTY_LABEL` | cantTell | One label with text and one or more empty label associations, with no override. It leans pass: browsers join the labels' text, so the empty one adds nothing. | HTML-AAM 4.1.1; WCAG 3.3.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `labelsJoined` | Two or more labels with text name the field, and nothing overrides them, so its name joins their text. | Screen reader users hear a longer, joined name that can blur what the field asks for, though the words they need are in it. |
| minor | `emptyLabelExtra` | One label with text names the field, and the other labels tied to it are empty. | The field's name is still its one visible label, so the empty labels change little for anyone using it. |

### `form-group-name-present`

**Radio buttons and checkboxes that share a name should be in a named group**

manual · WCAG 1.3.1 (A) · confidence medium · default severity serious

Asks about radio buttons, or checkboxes, that share a name but sit in no &lt;fieldset&gt; with a &lt;legend&gt; and no group or radiogroup with an accessible name, so the question they answer may be tied to none of them.

**Applies to.** Groups of two or more radio buttons, or of two or more checkboxes, that share a non-empty `name` (compared as written) in the same form owner (the same `<form>`, or none, in the same document or shadow root), each in the accessibility tree. A single checkbox, or one radio button alone with its name, is no group.

**Expectation.** The options are in a group whose name says what they are for: an element that contains them all and is a `<fieldset>` named by its `<legend>` (or by aria-label, aria-labelledby or title), or an element with `role="radiogroup"` or `role="group"` and an accessible name. Then pass. Otherwise the question they answer may be shown only as text above them, tied to none of them, and is asked about (cantTell): each option's own label may still say all a person needs, which only a person can tell. Radio buttons sharing a name are one control a person picks from, so they lean fail; checkboxes sharing a name may be fields a script names alike, so they have no lean. Radio buttons that are each in a named group, but not all in one, are asked about with no lean: they may be one choice split over two groups, or two choices given the same name by mistake. If some of them are in no named group, they are asked about as options in no named group, pointing at the first of those. Checkboxes each in a named group, but not all in one, are asked about the same way, with no lean; checkboxes only some of which are in a named group are asked about as checkboxes in no named group.

**What a finding reports.**

- `name`: the `name` the options share, up to 60 characters.
- `count`: how many options share it.
- `inputType`: `radio` or `checkbox`.
- `groups` (`RADIO_GROUP_SPLIT` and `CHECKBOX_GROUP_SPLIT` only): the names of the groups the options sit in, in document order, each up to 40 characters.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `RADIO_GROUP_NO_NAME` | cantTell | Radio buttons that share a name sit in no fieldset with a legend and no group or radiogroup with a name. It leans fail: a set of radio buttons is one choice, and nothing names what it is a choice of. | WCAG 1.3.1 (not settled); H71; ARIA17 |
| `RADIO_GROUP_SPLIT` | cantTell | Radio buttons that share a name are each in a named group, but the groups differ, so the browser's one choice is split over them. No lean: they may be one choice that belongs in one group, or separate choices that need their own names. | WCAG 1.3.1 (not settled); H71; ARIA17 |
| `CHECKBOX_GROUP_NO_NAME` | cantTell | Checkboxes that share a name sit in no fieldset with a legend and no group with a name; whether they answer one question that needs a name is for a person to judge. | WCAG 1.3.1 (not settled); H71; ARIA17 |
| `CHECKBOX_GROUP_SPLIT` | cantTell | Checkboxes that share a name are each in a named group, but the groups differ. No lean: they may answer one question that belongs in one group, or separate questions whose fields a script names alike. | WCAG 1.3.1 (not settled); H71; ARIA17 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `groupUnnamed` | Radio buttons or checkboxes that answer one question have no group name saying what it is, or are split over groups with different names. | A screen reader user hears the options without the question they answer, and has to find it in the text around them. |

### `heading-order`

**Heading levels must not skip a level**

automatic · no formal WCAG SC mapping · confidence high · default severity moderate

Checks that heading levels increase by at most one at a time in document order.

**Applies to.** Applies whenever the page contains two or more heading elements (native &lt;h1&gt;-&lt;h6&gt;, or explicit role="heading" with aria-level). Headings in an area excluded with `excludeSelectors` are part of the outline, as readers meet it, and are never reported on. A valid aria-level (an integer from 1 to 9, read as browsers read it: the leading integer, so "2.5" is 2) gives a heading its level, as browsers expose it; any other value is ignored (ARIA 1.2, and Chromium for levels above 9). Without one, a native &lt;hx&gt; takes its tag level, also with role="heading", and any other heading the ARIA default, level 2. A native &lt;hx&gt; marked role="none" or "presentation" is still a heading when it can take focus or carries a global ARIA attribute, as WAI-ARIA's presentational roles conflict resolution has browsers ignore that role then. A custom element whose ElementInternals give it the heading role (this.attachInternals().role) counts as role="heading" does, at the level its aria-level attribute or its internals' ariaLevel give.

**Expectation.** In the order assistive technology reads the page, each heading's level is no more than one greater than the level of the previous heading exposed to assistive technology. Jumping deeper by more than one level (e.g. an &lt;h1&gt; followed directly by an &lt;h3&gt;, skipping &lt;h2&gt;) breaks the document outline assistive technology users rely on when navigating by heading. Going back to a shallower level at any point is always fine.

**What a finding reports.**

- `fromLevel`: the level of the previous exposed heading (3 for an &lt;h3&gt;).
- `toLevel`: this heading's level, more than one deeper than `fromLevel`.
- `previousText`, `previousSelector`: the previous exposed heading, its text (shortened) and a selector for it.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `HEADING_ORDER_SKIPPED_LEVEL` | fail | A heading is more than one level deeper than the previous heading exposed to assistive technology, skipping a level. | G141 (best practice); WAI-ARIA 1.2 heading role |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `skippedLevel` | A heading is more than one level deeper than the heading before it. | A screen reader user moving by headings may think a section is missing or misread how the sections nest, though the content can still be read. |

### `heading-quality`

**Heading text should be descriptive, not a placeholder**

manual · WCAG 2.4.6 (AA) · confidence medium · default severity moderate

Flags headings whose accessible name is a placeholder rather than a description of the content that follows: a generic word ("Heading", "Untitled"), a numbered template slot ("Section 2"), a filename, or a URL. English phrases are always recognized, and German, Spanish, French or Japanese ones when the heading is in that language.

**Applies to.** Elements with a heading role (native &lt;h1&gt;-&lt;h6&gt;, or any element whose role attribute resolves to heading: the first token naming a known role, matched case-insensitively) that are included in the accessibility tree and have a non-empty accessible name. A heading with no name at all is `empty-heading`'s concern, not this rule's. A custom element whose ElementInternals give it the heading role (this.attachInternals().role), with no role attribute naming another, counts as a native element with that role does.

**Expectation.** The heading's accessible name, normalized (whitespace-collapsed, case-folded, trailing punctuation stripped), is not a placeholder left in the markup: a known generic word ("heading", "title", "untitled", "lorem ipsum", ...), a numbered template slot ("Heading 2", "Section 3"), a filename, or a URL. None of these describe the topic or purpose of the content they introduce.

**What a finding reports.**

- `name`: the heading's accessible name, with whitespace collapsed.
- `normalizedName`: the same name as it was matched: lower case, with trailing punctuation removed.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `PLACEHOLDER_HEADING_TEXT` | cantTell | The heading's name is a placeholder such as "heading", "lorem ipsum" or "Section 3" rather than a description of the content it introduces. It leans fail when the name is text only a template leaves ("lorem ipsum", "untitled", "heading"), not a numbered slot or a word that heads real sections. | WCAG 2.4.6 (not settled); G130; ACT b49b2e (not settled) |
| `FILENAME_LIKE_HEADING` | cantTell | The heading's name is a file name rather than a description of the content it introduces. It leans fail when the file is an image. | WCAG 2.4.6 (not settled); G130; ACT b49b2e (not settled) |
| `URL_LIKE_HEADING` | cantTell | The heading's name is a web address rather than a description of the content it introduces. | WCAG 2.4.6 (not settled); G130; ACT b49b2e (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `notDescriptive` | The heading's text is a placeholder, a file name or a web address, not a description of what follows. | Screen reader users moving by headings can't tell what the section holds from its heading, and must read into it to find out. |

### `html-lang-attr-present`

**Page language is declared**

automatic · WCAG 3.1.1 (A) · confidence high · default severity serious

Checks that the default language of the page is programmatically declared.

**Applies to.** Applies to HTML documents with a root &lt;html&gt; element. The rule evaluates the document element only and does not iterate over child nodes. Non-HTML documents or documents without a document element are not applicable. A document shown in a frame (an &lt;iframe&gt; or &lt;frame&gt; of another page) is not applicable: the page's language is the top document's.

**Expectation.** The &lt;html&gt; element has a lang attribute, or, in an XML document (XHTML served as application/xhtml+xml), an xml:lang attribute, which declares the language there as lang does in HTML. The lang attribute is not empty and its primary language subtag (the part before the first hyphen) is a registered language subtag, as ACT bf051a requires. A malformed later subtag (lang="fr-FR-!!") still identifies French, so it passes here; it is a markup validity error, not a missing language.

**What a finding reports.**

- `lang` (a language that is not valid): the `lang` attribute's value, as written.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `lang-missing` | fail | The &lt;html&gt; element has no lang attribute (nor, in an XML document, an xml:lang attribute), so the page's language is not declared. | WCAG 3.1.1; ACT b5c3f8; H57; HTML lang attribute |
| `lang-empty` | fail | The &lt;html&gt; element's lang attribute is empty or only whitespace, so it declares no language. | WCAG 3.1.1; ACT b5c3f8; H57; HTML lang attribute |
| `lang-invalid-bcp47` | fail | The primary subtag of the &lt;html&gt; element's lang attribute is not a registered language subtag. | WCAG 3.1.1; ACT bf051a; H57; HTML lang attribute (MUST); BCP 47 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `noLanguage` | The html element declares no language: no lang attribute, an empty one, or one whose primary subtag is not a registered language. | Screen readers read the page in the user's default language, which mispronounces a page in any other, so a listener must switch the language by hand to follow it. |

### `html-xml-lang-mismatch`

**lang and xml:lang must not disagree**

automatic · WCAG 3.1.1 (A) · confidence high · default severity moderate

Checks that the &lt;html&gt; element's lang and xml:lang attributes declare the same primary language, when both are present.

**Applies to.** Applies when the &lt;html&gt; element has both a non-empty lang attribute whose primary language subtag is a known one (ACT 5b7ae0) and a non-empty xml:lang attribute whose primary language subtag is a known one too (an xml:lang of "english" names no language to compare). A lang naming no known language is html-lang-attr-present's failure, not this rule's; an xml:lang with no primary subtag (a private-use "x-foo", or no tag at all) has no language to compare, as ACT's "if any exist" says.

**Expectation.** The primary language subtag (the part before the first "-") of lang and xml:lang match, case-insensitively. When both attributes are present but declare different languages, assistive technology and user agents may resolve the page's language inconsistently.

**What a finding reports.**

- `lang`, `xmlLang`: the values of the `lang` and `xml:lang` attributes, as written.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `HTML_XML_LANG_MISMATCH` | fail | The lang and xml:lang attributes on &lt;html&gt; declare different primary languages. | WCAG 3.1.1; ACT 5b7ae0; HTML lang attribute (MUST) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `conflict` | The lang and xml:lang attributes of the html element name different primary languages. | If the language browsers use is the wrong one, a screen reader reads the page with the wrong pronunciation. |

### `identical-iframes-same-purpose`

**Frames with the same name embed the same resource**

automatic · WCAG 4.1.2 (A) · confidence medium · default severity moderate

Checks that &lt;iframe&gt;/&lt;frame&gt; elements sharing an accessible name embed the same resource, since one name can only describe one resource.

**Applies to.** Applies to each set of two or more &lt;iframe&gt;/&lt;frame&gt; elements that are included in the accessibility tree and share the same non-empty accessible name, compared with whitespace collapsed and case folded, as identical-links-same-purpose compares link names. A frame named only by a mechanism that names nothing, or hidden from the accessibility tree, is not part of a set; a set needs two surviving members to exist at all.

**Expectation.** Every frame in a set resolves to the same resource. A shared name describes one resource, so two frames answering to it must embed the same one.

**What a finding reports.**

- `name`: the accessible name the frames share, as the set's first frame gives it.
- `resource`: the address this frame embeds, as an absolute URL without its fragment. Empty (`null`) when its `src` could not be resolved (`IFRAME_RESOURCE_UNRESOLVED`).
- `setSize`: how many frames share the name.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `IFRAME_RESOURCE_DIFFERS` | cantTell | Frames that share an accessible name embed different resources; a person judges whether they serve the same purpose. It leans pass when the addresses differ only in tracking or cache- busting parameters or a www. prefix, and fail when another frame embeds a different video from the same video host. | WCAG 4.1.2 (not settled); ACT 4b1c6c (not settled) |
| `IFRAME_RESOURCE_UNRESOLVED` | cantTell | A frame shares its accessible name with other frames, but its src could not be resolved to compare what it embeds. It leans as IFRAME_RESOURCE_DIFFERS does, reading the frame's data- src, data-lazy-src or srcdoc; with none of them, no lean. | WCAG 4.1.2 (not settled); ACT 4b1c6c (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `sameNameDifferentContent` | Frames share an accessible name but embed different resources, or resources that could not be compared. | Screen reader users can't tell the frames apart by name, and must enter each and read its content to find the one they want. |

### `identical-links-same-purpose`

**Links with the same accessible name should lead to the same destination**

manual · WCAG 2.4.9 (AAA) · confidence low · default severity minor

Flags groups of links that share the same accessible name but resolve to more than one distinct destination, for manual review of whether they serve the same purpose.

**Applies to.** Sets of two or more `a[href]` elements, or elements whose role attribute resolves to link (its first real role token, in any case), that share a non-empty accessible name (trimmed, whitespace-collapsed, case-folded), as in ACT b20e66. A link whose name no other link shares has nothing to be compared with. A custom element whose ElementInternals give it the link role (this.attachInternals().role), with no role attribute naming another, counts as a native element with that role does.

**Expectation.** Within a page, links that share the same accessible name are expected to serve the same purpose (i.e. resolve to the same destination, the full resolved URL, including any fragment). Same-text-different- destination links are common and frequently intentional in real sites (e.g. repeated "Read more" links per article card), so this is authored as `type: 'manual'` (cantTell-capped, never fail) rather than a hard fail, flagging a real name/destination mismatch for human judgment instead of guessing intent.

**What a finding reports.**

- `name`: the accessible name the links share, trimmed, with whitespace collapsed and in lower case.
- `href`: the full URL this link leads to.
- `distinctDestinationCount`: how many different URLs the links with this name lead to, a count of 2 or more.
- `otherDestinations`: the other addresses the links with this name lead to, the first ten, as the message shows them (a path on the page's own site).
- `linkKind`: what this link is made of (`helpers.getLinkKind`): `svg` for an `<a>` in SVG; `image` for an `<area>`, or a link whose content is only images (`<img>`, `<svg>`, `<object>`, `<canvas>`, `role="img"`); `composite` for text and an image; `text` otherwise, a link with no content (named by its attributes) included.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `SAME_NAME_DIFFERENT_DESTINATION` | cantTell | Links that share an accessible name lead to two or more different URLs; a person judges whether they serve the same purpose. It leans pass when the destinations are equal without tracking parameters, an index file, a trailing slash and the scheme, and fail when the name is generic ("read more") and the paths differ. | WCAG 2.4.9 (not settled); ACT b20e66; ACT fd3a94 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `differentPurpose` | Links with the same name lead to destinations that serve different purposes. | Each link still works and its context usually says where it leads; only a list of the links out of context is ambiguous. |

### `iframe-focusable-content`

**Frames with tabindex="-1" must not contain focusable content**

automatic · WCAG 2.1.1, 2.1.3 (A, AAA) · confidence high · default severity critical

Checks that same-origin &lt;iframe&gt;/&lt;frame&gt; elements with tabindex="-1" do not contain focusable content, which keyboard users cannot reach: the negative tabindex takes the frame’s whole content out of the tab order.

**Applies to.** Applies to &lt;iframe&gt;/&lt;frame&gt; elements with an explicit negative tabindex, whose embedded document is same-origin and reachable via contentDocument. A cross-origin or otherwise unreachable frame can't be looked into, so nothing is asserted about it.

**Expectation.** The frame's embedded document contains no element in its sequential focus navigation order. A negative tabindex on the &lt;iframe&gt; takes its whole browsing context out of the tab order: Tab skips everything inside, so a link or control there cannot be reached by keyboard (ACT akn7bn; in Chromium, Tab goes from the element before the frame to the one after it). An element is in the order by HTML's rules, read in the frame's own document: not when disabled (:disabled, which counts a disabled &lt;fieldset&gt; but not its first &lt;legend&gt;) or inert; a tabindex that parses as an integer decides, and an invalid one ("", "abc") is ignored; otherwise links with href, form controls but hidden inputs, frames, media with controls, an &lt;area&gt; of an image map a rendered &lt;img&gt; uses (usemap matched exactly), the first &lt;summary&gt; of a &lt;details&gt; and editing hosts (contenteditable "", "true" or "plaintext-only") are. Exception: an iframe with both a `width` and `height` HTML attribute of 2px or less (a common "tracking pixel" pattern) cannot render any perceptible content, so focusable content inside it never satisfies ACT akn7bn's "visible" requirement and doesn't count.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `IFRAME_TABINDEX_NEGATIVE_CONTENT_FOCUSABLE` | fail | A frame with a negative tabindex holds content in the tab order, which Tab skips, so a keyboard user cannot reach it. | WCAG 2.1.1; WCAG 2.1.3; ACT akn7bn; HTML sequential focus navigation |
| `IFRAME_TABINDEX_NEGATIVE_CONTENT_RUNTIME_REDIRECT` | cantTell | A frame with a negative tabindex holds one focusable element, but focus moved straight on from it, so keyboard access is checked in a real browser. It leans pass when that element is an empty focus guard (a plain element made focusable by tabindex alone, with no text, content, name or role) and focus left the frame. | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled); ACT akn7bn (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| critical | `unreachable` | A frame with a negative tabindex holds a link, a control or another element in the tab order. | Tab skips everything in the frame, so a person using a keyboard can't reach or operate what it holds. |

### `iframe-name-present`

**Frames have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity moderate

Checks that &lt;iframe&gt;/&lt;frame&gt; elements expose a non-empty accessible name via aria-label, aria-labelledby, or the title attribute.

**Applies to.** Applies to &lt;iframe&gt;/&lt;frame&gt; elements that are eligible for the accessibility tree (isAccTreeEligible) AND reachable by sequential focus navigation, both conditions required, and that the author has not marked as decorative with role="none"/"presentation".

**Expectation.** The element has a non-empty accessible name via aria-labelledby, aria-label, or the title attribute. Unlike most interactive elements, an iframe's name is never derived from its rendered content (the embedded document is a separate browsing context), this mirrors dialog-name-present's "name-from-author-only" reasoning.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `IFRAME_NAME_MISSING` | fail | A focusable iframe or frame has no accessible name from aria-labelledby, aria-label or title. | WCAG 4.1.2; H64; ACT cae760; HTML-AAM iframe element; accname 1.2 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `nameMissing` | A focusable frame has no accessible name. | Screen reader users reach the frame without knowing what it holds, and must enter it and read its content to find out. |

### `iframe-title-unique`

**Frame title uniqueness (deprecated)**

automatic · WCAG 4.1.2 (A) · confidence high · default severity minor

Deprecated since 1.8.0 and always notApplicable: whether frames sharing a name embed the same resource is checked by identical-iframes-same-purpose.

**Applies to.** Nothing. The rule is deprecated and reports notApplicable on every page. Its id stays in the catalog, with meta.deprecated set and deprecation.replacedBy naming the successor, so a runOnly list, a stored baseline or an open Code Scanning alert that holds the id keeps resolving until the file is removed in 2.0.0 (docs/API_STABILITY.md, "Rule-ID deprecation policy").

**Expectation.** None. The check this rule used to make, that no two frames share a title attribute, is not a WCAG 4.1.2 requirement: the criterion asks that a frame's name be programmatically determinable, not unique, and ACT rule 4b1c6c accepts identical names on frames that embed equivalent resources. identical-iframes-same-purpose asks the question 4b1c6c does ask, of the computed accessible name, which for a frame is the title attribute unless aria-label or aria-labelledby overrides it.

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `retired` | Never: the rule is deprecated and reports nothing; identical-iframes-same-purpose asks whether frames that share a name embed the same content. | A rule that reports nothing has no finding to grade. |

### `image-of-text`

**Text should be real text, not an image of text**

manual · WCAG 1.4.5 (AA) · confidence low · default severity moderate

Asks about images that markup shows are likely to hold text (an &lt;input type="image"&gt;, or an &lt;img&gt; showing an SVG with &lt;text&gt;), whether that text could be real text.

**Applies to.**

Applies to two kinds of image that markup shows are likely to hold text, when they are rendered:

- an &lt;input type="image"&gt;, a button drawn as an image, which nearly always carries its label as text in the image;
- an &lt;img&gt; whose source is an SVG data URL whose markup holds a &lt;text&gt; element: the text is drawn as part of the image, which can't be restyled as text can.

Other images are not asked about: whether an image holds text is in its pixels, which a scan of the markup doesn't see. An inline &lt;svg&gt; with &lt;text&gt; is real text, and is out of scope (ACT 0va7u6). Finding nothing to ask about, it reports notApplicable, not pass: it applies only to what its check flags, and finding nothing there doesn't show that all is well.

**Expectation.** Text that can be real text is real text, styled with CSS, rather than an image of text, unless the image can be customized to the user's needs or the particular presentation of the text is essential, as in a logo (WCAG 1.4.5).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `IMAGE_BUTTON_TEXT_REVIEW` | cantTell | An &lt;input type="image"&gt; draws its button as an image; a person checks whether the image holds text that could be real text. | WCAG 1.4.5 (not settled); G140; C22; ACT 0va7u6 |
| `SVG_IMAGE_TEXT_REVIEW` | cantTell | An &lt;img&gt; shows an SVG whose markup holds &lt;text&gt;, drawn as part of the image; a person checks whether that text could be real text. | WCAG 1.4.5 (not settled); G140; C22; ACT 0va7u6 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `imageOfText` | The image shows text that could be real text. | People who enlarge text or change its colours or spacing can't do so for this text, and it blurs when zoomed, though it can still be read. |

### `image-redundant-alt`

**Image alt text must not duplicate adjacent visible text**

manual · no formal WCAG SC mapping · confidence medium · default severity minor

Checks that an &lt;img&gt; alt text is not identical to other visible text already present in its immediate parent element.

**Applies to.** Applies to &lt;img&gt; elements with non-empty alt text whose immediate parent element, or the link or button around them, also has other visible text content (commonly an &lt;a&gt; or &lt;button&gt; wrapping both an icon image and a text label). Finding nothing to ask about, it reports notApplicable, not pass: it applies only to what its check flags, and finding nothing there doesn't show that all is well.

**Expectation.** The image's alt text is not the same (case-insensitive, normalized) as the other visible text already in the same parent, or in the same link or button. When both are present, assistive technology announces the same words twice for a single control (e.g. an icon-plus-text link where the icon's alt duplicates the link text).

**What a finding reports.**

- `alt`: the image's alt text, with spacing collapsed. It matches the text next to it.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `IMAGE_ALT_REDUNDANT` | cantTell | An image's alt text repeats the visible text next to it in the same parent, link or button, so the same words may be read twice. It leans fail when the image has no role="none" or "presentation": the page states the repetition, and a best practice never fails. | HTML img alt (best practice); H2 (best practice) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `repeated` | The image's alt text repeats the text beside it. | Screen reader users hear the same words twice: tedious, but nothing is lost. |

### `img-alt-decorative`

**Excluded &lt;img&gt;/&lt;canvas&gt;/&lt;svg&gt; must be decorative (manual review)**

manual · WCAG 1.1.1 (A) · confidence medium · default severity critical

Flags &lt;img&gt;, &lt;canvas&gt; and &lt;svg&gt; elements excluded from the accessibility tree (aria-hidden, role="none"/"presentation", empty alt, or an unlabeled svg/canvas) for human review that they are purely decorative.

**Applies to.** Applies to visible &lt;img&gt;, &lt;canvas&gt; or &lt;svg&gt; elements excluded from the accessibility tree by any of: an aria-hidden ancestor-or-self, an explicit role="none"/"presentation" not overridden by focusability, an &lt;img alt=""&gt; (the native decorative marker, same focusability override; only a literally empty alt, so alt=" " is not one), an unlabeled &lt;svg&gt; whose implicit role is graphics-document, restated by role="graphics-document" or not (no img/graphics-symbol role, aria-name, direct child &lt;title&gt;/&lt;desc&gt; with text wherever it is among the children, or focusability), or an unlabeled &lt;canvas&gt; with no explicit role at all. An element is skipped when an ancestor whose name stands for its content has an author-supplied name (aria-label, aria-labelledby, title, or an associated &lt;label&gt;): that name replaces what the image would have said (the common case: an icon-only button named with aria-label). Such an ancestor has a role named from its content (link, button, heading, cell, option, tab, treeitem, menuitem...) or with presentational children (img, slider, progressbar...). ACT e88epe skips the element under any ancestor named from author; this rule still asks under a named landmark, figure, group, region, dialog or composite widget (listbox, menu, grid...), whose name labels a container and says nothing of what an image in it shows: `<figure aria-label="Photo: DR">` credits a photo. A link or button named by its text does not exempt an image beside the text either: a file-type, external-link or rating icon can say what the text does not, and ACT keeps it applicable. An element in an [inert] subtree, or behind an open modal dialog, is left out as other hidden content is, as img-alt-present leaves it out: it takes no interaction and no assistive technology gets it.

**Expectation.** Human review is required to confirm the excluded element is purely decorative and conveys no information a user would otherwise miss.

**What a finding reports.**

- `element`: `img`, `svg` or `canvas`.
- `sameImageCount`: how many of this result's findings show the same image, this one included: an &lt;img&gt; with the same current source (`currentSrc`, else `src`), or an inline &lt;svg&gt; with the same root attributes that change its rendering (viewBox, width, height, class, style, fill, stroke, color) and the same markup. 1 for a canvas, an image with no source or markup to compare, or a lazy-loaded &lt;img&gt; whose `data:` placeholder stands in for a `data-src` or `data-srcset`.
- `sameImageFirst`: true on the first of them in document order, so a reader can review one copy and count the rest.
- `sameImageGroup`: on the findings of an image shown more than once, a number they share, from 1 in document order; absent for the others.
- `reasonCode`: `IMAGE_ONLY_CONTROL_CONTENT` when the image is the only content of a link or button (no text and no other image in it): the control then has no name from it, whether or not it decorates, with `controlContent` naming the control's role (`link` or `button`). `EXCLUDED_ELEMENT_REVIEW` otherwise.
- `excludedBy`: what hides it: `hidden-ancestor` (an ancestor's aria-hidden, with `hiddenBy` and `hiddenByElement`), `hidden` (its own), `role` (role none/presentation), `empty-alt`, `unnamed-svg` or `unnamed-canvas`; `alt` quotes a non-empty alt that is never read.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `EXCLUDED_ELEMENT_REVIEW` | cantTell | A visible image, &lt;svg&gt; or &lt;canvas&gt; is hidden from assistive technology, and a person checks that it is purely decorative. It leans pass when the element is 2 px or less wide or high, or is an &lt;img&gt; whose file is named as a spacer (spacer.gif, blank.png, 1x1.gif). | WCAG 1.1.1 (not settled); H67; ACT e88epe |
| `IMAGE_ONLY_CONTROL_CONTENT` | cantTell | An image hidden from assistive technology is the only content of a link or button, so the control gets no name from it. It leans fail: the control has no author name either (aria-label, aria-labelledby, title or label), so nothing in it names it. | WCAG 1.1.1 (not settled); F89; ACT e88epe |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `notDecorative` | The image hidden from assistive technology conveys information. | A screen reader user does not get what the image conveys, unless nearby text says the same. |
| critical | `controlUnnamed` | The hidden image is the only content of a link or button that has no other name. | A screen reader user is not told what the link or button does, so can't choose to use it. |

### `img-alt-present`

**&lt;img&gt; must have an alt attribute**

automatic · WCAG 1.1.1 (A) · confidence high · default severity serious

Checks that &lt;img&gt; elements provide an alt attribute to support a text alternative mechanism.

**Applies to.** Applies to &lt;img&gt; elements included in the accessibility tree. Images with role="presentation" or role="none" are excluded only when they are not focusable and have no global ARIA attribute, since presentational roles conflict resolution gives either one back its img role. Hidden images are excluded whether or not they are focusable.

**Expectation.** Each applicable &lt;img&gt; element has an alt attribute. The alt attribute may be empty (alt="").

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_MISSING` | fail | An &lt;img&gt; has no alt attribute (or one with only spaces) and no name from aria-label, aria-labelledby or title. | WCAG 1.1.1; H37; F65; ACT 23a2a8; HTML img alt (MUST) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `noTextAlternative` | An image has no alt attribute and no name from aria-label, aria-labelledby or title. | A screen reader user gets no text for what the image shows, so its content is lost to them unless nearby text says the same. |

### `img-alt-quality`

**&lt;img&gt; alt text must be appropriate (manual review)**

manual · WCAG 1.1.1 (A) · confidence medium · default severity serious

Flags &lt;img&gt; elements with non-empty alt text for human review of appropriateness, and says when the alt looks like a file name, a web address, a placeholder, an "image of" opening or is very long.

**Applies to.** Applies to &lt;img&gt; elements whose alt attribute is present and non-empty. The element must be included in the accessibility tree, and a role attribute resolving to presentation/none (its first token naming a known role, matched case-insensitively) takes it out of scope unless it is focusable, which restores its role. An &lt;img&gt; with no alt at all is img-alt-present's failure, and one with alt="" is img-alt-decorative's review.

**Expectation.** Human review is required to confirm that the provided text alternative is accurate and appropriate. Alt text that looks like something other than a description gets its own summary and hint: a file name (or alt equal to the image's own file name), a web address, only symbols (such as "★★★★☆"), a placeholder or generic word such as "image" or "TBD", an opening that says it is an image ("image of", "photo of"), or alt longer than 150 characters. Every finding is still `cantTell`: each of these can be right in context.

**What a finding reports.**

- `alt`: the image's alt text.
- `altSignal`: what made the alt text look suspicious, on those findings only: `file-name`, `url`, `symbols`, `placeholder`, `redundant-prefix` or `too-long`. Absent on a finding with ordinary alt text. When several apply, the first in that order is reported.
- `length`: the alt text's length in characters, on `too-long` only.
- `limit`: the length above which alt counts as too long (150), on `too-long` only.
- `nameSource`, `name` (and `labelledbyIds`): when aria-label or aria-labelledby names the image in place of its alt, where the name comes from and what it is; the message then quotes that name.
- `reasonCode`: `IMAGE_ONLY_CONTROL_CONTENT` when the image is the only content of a link or button (no text and no other image in it), so its alt is the control's name (H30), with `controlContent` naming the control's role (`link` or `button`); `TEXT_ALTERNATIVE_REVIEW` otherwise.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_REVIEW` | cantTell | An &lt;img&gt; has non-empty alt text, and a person checks that it conveys what the image shows. It leans fail when the alt is a file name, a web address or a placeholder word (`altSignal`). | WCAG 1.1.1 (not settled); H37; ACT qt1vmo |
| `IMAGE_ONLY_CONTROL_CONTENT` | cantTell | The image is the only content of a link or button, so its alt text is the control's name and should say what the control does. It leans fail when the alt is a file name or a placeholder word. | WCAG 1.1.1 (not settled); H30; ACT qt1vmo |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `notEquivalent` | The alt text does not convey what the image shows or, for an image that is a link's or button's only content, what the control does. | A screen reader user does not get what the image conveys, unless nearby text says the same. |

### `input-image-alt-decorative`

**&lt;input type="image"&gt; with alt="" must be appropriate (manual review)**

manual · WCAG 1.1.1 (A) · confidence medium · default severity serious

Flags &lt;input type="image"&gt; elements with empty alt for human review (usually not appropriate for functional controls).

**Applies to.** Applies to &lt;input type="image"&gt; elements whose alt attribute is present but empty once trimmed, and which still carry a name from another source: an ARIA name resolving to non-empty text, or a title. Without that other name there is nothing to weigh the empty alt against, and the control is input-image-alt-present's failure instead. The element must be included in the accessibility tree, and role="presentation"/"none" takes it out of scope unless it is focusable, which restores its role.

**Expectation.** Human review is required to confirm that the provided text alternative is accurate and appropriate.

**What a finding reports.**

- `name`, `nameSource`: the name the input takes in place of its alt, and where from (`aria-labelledby`, with `labelledbyIds`, `aria-label`, `internals` or `title`).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `NAME_FROM_ELSEWHERE_REVIEW` | cantTell | An image button has alt="" but takes a name from aria-label, aria-labelledby or title, and a person checks that the name says what the button does. It leans fail when that name is a file name, a web address or a placeholder word. | WCAG 1.1.1 (not settled); H36; HTML-AAM input type=image |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `notDescriptive` | The image button's name, from aria-label, aria-labelledby or title, does not say what the button does. | A screen reader user can't tell what the button does without trying it. |

### `input-image-alt-present`

**&lt;input type="image"&gt; must have an alt attribute**

automatic · WCAG 1.1.1, 4.1.2 (A) · confidence high · default severity critical

Checks that &lt;input type="image"&gt; elements provide an alt attribute to support a text alternative mechanism.

**Applies to.** Applies to &lt;input type="image"&gt; elements included in the accessibility tree.

**Expectation.** Each applicable &lt;input type="image"&gt; element has a non-empty accessible name from aria-labelledby, aria-label, alt or title. An empty name fails, whether alt is missing or empty (alt=""). An author-supplied name that equals a browser default for an image button ("Submit", "Submit Query") is not an empty name: it may describe the button, so it is reported as cantTell for a person to judge.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `missing_alt` | fail | An image button has no alt attribute and no name from aria-label, aria-labelledby or title. | WCAG 1.1.1; WCAG 4.1.2; H36; F65; ACT 59796f; HTML input type=image alt (MUST) |
| `empty_alt` | fail | An image button has an empty alt and no name from aria-label, aria-labelledby or title, so the button has no name. | WCAG 1.1.1; WCAG 4.1.2; H36; ACT 59796f; HTML input type=image alt (MUST) |
| `default_name` | cantTell | An image button's author-given name is a browser default ("Submit" or "Submit Query"), and a person checks that it says what the button does. | WCAG 1.1.1 (not settled); HTML-AAM input type=image |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `defaultName` | An image button's name is a browser default, "Submit" or "Submit Query", that does not say what the button does. | The button can still be found and pressed, but a screen reader user hears a generic name and has to work out its purpose from the form around it. |
| critical | `unnamedButton` | An image button has no alt text, or an empty one, and no name from aria-label, aria-labelledby or title. | The button has no name and no text of its own, so a screen reader user cannot tell what it does before pressing it. |

### `input-image-alt-quality`

**&lt;input type="image"&gt; text alternative must be appropriate (manual review)**

manual · WCAG 1.1.1 (A) · confidence medium · default severity serious

Flags &lt;input type="image"&gt; elements with a non-empty text alternative (alt, aria-label, aria-labelledby or title) for human review of appropriateness. Says when the name looks like a file name, a web address, a placeholder, an "image of" opening or is very long.

**Applies to.** Applies to &lt;input type="image"&gt; elements that get a non-empty text alternative from any source: aria-labelledby (resolving to text), aria-label, alt or title. An element whose alt is present but empty is left to input-image-alt-decorative, which asks about that case. The element must be included in the accessibility tree, and role="presentation"/"none" takes it out of scope unless it is focusable, which restores its role.

**Expectation.** Human review is required to confirm that the provided text alternative is accurate and appropriate. Each occurrence lists every source present (data.details.sources), so the reviewer checks each one. The name is also checked for what the img-alt-quality rule checks in an alt (helpers.getTextAlternativeSignal): a file name, a web address, only symbols, a placeholder or generic word, an opening that says it is an image, or more than 150 characters. Such a name gets its own summary and hint; the finding stays `cantTell`.

**What a finding reports.**

- `reasonCode`: `TEXT_ALTERNATIVE_REVIEW`, whatever the signal.
- `name`: the control's text alternative as announced, from the first source that gives one.
- `sources`: every source that gives a non-empty text alternative, in the order they are used for the name. One item is `aria-labelledby`, `aria-label`, `alt` or `title`.
- `altSignal`, and `length` and `limit` for `too-long`: what made the name look like something other than a description, as for img-alt-quality. Absent when the name is ordinary.
- `alt` (a control with a non-empty `alt`): the `alt` text.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_REVIEW` | cantTell | An image button has a text alternative, and a person checks that it says what the button does. It leans fail when the name is a file name, a web address or a placeholder word. | WCAG 1.1.1 (not settled); H36 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `notDescriptive` | The image button's text alternative does not say what the button does. | A screen reader user can't tell what the button does without trying it. |

### `invalid-field-error-message`

**Fields marked invalid should have a shown error message**

automatic · WCAG 3.3.1 (A) · confidence high · default severity serious

Checks that an element with aria-invalid has an error message in text: its aria-errormessage should name a shown element with text, and a field with no linked message is asked about.

**Applies to.** Elements the page shows, in the accessibility tree and not disabled, whose `aria-invalid` says they are invalid: `true`, or a value ARIA reads as `true` (anything but `false`, `grammar`, `spelling` or empty). `grammar` and `spelling` mark text, not a value a user entered.

**Expectation.**

The error is identified and described to the user in text (WCAG 3.3.1).

- `aria-errormessage` names an element that is shown and has text: pass.
- `aria-errormessage` names only elements that are hidden (`ERROR_MESSAGE_HIDDEN`): cantTell, leaning fail. ARIA requires the message to be shown while the field is invalid, and the page states it isn't; but, as for an empty message, the error may still be told in the label or next to the field, which meets 3.3.1.
- `aria-errormessage` names only shown elements with no text (`ERROR_MESSAGE_EMPTY`): cantTell. ARIA sets no MUST on the message's text, and the error may be told in the label or next to the field, which meets 3.3.1. When the field's `aria-describedby` gives a description, the error may be there: cantTell (`ERROR_MESSAGE_NOT_SHOWN_DESCRIBED`).
- `aria-errormessage` names no element of the page: cantTell (`ERROR_MESSAGE_TARGET_MISSING`); a script may add it.
- No `aria-errormessage`, and `aria-describedby` gives a description: pass.
- Neither: cantTell (`NO_ERROR_MESSAGE`). The error may be in the label or in text next to the field, which the markup doesn't tie to it; check that the user is told, in text, which field is in error and what is wrong.
- `aria-errormessage` names a message that is `aria-hidden` itself or inside an `aria-hidden` element: cantTell, leaning fail (`ERROR_MESSAGE_HIDDEN`, with `hiddenBy: 'aria-hidden'`). ARIA counts such an element as hidden, and requires a pertinent error message not to be.
- `aria-errormessage` names a shown message all of whose text is inside `aria-hidden` elements, while the message itself is not: cantTell (`ERROR_MESSAGE_ARIA_HIDDEN`). People who see it are told; screen reader users may not be.

An element counts as hidden when nobody sees it: `display: none`, `visibility: hidden`, `hidden`, a closed `<details>` or `content-visibility: hidden` on it or an ancestor; a message hidden with `visibility: hidden` whose text is brought back with `visibility: visible` is shown. Text is what the accessible name computation reads: an image's alt counts, and text hidden inside the message doesn't. The message may be named by id or set from script as an element (`ariaErrorMessageElements`).

**What a finding reports.**

- `ariaInvalid`: the attribute's value.
- `hiddenBy` (`ERROR_MESSAGE_HIDDEN`): `aria-hidden` when only aria-hidden hides the message; absent when nobody sees it.
- `errorMessageIds`: the ids `aria-errormessage` names, or [] for none.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `ERROR_MESSAGE_HIDDEN` | cantTell | Aria-errormessage names only messages that are hidden: nobody sees them, or aria-hidden, on the message or around it, hides them from assistive technology. It leans fail: the message tied to the field can't be seen or heard. | WAI-ARIA 1.2 aria-errormessage (MUST); WCAG 3.3.1 (not settled); ARIA21 |
| `ERROR_MESSAGE_EMPTY` | cantTell | Aria-errormessage names only shown messages that have no text; the error may be told in text elsewhere. It leans fail: the message is empty and the field has no description. | WCAG 3.3.1 (not settled); WAI-ARIA 1.2 aria-errormessage |
| `ERROR_MESSAGE_NOT_SHOWN_DESCRIBED` | cantTell | The named message is hidden or empty, but the field's aria-describedby gives a description that may carry the error. It leans pass when a description target is a shown live region with text; otherwise it has no lean, as the description may be a hint. | WCAG 3.3.1 (not settled); WAI-ARIA 1.2 aria-errormessage |
| `ERROR_MESSAGE_ARIA_HIDDEN` | cantTell | The named message is shown, but all its text is inside aria-hidden elements, so people who see it are told and screen reader users may not be. It leans fail when the field has no description; otherwise no lean. | WCAG 3.3.1 (not settled); WAI-ARIA 1.2 aria-errormessage (MUST) |
| `ERROR_MESSAGE_TARGET_MISSING` | cantTell | Aria-errormessage names no element of the page; a script may add it later. It leans fail when the field has no description; otherwise no lean. | WAI-ARIA 1.2 aria-errormessage (not settled); WCAG 3.3.1 |
| `NO_ERROR_MESSAGE` | cantTell | Neither aria-errormessage nor aria-describedby ties a message to the field; the error may be told in text the markup doesn't tie to it. | WCAG 3.3.1 (not settled); G83 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `errorNotTold` | A field marked invalid has no error message in text tied to it, or the one it names is hidden, empty, missing, or hidden from assistive technology. | A person the error doesn't reach, a screen reader user at least, must guess what is wrong with the field before they can correct it and go on. |

### `label-for-valid`

**A label’s for attribute should name a control it can label**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Flags a label whose for attribute names no element, or an element that cannot be labelled, so the label labels nothing, for manual review.

**Applies to.** `<label>` elements the page shows with a non-empty `for` attribute.

**Expectation.**

HTML: a label with `for` labels the element with that id in its tree, if that element is labelable, and nothing otherwise, whatever the label contains.

- `for` names a labelable element (`button`, `input` other than hidden, `meter`, `output`, `progress`, `select`, `textarea`) or a custom element, which may be form-associated: pass.
- `for` names no element: fail (`LABEL_FOR_TARGET_MISSING`).
- `for` names an element that can't be labelled: fail (`LABEL_FOR_NOT_LABELABLE`).

Either way the label labels nothing. Check which control it was meant for: that control may be named another way, which the name rules judge, or be left without the visible label meant for it.

**What a finding reports.**

- `for`: the id the label names.
- `targetElement`: for `LABEL_FOR_NOT_LABELABLE`, the tag of the element named.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LABEL_FOR_NOT_LABELABLE` | fail | The label's for attribute names an element that cannot be labelled, so the label labels nothing. | HTML labeled control (best practice) |
| `LABEL_FOR_TARGET_MISSING` | fail | The label's for attribute names no element in its tree, so the label labels nothing. | HTML labeled control (best practice) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `labelsNothing` | The label's for attribute names no element, or one that can't be labelled. | Clicking the label doesn't move to a field, so people who rely on its larger click area, as many with limited dexterity do, must hit the field itself. |

### `label-in-name`

**Label in Name: accessible name contains visible text**

automatic · WCAG 2.5.3 (A) · confidence high · default severity serious

Checks that when a control has a visible text label, the accessible name contains that visible label text.

**Applies to.** Applies to controls named by aria-label or aria-labelledby, are visually rendered, and have visible label text this engine can extract deterministically, from an associated &lt;label&gt;, from the control's own rendered text, or from the elements aria-labelledby points at. The candidates are &lt;button&gt;, &lt;a href&gt;, &lt;summary&gt;, non-hidden form controls, and elements whose role attribute resolves (its first known, non-abstract token, in any case) to the button, link, checkbox, radio, switch, searchbox, tab, menuitem, menuitemcheckbox, menuitemradio, option, treeitem or gridcell role, and a &lt;td&gt; with no role attribute in a grid or treegrid, a gridcell by HTML-AAM, minus anything hidden or disabled. A button-type &lt;input&gt; (submit, reset, button) with a value shows that value as its label; without one it shows the browser's own default, which can't be known, and is out of scope. The visible label is the visible inner text: text in inline elements joins as written (&lt;b&gt;Down&lt;/b&gt;load reads "Download"), a block-level box or a &lt;br&gt; starts a new word, and text in a box nobody can see (clipped away, 1x1 px or fully transparent, as screen-reader-only text is) is left out, as are the options of a &lt;select&gt; and the text of a &lt;textarea&gt;, which are a field's value, not label text, and a ruby annotation (&lt;rt&gt;, &lt;rp&gt;), which the name from content leaves out too, and the &lt;title&gt;, &lt;desc&gt; and &lt;metadata&gt; of an SVG, which are never drawn. The text inside a control whose role shows a value there and is not named by it (combobox, listbox, searchbox, slider, spinbutton, textbox) is that value, not a label: only a &lt;label&gt; or the elements aria-labelledby points at give such a control one. A drop-down &lt;select&gt; that is itself an aria-labelledby target shows only its selected option, which is the text read from it. aria-hidden is not excluded: it changes nothing about what is rendered on screen, which is what this SC is about. An aria-label that is empty once trimmed, or an aria-labelledby that is empty or whose ids point at nothing or only at elements with no text, names nothing: the accessible name then comes from the next source (the content, a &lt;label&gt;, title...), as for a control without them, so the control is out of scope. A custom element whose ElementInternals give it one of those roles (this.attachInternals().role), with no role attribute naming another, counts as a native element with that role does.

**Expectation.** The accessible name contains the visible label's words, adjacent and in order. An apostrophe inside a word may also split it, and the name's parenthesised text may also count, so "Discourse" is in "Discourse's profile" and "Inbox 4" in "Inbox (4)". In a browser, the label is also read as it shows: two boxes drawn side by side on one line with no space between them join their words (flex items "sure" and "a11y" read "surea11y"), and a name that holds either reading contains the label. The comparison is over words rather than characters: parenthesised text is dropped, case is folded, text is NFKC-normalised, and every character that is not a letter, digit or combining mark becomes a separator, so punctuation and spacing differences never decide the outcome. Invisible formatting characters (a soft hyphen, a zero-width space) and an apostrophe inside a word are removed instead, so "Down&shy;load" is "Download" and "Don’t" is "Dont". Text in a script written without spaces between words (Han, Hiragana, Katakana, Thai, Lao, Khmer, Myanmar) is compared by characters instead: each of its characters is a word, so "検索" is contained in "商品を検索", as a substring is. Accents are not folded: "Déposer" stays one word, and a name that drops an accent ("Deposer") does not contain it. Five shapes markup cannot settle are reported as cantTell instead of fail: a word hyphenated differently in the two places; a visible word the author may have abbreviated, marked by its trailing period; visible text rendered through a known icon font (the DOM text is real words, but nothing readable actually renders); a keyboard shortcut shown after the label ("Search ⌘K") or as all of it; and a whole visible label of exactly one character the accessible name doesn't hold, or of one letter it holds only inside a word, which per ACT 2ee8b8 may be "non-text content" (e.g. "X" meaning "close", "B" meaning "Bold") rather than literal text. Text a font draws as one ligature glyph (helpers.ligatureIconText) shows no word and is no part of the visible label.

**What a finding reports.**

- `visibleLabel`, `accessibleName`: the visible label text and the accessible name, as found.
- `normalized.visibleLabel`, `normalized.accessibleName`: the same two texts as compared: parenthesised text dropped, case folded, Unicode normalised.
- `tokenized.visibleLabel`, `tokenized.accessibleName`: the words each text was split into, one word per item, and one character per item in a script written without spaces. The name must hold the label's words next to each other and in order.
- Each text is cut at 2,000 characters, with "…" after it, as an occurrence's `html` is, and each word list at its first 200 words.
- `labelSource`: where the visible label came from: `label` (an associated `<label>`), `self` (the control's own text), `value` (a button-type `<input>`'s value) or `aria-labelledby` (the elements it points at).
- `nameMechanism`: what gives the accessible name: `aria-label` or `aria-labelledby`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `HYPHENATION_DIFFERS` | cantTell | The accessible name holds the visible label's words only when hyphens are ignored, so whether it contains the label is a judgment call. It leans pass: the words are the same once hyphens are ignored. | WCAG 2.5.3 (not settled); ACT 2ee8b8 |
| `POSSIBLE_ABBREVIATION` | cantTell | The accessible name holds the visible label only if a word ending in a period is read as an abbreviation of a longer word. It leans pass when each shortened word has three letters or more and starts the word in the name; otherwise no lean. | WCAG 2.5.3 (not settled); ACT 2ee8b8 |
| `POSSIBLE_ICON_FONT_GLYPH` | cantTell | The visible label renders through an icon font, so its text may show as a symbol rather than readable words. It leans pass when the text is a ligature name or Private Use Area characters and the page has loaded that font; otherwise no lean. | WCAG 2.5.3 (not settled); ACT 2ee8b8 |
| `POSSIBLE_KEYBOARD_SHORTCUT` | cantTell | The accessible name holds the visible label except for a keyboard shortcut ("⌘K", "Ctrl K"), which may be a hint about the keys rather than part of the label. It leans pass. | WCAG 2.5.3 (not settled); ACT 2ee8b8 |
| `POSSIBLE_SYMBOLIC_CHARACTER` | cantTell | The visible label is a single character, or symbols only ("×", "+", "»"), missing from the accessible name, which may be a symbol rather than text. It leans pass when the character is the letter x (a close icon) or starts a word of the name ("B" for "Bold"), and fail when it is a digit; other letters have no lean. | WCAG 2.5.3 (not settled); ACT 2ee8b8 |
| `VISIBLE_LABEL_NOT_IN_ACCESSIBLE_NAME` | fail | The accessible name from aria-label or aria-labelledby does not contain the visible label's words, together and in order. | WCAG 2.5.3; F96; G208; ACT 2ee8b8 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `labelNotInName` | The control's accessible name does not contain its visible label's words, together and in order. | Speech input users can't operate the control by saying the label they see, and must fall back on slower ways such as numbered overlays or a mouse grid. |

### `label-title-only`

**Title-only form labels (deprecated)**

manual · no formal WCAG SC mapping · confidence medium · default severity minor

Deprecated since 1.10.0 and always notApplicable: a form control labelled only by its title attribute is reported by form-control-programmatic-label-quality.

**Applies to.** Nothing. The rule is deprecated and reports notApplicable on every page. Its id stays in the catalog, with meta.deprecated set and deprecation.replacedBy naming the rule that covers it, so a runOnly list, a stored baseline or code that looks the result up by ruleId keeps resolving until the file is removed in 2.0.0 (docs/API_STABILITY.md, "Rule-ID deprecation policy").

**Expectation.** None. The case it reported, a form control whose only label is its title attribute, is reported by form-control-programmatic-label-quality (label_from_title_primary), which also covers placeholder-only labels, under SC 3.3.2. Every finding this rule made was a second report of one that rule makes for the same element.

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `retired` | Never: the rule is deprecated and reports nothing; form-control-programmatic-label-quality reports a field labelled only by its title. | A rule that reports nothing has no finding to grade. |

### `landmark-banner-is-top-level`

**Banner landmark must be top-level**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Checks that the banner landmark (role="banner" or a non-nested &lt;header&gt;) is not nested inside another landmark region.

**Applies to.** Applies whenever the page contains at least one banner candidate: explicit role="banner", OR a &lt;header&gt; with NO role attribute at all, regardless of nesting. A custom element whose ElementInternals give it a landmark role (this.attachInternals().role), with no role attribute naming another, is a landmark as a native element with that role is.

**Expectation.** No banner candidate has an ancestor that is itself any landmark region. A banner nested inside another landmark is not a top-level, whole-page banner and confuses landmark-based navigation for assistive technology users.

**What a finding reports.**

- `ancestorRole`, `ancestorElement`: the landmark it is nested in, its role and the element, as the message names it.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LANDMARK_BANNER_NOT_TOP_LEVEL` | fail | A banner landmark sits inside another landmark instead of at the top level of the page. | WAI-ARIA 1.2 banner role (best practice); HTML-AAM header element |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `nested` | The banner landmark is inside another landmark. | Screen reader users can still reach it by landmark; it is only listed in an unexpected place. |

### `landmark-complementary-is-top-level`

**Complementary landmark must be top-level**

manual · no formal WCAG SC mapping · confidence medium · default severity minor

Checks that the complementary landmark (role="complementary" or an &lt;aside&gt; that keeps its implicit role) is not nested inside another landmark region.

**Applies to.** Applies whenever the page contains at least one element carrying the complementary role: explicit role="complementary", or an &lt;aside&gt; that keeps its implicit role. A custom element whose ElementInternals give it a landmark role (this.attachInternals().role), with no role attribute naming another, is a landmark as a native element with that role is.

**Expectation.** No complementary candidate has an ancestor that is itself a landmark region. Complementary content supports the main content of the page and sits beside it; nested inside another landmark it is a section of that landmark instead, which is not what landmark navigation announces.

**What a finding reports.**

- `ancestorRole`, `ancestorElement`: the landmark it is nested in, its role and the element, as the message names it.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LANDMARK_COMPLEMENTARY_NOT_TOP_LEVEL` | cantTell | A complementary landmark sits inside another landmark instead of at the top level of the page. | WAI-ARIA 1.2 complementary role (best practice); HTML-AAM aside element |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `nested` | The complementary landmark is inside another landmark. | Screen reader users can still reach it by landmark; it is only listed in an unexpected place. |

### `landmark-contentinfo-is-top-level`

**Contentinfo landmark must be top-level**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Checks that the contentinfo landmark (role="contentinfo" or a non-nested &lt;footer&gt;) is not nested inside another landmark region.

**Applies to.** Applies whenever the page contains at least one contentinfo candidate: explicit role="contentinfo", OR a &lt;footer&gt; with NO role attribute at all, regardless of nesting. A custom element whose ElementInternals give it a landmark role (this.attachInternals().role), with no role attribute naming another, is a landmark as a native element with that role is.

**Expectation.** No contentinfo candidate has an ancestor that is itself any landmark region. A contentinfo nested inside another landmark is not a top-level, whole-page footer region and confuses landmark-based navigation for assistive technology users.

**What a finding reports.**

- `ancestorRole`, `ancestorElement`: the landmark it is nested in, its role and the element, as the message names it.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LANDMARK_CONTENTINFO_NOT_TOP_LEVEL` | fail | A contentinfo landmark sits inside another landmark instead of at the top level of the page. | WAI-ARIA 1.2 contentinfo role (best practice); HTML-AAM footer element |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `nested` | The contentinfo landmark is inside another landmark. | Screen reader users can still reach it by landmark; it is only listed in an unexpected place. |

### `landmark-main-is-top-level`

**Main landmark must be top-level**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Checks that the main landmark (role="main" or &lt;main&gt;) is not nested inside another landmark region.

**Applies to.** Applies whenever the page contains at least one main landmark (explicit role="main", or an implicit &lt;main&gt; element). A custom element whose ElementInternals give it a landmark role (this.attachInternals().role), with no role attribute naming another, is a landmark as a native element with that role is.

**Expectation.** No main landmark has an ancestor that is itself any landmark region. A main region nested inside another landmark is not a top-level, whole-page main content area and confuses landmark-based navigation for assistive technology users.

**What a finding reports.**

- `ancestorRole`, `ancestorElement`: the landmark it is nested in, its role and the element, as the message names it.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LANDMARK_MAIN_NOT_TOP_LEVEL` | fail | A main landmark sits inside another landmark instead of at the top level of the page. | WAI-ARIA 1.2 main role (best practice); HTML-AAM main element |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `nested` | The main landmark is inside another landmark. | Screen reader users can still jump to the main content; it is only listed in an unexpected place. |

### `landmark-no-duplicate-banner`

**Page must not have more than one banner landmark**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Checks that at most one banner landmark (role="banner" or a non-nested &lt;header&gt;) exists on the page.

**Applies to.** Applies whenever the page contains at least one banner landmark (explicit role="banner", or an implicit, non-nested &lt;header&gt;, found the same way as in landmark-banner-is-top-level). A custom element whose ElementInternals give it a landmark role (this.attachInternals().role), with no role attribute naming another, is a landmark as a native element with that role is.

**Expectation.** At most one banner landmark exists on the page. Per WAI-ARIA Authoring Practices, the banner landmark represents site-oriented content that identifies the page as a whole, so having more than one is ambiguous for assistive technology users navigating by landmark.

**What a finding reports.**

- `count`: how many banner landmarks the page exposes to assistive technology, against a limit of 1.
- `others`: the other landmarks of this role, as the message names them, with their text (`<div role="banner" class="cookie"> "Cookies"`).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LANDMARK_DUPLICATE_BANNER` | fail | The page exposes more than one banner landmark; each one is reported. | WAI-ARIA 1.2 banner role (SHOULD) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `duplicate` | The page has more than one banner landmark. | Screen reader users looking for the banner find more than one and have to tell them apart: a small detour. |

### `landmark-no-duplicate-contentinfo`

**Page must not have more than one contentinfo landmark**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Checks that at most one contentinfo landmark (role="contentinfo" or a non-nested &lt;footer&gt;) exists on the page.

**Applies to.** Applies whenever the page contains at least one contentinfo landmark (explicit role="contentinfo", or an implicit, non-nested &lt;footer&gt;). A custom element whose ElementInternals give it a landmark role (this.attachInternals().role), with no role attribute naming another, is a landmark as a native element with that role is.

**Expectation.** At most one contentinfo landmark exists on the page, mirroring landmark-no-duplicate-banner's rationale for contentinfo.

**What a finding reports.**

- `count`: how many contentinfo landmarks the page exposes to assistive technology, against a limit of 1.
- `others`: the other landmarks of this role, as the message names them, with their text (`<div role="contentinfo" class="legal"> "Legal notice"`).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LANDMARK_DUPLICATE_CONTENTINFO` | fail | The page exposes more than one contentinfo landmark; each one is reported. | WAI-ARIA 1.2 contentinfo role (SHOULD) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `duplicateLandmark` | The page exposes more than one contentinfo landmark. | Screen reader users moving by landmarks meet more than one page footer, which is confusing but leaves all the content within reach. |

### `landmark-no-duplicate-main`

**Page must not have more than one main landmark**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Checks that at most one main landmark (role="main" or &lt;main&gt;) exists on the page.

**Applies to.** Applies whenever the page contains at least one main landmark (explicit role="main", or an implicit &lt;main&gt;). A custom element whose ElementInternals give it a landmark role (this.attachInternals().role), with no role attribute naming another, is a landmark as a native element with that role is.

**Expectation.** At most one main landmark exists on the page. Distinct, atomic decision from landmark-one-main (that rule flags zero mains too; this one only flags more than one).

**What a finding reports.**

- `count`: how many main landmarks the page exposes to assistive technology, against a limit of 1.
- `others`: the other landmarks of this role, as the message names them, with their text (`<div role="main" class="preview"> "Preview"`).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LANDMARK_DUPLICATE_MAIN` | fail | The page exposes more than one main landmark; each one is reported. | WAI-ARIA 1.2 main role (SHOULD) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `duplicateLandmark` | The page exposes more than one main landmark. | Screen reader users jumping to the main content may land on the wrong one, but can still reach all of it. |

### `landmark-one-main`

**Page should have a main landmark**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Checks that the page has at least one main landmark (role="main" or &lt;main&gt;).

**Applies to.** Applicable to any HTML document with a &lt;body&gt; element that is a page of its own (a document shown in a frame is not): "does the page have a main landmark" is a whole-page concern, matching bypass-blocks-present's pattern of evaluating the document directly. Not while a modal dialog is open: the rest of the page is inert then, so the scan sees the dialog, not the page, and the result says so with `data.reason: 'modalDialogOpen'`. A custom element whose ElementInternals give it a landmark role (this.attachInternals().role), with no role attribute naming another, is a landmark as a native element with that role is.

**Expectation.** At least one main landmark (role="main" or &lt;main&gt;), exposed to assistive technology, exists on the page. A page with none gives AT users no landmark to jump straight to for the primary content.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LANDMARK_MAIN_MISSING` | fail | The page exposes no main landmark to assistive technology. | WAI-ARIA 1.2 main role (best practice) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `mainMissing` | The page exposes no main landmark. | Screen reader users can't jump to the main content by landmark, but can still reach it by its headings or by reading on. |

### `landmark-role-name-present`

**Region and form roles must have an accessible name**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Checks that an element given role="region" or role="form" has an accessible name, without which it is not exposed as a landmark.

**Applies to.** Applies to elements whose role attribute resolves to region or form (its first known, non-abstract token, in any case: role="foo region" counts, role="search region" is a search landmark), and that are included in the accessibility tree. A custom element whose ElementInternals give it one of those roles (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The element has a non-empty accessible name from aria-labelledby, aria-label or title. WAI-ARIA requires one ("Authors MUST give each element with role region a brief label", and the same for form), and without one the element is not exposed as a landmark at all, so the role the author asked for is lost. The requirement is WAI-ARIA's, not a WCAG Success Criterion's: it fails as a best practice only.

**What a finding reports.**

- `role`: the role that needs a name, `region` or `form`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LANDMARK_ROLE_NAME_MISSING` | fail | An element given the region or form role has no accessible name, so it is not exposed as a landmark. | WAI-ARIA 1.2 region role (MUST); WAI-ARIA 1.2 form role (MUST); ARIA13 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `nameMissing` | An element with the region or form role has no accessible name, so it is not exposed as a landmark. | Screen reader users can't jump to that part of the page as a landmark, though they can still reach and read it. |

### `landmark-unique`

**Landmarks with the same role must have unique names**

manual · no formal WCAG SC mapping · confidence medium · default severity minor

Checks that when two or more landmarks share the same role, each has a distinct accessible name.

**Applies to.** Applies whenever two or more landmark regions on the page share the same landmark role (banner, contentinfo, main, navigation, complementary, region, form, or search). A custom element whose ElementInternals give it a landmark role (this.attachInternals().role), with no role attribute naming another, is a landmark as a native element with that role is.

**Expectation.** Among landmarks sharing a role, each has a distinct accessible name (via aria-label/aria-labelledby; landmarks are not named from content). Two same-role landmarks with the same name (including two both left unnamed) are indistinguishable to assistive technology users navigating by landmark. A shared name is reported as CANTTELL, never as a failure: the ARIA Authoring Practices allow one when the landmarks have the same content and purpose, such as pagination repeated above and below a table, which only a person can confirm. Two unnamed landmarks need names either way, and the same allowance then applies to those names.

**What a finding reports.**

- `role`: the landmark role the colliding landmarks share, such as `navigation`.
- `name`: the name they share, in lowercase with spacing collapsed. Empty when they are all unnamed.
- `groupSize`: how many landmarks of that role share that name.
- `others`: the other landmarks in the group, as the message names them (`<nav id="pages">`, with their text when they are unnamed); the first ten, `groupSize` says how many there are.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LANDMARK_NOT_UNIQUE` | cantTell | Two or more landmarks with the same role share one accessible name, or are all unnamed; a person judges whether they have the same content and purpose. | WAI-ARIA 1.2 landmark roles (best practice); ARIA13 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `sameName` | Landmarks with the same role share one name, or have none, though their content or purpose differs. | Screen reader users can't tell the landmarks apart from their names, but can still reach each one and read it. |

### `link-in-text-block`

**Links in text blocks must be distinguishable from surrounding text without relying on color alone**

automatic · WCAG 1.4.1 (A) · confidence high · default severity serious

Checks that a link inside a run of text is visually distinguishable from the surrounding text by a non-color cue (underline, font-weight or style, border, background, icon), and asks about links distinguished only by a &gt;=3:1 color difference, which also need a hover and focus cue.

**Applies to.** Applies to links (`<a href>` and elements whose role attribute resolves to link: its first known role token, in any case, is `link`) that draw text (text other than white space in the link's flat tree and, where the page has a layout, a box with some area) and whose immediate parent element also has text with a letter or a digit beside it, on the link's own line (a `<br>`, or a child laid out as a block, starts another): a direct-child text node, or text in an inline element that is not a link, is not drawn invisibly, and is not an item of a flex or grid parent (i.e. the link sits inline within a run of plain text, not as a standalone item, e.g. not the sole content of a &lt;li&gt; nav item, nor one of a row of links separated by "|" or "·"). A custom element whose ElementInternals give it the link role (this.attachInternals().role), with no role attribute naming another, counts as a native element with that role does.

**Expectation.**

A link inside a text block must be visually distinguishable from the surrounding text by at least one non-color means:

- text-decoration: underline, where the surrounding text is not underlined too (by its own style or an ancestor's), in a color other than transparent or the one behind the link, OR
- a different font-weight or font-style than the surrounding text (a weight counts as different when one is 600 or more and the other under 600: most fonts draw 500 as they draw 400), OR
- another visible mark on the link itself: a border, box-shadow or outline (a shadow in a transparent color, or with no offset, blur or spread, draws nothing), a background color different from the surrounding one, a background image, an image or svg inside it (with a layout, one of some area: a 0x0 &lt;svg&gt; is none), or a ::before/::after that draws something (content of its own other than white space, or an empty or blank box painting a background, border, outline or shadow, as an underline drawn that way does), OR
- a mark on all of its content: bold, italic, underlined (in a color other than transparent or the one behind it), bordered, a background unlike the surrounding text's (a code chip, &lt;mark&gt;), or raised or lowered (a footnote's &lt;sup&gt;).

A mark that is a cue only by its color counts only where that color reaches 3:1 against what is behind it, the contrast G183 asks of a color cue: a solid background layer against the background behind the link, and a background color of the link's own (or of an element holding all its content) against the background around it. Below that (a background of rgba(0, 0, 0, .01)) the link is judged as without it. Where the background can't be computed, or an image, a gradient or something other than the link's ancestors is painted behind it, a mark in any color but transparent counts, an underline too. A link heavier than the text by less than that (500 against 400) and otherwise told apart by less than 3:1 is reported as cantTell: whether the difference can be seen depends on the font. Shape cues are not weighed by color: an underline where the surrounding text has none, a border or an outline (only one drawn in a transparent color or the one behind the link shows nothing), a weight across 600, a style, an image or icon, generated content, a box-shadow. How well such a line contrasts is a matter for WCAG 1.4.11. A line in the link's own background color is part of that highlight. A link with none of these is distinguished by color alone. When its color contrasts with the surrounding text by at least 3:1, technique G183 is met only if hover and focus also bring a non-color cue, which a static scan cannot see, so the link is reported as cantTell. Below 3:1, with contrast confidently computable, color is demonstrably the only cue and the link fails. A link in the very color of the text around it is not told apart by color either: nothing sets it apart, which is asked about. The ratio between the link's color and the text's needs no background, so where only the background, or an effect applied alike to both, keeps it from being measured, two opaque text colors still decide it. Margin (`contrast-ratio`): of the links told apart by color alone that reach 3:1, the one closest to it, with its ratio unrounded. Those links are also asked about (the hover and focus cue), so the margin appears on a cantTell or fail result. Only a link within 10% of 3:1 (up to 3.3:1) counts as close. `measuredCount` counts the links whose only cue is color.

**What a finding reports.**

- `metrics.ratio` (a link set apart by color only): the contrast between the link's text color and the surrounding text's, as a ratio (3 for 3:1), against `metrics.threshold` (3).
- `metrics.ratioBeforeOpacity` (a link set apart by color only, under `ANCESTOR_OPACITY`): that ratio before an ancestor's opacity fades the link and the text alike, in place of `metrics.ratio`. The fading brings the two colors closer, so the ratio drawn may be lower: below 3:1 the link fails all the same, at 3:1 or more it is asked about with no lean toward pass, and it gives no margin.
- `colors.linkForegroundHex`, `colors.surroundingTextForegroundHex` (a link set apart by color only): the link's text color and the surrounding text's, as hex.
- `fontWeights` (`LINK_WEIGHT_SLIGHTLY_HEAVIER`): the weights of the `link` and of the `surroundingText`.
- `colorScheme` (a link with a background color of its own, on the canvas of a page that supports light and dark): `'light'` or `'dark'`, the scheme in which that background doesn't set it apart from the canvas around it, where it does in the other; the ratio and colors are that scheme's. Absent where it falls short in every scheme measured.
- `colorSchemesChecked` (the same link): the schemes it was compared in, where the page supports both and one could not be measured (its colors or the backgrounds around it may change with the scheme). A binding can scan again with the browser in the other scheme.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `COLOR_ONLY_DIFFERENTIATION` | fail | A link in a block of text is told apart from the surrounding text by color alone, with less than 3:1 contrast between the two. | WCAG 1.4.1; F73; G183 |
| `LINK_SAME_COLOR_AS_TEXT` | cantTell | A link in a block of text is drawn in the color of the surrounding text, with no other mark, so nothing sets it apart. Color is not its cue, so WCAG 1.4.1 may not apply. Two colors that differ at 1.00:1 are not the same color. It leans fail: nobody can see that it is a link. | WCAG 1.4.1 (not settled); F73 (not settled) |
| `LINK_COLOR_CONTRAST_ONLY` | cantTell | A link in a block of text is told apart by color alone at 3:1 or more; whether hover and focus add a non-color cue is for a person to check. It leans pass when the style sheets give it a non-color cue on :hover and on :focus (not where an ancestor's opacity fades it, whose ratio as drawn may be below 3:1), and fail when every sheet could be read and none gives it one on :hover. | WCAG 1.4.1 (not settled); G183 (not settled) |
| `LINK_WEIGHT_SLIGHTLY_HEAVIER` | cantTell | A link under 3:1 from the surrounding text whose only other mark is a slightly heavier font weight, both under 600 or both from 600 up. Whether it can be seen depends on the font. | WCAG 1.4.1 (not settled) |
| `TEXT_DECORATION_NOT_RESOLVABLE` | cantTell | Whether the link is underlined could not be read, so whether color is its only cue is unknown. | WCAG 1.4.1 (not settled) |
| `COLOR_NOT_COMPUTABLE` | cantTell | The colors of the link or of the surrounding text could not be worked out. Where the link is not underlined, has no background of its own, and it and the text are drawn in opaque colors, which compare without the background, it is decided from those colors instead (`COLOR_ONLY_DIFFERENTIATION` below 3:1, `LINK_SAME_COLOR_AS_TEXT` in the same color, `LINK_COLOR_CONTRAST_ONLY` at 3:1 or more), unless what can't be worked out is their colors in the color scheme the page is drawn in, as in an emulator such as jsdom (`contrast-computable`'s `COLOR_SCHEME_NOT_RENDERED`). It leans fail when such a link is drawn in the same translucent color as the surrounding text; it leans pass when it has an opaque background of its own unlike the one around it; neither where its colors in the page's color scheme are unknown. | WCAG 1.4.1 (not settled) |
| `BACKGROUND_IMAGE_OR_GRADIENT` | cantTell | A background image or gradient lies behind the link, so its colors could not be compared. Where the same image lies behind the surrounding text, and the link is not underlined, has no background of its own, and it and the text are drawn in opaque colors, it is decided from those colors instead, as for `COLOR_NOT_COMPUTABLE`. It leans fail when such a link is drawn in the same translucent color as the surrounding text; it leans pass when it has an opaque background of its own unlike the one around it. | WCAG 1.4.1 (not settled) |
| `BACKGROUND_NOT_OPAQUE_AT_ROOT` | cantTell | The link has an opaque background color of its own and otherwise less than 3:1 from the surrounding text, but nothing behind that text, up to the root, has an opaque background, and the canvas there can't be known: in a frame, where the page around it may show through, or under forced colors. A `contrast.rootCanvasFallback` the run names, or the `auditorAssist` mode, decides it on that canvas. Elsewhere the link is decided on the canvas the page's color scheme gives it, as the contrast rules measure text there, in each scheme the page supports (`colorScheme`, `colorSchemesChecked`). | WCAG 1.4.1 (not settled); F73 (not settled) |
| `BACKGROUND_OVERLAP` | cantTell | Another element paints under a link or text drawn in a translucent color, so the colors could not be compared. It leans fail when the link is not underlined, has no background of its own, and is drawn in the surrounding text's color, under the same paint; it leans pass when it has an opaque background of its own unlike the one around it. | WCAG 1.4.1 (not settled) |
| `BACKGROUND_FILTER_OR_BACKDROP_FILTER` | cantTell | A filter or backdrop-filter changes the colors drawn, so the declared colors of the link and the text are not what is on screen. It leans fail when the link is not underlined, has no background of its own, and is drawn in the surrounding text's color, the same filter applying to both; it leans pass when it has an opaque background of its own unlike the one around it. | WCAG 1.4.1 (not settled) |
| `MIX_BLEND_MODE` | cantTell | A mix-blend-mode blends the link or the text with what is behind it, so the colors on screen could not be compared. It leans fail when the link is not underlined, has no background of its own, and is drawn in the surrounding text's color, the same blend applying to both; it leans pass when it has an opaque background of its own unlike the one around it. | WCAG 1.4.1 (not settled) |
| `ANCESTOR_OPACITY` | cantTell | An ancestor with opacity below 1 fades the link and its background together, in a way that could not be resolved. Where the same ancestor fades the surrounding text, and the link is not underlined, has no background of its own, and it and the text are drawn in opaque colors, it is decided from those colors instead, as for `COLOR_NOT_COMPUTABLE` (the fading brings two colors closer, never further apart, so a link below 3:1 before the fading is below it as drawn, and fails); either way that ratio is reported as `metrics.ratioBeforeOpacity`, since the ratio drawn may be lower, and at 3:1 or more `LINK_COLOR_CONTRAST_ONLY` does not lean pass. It leans fail when such a link is drawn in the same translucent color as the surrounding text; it leans pass when it has an opaque background of its own unlike the one around it. | WCAG 1.4.1 (not settled) |
| `ELEMENT_OPACITY` | cantTell | The link's own element has opacity below 1 over a background of its own, which could not be resolved. It leans pass when that background is opaque and unlike the one around it. | WCAG 1.4.1 (not settled) |
| `TEXT_SHADOW` | cantTell | A text-shadow changes how the link or the text looks, so their colors alone don't tell whether they stand apart. With the same shadow on both, where the link is not underlined, has no background of its own, and it and the text are drawn in opaque colors less than 3:1 apart, it fails (`COLOR_ONLY_DIFFERENTIATION`): the same shadow makes them no less alike. It leans fail when such a link is drawn in the same translucent color as the surrounding text; it leans pass when it has an opaque background of its own unlike the one around it. | WCAG 1.4.1 (not settled) |
| `TEXT_STROKE` | cantTell | A -webkit-text-stroke draws the link or the text in a color of its own, so the colors could not be compared. With the same stroke on both, where the link is not underlined, has no background of its own, and it and the text are drawn in opaque colors less than 3:1 apart, it fails (`COLOR_ONLY_DIFFERENTIATION`). It leans fail when such a link is drawn in the same translucent color as the surrounding text; it leans pass when it has an opaque background of its own unlike the one around it. | WCAG 1.4.1 (not settled) |
| `PSEUDO_ELEMENT_COLOR` | cantTell | A ::first-line or ::first-letter has a color of its own, and which text it paints depends on line breaks: the link's own, or the ::first-line of the block the surrounding text is in or of an ancestor whose first line that block opens (div::first-line for a &lt;p&gt; that is the div's first child; the inner one wins), named in `details.pseudoElement`, which paints that text on the first line. Where nothing else is in the way, the link's pseudo-element paints no background or weight of its own, the block's changes only the color of its first line, and the link is on the same side of 3:1 from the surrounding text in every pair of colors, it is decided as any link is (by the closest ratio when all reach 3:1, the best one when all fall short); it is asked about where they disagree. Only a browser computes pseudo-element styles. | WCAG 1.4.1 (not settled) |
| `SELECT_OPTION_COLOR` | cantTell | The text is a drop-down option drawn only in the list the platform opens, with colors of its own. | WCAG 1.4.1 (not settled) |
| `CONTRAST_HELPERS_UNAVAILABLE` | cantTell | The color helpers were not available in this run, so the link could not be checked. | WCAG 1.4.1 (not settled) |
| `ENGINE_EXCEPTION` | cantTell | The rule stopped on an internal error for this link, or could not read its style (jsdom throws reading the computed style of an element a few thousand levels deep); it is to be checked by hand. | WCAG 1.4.1 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `contrastOnly` | The link differs from the text around it only in color, by 3:1 or more. | Most people can pick it out by its lightness, but with no underline or other mark some may miss it or not know it is a link. |
| serious | `colorOnly` | The link differs from the text around it only in color, by less than 3:1. | People who can't tell those colors apart, as with many color vision deficiencies, can't see where the link is unless they point at it or move focus to it. |
| serious | `sameColor` | The link is drawn in the same color as the text around it, with no other mark. | Nobody can see that it is a link unless they point at it or move focus to it. |
| serious | `notMeasured` | Whether the link differs from the text around it by more than color, or by how much, could not be worked out. | If it differs only in color, people who can't tell the colors apart may not see where the link is, as with a link set apart by color alone. |

**Margin.** `contrast-ratio`, in a ratio: the value must reach the threshold, and the result's `margin` names the element that came closest while meeting it, if it is within 10% of the threshold.

### `link-line-contrast`

**The line that sets a link apart should have a contrast of at least 3:1**

manual · WCAG 1.4.11 (AA) · confidence medium · default severity moderate

Asks about links in text that only a faint underline or border sets apart from the text around them: a line under the 3:1 that what identifies a control must reach.

**Applies to.**

Links with visible text, on a line with other text, that an underline or a bottom border sets apart and nothing else does: the line is in a color other than the link's text, the link's text is under 3:1 from the text around it, and the link has the same weight and style as that text and no image, shadow, generated content or background of its own. Left out:

- a line in the color of the link's text: the text-contrast rules judge that color, at a higher ratio;
- a line nobody can see, transparent or in the color behind it: link-in-text-block fails that link, as told apart by color alone;
- a link whose colors can't be measured (a background image, a gradient, a filter: the reasons the text-contrast rules give).

**Expectation.** Such a line is what identifies the link, so WCAG 1.4.11 asks 3:1 of it against the color beside it. Under 3:1 it is asked about (cantTell), leaning fail: whether something else on the page shows that the text is a link is for a person to judge. At 3:1 or more, pass.

**What a finding reports.**

- `line`: `underline` or `border`.
- `ratio`: the line's contrast against the background, to two decimals.
- `lineColor`, `background`: the colors measured, as hex.
- `textRatio`: the contrast between the link's text and the text around it.
- `threshold`: 3.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LINK_LINE_BELOW_THRESHOLD` | cantTell | The only mark that sets a link apart from the text around it is a line under 3:1 against the background. It leans fail. | WCAG 1.4.11 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `faintLine` | A link is set apart from the text around it only by a line under 3:1. | Users with low vision may not notice that the text is a link; they can still find it by pointing at it or tabbing to it. |

### `link-name-present`

**Links have an accessible name**

automatic · WCAG 2.4.4, 2.4.9, 4.1.2 (A, AAA, A) · confidence high · default severity critical

Checks that links expose a non-empty accessible name.

**Applies to.** Applies to &lt;a href&gt;, &lt;area href&gt; and elements whose role attribute resolves to link (its first token naming a known role, matched in any case) that are included in the accessibility tree. An &lt;a&gt; without an href is not a link and is not matched. An &lt;a href&gt;/&lt;area href&gt; whose explicit role is a known role other than link, a DPUB role inheriting from link, none or presentation is not a link and is not matched (ACT c487ae, Inapplicable Example 1). A custom element whose ElementInternals give it the link role (this.attachInternals().role), with no role attribute naming another, counts as a native element with that role does.

**Expectation.** The element has a non-empty accessible name. A programmatic name is taken first (aria-labelledby, aria-label, an associated &lt;label&gt;, title), and failing that the element falls back to its own subtree text, counting each descendant's own name (an &lt;img alt&gt;, aria-label or title), the shape behind the common &lt;a&gt;&lt;img alt="..."&gt;&lt;/a&gt; logo link. The content fallback is suppressed when an explicit, known role that is not name-from-content is present (the first known token of the role fallback list); a role attribute with no known token falls back to the implicit role.

**What a finding reports.**

- `refs.accessibleName`: what the programmatic name lookup found: `present`, `value`, `mechanism` (the attribute or element the name would come from, `none` when there is none) and `flags` (notes on why a source gave no name). `null` when no lookup was made.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | A link exposed to assistive technology has no accessible name, from attributes or from its content. | WCAG 2.4.4; WCAG 2.4.9; WCAG 4.1.2; ACT c487ae; F89; accname 1.2 |
| `name_closedContent` | cantTell | The link may take its name from content in a closed shadow root, which no script can read. | WCAG 4.1.2 (not settled); accname 1.2 |
| `name_contentTooDeep` | cantTell | The link's content is nested too deeply to work out a name from it. | WCAG 4.1.2 (not settled); accname 1.2 |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 2.4.4 (not settled); WCAG 2.4.9 (not settled); WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| critical | `nameMissing` | The link has no accessible name, or its name could not be read. | The link has no name, so a screen reader user can't tell where it leads or choose it from the other links, and speech input users can't call it by name. |

### `link-name-quality`

**Link text should be descriptive, not generic**

manual · WCAG 2.4.4, 2.4.9 (A, AAA) · confidence medium · default severity serious

Flags links whose full accessible name is a known non-descriptive phrase (e.g. "click here", "read more", "more") or a bare file-format name (e.g. "HTML", "PDF") with no adjacent context naming what it leads to, for manual review of whether the purpose is clear. English phrases are always recognized, and German, Spanish, French or Japanese ones when the link is in that language.

**Applies to.** `a[href]`, `area[href]` and elements whose role attribute resolves to link (its first real role token, in any case) with a non-empty computed accessible name (aria-labelledby, aria-label, the content, then title, as accname orders them; same selector as `link-name-present`). Links with no name at all are `link-name-present`'s concern, not this rule's. A custom element whose ElementInternals give it the link role (this.attachInternals().role), with no role attribute naming another, counts as a native element with that role does.

**Expectation.** The link's full accessible name, normalized (trimmed, case-folded, trailing punctuation stripped), is not an exact match for a known non-descriptive phrase ("click here", "read more", "more", "here", "details", "link", etc., WCAG technique F84's known failure pattern for SC 2.4.4) or a bare file-format/type name ("HTML", "PDF", "EPUB", ...) with no adjacent context (an aria-describedby target, the enclosing list item/table cell/paragraph's text outside links, that of its inline elements included, or (format names only) a table's first-row header) naming what it belongs to.

**What a finding reports.**

- `normalizedName`: the link's accessible name as it was matched: in lowercase, with spacing collapsed and trailing punctuation removed. It is a generic phrase (`GENERIC_LINK_TEXT`) or a bare format name (`AMBIGUOUS_FORMAT_NAME`).
- `linkKind`: what the link is made of (`helpers.getLinkKind`): `svg` for an `<a>` in SVG; `image` for an `<area>`, or a link whose content is only images (`<img>`, `<svg>`, `<object>`, `<canvas>`, `role="img"`); `composite` for text and an image; `text` otherwise, a link with no content (named by its attributes) included. Hidden content (`display: none`, `[hidden]`) doesn't count; content hidden only by `aria-hidden` is drawn, and does.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `GENERIC_LINK_TEXT` | cantTell | The link's whole name is a generic phrase such as "read more" or "click here", with no adjacent context found that says where it leads. It leans fail when another flagged link with the same name goes elsewhere under the same nearest heading, with no other text, table or named container around them. | WCAG 2.4.4 (not settled); WCAG 2.4.9; F84; G91; G53; ACT 5effbb; ACT aizyf1 |
| `AMBIGUOUS_FORMAT_NAME` | cantTell | The link's whole name is a bare file format such as "PDF", with no adjacent context found that names the document. It leans pass when another link in the same list item, paragraph or cell has a descriptive name, and fail as GENERIC_LINK_TEXT does. | WCAG 2.4.4 (not settled); WCAG 2.4.9 (not settled); G91; G53; ACT 5effbb; ACT aizyf1 |
| `GENERIC_LINK_TEXT_IN_CONTEXT` | cantTell | With the setting `whenContextFound: 'ask'` only (the variant link-name-quality-link-only sets it): the link's whole name is a generic phrase, and only the context found around it says where it leads. That context satisfies 2.4.4, not 2.4.9, which asks for the purpose from the link text alone; a person checks whether the page offers a way to make such links descriptive, which F84 allows. | WCAG 2.4.9 (not settled); F84 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `purposeUnclear` | The link's name is a generic phrase or a bare file format, and nothing around it says where it leads. | Screen reader users can't tell where the link goes without following it, so finding the right link takes trial and error. |
| minor | `contextOnly` | The link's name is a generic phrase, and only the text around it says where it leads. | Screen reader users who browse a list of links, out of context, can't tell where this one leads. |

**Settings a variant can change.** See [`RULE_SETTINGS.md`](./RULE_SETTINGS.md).

| Setting | Default | Takes | What it changes | Basis |
|---|---|---|---|---|
| `whenContextFound` | `"clear"` | `"clear"`, `"ask"` | A generic link name whose list item, paragraph, cell or description says where it leads: not reported ('clear'); or reported, and only such links, as GENERIC_LINK_TEXT_IN_CONTEXT ('ask'). | WCAG 2.4.4 counts the programmatically determined link context (clear); WCAG 2.4.9 asks for the purpose from the link text alone, and F84 fails a generic link only its surrounding text explains (ask) |

### `link-name-quality-link-only`

**A link's text should say where it leads on its own**

manual · WCAG 2.4.9 (AAA) · confidence medium · default severity serious

Flags links whose full accessible name is a known generic phrase (e.g. "click here", "read more") that only the text around them explains, for manual review of whether the link text alone makes the purpose clear.

**Applies to.** The links link-name-quality applies to: `a[href]`, `area[href]` and elements whose role resolves to link, with a non-empty accessible name, whose whole name is a known generic phrase ("click here", "read more", "more", in English and, for a link in that language, German, Spanish, French or Japanese) and whose list item, paragraph, cell or description says where it leads.

**Expectation.** 2.4.9 asks that a link's purpose be identified from the link text alone. A generic phrase that only its surrounding text explains meets 2.4.4, which counts that context, but not 2.4.9 (F84), unless the page offers a mechanism that makes such links descriptive, which a scan cannot see. Each such link is asked about. It is link-name-quality run with `whenContextFound: 'ask'` (a variant of it), so its phrase lists and its reading of context are that rule's. A generic link with no context is link-name-quality's own finding, which counts toward 2.4.9 already, so no link is reported by both. A bare format name ("PDF") is left to link-name-quality too: F84 is about generic phrases.

**What a finding reports.**

- As link-name-quality's: `normalizedName`, the name as it was matched, and `linkKind`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `GENERIC_LINK_TEXT_IN_CONTEXT` | cantTell | The link's whole name is a generic phrase, and only the context found around it says where it leads; a person checks whether the page offers a way to make the link descriptive on its own. | WCAG 2.4.9 (not settled); F84 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `purposeUnclear` | The link's name is a generic phrase or a bare file format, and nothing around it says where it leads. | Screen reader users can't tell where the link goes without following it, so finding the right link takes trial and error. |
| minor | `contextOnly` | The link's name is a generic phrase, and only the text around it says where it leads. | Screen reader users who browse a list of links, out of context, can't tell where this one leads. |

### `list-children-valid`

**Lists must only directly contain list items**

automatic · WCAG 1.3.1 (A) · confidence high · default severity moderate

Checks that &lt;ul&gt;/&lt;ol&gt; elements only have &lt;li&gt;, &lt;script&gt;, or &lt;template&gt; as direct children.

**Applies to.** Applies to &lt;ul&gt;/&lt;ol&gt; elements that have at least one direct element child or non-whitespace text directly inside them, and whose role is list: no role attribute, a role attribute resolving to list (its first token naming a known role, in any case), or one naming no known ARIA role. A &lt;ul&gt;/&lt;ol&gt; given another role (listbox, menubar, tablist, none, ...) is not a list, so its children follow that role's rules instead.

**Expectation.** Every direct element child is &lt;li&gt;, &lt;script&gt;, or &lt;template&gt;. UNLESS it has an explicit role (its role attribute's first token naming a known role, matched in any case), in which case the explicit role wins over the tag entirely: a child is valid iff that role is "listitem" (so `<li role="presentation">`/`<li role="menuitem">` are invalid despite the &lt;li&gt; tag, and conversely a non-&lt;li&gt; element explicitly given `role="listitem"` or `role="foo LISTITEM"` is valid, as is a custom element whose ElementInternals give it the listitem role). A role attribute naming no known role leaves the tag to decide. A wrapper &lt;div&gt; used for styling (no role at all) still breaks list semantics the same as before. A wrapper the accessibility tree sees through is not a child of its own: an element other than &lt;li&gt; whose role is none or presentation (not kept by a global ARIA attribute or focus), or one with no role, native or given (nor a link or button), drawn with display: contents. Chromium exposes the &lt;li&gt; elements in it as the list's items, so they are checked as the list's children, as is any text in the wrapper. Non-whitespace text directly inside the list is an invalid child too: HTML allows only &lt;li&gt; and script-supporting elements there, and the text belongs to no list item. A child that does not belong FAILS only where the page shows an item the markup loses: the child is drawn as a list item (display list-item with a marker), or it wraps &lt;li&gt; elements that are, which HTML-AAM then maps to no list item. That is a relationship shown and not programmatically determinable (SC 1.3.1). Anything else (a heading or a separator between the items, loose text, an &lt;li&gt; whose role replaces listitem with no marker drawn) breaks HTML's content model, and H48 is only a sufficient technique: it is reported at CANTTELL, for a person to say whether the page shows it as one of the items. The marker is read from the computed style; jsdom does not resolve the list-style shorthand, so there `list-style: none` set that way still reads as a marker, and the finding fails as it would have before.

**What a finding reports.**

- `reasonCode`: `LIST_ITEM_ROLE_OVERRIDDEN` when every child that does not belong is an &lt;li&gt; whose explicit role replaces listitem (`<li role="presentation">`, `role="none"`, `role="group"`...), and `LIST_INVALID_CHILD` for any other child: an element that is not an &lt;li&gt;, or text. A list with both is `LIST_INVALID_CHILD`.
- `element`: the list's tag name, `ul` or `ol`.
- `invalidChildren`: the children that do not belong in the list, one tag name per child (`#text` for text placed directly inside).
- `overriddenRoles`: with `LIST_ITEM_ROLE_OVERRIDDEN`, the role of each such &lt;li&gt;, in order.
- `element` is a stable contract, unlike the rest of `data.details`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LIST_INVALID_CHILD` | fail, cantTell | The list holds an element that is not a list item, script or template, or text outside any list item. It fails where that child is drawn as a list item or wraps items that are, and is asked about otherwise. | WCAG 1.3.1; H48; HTML ul and ol elements content model (MUST); WAI-ARIA 1.2 list role (MUST) |
| `LIST_ITEM_ROLE_OVERRIDDEN` | fail, cantTell | An li in the list has a role that replaces listitem, so it is not one of the list's items. It fails where the li is still drawn as a list item, and is asked about where no marker is drawn. | WCAG 1.3.1; ARIA in HTML li element (MUST); WAI-ARIA 1.2 list role (MUST) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `notListItem` | The list holds something that is not one of its items: another element, text, or an li whose role replaces listitem. | A screen reader user may be told the wrong number of items or meet content outside any item, though the content itself can still be read. |

### `listbox-name-present`

**Listboxes have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that elements with role="listbox" expose a non-empty accessible name.

**Applies to.** Applies to elements whose role attribute resolves to listbox: its first token naming a known role, matched in any case, is listbox, so role="foo listbox" and role="LISTBOX" count while role="link listbox" (a link) does not. The element must be included in the accessibility tree. An element with the matching implicit role but no role attribute is out of scope. A custom element whose ElementInternals give it the role (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, or from title. role="listbox" is name-from-author-only, so subtree text is never accepted: text sitting inside a custom listbox widget is not reliably exposed as its name. On a labelable element (&lt;select multiple role="listbox"&gt;) an associated &lt;label&gt; counts as well.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | An element with the listbox role has no accessible name from aria-label, aria-labelledby, title or a label. | WCAG 4.1.2; ACT e086e5; ARIA16; WAI-ARIA 1.2 listbox role (MUST); accname 1.2 |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `nameMissing` | The list box has no accessible name, or its name could not be read. | Screen reader users can't tell what the list box asks them to choose without working it out from what is around it, and speech input users can't call it by name. |

### `listitem-parent-valid`

**List items must be inside a list container**

automatic · WCAG 1.3.1 (A) · confidence high · default severity moderate

Checks that &lt;li&gt; elements are contained by &lt;ul&gt;, &lt;ol&gt;, &lt;menu&gt;, or an element with role="list".

**Applies to.** Applies to &lt;li&gt; elements that have a parent element.

**Expectation.** The parent is &lt;ul&gt;/&lt;ol&gt;/&lt;menu&gt; with no role override (all three have the implicit role list) or with role "presentation" or "none" (the list's presentation passes to its &lt;li&gt; children), or an element with an explicit role of "list" or "directory" (deprecated, but a required parent of listitem in WAI-ARIA 1.2). A wrapper the accessibility tree sees through is skipped, as Chromium does: an element other than a list or &lt;li&gt; whose role is "presentation" or "none" (not kept by a global ARIA attribute or focus), or one with no role, native or given (nor a link or button), drawn with display: contents. So &lt;ul&gt;&lt;div role="none"&gt;&lt;li&gt; and &lt;ul&gt;&lt;div style="display: contents"&gt;&lt;li&gt; are in the list. Such a wrapper outside any list (&lt;div role="none"&gt;&lt;li&gt;) leaves the &lt;li&gt; in no list. An &lt;li&gt; used outside a real list container (e.g. as a generic flex/grid item under a &lt;div&gt;) is not exposed as a list item to assistive technologies. It FAILS where the page still draws the &lt;li&gt; as a list item (display list-item with a marker): an item a reader sees that the markup puts in no list, a relationship not programmatically determinable (SC 1.3.1). An &lt;li&gt; drawn with no marker, as a plain layout box, shows no list, so the broken content model is reported at CANTTELL (H48 is only a sufficient technique) for a person to say whether it reads as a list. jsdom does not resolve the list-style shorthand, so there `list-style: none` set that way still reads as a marker.

**What a finding reports.**

- `reasonCode`: `LIST_ROLE_OVERRIDDEN` when the parent is a &lt;ul&gt;, &lt;ol&gt; or &lt;menu&gt; whose explicit role replaces list (`<ul role="tablist">`): under a composite widget role it fails where the &lt;li&gt; is drawn as a list item and is asked about where it is not; under another role (navigation, group, region...) it is asked about, leaning fail where the &lt;li&gt; is drawn as a list item. `LISTITEM_INVALID_PARENT` otherwise, which fails where the &lt;li&gt; is drawn as a list item and is asked about where it is not.
- `parentElement`: the tag name of the `<li>`'s parent, the container it is in instead of a list.
- `parentRole`: with `LIST_ROLE_OVERRIDDEN`, the parent's role.
- `parentElement` is a stable contract, unlike the rest of `data.details`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LISTITEM_INVALID_PARENT` | fail, cantTell | An li is not inside a ul, ol, menu or an element with role list, so it is not exposed as a list item. It fails where the li is drawn as a list item. | WCAG 1.3.1; H48; HTML li element contexts (MUST); WAI-ARIA 1.2 listitem role (MUST) |
| `LIST_ROLE_OVERRIDDEN` | fail, cantTell | The li's parent is a ul, ol or menu whose explicit role replaces list, so the li is not in a list. Under a composite widget role (tablist, menu, menubar, listbox, combobox, tree, treegrid, grid, radiogroup, toolbar) the li breaks the widget: it fails where the li is drawn as a list item. Under another role, whether losing the list loses information depends on the content (a few links in a &lt;ul role="navigation"&gt; read as well without it), so it is asked about, leaning fail where the li is drawn as a list item. | WCAG 1.3.1; WAI-ARIA 1.2 listitem role (MUST) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `notInList` | An li is not in a list: its parent is not a list, or is a ul, ol or menu whose role replaces list. | A screen reader user is not told the item belongs to a list, or meets it in a widget such as a tab list or menu that does not expect it, though its content can still be read. |

### `live-region-announcements`

**Live regions should be able to announce status messages**

manual · WCAG 4.1.3 (AA) · confidence medium · default severity moderate

Flags a live region hidden from assistive technology or left busy, and, with the live-region hook, one added with its text or shown and filled at once, for manual review.

**Applies to.** Live regions the page draws: elements whose aria-live is polite or assertive, or, without an aria-live, whose role is status, log or alert, and &lt;output&gt; elements. aria-live="off" turns any of them off. A live region hidden with display: none, visibility: hidden or [hidden] is left out: a region waiting to be shown is the page at rest. A live region behind an open modal &lt;dialog&gt;, which the browser makes inert, is included, though other rules leave that content out. With the live-region hook (liveRegionHookScript), also the live regions it saw given their text in a way that is commonly not announced, whether or not they are still on the page.

**Expectation.**

WCAG 4.1.3: a status message can be presented to the user by assistive technology without receiving focus, which a live region does when its content changes while assistive technology can reach it.

- A drawn live region inside, or on, aria-hidden="true" or inert, or behind an open modal &lt;dialog&gt;: cantTell (`LIVE_REGION_HIDDEN`). It is out of the accessibility tree, so nothing it is given can be announced (behind the dialog, while the dialog is open).
- A live region with aria-busy="true" when the page was scanned: cantTell (`LIVE_REGION_BUSY`). Assistive technology may hold back its changes until aria-busy is cleared.
- Recorded by the hook, a live region added to the page with its text already in it, other than role="alert": cantTell (`LIVE_REGION_INSERTED_WITH_CONTENT`). Screen readers commonly announce changes to a region they already know, not a new region's content.
- Recorded by the hook, a live region that was hidden and was shown and given its text in the same task: cantTell (`LIVE_REGION_SHOWN_AND_FILLED`). It was not in the accessibility tree when the text arrived.
- Otherwise: pass.

Check whether the page uses the region for status messages, and that it is in the page, shown and reachable, before its text changes.

**What a finding reports.**

- `politeness`: the region's, `polite` or `assertive`.
- `messageKind`: the kind of message the region declares it carries, from its role and live-region attributes, never from its text: `status` (role status, an &lt;output&gt;, or aria-live="polite" with aria-atomic="true"), `alert` (role alert, or aria-live="assertive"), `log` (role log), `progress` (role progressbar, or a &lt;progress&gt;), or `unknown` (any other live region, such as a plain aria-live="polite"). A role, given or the element's own, wins over aria-live.
- `hiddenBy`: for `LIVE_REGION_HIDDEN`, `aria-hidden`, `inert`, or `modal` for a region behind an open modal &lt;dialog&gt;. A region behind the dialog is `modal` whatever else hides it (inert or aria-hidden on it or above it, with or without includeHiddenElements): while the dialog is open, it is the cause in effect.
- `hiddenByElement`: for `aria-hidden` or `inert` on an ancestor, that ancestor (`<div id="app">`).
- `text`: for the hook's two findings, the text the region was given (up to 300 characters).
- `removed`: for the hook's two findings, true when the region was no longer on the page when it was scanned; the occurrence is then on the document element, and `region` describes it (`tag`, `role`, `id`).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `LIVE_REGION_HIDDEN` | cantTell | A live region inside or on aria-hidden="true" or inert, or behind an open modal &lt;dialog&gt;, so nothing it is given (while the dialog is open) can be announced. It leans fail, for aria-hidden or inert, when no dialog is shown, which would explain the rest of the page being hidden; behind a modal dialog, when the live-region hook saw the region given text after the dialog was last opened, so while the dialog made it inert (a dialog the hook never saw open has been open since it started watching; one inside a shadow root gives no lean, as the hook does not see it). | WCAG 4.1.3 (not settled); WAI-ARIA 1.2 aria-hidden; WAI-ARIA 1.2 aria-live; HTML dialog element showModal method |
| `LIVE_REGION_BUSY` | cantTell | A live region with aria-busy="true" when the page was scanned, so assistive technology may hold back its changes. | WCAG 4.1.3 (not settled); WAI-ARIA 1.2 aria-busy |
| `LIVE_REGION_INSERTED_WITH_CONTENT` | cantTell | A live region, other than role="alert", added to the page with its text already in it, which screen readers commonly do not announce. It leans fail unless the hook saw the same text announced through another live region. | WCAG 4.1.3 (not settled); WAI-ARIA 1.2 aria-live |
| `LIVE_REGION_SHOWN_AND_FILLED` | cantTell | A hidden live region shown and given its text in the same task, so it was not in the accessibility tree when the text arrived. It leans fail unless the hook saw the same text announced through another live region. | WCAG 4.1.3 (not settled); WAI-ARIA 1.2 aria-live |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `notAnnounced` | A live region is hidden, busy, or given its text in a way that screen readers don't announce. | Screen reader users aren't told of the status message and may miss the change, unless they search the page for it. |

### `manual-review`

**Manual review: keyboard navigation and focus order**

manual · WCAG 2.1.1, 2.4.3, 2.4.7 (A, A, AA) · confidence medium · default severity critical

Flags that a manual review of keyboard navigation and focus order is required.

**Applies to.** Applies to every run, whatever the page contains. Keyboard operability and focus order are properties of the page as a whole, and no markup pattern rules the question out.

**Expectation.** Always cantTell, carrying one occurrence at the scan root. Whether focus can leave every component, whether the tab order follows the reading order, and whether the focus indicator stays visible in use all need a person driving the page. The rule exists so that need is stated in the results rather than left for the reader to remember.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `KEYBOARD_REVIEW` | cantTell | Every page needs a person to check that it works by keyboard, that focus order follows reading order, and that focus stays visible. | WCAG 2.1.1 (not settled); WCAG 2.4.3 (not settled); WCAG 2.4.7 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| critical | `keyboardReview` | A person's review finds part of the page that can't be used by keyboard, a focus order that doesn't follow the reading order, or focus that isn't visible. | A keyboard user may be unable to reach or operate part of the page at all, lose track of focus, or meet controls out of reading order. |

### `media-alternative-transcript-evidence`

**Time-based media: transcript or text alternative evidence**

manual · WCAG 1.2.1 (A) · confidence low · default severity serious

Finds audio and video elements where a transcript or other text alternative is not strongly evidenced in the page content. This rule is conservative and reports cantTell when evidence is missing or cannot be verified.

**Applies to.** Any eligible &lt;audio&gt; or &lt;video&gt; element in the composed DOM.

**Expectation.** If a strong transcript/text-alternative signal is present (e.g., aria-describedby binding to a visible transcript block, or a nearby clearly labeled Transcript section/link), no occurrence is reported. Otherwise, the rule reports cantTell (insufficient evidence) for that media element.

**What a finding reports.**

- `evidence.strength`: how strong the transcript signal found near the media is: `none` (`transcriptNotDetected`) or `weak` (`transcriptEvidenceUnverified`).
- `evidence.method`: what was found: `none`, `anchor-unverified` (a transcript link to a part of the same page that does not look like a transcript) or `external-link` (a transcript link to another page, which is not followed).
- `evidence.transcriptLinkHref` (a weak signal): the transcript link's `href`.
- `evidence.transcriptNodeSelector` (a weak signal): a selector for the transcript link.
- `evidence.transcriptLinkText`, `evidence.transcriptLinkSelector` (a weak signal): the transcript link's name, shortened, and a selector that finds that link.
- `evidence.notes`: short English notes on what was found. Empty when nothing was.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `transcriptNotDetected` | cantTell | No transcript or other text alternative was found near an &lt;audio&gt; or &lt;video&gt;. | WCAG 1.2.1 (not settled); G158; G159 |
| `transcriptEvidenceUnverified` | cantTell | A link that may lead to a transcript was found, but the page does not show that it is one. | WCAG 1.2.1 (not settled); G158; G159 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `alternativeMissing` | An &lt;audio&gt; or &lt;video&gt; has no transcript or other text alternative, or the link that seems to lead to one doesn't. | People who can't hear the audio, or can't see or hear the video, miss its content unless a text version is offered elsewhere. |

### `menuitem-name-present`

**Menu items have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity critical

Checks that menu items (role="menuitem*", including checkbox/radio variants) expose a non-empty accessible name.

**Applies to.** Applies to elements whose role attribute resolves to menuitem, menuitemcheckbox or menuitemradio (the first token naming a known role, matched case-insensitively, so role="foo menuitem" and role="MENUITEM" count) that are included in the accessibility tree. A custom element whose ElementInternals give it one of those roles (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, from title, or, all three roles being name-from-content, from its own subtree text, where a descendant's own name (an &lt;img alt&gt;, aria-label or title) counts as that descendant's contribution rather than only its text nodes.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | The menu item has no accessible name from aria-label, aria-labelledby, title or its content. | WCAG 4.1.2; F68; accname 1.2; ACT m6b1q3; ACT e086e5 |
| `name_closedContent` | cantTell | The menu item may take its name from content inside a closed shadow root, which no script can read, so whether it has a name could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |
| `name_contentTooDeep` | cantTell | The menu item's content is nested too deeply for its name to be worked out, so whether it has a name could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| critical | `nameMissing` | The menu item has no accessible name, or its name could not be read. | The menu item has no name, so a screen reader user can't tell what it does before choosing it, and speech input users can't call it by name. |

### `meta-refresh-no-exceptions`

**Page must not use a timed meta refresh (AAA)**

automatic · WCAG 2.2.4, 3.2.5 (AAA) · confidence high · default severity serious

Checks that &lt;meta http-equiv="refresh"&gt; does not set a positive delay, however long; an immediate redirect (delay 0) passes. This is the stricter AAA-level counterpart of the A-level check, which exempts delays over 20 hours.

**Applies to.** Applies to the first &lt;meta http-equiv="refresh"&gt; element, in document order, with a valid content attribute, per HTML's shared declarative refresh steps, a document only ever acts on its first valid meta refresh, so a later one (valid or not) is inert and out of scope.

**Expectation.** Running the shared declarative refresh steps against that element's content value results in a delay of exactly 0. An immediate (delay=0) redirect still passes at AAA, same as the A-level rule. There is nothing for a user to be interrupted mid-read by when nothing is displayed first. Any positive delay fails, with none of the A-level rule's &gt;20-hour exemption: at AAA, WCAG 2.2.4 (Interruptions) and 3.2.5 (Change on Request) require that a *timed* automatic context change happen only at the user's request, regardless of how long the timer is.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `META_REFRESH_PRESENT` | fail | The page's meta refresh reloads or redirects it after a positive delay, a timed change the user did not ask for. | WCAG 2.2.4; WCAG 3.2.5; ACT bisz58; F40; F41; HTML meta refresh |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `overTwentyHours` | The page reloads or redirects itself after a delay over 20 hours. | A change this far off rarely interrupts anyone, though it still happens without the user asking. |
| serious | `withinTwentyHours` | The page reloads or redirects itself after a delay above 0 and at most 20 hours, without the user asking. | People who read slowly or use a screen reader lose their place, or the page, before they finish, and nothing on the page lets them stop it. |

### `meta-refresh-timing-absent`

**Page must not use a timed meta refresh**

automatic · WCAG 2.2.1, 2.2.4, 3.2.5 (A, AAA, AAA) · confidence high · default severity serious

Checks that &lt;meta http-equiv="refresh"&gt; does not impose a positive delay of 20 hours or less.

**Applies to.** Applies to the first &lt;meta http-equiv="refresh"&gt; element, in document order, whose content attribute has a parseable leading delay value. Per HTML's shared declarative refresh steps, a document only ever acts on its first valid meta refresh; any later one (valid or not) is inert markup a browser never processes, so it is not evaluated.

**Expectation.** The delay is 0 (an immediate redirect, which users cannot be caught by mid-read), or exceeds 20 hours. Any other positive delay refreshes or redirects the page on a timer the user did not initiate and cannot pause, stop, or extend, which WCAG 2.2.1 (Timing Adjustable) requires be possible.

**What a finding reports.**

- `delay`: the time before the page refreshes or redirects, in seconds. A failure is above 0 and at most 72000 (20 hours).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `META_REFRESH_DELAYED` | fail | The page's meta refresh reloads or redirects it after a delay above 0 and at most 20 hours, which the user cannot turn off, adjust or extend. | WCAG 2.2.1; WCAG 2.2.4; WCAG 3.2.5; ACT bc659a; F40; F41; HTML meta refresh |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `timedChange` | The page reloads or redirects itself after a delay above 0 and at most 20 hours, which the user can't turn off, adjust or extend. | People who read slowly or use a screen reader lose their place, or the page, before they finish, and nothing on the page lets them stop it. |

### `meta-viewport-large`

**Viewport meta tag should allow zooming up to 500%**

automatic · no formal WCAG SC mapping · confidence high · default severity serious

Checks that &lt;meta name="viewport"&gt; does not set user-scalable=no or maximum-scale below 5 (500%).

**Applies to.** Applies to &lt;meta name="viewport"&gt; elements that carry a non-empty content attribute, in a page of its own: browsers ignore one in a document shown in a frame.

**Expectation.** The content attribute does not block zoom with user-scalable, and does not set maximum-scale below 5 (500%), read as browsers read it, the same way meta-viewport-zoom-enabled reads it. This is the AAA-level, stricter counterpart of meta-viewport-zoom-enabled (which enforces the AA 200% minimum as a hard, WCAG-normative fail); this rule is advisory best-practice guidance toward the higher AAA bar.

**What a finding reports.**

- `reasons`: each setting in the content attribute that limits zoom, as written there in lowercase, such as `user-scalable=no` or `maximum-scale=2` (below 5).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `VIEWPORT_ZOOM_BELOW_500` | fail | The viewport meta tag blocks zoom or caps it below 500%. | WCAG 1.4.4 (best practice); CSS Viewport meta viewport |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `zoomLimited` | The tag caps zoom at 200% or more but below 500%: a maximum-scale from 2 to under 5. | People who need to zoom well past 200% can't enlarge the page as far as they need. |
| moderate | `zoomCapped` | The tag allows zoom but caps it above 100% and below 200%: a maximum-scale over 1 and under 2. | People with low vision can enlarge the page, but not to 200%, so some text may stay too small for them. |
| serious | `zoomDisabled` | The tag turns zoom off: user-scalable=no, or a maximum-scale of 1 or less. | People with low vision cannot enlarge the page at all with pinch-zoom, and must rely on browser settings that may not override it. |

### `meta-viewport-zoom-enabled`

**Viewport meta tag must not disable zoom**

automatic · WCAG 1.4.4 (AA) · confidence high · default severity serious

Checks that &lt;meta name="viewport"&gt; does not set user-scalable=no or maximum-scale below 2 (200%).

**Applies to.** Applies to &lt;meta name="viewport"&gt; elements whose content attribute sets maximum-scale or user-scalable. Content setting neither cannot restrict zoom. A document shown in a frame is not applicable: browsers ignore its viewport meta, and the page zooms as its top document says.

**Expectation.** In the viewport meta tag in effect, the last one with content (an earlier one is replaced, and asked about if it restricts zoom): user-scalable is absent, yes, device-width, device-height, or a number outside the range -1 to 1; and maximum-scale is absent, device-width, device-height, negative, or 2 or more. Anything else stops the user zooming text to 200%, which WCAG 1.4.4 (Resize Text) requires.

**What a finding reports.**

- `reasons`: the settings that restrict zoom, one per item, written as in the `content` attribute (`user-scalable=no`, `maximum-scale=1`).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `VIEWPORT_ZOOM_RESTRICTED` | fail | The viewport meta tag in effect, the last one with content, disables zoom or caps it below 200%. | WCAG 1.4.4; ACT b4f0c3; CSS Viewport meta viewport |
| `VIEWPORT_ZOOM_RESTRICTED_OVERRIDDEN` | cantTell | A viewport meta tag that a later one replaces restricts zoom; browsers apply the last, and have not always agreed. It leans pass when the tag in effect sets each restricted setting again to a value that allows zoom. | WCAG 1.4.4 (not settled); CSS Viewport meta viewport |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `zoomDisabled` | The tag turns zoom off: user-scalable=no, or a maximum-scale of 1 or less. | People with low vision cannot enlarge the page at all with pinch-zoom, and must rely on browser settings that may not override it. |
| moderate | `zoomCapped` | The tag allows zoom but caps it above 100% and below 200%: a maximum-scale over 1 and under 2. | People with low vision can enlarge the page, but not to 200%, so some text may stay too small for them. |

### `meter-name-present`

**Meters have an accessible name**

automatic · WCAG 1.1.1 (A) · confidence high · default severity serious

Checks that elements with role="meter" expose a non-empty accessible name.

**Applies to.** Applies to elements whose role attribute resolves to meter (the first token naming a known role, matched case-insensitively, so role="foo meter" and role="METER" count) that are included in the accessibility tree. An element with the matching implicit role but no role attribute is out of scope. A custom element whose ElementInternals give it the role (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, or from title. role="meter" is name-from-author-only, so subtree text is never accepted: text sitting inside a custom meter widget is not reliably exposed as its name.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | The meter has no accessible name from aria-label, aria-labelledby or title. | WCAG 1.1.1; accname 1.2; WAI-ARIA 1.2 meter role |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 1.1.1 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `noName` | A meter gets no name from aria-label, aria-labelledby or title. | A screen reader user hears the value but not what it measures, and has to guess that from the text around it. |

### `mouse-only-event-handlers`

**Pointer-only event handlers should have a keyboard-reachable equivalent**

manual · WCAG 2.1.1, 2.1.3 (A, AAA) · confidence low · default severity critical

Flags elements with a pointer-only event handler (onmouseover, onmouseout, onmousedown, onmouseup, ondblclick, onmousemove, onmouseenter, onmouseleave), inline or, with the listener hook, added from script, and no keyboard-reachable equivalent (onkeydown/onkeyup/onkeypress/onfocus/onblur), for manual review.

**Applies to.** Elements carrying at least one inline pointer-only event-handler attribute (`onmouseover`, `onmouseout`, `onmousedown`, `onmouseup`, `ondblclick`, `onmousemove`, `onmouseenter`, `onmouseleave`) with a non-empty value, or, where the page runs the listener hook (`listenerHookScript`), a listener of one of those types added from script (`addEventListener` or the `on…` property), that are also eligible/reachable (not hidden/`aria-hidden`/`display:none`).

**Expectation.** The element also carries at least one keyboard-reachable inline handler: `onkeydown`, `onkeyup`, `onkeypress` (the direct keyboard- event equivalents), or `onfocus`/`onblur` (the standard substitute for hover-triggered behavior: focus/blur are the keyboard- navigable analog to mouseover/mouseout, per WCAG technique G90). A handler is reachable only if keyboard events can reach it: `onfocus`/`onblur` when the element itself can take focus, and a key handler when the element or one of its descendants can (key events bubble, focus events do not). Otherwise the element's mouse-driven behavior (a hover tooltip, a custom dropdown, a drag interaction) has no way to be triggered by a keyboard-only user, and it is flagged with a reason saying whether the keyboard handlers are missing or cannot run. With the listener hook, a key, focus or blur listener added from script on the element counts as the matching inline handler does, and so do `focusin`/`focusout` listeners, which, like key events, also fire for a focused descendant.

**What a finding reports.**

- `mouseAttrs`: the pointer-only handlers the element has. One item is an attribute name, such as `onmouseover`; a listener added from script is named as the attribute of its type.
- `keyboardAttrs` (handlers that cannot run, `MOUSE_ONLY_HANDLER_KEYBOARD_EQUIVALENT_NOT_FOCUSABLE`): the keyboard handler attributes the element carries, which keyboard events cannot reach. One item is an attribute name, such as `onfocus`.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `MOUSE_ONLY_HANDLER_NO_KEYBOARD_EQUIVALENT` | cantTell | The element has pointer-only event handlers and no key, focus or blur handler. It leans fail when a listener hook installed before the page's scripts saw no key listener on it, an ancestor, the document or the window, a handler is a mousedown, mouseup or dblclick one that does something, and neither it, anything in it nor any ancestor can take focus. | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled); F54 |
| `MOUSE_ONLY_HANDLER_KEYBOARD_EQUIVALENT_NOT_FOCUSABLE` | cantTell | The element has pointer-only event handlers, and its keyboard handlers cannot run because neither it nor anything inside it can take focus. It leans fail when nothing inside it can take focus either (a focus or blur handler alone is reported whatever its content holds). | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled); F54 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| critical | `pointerOnly` | A pointer handler on the element does something a keyboard user can't trigger: there is no key handler, or the element can't take focus to run it. | A person using only a keyboard can't trigger this action on the element. |
| serious | `hoverOnly` | Only hover or pointer-movement handlers (mouseover, mouseout, mouseenter, mouseleave, mousemove) have no keyboard equivalent. | What the element shows on hover doesn't appear for a person using only a keyboard, who misses it. |

### `moving-content-pausable`

**Content that moves by itself should be possible to pause, stop or hide**

manual · WCAG 2.2.2 (A) · confidence low · default severity serious

Asks about elements animated when the page loads, for more than five seconds or without end, whether the movement can be paused, stopped or hidden.

**Applies to.** Elements with an animation running when the scan starts, a CSS animation, a CSS transition or one a script started, on a time-based timeline (not scroll-driven), that is rendered, and that lasts more than five seconds from its start (its delay and every iteration) or never ends, in the document or in an open shadow root (unless includeShadowDom is off). Such motion started without the user asking for it. Without a browser's getAnimations (jsdom) nothing is applicable. Motion nothing shows is left out: an animation whose keyframes change no property, or only custom properties (which show nothing by themselves), and one on an element that is not drawn while it runs. That is an element hidden by visibility or opacity 0 (unless the animation changes that property), or, when the animation changes only colors or moves the element by a translation, one clipped to nothing (its own clip or clip-path, or an ancestor's overflow clip with no width or height, or one it lies wholly outside of, however far the translation takes it), with no size and its overflow clipped, or wholly before the page's start (left of it on a left-to-right page, or above it), or past its right edge where the root clips overflow, wherever the translation takes it. An animation that changes another property (a size, an inset, a rotation) may bring the element into view, and is asked about as before.

**Expectation.** WCAG 2.2.2 asks that moving, blinking or scrolling content that starts automatically, lasts more than five seconds and is shown beside other content can be paused, stopped or hidden, unless the movement is essential. Whether a control does that, and whether the movement is essential, is for a person to check, so each element is asked about (cantTell), once, however many animations it runs.

**What a finding reports.**

- `reasonCode`: `MOVING_CONTENT_LOOPS` for an animation that never ends, `MOVING_CONTENT_OVER_5S` for one that ends after more than five seconds.
- `animations`: the element's animations, up to five, each with its `kind` (`css-animation`, `css-transition` or `script`), `name` (the animation name or transitioned property, `''` when it has none) and `endTime`, in milliseconds from its start, `null` when it never ends.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `MOVING_CONTENT_LOOPS` | cantTell | The element runs an animation that started by itself and never ends; whether it can be paused, stopped or hidden, or is essential, is for a person to check. | WCAG 2.2.2 (not settled) |
| `MOVING_CONTENT_OVER_5S` | cantTell | The element runs an animation that started by itself and lasts more than five seconds; whether it can be paused, stopped or hidden, or is essential, is for a person to check. | WCAG 2.2.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `cannotStop` | Content starts moving by itself, for more than five seconds or without end, and can't be paused, stopped or hidden. | People with attention or reading difficulties find the moving content, and the page around it, hard to read. |

### `nested-interactive-controls-absent`

**Interactive controls must not be nested**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that an interactive control (link, button, form control, or ARIA widget role) does not contain another interactive control.

**Applies to.** Applies to elements matching the interactive-control set (native a[href], button, input (not hidden), select, textarea; or an explicit ARIA widget role: button, link, checkbox, radio, switch, tab, textbox, combobox, listbox, menuitem, menuitemcheckbox, menuitemradio, option, slider, spinbutton, searchbox, treeitem, taken from the role attribute's first token naming a known role, matched in any case, so role="foo button" and role="BUTTON" count and role="none button" does not). The container is applicable regardless of whether it is itself focusable, focusability is only used to decide whether a *descendant* nests an interactive control. A custom element whose ElementInternals give it one of those widget roles (this.attachInternals().role), with no role attribute naming another, counts as a native element with that role does.

**Expectation.** The element does not contain, as a descendant, another *operable* interactive control (e.g. a &lt;button&gt; wrapping a &lt;select&gt;, or a link containing a checkbox). Nested interactive controls are not reliably announced or operable via assistive technology, activating the outer control and the inner one become ambiguous, and some AT only exposes one of the two. It FAILS where the outer control's role has presentational children (WAI-ARIA 1.2: button, checkbox, img, menuitemcheckbox, menuitemradio, meter, option, progressbar, radio, scrollbar, separator, slider, switch, tab): the nested control's role is removed there, so a control that is still in sequential focus navigation has no role to determine (SC 4.1.2, as ACT 307n5z has it). A nested control there with tabindex="-1" takes no tab stop and is not counted, as presentational-children-focusable-absent leaves it. Elsewhere (a link, textbox, combobox, listbox, menuitem, searchbox, spinbutton or treeitem holding a control) both keep their roles; HTML's content model forbids the nesting, but whether a name, role or value is lost depends on the page, so it is reported at CANTTELL.

**What a finding reports.**

- `nestedElements`: the controls nested inside this one, one tag name per control.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `NESTED_INTERACTIVE_CONTROL` | fail, cantTell | An interactive control contains another control that can take focus, such as a button inside a link. It fails where the outer control's role has presentational children (a button, tab, checkbox, option...), which removes the nested control's role, when the nested control is in the tab order (one with tabindex="-1" is not counted there), and is asked about otherwise (a control inside a link, textbox or tree item), where both keep their roles. | WCAG 4.1.2; ACT 307n5z; HTML interactive content (MUST); WAI-ARIA 1.2 presentational children |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `nestedControl` | An interactive control contains another control that can take focus, such as a button inside a link. | The inner control may be announced with no role, or only as part of the outer one, so a screen reader user may not know it is there or what it does. |

### `no-autoplay-audio`

**Autoplaying audio should provide a pause/stop or volume-control mechanism**

manual · WCAG 1.4.2 (A) · confidence low · default severity serious

Flags &lt;audio&gt;/&lt;video&gt; elements that autoplay unmuted with no native controls attribute, and &lt;embed&gt;, &lt;object&gt; or &lt;bgsound&gt; elements that may play sound, for manual review of whether the sound plays for more than 3 seconds.

**Applies to.** Any &lt;audio autoplay&gt; or &lt;video autoplay&gt; element that is not `muted`. Also any &lt;bgsound&gt;, and any &lt;embed&gt; or &lt;object&gt; that loads sound or video, or a plugin (Flash) that may play it: its `type` is audio/*, video/* or a plugin type, or its `src`/`data` ends in a sound or video file extension. An &lt;embed&gt; or &lt;object&gt; with `autostart` or `autoplay` set to false (attribute or &lt;param&gt;) is left out.

**Expectation.** SC 1.4.2 only applies when audio plays automatically for MORE than 3 seconds; clip duration is not knowable from static markup (jsdom does not decode media), so this rule cannot determine whether the SC even applies to a given element. It is authored as `type: 'manual'` (cantTell-capped, never fail) on purpose rather than guessing: an autoplaying unmuted element with no `controls` attribute (the native, statically-verifiable mechanism to pause/stop or adjust volume) is flagged for human review rather than treated as a deterministic violation.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `AUTOPLAY_NO_CONTROLS_MECHANISM` | cantTell | An unmuted &lt;audio&gt; or &lt;video&gt; plays automatically with no native controls to pause, stop or turn down its sound. It leans pass when a script has muted it (the muted property) or its known duration is 3 seconds or less without loop, and fail when it has loop or its known duration is longer than 3 seconds. | WCAG 1.4.2 (not settled); F23; ACT 80f0bf; ACT 4c31df |
| `AUTOPLAY_CONTROLS_HIDDEN` | cantTell | An unmuted &lt;audio&gt; or &lt;video&gt; plays automatically and has native controls, but it is hidden, so the controls cannot be reached. It leans as AUTOPLAY_NO_CONTROLS_MECHANISM does. | WCAG 1.4.2 (not settled); F23; ACT 4c31df |
| `EMBEDDED_SOUND_SOURCE` | cantTell | An &lt;embed&gt;, &lt;object&gt; or &lt;bgsound&gt; may play sound when the page loads, with no controls the rule can read. It leans pass for a &lt;bgsound&gt;, and for a Flash plugin (its type, or a .swf file), which current browsers no longer play. | WCAG 1.4.2 (not settled); F23 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `soundUnstoppable` | Sound starts playing by itself for more than 3 seconds, with no control on the page to pause or stop it or turn it down. | Screen reader users struggle to hear their screen reader over the sound, and can stop it only with system or browser controls that are hard to reach without hearing. |

### `object-text-alternative-present`

**&lt;object&gt; must provide a text alternative**

automatic · WCAG 1.1.1 (A) · confidence high · default severity serious

Checks that &lt;object&gt; elements provide a text alternative via fallback content or an accessible name.

**Applies to.** Applies to &lt;object&gt; elements included in the accessibility tree. Hidden objects are excluded whether or not they are focusable. role="presentation"/role="none" are excluded only when not focusable. An object whose `type` attribute, or failing that its `data` URL's file extension, names a resource that is not an image, audio or video (an HTML page, a PDF, plain text) is excluded too: it renders no non-text content, so 1.1.1 asks nothing of it (ACT 8fc3b6's applicability). An object whose type cannot be told from markup stays in scope. A Flash object (`type="application/x-shockwave-flash"`, or with no type a `data` URL ending in `.swf`) is excluded too: no current browser runs Flash (support ended in 2021), so the object draws nothing itself and the browser shows its fallback content, ordinary HTML the other rules judge. Nothing non-text is left for 1.1.1 (ACT 8fc3b6).

**Expectation.**

Each applicable &lt;object&gt; provides a text alternative via:

- fallback content (non-empty text content inside &lt;object&gt;), OR
- an accessible name (aria-labelledby/aria-label), OR
- a title attribute (best-effort fallback).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_MISSING` | fail | An &lt;object&gt; that may render non-text content has no fallback text and no name from aria-label, aria-labelledby or title. | WCAG 1.1.1; H53; ACT 8fc3b6 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `noTextAlternative` | An &lt;object&gt; that may show an image, audio or video has no fallback text and no name from aria-label, aria-labelledby or title. | A screen reader user gets no text for what the embedded content shows, so it is lost to them unless nearby text says the same. |

### `object-text-alternative-quality`

**&lt;object&gt; text alternative must be appropriate (manual review)**

manual · WCAG 1.1.1 (A) · confidence medium · default severity serious

Flags &lt;object&gt; elements with detected fallback or name for human review of equivalence and appropriateness.

**Applies to.** Applies to &lt;object&gt; elements that already carry a text alternative: fallback text content, a non-empty aria-label, an aria-labelledby that resolves to non-empty text, or a non-empty title. An &lt;object&gt; with none of those is object-text-alternative-present's failure, not a quality question. The element must be included in the accessibility tree, and role="presentation"/"none" takes it out of scope unless it is focusable, which restores its role. An object whose type, or failing that its data URL's extension, names an HTML page, a PDF or plain text is left out, as object-text-alternative-present leaves it out: it renders no non-text content (ACT 8fc3b6). So is a Flash object (`type="application/x-shockwave-flash"`, or with no type a `data` URL ending in `.swf`): no current browser runs Flash (support ended in 2021), so the object draws nothing itself and the browser shows its fallback content, ordinary HTML the other rules judge. Nothing non-text is left for 1.1.1 (ACT 8fc3b6).

**Expectation.** Human review is required to confirm that the provided text alternative is accurate and appropriate.

**What a finding reports.**

- `reasonCode`: `TEXT_ALTERNATIVE_REVIEW`.
- `fallbackText`: the text content inside the &lt;object&gt;, trimmed, or `null` when there is none.
- `ariaLabel`: the `aria-label` value, or `null` when there is none.
- `ariaLabelledBy`: the `aria-labelledby` value, the ids it points to, or `null` when there is none.
- `ariaLabelledByText`: the text of the elements `aria-labelledby` points to. Only looked up when there is no `aria-label`; `null` otherwise or when it resolves to nothing.
- `title`: the `title` value, or `null` when there is none.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_REVIEW` | cantTell | An &lt;object&gt; has a text alternative, and a person checks that it describes the object's content. It leans fail when the text users get (the ARIA name, else the fallback text, else the title) is the data file's name, a placeholder word, or only a note that a plugin or player is missing (English wording). | WCAG 1.1.1 (not settled); H53 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `alternativeInadequate` | The &lt;object&gt;'s text alternative doesn't describe its content, as a file name, a placeholder or a note that a plugin is missing doesn't. | Users who can't see the object know it is there but get little of what it shows, and must work it out from the page around it. |

### `option-name-present`

**Options have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that elements with role="option" expose a non-empty accessible name.

**Applies to.** Applies to elements whose role attribute resolves to option (the first token naming a known role, matched case-insensitively, so role="foo option" and role="OPTION" count) that are included in the accessibility tree. An element with the matching implicit role but no role attribute is out of scope. A custom element whose ElementInternals give it the role (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, from title, or, role="option" being name-from-content, from its own subtree text, where a descendant's own name (an &lt;img alt&gt;, aria-label or title) counts as that descendant's contribution rather than only its text nodes.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | The option has no accessible name from aria-label, aria-labelledby, title or its content. | WCAG 4.1.2; F68; accname 1.2; WAI-ARIA 1.2 option role |
| `name_closedContent` | cantTell | The option may take its name from content inside a closed shadow root, which no script can read, so whether it has a name could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |
| `name_contentTooDeep` | cantTell | The option's content is nested too deeply for its name to be worked out, so whether it has a name could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `nameMissing` | The option has no accessible name, or its name could not be read. | Screen reader users can't tell what the option is without working it out from what is around it, and speech input users can't call it by name. |

### `p-as-heading`

**Text styled to look like a heading should probably be a real heading**

manual · WCAG 1.3.1 (A) · confidence low · default severity moderate

Flags short &lt;p&gt; and &lt;div&gt; elements whose text is all bold and rendered at &gt;=18px, and short all-bold &lt;p&gt; elements at body size that read as a title before plain text, for manual review of whether a real heading element should be used instead.

**Applies to.** `<p>` elements, and `<div>` elements that hold only text and inline markup, whose visible text is short (&lt;=120 char) and non-empty, and in which every visible piece of text is bold (computed `font-weight` &gt;= 700, however it got there: on the element itself, a `<strong>`/`<b>` or a styled `<span>`), or semibold (600) and heavier than the text around it, as design systems set titles, and rendered at &gt;=18px. Visible text is the text that is rendered (not display:none, [hidden] or visibility:hidden) and not screen-reader-only. In a `<p>`, a colon (`:` or `：`) after the bold text, with only spaces around it and nothing after it, leaves the text all bold, so `<strong>Ingredients</strong>:` is read as `<strong>Ingredients:</strong>` is. Text that is all inside controls (a widget's or a &lt;label&gt;'s own text) is left out. A `<p>` whose visible text is all bold, or all heavier than the text around it (the paragraph's own, or its parent's where the paragraph itself is set heavier), at body size (smaller than 18px), or from 18px when the next element shown is drawn at least as large (a theme whose body text is 18px or more), applies too, when the text is short (8 words or fewer, or 60 characters or fewer in a script written without spaces between words, such as Chinese, Japanese or Thai, instead of the 120 characters of large text), when the text doesn't end as a sentence (past closing quotes and brackets, and in any script's punctuation; a final colon, as in "Ingredients:" or "Step 1:", ends none, so such a label is asked about as a line with no final punctuation is), the next element shown holds text lighter than it, and the element before it is no bold line too: a title made by bolding a line of body text, the way authors usually make one in a content editor, and not a line of a bold run, such as an address. Heavier counts because a theme may draw body text at weight 300, which makes `<strong>` 400. Under jsdom, a size relative to the parent's (em, %, larger, smaller) or the root's (rem) is read against it, as a browser computes it.

**Expectation.** Text styled to visually read as a heading (bold, larger-than-body size, short) should be marked up with a real heading element (`<h1>`-`<h6>` or `role="heading"`) so its structural role is programmatically determinable, the same 1.3.1 concern as any other "structure conveyed through presentation only" issue.

**What a finding reports.**

- `reasonCode`: `HEADING_LIKE_NUMBER` when the text is only a number (digits with spacing and punctuation: "2024", "No 12" is not one), `HEADING_LIKE_LINK` when it is all inside one link, so a report can set either kind aside as a group; otherwise `BOLD_LARGE_PARAGRAPH` for a &lt;p&gt; and `BOLD_LARGE_DIV` for a &lt;div&gt; of 18px or more, and `BOLD_SHORT_PARAGRAPH` for a bold &lt;p&gt; at body size, or no larger than the text after it. All are asked about.
- `fontSizePx`: the font size of the text as drawn, in CSS pixels (the computed size times CSS zoom, an SVG transform or what font-size-adjust scales the font by), the smallest one when the pieces differ, against the 18px threshold.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `BOLD_LARGE_PARAGRAPH` | cantTell | A short p whose visible text is all bold and at least 18px may be a heading shown only by its style. It leans fail when the text does not end as a sentence and has a real heading's style on the page or is followed by smaller plain text. | WCAG 1.3.1 (not settled); H42; F2 |
| `BOLD_LARGE_DIV` | cantTell | A short div of text and inline markup, all bold and at least 18px, may be a heading shown only by its style. It leans fail when the text does not end as a sentence, has a real heading's style on the page and is followed by smaller plain text. | WCAG 1.3.1 (not settled); H42; F2 |
| `HEADING_LIKE_LINK` | cantTell | Bold, large, short text that is all inside one link may be a heading shown only by its style. It leans fail when the link is followed by a description and sibling containers of the same shape repeat it, with no real heading. | WCAG 1.3.1 (not settled); H42; F2 |
| `HEADING_LIKE_NUMBER` | cantTell | Bold, large text that is only a number, such as a year, may be a heading shown only by its style. A currency or percent sign, a plus or minus sign, a footnote star, a times sign, a tilde or a rating star doesn't stop it being a number ("$29.99", "45%", "+45%", "−5%", "$29.99*", "3×", "~30", "4.5 ★"), and digits of any script count ("٢٠٢٤", "２０２４"); text with no letter or digit at all (a star rating, a scene break, an emoji) is not asked about at any size. | WCAG 1.3.1 (not settled); H42; F2 |
| `BOLD_SHORT_PARAGRAPH` | cantTell | A short p (8 words, or 60 characters in a script written without spaces) whose visible text is all bold, or all heavier than the paragraph's own text, at body size or no larger than the text after it, doesn't end as a sentence and is followed by lighter text, may be a heading shown only by its style. Text that is only a number or all one link is left out at this size. | WCAG 1.3.1 (not settled); H42; F2 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `headingNotMarked` | Text that is shown as a heading is not marked up as one. | Screen reader users can't find or jump to that section by its heading, and must read on to find where it starts. |

### `page-has-heading-one`

**Page should have a level-one heading**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Checks that the page has at least one level-one heading (&lt;h1&gt; or role="heading" with aria-level="1").

**Applies to.** Applicable to any HTML document with a &lt;body&gt; element that is a page of its own (a document shown in a frame is not): "does the page have an h1" is a whole-page concern, matching bypass-blocks-present's pattern of evaluating the document directly. Not while a modal dialog is open: the rest of the page is inert then, so the scan sees the dialog, not the page, and the result says so with `data.reason: 'modalDialogOpen'`. A custom element whose ElementInternals give it the heading role (this.attachInternals().role) and level 1 (its aria-level attribute or its internals' ariaLevel) counts as an &lt;h1&gt;. A level-one heading in an area excluded with `excludeSelectors` is still the page's. A native &lt;hx&gt; marked role="none" or "presentation" is still a heading when it can take focus or carries a global ARIA attribute, as WAI-ARIA's presentational roles conflict resolution has browsers ignore that role then. A valid aria-level (an integer from 1 to 9, read as browsers read it: the leading integer; any other value is ignored, as ARIA 1.2 says and Chromium does above 9) gives a heading its level, as browsers expose it: &lt;h2 aria-level="1"&gt; is a level-one heading and &lt;h1 aria-level="2"&gt; is not, as heading-order reads them. Without one, a native &lt;hx&gt; keeps its tag level, also with role="heading": &lt;h1 role="heading"&gt; is a level-one heading.

**Expectation.** At least one heading with level 1 exists (native &lt;h1&gt;, &lt;h1 role="heading"&gt;, or role="heading" with aria-level="1"). A page with no top-level heading has no clear entry point for assistive technology users navigating by heading.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `HEADING_ONE_MISSING` | fail | The page exposes no level-one heading to assistive technology. | G141 (best practice); WAI-ARIA 1.2 heading role |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `headingOneMissing` | The page exposes no level-one heading. | Screen reader users can't jump straight to the page's main heading, but can still find its content by its other headings or by reading. |

### `page-title-patterns`

**Page title patterns that may be insufficiently descriptive**

manual · WCAG 2.4.2 (A) · confidence medium · default severity moderate

Identifies page title patterns that may indicate low descriptiveness, such as generic, duplicated, or overly templated titles. This rule provides review signals and does not fail automatically.

**Applies to.** Applies to a run over a whole document whose &lt;title&gt; resolves to non-empty text, and that is a page of its own: a document shown in a frame is not applicable, as its frame is named by its &lt;iframe&gt;. The title element is the first HTML &lt;title&gt; anywhere in the document, as for document.title, so one the parser left in &lt;body&gt; counts; a missing or empty title is page-title-present's failure, not a pattern to review. A run narrowed by contextSelector or by engineOptions.fragment is notApplicable.

**Expectation.** The title carries none of the conservative low-descriptiveness signals: one of the generic titles home, homepage, welcome, untitled, page or document (and their equivalents in the page's language); a default title an editor, a starter template or a CMS gives an unnamed page in any of the engine's languages ("Untitled", "Sin título", "Ohne Titel", "Sans titre", "無題", "Document", "New page", "React App", "My WordPress Website", or WordPress's "Just another WordPress site" or "Sample Page", or a translation of one, as one part of the title); a placeholder left in it, in clear cases only ("undefined", "null", "NaN", "[object Object]", "{title}", "${...}" or "&lt;%= title %&gt;" as the title or one part of it, "[title]" as the whole title, or anywhere a double-brace token "{{title}}", a template literal of one JavaScript name or dotted path "${page.title}", a WordPress SEO variable left unreplaced "%%title%%", or "%s" or "%d"; a placeholder leans fail); fewer than eight characters; or a template shape pairing a generic token with a brand, such as "Home | Brand". When the crawl.pageTitles probe supplies at least ten pages, cross-page signals are used instead: one title repeated across distinct URLs, or a prefix or suffix of twelve characters or more shared across the set. Every signal is reported as cantTell: whether a title describes its page is a judgment, so the rule never fails on a pattern alone. A title with none of the signals is asked about too (`titleReview`): its presence, which page-title-present checks, says nothing of whether it describes the page, so the 2.4.2 rollup claims no more than that.

**What a finding reports.**

- `titleText` (a single-page signal: `placeholderTitle`, `genericTitle`, `veryShortTitle`, `templateLikeTitle`, or `titleReview` for a title with none): the page title, with spacing collapsed.
- `placeholderToken` (`placeholderTitle`): the placeholder found, as written.
- `metrics.pagesAnalyzed` (a cross-page signal): how many pages with a URL and a title were compared.
- `metrics.duplicateGroups` (a cross-page signal): how many titles are used by two or more URLs, compared without regard to case.
- `metrics.largestDuplicateGroupSize` (a cross-page signal): how many URLs share the most-repeated title. 0 when no title repeats.
- `metrics.sharedPrefix`, `metrics.sharedSuffix` (a cross-page signal): the start or end of the title that every page shares, when it is 12 characters or more. Empty otherwise.
- `refs.exampleDuplicateTitles` (a cross-page signal): up to three repeated titles. One item is the `title` and up to five of the `urls` that use it.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `placeholderTitle` | cantTell | The page title holds a placeholder a template or a script left unfilled ("undefined", "{{title}}", "%%title%%"). It leans fail: such a title names nothing about the page. Only clear cases count: a single-brace word or an odd template literal among other words ("{Fancy} Brackets: a CSS guide", "Template literals ${...} explained") may be the page's subject, and is `titleReview`. | WCAG 2.4.2 (not settled); F25 (not settled) |
| `genericTitle` | cantTell | The page title is a generic word such as home, welcome or untitled, or the default title an editor, a starter template or a CMS gives an unnamed page, in any of the engine's languages; whether it describes the page is for a person to judge. | WCAG 2.4.2 (not settled); F25 (not settled) |
| `veryShortTitle` | cantTell | The page title is under eight characters; whether so short a title describes the page is for a person to judge. | WCAG 2.4.2 (not settled) |
| `templateLikeTitle` | cantTell | The page title pairs a site name with a generic word such as home or welcome, so it may be a template's. | WCAG 2.4.2 (not settled); F25 (not settled) |
| `duplicateTitlesAcrossPages` | cantTell | Several pages of the scan share the same title, which may not tell them apart. | WCAG 2.4.2 (not settled); F25 (not settled) |
| `templatedTitlesAcrossPages` | cantTell | The pages' titles share a long common start or end, so the part that names each page may be small. | WCAG 2.4.2 (not settled) |
| `titleReview` | cantTell | The page has a title with none of the signals above; whether it describes the page's topic or purpose is for a person to judge. | WCAG 2.4.2 (not settled); G88 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `titleNotDescriptive` | The page's title doesn't say what the page is: a placeholder, a generic word, a site name alone, or a title other pages share. | Users who move between tabs or windows, or hear the title first with a screen reader, can't tell which page they are on without reading it. |

### `page-title-present`

**Page has a non-empty title**

automatic · WCAG 2.4.2 (A) · confidence high · default severity moderate

Checks that the page includes a non-empty &lt;title&gt; element.

**Applies to.** Applies to a run over a whole HTML document, one whose document element is &lt;html&gt;; an SVG document opened on its own is notApplicable. A run narrowed by contextSelector, or by engineOptions.fragment, is notApplicable: whether the page has a title is not a property any subtree can answer. A document shown in a frame (an &lt;iframe&gt; or &lt;frame&gt; of another page) is notApplicable too: it is no page of its own, and its frame is named by the &lt;iframe&gt; (iframe-name-present).

**Expectation.** The document has a &lt;title&gt; element, and document.title with whitespace collapsed is non-empty. The element is looked for anywhere in the document, not only inside &lt;head&gt;: a &lt;title&gt; the parser leaves outside &lt;head&gt; is still the document title in every browser. Only an HTML-namespace &lt;title&gt; counts; the &lt;title&gt; of an inline &lt;svg&gt; names the graphic, so a page whose only &lt;title&gt; is inside an &lt;svg&gt; is missing its title element. Whether that title describes the page is page-title-patterns' question.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `missingTitleElement` | fail | The page has no &lt;title&gt; element. | WCAG 2.4.2; ACT 2779a5; H25 |
| `emptyTitleText` | fail | The page has a &lt;title&gt; element, but its text is empty or only whitespace. | WCAG 2.4.2; ACT 2779a5; H25 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `noTitle` | The page has no title element, or its title is empty or only white space. | Screen reader users hear no page name when it opens, and anyone switching tabs sees only its address, so confirming the page takes reading it. |

### `page-zones-landmark`

**The page's header, navigation, search and footer are landmarks**

manual · no formal WCAG SC mapping · confidence medium · default severity minor

Asks about blocks that name themselves the page's header, a navigation or its footer, and search forms, that are not exposed as the landmark of their nature, and about a page header or footer nested where it loses its landmark.

**Applies to.** Applies to a whole page, not a fragment, a scoped scan or a document in a frame, while no modal dialog is open. It looks at the visible blocks that name themselves a page zone by their id or class (header, masthead, banner, nav, navigation, menu, footer, and their French, German and Spanish names), at search forms (a form with a field of type search, or one named q, s, search or query), and at the page's first &lt;header&gt; and last &lt;footer&gt;. Elements left out with excludeSelectors are not looked at, nor is a block whose role is a composite widget (menu, menubar, listbox, tablist, tree, treegrid, grid, combobox, radiogroup, toolbar): it is that widget, not a landmark. A page with none of them is notApplicable, as is one with a modal dialog open, which the result says with `data.reason: 'modalDialogOpen'`.

**Expectation.** Each zone is exposed as the landmark of its nature, by its element or a role: the header as banner, a navigation as navigation, the search as search, the footer as contentinfo. A zone inside or around an element with that role is exposed. The page header and footer are asked about only when the page exposes no banner, or no contentinfo, at all. Whether a block is that zone is for a person, so the rule only asks.

**What a finding reports.**

- `zone`: banner, navigation, search or contentinfo, the role the zone would have.
- `namedBy`, `namedByToken`: on a block named as a zone, whether its `id` or its `class` names it, and the token that does.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `BANNER_NOT_EXPOSED` | cantTell | The page exposes no banner, and a block named as its header is not a &lt;header&gt; and has no role="banner". | WCAG 1.3.1 (not settled); ARIA11; WAI-ARIA 1.2 banner role (best practice) |
| `HEADER_NESTED` | cantTell | The page exposes no banner, and its first &lt;header&gt; is inside an &lt;article&gt;, &lt;aside&gt;, &lt;main&gt;, &lt;nav&gt; or &lt;section&gt;, where it is not a banner. | WCAG 1.3.1 (not settled); ARIA11; HTML-AAM header (best practice) |
| `NAVIGATION_NOT_EXPOSED` | cantTell | A block named as a navigation, with two links or more, is not a &lt;nav&gt; and has no role="navigation". | WCAG 1.3.1 (not settled); ARIA11; WAI-ARIA 1.2 navigation role (best practice) |
| `SEARCH_NOT_EXPOSED` | cantTell | A search form is not in a &lt;search&gt; and has no role="search". | WCAG 1.3.1 (not settled); ARIA11; WAI-ARIA 1.2 search role (best practice) |
| `CONTENTINFO_NOT_EXPOSED` | cantTell | The page exposes no contentinfo, and a block named as its footer is not a &lt;footer&gt; and has no role="contentinfo". | WCAG 1.3.1 (not settled); ARIA11; WAI-ARIA 1.2 contentinfo role (best practice) |
| `FOOTER_NESTED` | cantTell | The page exposes no contentinfo, and its last &lt;footer&gt; is inside an &lt;article&gt;, &lt;aside&gt;, &lt;main&gt;, &lt;nav&gt; or &lt;section&gt;, where it is not a contentinfo. | WCAG 1.3.1 (not settled); ARIA11; HTML-AAM footer (best practice) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `zoneNotLandmark` | The page's header, navigation, search or footer is not exposed as a landmark. | Screen reader users can't jump to that part of the page by landmark, but can still reach it by reading or by its headings. |

### `password-paste-enabled`

**Authentication fields must not block pasting**

manual · WCAG 3.3.8 (AA) · confidence medium · default severity serious

Checks that a password or one-time-code field carries no inline paste handler that cancels the paste, which would take away the password manager or clipboard that spares users from remembering or retyping it.

**Applies to.** Applies to any control whose autocomplete token is current-password, new-password or one-time-code, and to &lt;input type="password"&gt; unless its autocomplete names another purpose. A disabled or readonly field takes no input to block, and one outside the accessibility tree is not being asked for, so neither is in scope. Finding nothing to ask about, it reports notApplicable, not pass: it applies only to what its check flags, and finding nothing there doesn't show that all is well.

**Expectation.** A reviewer confirms the field can still be pasted into. Remembering a password is a cognitive function test, and 3.3.8 asks for a mechanism that helps the user through one; a password manager, or the clipboard for a one-time code, is that mechanism.

**What a finding reports.**

- `handler`: the field's `onpaste` attribute value, with spacing collapsed. It only cancels the paste (`PASTE_CANCELLED`) or calls other script that may or may not (`PASTE_HANDLER_OPAQUE`).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `PASTE_CANCELLED` | cantTell | The authentication field has an inline paste handler whose only effect is to cancel the paste, which may stop a password manager or the clipboard filling it. It leans fail, unless the field is a box of a split one-time code (maxlength 1, among four or more such boxes), which has no lean. Where a listener hook installed before the page's scripts saw no paste listener added from script on the field, an ancestor, a shadow root it is in, the document or the window, the lean says so and carries no caution. | WCAG 3.3.8 (not settled) |
| `PASTE_HANDLER_OPAQUE` | cantTell | The authentication field has an inline paste handler that calls other script, so whether it blocks pasting could not be told. It leans fail when the handler calls a function named to block pasting (disablePaste) or shows an alert and cancels, and the field is not a box of a split one-time code; otherwise no lean. | WCAG 3.3.8 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `pasteBlocked` | An authentication field stops a password manager or the clipboard from filling it. | Users who rely on a password manager or on pasting must remember and type the password, which many with cognitive or motor disabilities can't do reliably. |

### `presentation-role-conflict`

**Presentational role must not conflict with a global ARIA attribute or focusability**

manual · no formal WCAG SC mapping · confidence medium · default severity minor

Checks that role="presentation"/"none" (including an &lt;img alt=""&gt; implicit presentation role) is not combined with a global ARIA attribute (aria-label, aria-hidden, aria-describedby, ...) or focusability (tabindex/native).

**Applies to.** Applies to elements whose role attribute resolves to presentation or none (the first token naming a known role, matched case-insensitively, so role="foo none" and role="NONE" count), OR an &lt;img alt=""&gt; carrying no explicit role of its own (empty alt gives an &lt;img&gt; an implicit presentation role per HTML-AAM, even with no explicit role attribute at all: `img[alt=''], [role~="none" i], [role~="presentation" i]`).

**Expectation.** The element does not also carry a WAI-ARIA *global* state/property (aria-label, aria-hidden, aria-describedby, aria-live, aria-current, ...; the full global-attribute set, not just the naming ones), AND is not focusable. Per the WAI-ARIA spec's Presentational Roles Conflict Resolution section, a presentational role is "restored" to the element's implicit semantic role when either condition holds: the presentation/none role silently stops working, contradicting the author's evident intent to hide the element from the accessibility tree.

**What a finding reports.**

- `role`: the presentational role in effect: `presentation` or `none`. An &lt;img alt=""&gt; with no role of its own reports `presentation`.
- `conflictingAttrs`: the global ARIA attributes the element carries, whatever their value. One item is an attribute name, such as `aria-label`. Empty when the element has `aria-hidden="true"` or only its focusability conflicts.
- `focusable`: `true` when the element can take focus, which also restores its role.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `PRESENTATION_ROLE_CONFLICT` | cantTell | An element with role="presentation" or "none", or an &lt;img alt=""&gt;, that carries a global aria-* attribute or can take focus, so browsers expose its own role again. It leans fail when the element has a meaningful native role. | WAI-ARIA 1.2 presentational roles conflict resolution (best practice); ACT 46ca7f; HTML-AAM img |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `roleExposed` | An element marked presentational is exposed with its own role, because it has a global ARIA attribute or can take focus. | Assistive technology announces a role the author meant to hide, which adds noise but takes nothing away. |

### `presentational-children-focusable-absent`

**Roles with presentational children must not contain focusable content**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that an element whose role makes its children presentational (button, checkbox, img, option, radio, slider, switch, tab, ...) contains no descendant that takes a tab stop.

**Applies to.** Applies to elements whose semantic role is one of the WAI-ARIA roles defined as having presentational children (button, checkbox, img, menuitemcheckbox, menuitemradio, meter, option, progressbar, radio, scrollbar, separator, slider, switch, tab, plus doc-pagebreak and graphics-symbol from the DPUB-ARIA/Graphics-ARIA modules, which inherit the same trait). The role can be explicit (role="tab") or native (&lt;button&gt;, &lt;meter&gt;, &lt;progress&gt;, &lt;option&gt;). A custom element whose ElementInternals give it one of those roles (this.attachInternals().role), with no role attribute naming another, counts as a native element with that role does.

**Expectation.** No descendant of the element is part of sequential focus navigation. The presentational-children mechanism removes every descendant from the accessibility tree, so a descendant that still takes a tab stop receives focus with no role and no name to announce.

**What a finding reports.**

- `role`: the role that makes the element's children presentational.
- `focusableElements`: the tag name of each tab stop found inside the element, one item per tab stop, in document order.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `PRESENTATIONAL_CHILDREN_FOCUSABLE_CONTENT` | fail | An element whose role makes its children presentational, such as a button or a tab, contains a tab stop, which gets focus with no role or name to announce. | WCAG 4.1.2; ACT 307n5z; WAI-ARIA 1.2 presentational children |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `focusableInside` | An element whose children are presentational, such as a button or a tab, contains a tab stop. | Keyboard focus reaches the inner element but it has no role or name to announce, so a screen reader user lands on something silent and has to work out what it is some other way. |

### `progressbar-name-present`

**Progress bars have an accessible name**

automatic · WCAG 1.1.1 (A) · confidence high · default severity serious

Checks that elements with role="progressbar" expose a non-empty accessible name.

**Applies to.** Applies to elements whose role attribute resolves to progressbar: its first token naming a known role, matched in any case, is progressbar, so role="foo progressbar" and role="PROGRESSBAR" count while role="link progressbar" (a link) does not. The element must be included in the accessibility tree. An element with the matching implicit role but no role attribute is out of scope. A custom element whose ElementInternals give it the role (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, or from title. role="progressbar" is name-from-author-only, so subtree text is never accepted: text sitting inside a custom progressbar widget is not reliably exposed as its name. On a labelable element (&lt;progress role="progressbar"&gt;) an associated &lt;label&gt; counts as well.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | The progress bar has no accessible name from aria-label, aria-labelledby, title or an associated label. | WCAG 1.1.1; accname 1.2; WAI-ARIA 1.2 progressbar role |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 1.1.1 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `noName` | A progress bar gets no name from aria-label, aria-labelledby, title or an associated label. | A screen reader user hears the progress but not what is progressing, and has to guess that from the text around it. |

### `reflow-horizontal-scroll`

**Content reflows at 320 CSS pixels wide without scrolling sideways**

manual · WCAG 1.4.10 (AA) · confidence medium · default severity serious

At a viewport 320 CSS pixels wide, measures whether the page scrolls sideways or cuts content off, and asks about each element that sticks out past an edge, for manual review of whether reading the page needs scrolling in two directions.

**Applies to.** Applies to a page laid out at a viewport 320 CSS pixels wide or less, in a horizontal writing mode (the body's, which the page takes), that is the page itself: the top document, or a framed one the host names as the page (`engineOptions.topLevelDocument`). A host scans the page at that width to check reflow, as a phone shows it or a 1280 pixel window at 400% zoom does. The width is the layout viewport's (the root's clientWidth): a phone browser that zooms out to show a wider page widens innerWidth, not the width the page is laid out in. At a wider viewport, in vertical text, in a document shown in a frame, and without a layout (jsdom), the rule is notApplicable.

**Expectation.**

WCAG 1.4.10: at that width, content is shown without scrolling in two directions, except parts that need a two-dimensional layout to be used or understood (maps, diagrams, video, games, data tables). The rule measures the layout at one width and asks; it never fails. Whether what it measures loses content, or needs scrolling in two directions to be read, is for a person to confirm: content past an edge may be reached another way, need two dimensions, or be cut the same way at every width. Its leans say which way the measures point.

- When the page scrolls sideways (its scrolling box is wider than the viewport, and the root lets it scroll), each element that sticks out past the viewport's end edge (the right, or the left in right-to-left text) while its parent stays inside is the cause, and is asked about, leaning fail (HORIZONTAL_SCROLL). Its children that stick out with it are not reported again.
- Where that element is one the exception may cover, it is asked about instead: a table (WIDE_TABLE), which leans pass when it has header cells or a caption (a data table) and fail when it is a layout table; an image, video, canvas, SVG, embedded object or frame (WIDE_MEDIA), which leans fail for an image or a video, since those can be scaled to fit; and preformatted text (WIDE_PREFORMATTED), such as code, with no lean.
- When the page scrolls sideways and no element can be named (the overflow comes from a margin, a pseudo-element, a closed shadow root, or an open one the scan leaves out with `includeShadowDom: false`), the document is asked about, leaning fail (HORIZONTAL_SCROLL_UNATTRIBUTED): that it scrolls is measured, not guessed. Content nothing of which is drawn (`visibility: hidden` or `collapse`, with no part set back to visible; `opacity: 0` on it or a box around it; hidden by a clip or an empty clip-path) is left out at every edge and in every box: there is nothing to reach. When it is what reaches past the edge, the page may scroll, but scrolling shows nothing, so it passes. Open shadow roots are read like the rest of the page, and a box around a shadow host is a box around what its shadow tree shows.
- Content cut off with nothing to scroll to it (below) is a loss only if the narrow width is what cuts it, and one view of the page can't tell that. A cut field leans fail with its own reason.
- Text, an image, media or a field that the start edge cuts through (the left, or the right in right-to-left text, as a negative margin or a relative offset leaves it) can't be reached, as nothing scrolls past the start, whether or not the page scrolls: it is asked about (CLIPPED_AT_VIEWPORT_EDGE, its `edge` the start's), leaning fail where a field is cut. A box alone is not content (a background, a negative margin its padding takes back), and what lies wholly past the edge waits there on purpose (a skip link, replaced text).
- When the root keeps the page from scrolling sideways (`overflow-x: hidden` or `clip` on the root, or on the body that passes it on), an element that the viewport's end edge cuts through is asked about (CLIPPED_AT_VIEWPORT_EDGE): part of it can't be reached. It leans fail, the more so where a field in it is cut. One wholly past the edge is left out: off-canvas menus and slides wait there on purpose.
- A box fixed to the viewport (`position: fixed`, with no box around it that holds what is fixed in it, through a transform, a filter or containment) doesn't widen the page and stays put as it scrolls, so what of it lies past the edge is never reached, whether or not the page scrolls: where the edge cuts through it, it is asked about the same way (CLIPPED_AT_VIEWPORT_EDGE).
- When the root's overflow isn't visible, the body's stays its own, and the body is a box like any other below. A box that scrolls on its own and fills the viewport's width and at least half its height (an app bar or a bottom navigation may take the rest) while the page itself doesn't scroll, as an app's shell does, is the page: what sticks out of it is judged as above (HORIZONTAL_SCROLL, WIDE_TABLE, WIDE_MEDIA, WIDE_PREFORMATTED).
- A box that scrolls on its own (`overflow-x: auto` or `scroll`) keeps what is in it from widening the page. A table (unless it is a layout table), preformatted text or media in it, inside the box, may scroll sideways there, as the exception allows. Where it lies is read with the box scrolled to its start, wherever it was left. Anything else that sticks out of the box (a form, text, a menu) still needs sideways scrolling, and is asked about (SCROLLS_IN_CONTAINER, leaning fail). Where a field in it is itself cut off (a text field, select, text area, editable content or a widget with a matching role, shown and not disabled, not a button), it leans fail with the reason that a field is cut; one whose fields show whole, its help text cut, leans as the box does.
- An element inside a box that hides what overflows it (`overflow-x: hidden` or `clip`, or paint containment: `contain: paint`, `content` or `strict`, `content-visibility: auto` or `hidden`) keeps the page from scrolling, but what sticks out of the box is cut off with no way to reach it, whether or not the page scrolls. Where it starts, such an element is asked about (CLIPPED_BY_CONTAINER) and leans fail, the more so where a field in it is cut. Left out: an element wholly outside the box (waiting there on purpose), one above or below a box that also hides what overflows downwards (a collapsed panel), a box a pixel wide (visually hidden text), inline text truncated with an ellipsis (not a block or a field the box cuts off), and an element placed out of the box (fixed, or absolute from outside it), which is judged by the boxes its containing block runs through instead. Overflow on an inline box, which clips nothing, is passed over.
- A pass is given only for a scan of the whole document; a scoped scan reports what it finds in its scope, and is otherwise notApplicable.

At most 50 elements are listed per reason code; the result's `data.omitted` says how many more each had.

- One cause is named once: a body too wide itself (a min-width) is named, not each of its children, and a line that doesn't wrap names the block that holds it, not each inline piece of it.
- What doesn't show isn't measured: text hidden by a clip or an empty clip-path (visually hidden text), content within an `overflow: clip` box's `overflow-clip-margin`, and a frameset's own document, whose frames are judged as their own pages (notApplicable).

**What a finding reports.**

- `overflowPx`: how far the element reaches past the viewport's end edge, in CSS pixels.
- `widthPx`: the element's width, in CSS pixels.
- `edge`: the edge it reaches past or is cut at: the end edge, `right`, or `left` in right-to-left text, or the start edge for content cut there.
- `viewport.width`: the width content is laid out in (the viewport less any vertical scrollbar), and `viewport.scrollWidth`: the page's.
- `element`: the element's tag name.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `HORIZONTAL_SCROLL` | cantTell | At 320 CSS pixels wide the page scrolls sideways, and this element sticks out past the edge of the viewport. It leans fail: whether scrolling shows content that needs two dimensions is for a person to confirm. | WCAG 1.4.10 (not settled) |
| `HORIZONTAL_SCROLL_UNATTRIBUTED` | cantTell | The page scrolls sideways at 320 CSS pixels wide, and no element can be named as the cause. It leans fail. | WCAG 1.4.10 (not settled) |
| `WIDE_TABLE` | cantTell | A table, or a grid widget (role grid or treegrid), sticks out past the edge; a data table is covered by the exception for content that needs a two-dimensional layout, a layout table is not. It leans pass for a grid or a table with header cells or a caption, and fail for one marked as layout (role presentation or none) or with neither. | WCAG 1.4.10 (exception: two-dimensional layout) |
| `WIDE_MEDIA` | cantTell | An image, video, canvas, SVG, embedded object, frame, formula (MathML) or application (role application, as a map or a game is) sticks out past the edge; it may need its size. It leans fail for an image or a video, which can usually be scaled to fit. | WCAG 1.4.10 (exception: two-dimensional layout) |
| `WIDE_PREFORMATTED` | cantTell | Preformatted text, such as code, doesn't wrap and sticks out past the edge; whether its layout is needed to understand it is for a person to judge. | WCAG 1.4.10 (not settled) |
| `SCROLLS_IN_CONTAINER` | cantTell | This element, not a table, code block or media, reaches past the edge of the box around it, which scrolls sideways (`overflow-x: auto` or `scroll`) to show it. It leans fail, with its own reason where a field in it is cut off. It leans pass for a row of items each of which fits the box, as a carousel is (G225): only the row scrolls. | WCAG 1.4.10 (not settled) |
| `CLIPPED_BY_CONTAINER` | cantTell | A box around this element hides what overflows it (`overflow-x: hidden` or `clip`), and the element sticks out of the box, so part of it can't be reached. It leans fail, with its own reason where a field in it is cut off: whether the narrow width is what cuts it is for a person to judge. | WCAG 1.4.10 (not settled) |
| `CLIPPED_AT_VIEWPORT_EDGE` | cantTell | The page doesn't scroll sideways, but the edge of the viewport cuts through this element, so part of it can't be reached, at the end edge or the start edge, or of a box fixed to the viewport. It leans fail, with its own reason where a field in it is cut off. | WCAG 1.4.10 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `scrollsSideways` | At 320 CSS pixels wide, content can be reached only by scrolling sideways, on the page or in a box. | Users who zoom in must scroll back and forth to read each line, which is slow and tiring, but they can still reach all the content. |
| serious | `contentCut` | At 320 CSS pixels wide, a box or the edge of the viewport cuts off part of the content, which no scrolling brings into view. | Users who zoom in can't see or reach the cut-off part without zooming back out, which defeats the zoom they need. |

### `region`

**Page content should be inside a landmark region**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Checks that content under &lt;body&gt; is contained within a landmark region.

**Applies to.** Applies to a page of its own (not a document shown in a frame, which sits in the top document's landmarks) whose &lt;body&gt; has content: outside any landmark, text directly in &lt;body&gt;, an element with text of its own or an aria-label, an &lt;img&gt;, &lt;video&gt;, &lt;audio&gt;, &lt;canvas&gt;, &lt;object&gt; or &lt;embed&gt;, or an &lt;input&gt; other than type="hidden"; or a landmark with anything in it. Live regions, dialogs, buttons, &lt;svg&gt;, &lt;iframe&gt;/&lt;frame&gt; and resolvable skip links are not content that needs a landmark, nor is a decorative &lt;img&gt; (alt="", or role none or presentation) that no global ARIA attribute or focusability overrides, which browsers leave out of the accessibility tree. Not while a modal dialog is open: the rest of the page is inert then, so the scan sees the dialog, not the page, and the result says so with `data.reason: 'modalDialogOpen'`. Content matched by excludeSelectors (global or for this rule) is left out, and a reported gap never takes it in. A custom element whose ElementInternals give it a landmark role (this.attachInternals().role), with no role attribute naming another, is a landmark as a native element with that role is.

**Expectation.** Every top-level piece of page content lives inside a landmark region (main, navigation, banner, contentinfo, complementary, region, form, search), so assistive technology users navigating by landmark do not miss content that was never placed inside one.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `CONTENT_OUTSIDE_LANDMARK` | fail, cantTell | Content on the page is outside every landmark region. An iframe or frame there is asked about, since what it holds can't be seen from the page. | WAI-ARIA 1.2 landmark role (best practice); ARIA11 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `outsideLandmark` | Content is outside every landmark. | Screen reader users who move by landmarks can skip past it, though they can still find it by reading the page in order. |

### `resize-text-content-loss`

**Text is not cut off at 640 CSS pixels wide (200% zoom)**

manual · WCAG 1.4.4 (AA) · confidence medium · default severity serious

At a viewport 640 CSS pixels wide or less, as a 1280 pixel window shows a page at 200% zoom, measures each text in a box that hides its overflow, and asks about text the box cuts off or shortens with an ellipsis or a line clamp, for manual review of whether content is lost.

**Applies to.** Applies to a page laid out at a viewport 640 CSS pixels wide or less, that is the page itself: the top document, or a framed one the host names as the page (`engineOptions.topLevelDocument`). A host scans the page at that width to check resize text, as a 1280 pixel window shows it at 200% zoom (ACT 59br37). The width is the layout viewport's (the root's clientWidth), as reflow-horizontal-scroll reads it. Within such a page, it applies to visible text (rendered, not hidden by opacity or visibility) in a box that hides what overflows it: `overflow: hidden` or `clip` on an axis, paint containment (`contain: paint`, `content` or `strict`, `content-visibility: auto`), a `clip-path: inset()` or a `clip: rect()`, a `-webkit-line-clamp` or `line-clamp`, or `text-overflow: ellipsis`, found along the text's containing block chain in the flat tree. A box that scrolls on an axis (`overflow: auto` or `scroll`) keeps what is in it reachable, so boxes past it don't clip on that axis; a box fixed to the viewport ends the walk. Text a box hides entirely is judged where the box shows some of its other text and the text flowed out of it (a fixed-height card whose later lines, paragraphs or `<br>` lines drop out, an inline-block pushed past a `nowrap` box). Left out: text a box hides entirely where the box shows none of its text (a collapsed panel) or where the text was placed outside it (absolutely positioned, fixed or transformed, as an off-canvas menu or a carousel's next slide), visually hidden text (a box a pixel wide or high), text inside a &lt;marquee&gt; or moved by an animation that repeats for ever, and the viewport's own overflow. At a wider viewport, in a document shown in a frame, and without a layout (jsdom), the rule is notApplicable, with `data.reason` `viewportWider`, `noLayout` or `frameset`; with no text in a box that can clip it, notApplicable.

**Expectation.**

WCAG 1.4.4: text can be resized to 200% without loss of content. The rule measures the layout at one width and asks; it never fails. Each line of the text is measured (Range.getClientRects) against the box that clips it: its padding box, or the rectangle of its clip-path or clip. Only its characters other than white space are measured: spaces that hang past the edge at the end of a line (`white-space: pre-wrap`) show nothing, so they cut no content.

- Text that a box cuts short with an ellipsis (`text-overflow: ellipsis`) or a line clamp is asked about, leaning fail (TEXT_TRUNCATED_AT_640): part of it is not shown.
- Text with a line that reaches more than 2 pixels past the edge of a box that clips it is asked about (TEXT_CLIPPED_AT_640). It leans fail where the text is certainly cut: a line at least half outside (half its height, or half an em across). A line cut by less gets no lean: it may still be read.
- In a vertical writing mode (`writing-mode: vertical-rl` and the like), lines run down the page: the ellipsis and `nowrap` are read on the box's inline axis (y), the line clamp on its block axis (x), and a line is half outside by half an em down or half its width across.
- Below 600 pixels wide, the page is laid out narrower than a 1280 pixel window at 200% zoom, and a cut there may appear only at a larger zoom, which 1.4.4 doesn't ask for: both codes are asked without a lean.
- Text that every box clipping it shows in full passes.

Each box is reported once, for the first text it cuts most. Whether the full text is offered another way (a control that opens the box, the same text elsewhere) is for a person to confirm. At most 50 boxes are listed per reason code; the result's `data.omitted` says how many more each had.

- Only text inside the scan's scope (contextSelector) and not excluded (excludeSelectors) is judged, at most 3,000 text nodes: the body's, then those of each open shadow root (none with `includeShadowDom: false`). While a modal dialog is open, the page behind it is left out.
- The rule reads the page as it is and changes nothing: no style, no scroll position, no focus.

**What a finding reports.**

- `text`: the start of the text, up to 60 characters.
- `metrics.overflowPx`: how far, in CSS pixels, the line went past the edge of the box that clips it; `metrics.thresholdPx`, how far it may go before the text counts as cut (half an em along the line, or half the line's thickness across it); `metrics.axis`, `x` or `y`.
- `edge`: the edge of the box the line went furthest past: `top`, `right`, `bottom` or `left`.
- `clipCss` (where it can be read): the CSS that cuts the text off, as declarations: what fixes the box's size on that axis (`white-space: nowrap`, `width`, `height`, `max-height`, a clamp) and what hides the overflow, as `height: 48px; overflow: hidden`, or `content-visibility: auto` where that is what clips.
- `container.widthPx`, `container.heightPx`: the size of the clipping box.
- `viewport.width`, `viewport.height`: the viewport the page was laid out in, in CSS pixels.

The message names the zoom at which a 1280 pixel window is laid out at the scanned width (`zoomPercent`): 200% at 640, 213% at 600. Below 600 pixels it says the width is narrower than that window at 200% zoom (`narrower`).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_CLIPPED_AT_640` | cantTell | At 640 CSS pixels wide or less, a box that hides its overflow cuts off part of this text, or all of it while showing other text. It leans fail when a line is at least half outside the box; a line cut by less, or any cut below 600 pixels wide, gets no lean. | WCAG 1.4.4 (not settled); ACT 59br37; F69 (not settled) |
| `TEXT_TRUNCATED_AT_640` | cantTell | At 640 CSS pixels wide or less, a box shortens this text with an ellipsis or a line clamp. It leans fail, from 600 pixels wide: part of the text is not shown, unless the full text is offered another way. | WCAG 1.4.4 (not settled); ACT 59br37 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `partlyCut` | A line reaches past the edge of the box that hides it by less than half its size. | Only part of the line's letters is cut off, so the text can usually still be read. |
| serious | `contentLost` | At least half a line lies past the edge of the box that hides it, or the box shortens the text with an ellipsis or a line clamp. | Words of the text can no longer be read at the zoom a user needs. |

### `role-img-text-alternative-present`

**[role="img"/"graphics-symbol"/"graphics-document"] must have an accessible text alternative**

automatic · WCAG 1.1.1 (A) · confidence high · default severity serious

Checks that elements with role="img", "graphics-symbol" or "graphics-document" provide an accessible text alternative using aria-label, aria-labelledby, a title attribute, or (for SVG elements) a child &lt;title&gt;.

**Applies to.** Applies to elements whose role attribute resolves to img, graphics-symbol or graphics-document (the first known role token of the fallback list, matched in any case) that are included in the accessibility tree (ACT 23a2a8's "programmatically hidden" exemption: display:none/visibility:hidden/aria-hidden="true" on the element or an ancestor, with no carve-out for focusable or IDREF-referenced elements, aria-hidden-focus and duplicate-id-aria own those separately). Per ACT 7d6734, this reaches any element carrying one of these roles, not only the &lt;svg&gt; root, e.g. a &lt;circle role="graphics-symbol"&gt; nested inside a plain &lt;svg&gt;. Every &lt;svg&gt; element itself is left to svg-text-alternative-present's own (already ACT-clean) title/aria-name handling, so an unnamed &lt;svg role="img"&gt; is reported once, there; the &lt;img&gt; tag is excluded here since it has its own dedicated rule. A custom element whose ElementInternals give it one of those roles (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.**

Each applicable element has an accessible text alternative:

- aria-label with a non-empty value; OR
- aria-labelledby referencing at least one existing element that contributes non-empty text; OR
- a non-empty title attribute (last-resort accessible-name source per HTML-AAM); OR
- for an SVG-namespace element, a non-empty direct child &lt;title&gt;, wherever it is among the children (SVG-AAM's own naming mechanism, not only for the &lt;svg&gt; root); the first one counts.

**What a finding reports.**

- `ariaLabel`: the element's `aria-label` with surrounding whitespace removed, or null when it has none.
- `ariaLabelledby`: the element's `aria-labelledby` id list with surrounding whitespace removed, or null when it has none.
- `accessibleNameInfo` (`nameNotResolved`): the accessible name the element ends up with: `present`, `value`, `mechanism` (where the name came from, such as `aria-labelledby`) and `flags` (notes on what went wrong, such as `idref-missing` for a reference to an id that does not exist). Null on the other findings.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `missingTextAlternative` | fail | An element with role img, graphics-symbol or graphics-document has no aria-label, aria-labelledby, title or SVG &lt;title&gt; child. | WCAG 1.1.1; ACT 23a2a8; ACT 7d6734; WAI-ARIA 1.2 img role (MUST) |
| `emptyAriaLabel` | fail | The element's aria-label is empty and no aria-labelledby, title or SVG &lt;title&gt; child names it. | WCAG 1.1.1; ARIA6; ACT 23a2a8; ACT 7d6734; WAI-ARIA 1.2 img role (MUST) |
| `emptyAriaLabelledby` | fail | The element's aria-labelledby is empty and no title or SVG &lt;title&gt; child names it. | WCAG 1.1.1; ARIA10; ACT 23a2a8; ACT 7d6734; WAI-ARIA 1.2 img role (MUST) |
| `nameNotResolved` | fail | The element has a non-empty aria-label or aria-labelledby, but its computed name is empty, for example because aria-labelledby points at ids that do not exist. | WCAG 1.1.1; ACT 23a2a8; ACT 7d6734; accname 1.2 |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 1.1.1 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `noTextAlternative` | An element with role img, graphics-symbol or graphics-document gets no name from aria-label, aria-labelledby, title or an SVG &lt;title&gt; child. | A screen reader user gets no text for what the image shows, so its content is lost to them unless nearby text says the same. |

### `scope-attr-valid`

**scope attribute must have a valid value**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Checks that scope="..." is one of row, col, rowgroup, or colgroup.

**Applies to.** Applies to &lt;th&gt; elements with a non-empty scope attribute. HTML's table model reads scope on &lt;th&gt; only, and browsers ignore it elsewhere (on a &lt;td&gt;, or a custom element's own scope attribute).

**Expectation.** The scope value is one of "row", "col", "rowgroup", or "colgroup" (case-insensitive, and not trimmed: HTML matches the keyword exactly, so scope=" col " is no column header). An invalid scope value is not recognized by assistive technology, silently losing the row/column header association it was meant to declare.

**What a finding reports.**

- `value`: the `scope` value as written.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `SCOPE_ATTR_INVALID` | fail | A th has a scope value that is not row, col, rowgroup or colgroup, so it declares no header direction. | HTML table model scope attribute (best practice); H63 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `scopeInvalid` | A th has a scope value that is not row, col, rowgroup or colgroup. | Browsers then work out the header's direction themselves, usually correctly, so screen reader users rarely lose the link between header and cells. |

### `scrollable-region-focusable`

**Scrollable regions with no focusable content should be keyboard-focusable**

manual · WCAG 2.1.1, 2.1.3 (A, AAA) · confidence low · default severity serious

Flags elements whose CSS declares overflow:auto/scroll, contain no focusable descendant, and are not themselves keyboard-focusable, for manual review of whether their content actually overflows and needs keyboard scroll access.

**Applies to.** Any element in the page's body with computed `overflow-x`/`overflow-y` of `auto` or `scroll`, whatever its tag (ACT 0ssw9k), except a `<select>` and an `<iframe>`: the first scrolls its own options from the keyboard, the second scrolls another document. The page itself (`<html>` and `<body>`) is scrolled from the keyboard by the browser. Where the page is laid out (a browser) and the content measurably fits the box on both axes (it overflows by 2px or less horizontally and vertically), the box has nothing to scroll and is not applicable either (ACT 0ssw9k Inapplicable Examples 4 and 5). In jsdom, which measures no box, every such box stays applicable and is asked about. Finding nothing to ask about, it reports notApplicable, not pass: it applies only to what its check flags, and finding nothing there doesn't show that all is well.

**Expectation.** A region whose CSS declares it may scroll (`auto`/`scroll`) should be reachable by keyboard: either it already contains a descendant in the sequential tab order (a link, button, form control, or element with a non-negative `tabindex` that a keyboard user could tab into and then use arrow keys to scroll from; one with `tabindex="-1"`, a disabled or `type="hidden"` control, or one the page hides does not count), or the region itself is reached by Tab: a non-negative `tabindex`, or natively, as a `<textarea>` or an editable region is. A disabled `<textarea>` is left out, as a disabled field need not be operable.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `SCROLLABLE_OVERFLOW_NOT_FOCUSABLE` | cantTell | The element's CSS lets it scroll, but it has no tabindex and holds nothing in the tab order (Chromium and Firefox still make a scrolling box a tab stop; Safari does not); whether its content really overflows is for a person to check. Where the page is laid out, it leans fail when the content overflows the box by more than 2px on an axis the CSS lets scroll, and pass when it fits there but overflows on an axis that does not scroll (`overflow: hidden`); in jsdom, no lean, and the message says the overflow could not be measured without a layout. | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled); ACT 0ssw9k |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `cannotScrollByKeyboard` | A box whose content overflows can't be scrolled with the keyboard: neither it nor anything in it can take focus. | Keyboard users can't scroll to the hidden part of its content in browsers that don't make such a box a tab stop, and have no easy way around it. |

### `searchbox-name-present`

**Searchboxes have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that elements with role="searchbox" expose a non-empty accessible name.

**Applies to.** Applies to elements whose role attribute resolves to searchbox (the attribute is a fallback list: its first known, non-abstract token, in any case, is the role, so role="foo searchbox" counts and role="link searchbox" does not) that are included in the accessibility tree. An element with the matching implicit role but no role attribute is out of scope. A custom element whose ElementInternals give it the role (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, or from title. role="searchbox" is name-from-author-only, so subtree text is never accepted: text sitting inside a custom searchbox widget is not reliably exposed as its name. On a labelable element (&lt;input role="searchbox"&gt;) an associated &lt;label&gt; counts as well. On a text-like &lt;input&gt; or a &lt;textarea&gt;, the placeholder counts last (HTML-AAM's final name source): a placeholder-only label is a 3.3.2 question, not a missing name. An element named by nothing but aria-placeholder fails: accname gives it no name, and only some browsers name it from aria-placeholder.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | The search box has no accessible name from aria-label, aria-labelledby, title, an associated label or a placeholder; aria-placeholder alone does not count. | WCAG 4.1.2; F68; accname 1.2; HTML-AAM 4.1.1; WAI-ARIA 1.2 searchbox role; ACT e086e5 |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `nameMissing` | The search box has no accessible name, or its name could not be read. | Screen reader users can't tell what the search box searches without working it out from what is around it, and speech input users can't call it by name. |

### `server-side-image-map-absent`

**Server-side image maps must have a keyboard-operable alternative**

automatic · WCAG 2.1.1, 2.1.3 (A, AAA) · confidence high · default severity critical

Asks, for each &lt;img ismap&gt; inside a link, whether the page offers the same destinations as links a keyboard can reach, since a server-side image map has no keyboard-operable regions of its own.

**Applies to.** Applies to any scan scope. An &lt;img ismap&gt; inside an &lt;a href&gt; is a server-side image map: the browser sends the click coordinates to the link's URL, which has no keyboard-operable equivalent and exposes no individual regions to assistive technology.

**Expectation.** Each server-side image map is reported as cantTell: 2.1.1 is met when the same destinations are also offered as links a keyboard can reach, which the rule cannot verify. Client-side image maps (&lt;map&gt;/&lt;area&gt;) are not flagged. A scope with no &lt;img ismap&gt; passes. One whose only &lt;img ismap&gt; elements are outside a link is notApplicable: ismap does nothing there, so there is no server-side image map (the misplaced attribute is invalid HTML, a matter for the validator).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `SERVER_SIDE_IMAGE_MAP` | cantTell | An &lt;img ismap&gt; in a link is a server-side image map, which a keyboard cannot operate; a person checks that the same destinations are offered as ordinary links. | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled); HTML img ismap |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| critical | `noKeyboardRoute` | The destinations of a server-side image map are not also offered as links a keyboard can reach. | A server-side map picks its destination from where the mouse clicks, so a person using a keyboard can't reach those destinations. |

### `skip-link`

**Skip link must have a resolvable, usable target**

manual · no formal WCAG SC mapping · confidence medium · default severity moderate

Checks that a "skip to ..." link's href fragment resolves to a real, currently usable element in the document.

**Applies to.**

Applies to links to a place in their own document that are skip links by one of two signs. Such a link is an &lt;a href="#fragment"&gt;, or a full URL of the page with a fragment, that stays on the page once its href is resolved against the document's base URL: under &lt;base href&gt;, a "#main" that leads to another page is not one. The signs:

- the accessible name follows a common skip-link wording in one of the shipped locales: "skip" or "jump to" (English); "aller au contenu", "passer au contenu", "accéder au contenu", "accès direct", "évitement" (French); "springen", "überspringen", "direkt zum", "zum Inhalt" (German); "saltar", "ir al contenido" (Spanish); "スキップ", "本文へ" (Japanese). "jump to" sits beside "skip" because real skip links use both conventions (e.g. a "Jump to section" link);
- or it is the first link in the document, and it comes before the `main` element (or an element whose role attribute resolves to main, its first real role token in any case): the usual place of a skip link whatever its wording.

Other same-page anchor links are not skip links and are left alone. Where the page has no &lt;main&gt; and no role="main", a custom element whose ElementInternals give it the main role (this.attachInternals().role) is the main a link's position is measured against.

**Expectation.** The link's fragment resolves to a real element in the document (via a matching id, or a legacy &lt;a name="..."&gt;), or, with neither, is "top" in any ASCII case, which HTML resolves to the top of the document. A target element is currently usable (not hidden from the accessibility tree; and, when browser geometry is available, rendered with an area that no ancestor cuts to nothing: one with `overflow: hidden` collapsed to no size, or `overflow: clip` keeping it outside). A skip link whose target is missing or effectively unusable does not provide a reliable bypass destination. An empty target (no element or text inside it), such as `<a id="content" tabindex="-1"></a>` or a legacy `<a name>`, has no area by nature: following the link moves focus, or the sequential focus navigation starting point, to it (HTML, "scroll to the fragment"), so the next Tab goes on from there. What it marks is measured instead: its nearest ancestor with content of its own, such as the &lt;main&gt; it opens. A `display: contents` target has no box of its own, and is measured by its children's.

**What a finding reports.**

- `href`: the link's `href`.
- `lean` (a finding with a lean): the lean's direction, `fail` or `pass`, the same as the occurrence's `lean.toward`, so a standard's mapping, which reads `data.details`, can route the finding by it. Absent when the finding has no lean.
- `unusableReasonCode` (a target that is not usable): why it is not: `ACC_TREE_INELIGIBLE` when it is hidden from the accessibility tree, `NO_CLIENT_RECTS` when it is not rendered, `ZERO_AREA_TARGET` when it, or for an empty target the content it marks, has no area or is cut to nothing.
- `unusableCause` (a target that is not usable, when known): what hides it, `hiddenBy` (`aria-hidden="true"`, `hidden`, `display: none`, `visibility: hidden`, `inert`) with `hiddenByElement` when an ancestor carries it, or `geometry` (`notRendered`, `noSize`).
- `targetSelector` (a target that is not usable): a selector for the target.
- `geometryCheckEnabled` (a target that is not usable): whether the target's geometry could be measured, which needs a browser.
- `viewport.width`, `viewport.height` (a target whose geometry was measured): the viewport the page was laid out in, in CSS pixels. A target hidden at one width can be usable at another.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `SKIP_LINK_TARGET_MISSING` | cantTell | A skip link's fragment matches no element id or legacy anchor name in the document, and is not "top". It leans fail when the link reads as a skip link, its fragment is not a route, and an early listener hook saw no click listener on it, its ancestors, the document or the window. | G1 (best practice); HTML scroll to the fragment |
| `SKIP_LINK_TARGET_UNUSABLE` | cantTell | A skip link's target exists but is hidden from the accessibility tree, not rendered, or has no area. It leans fail when aria-hidden or inert hides the target and no modal dialog is open. | G1 (best practice); HTML scroll to the fragment |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `targetBroken` | A skip link's target is missing, hidden from assistive technology, not rendered, or has no area. | Keyboard users who follow it stay where they are, and must tab through the repeated blocks to reach the content. |

### `slider-name-present`

**Sliders have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that elements with role="slider" expose a non-empty accessible name. A native &lt;input type="range"&gt; is checked by form-control-programmatic-label-present.

**Applies to.** Applies to elements whose role attribute resolves to slider (the attribute is a fallback list: its first known, non-abstract token, in any case, is the role, so role="foo slider" counts and role="link slider" does not) that are included in the accessibility tree. An element with the matching implicit role but no role attribute is out of scope. A native &lt;input type="range"&gt; without the role belongs to form-control-programmatic-label-present. A custom element whose ElementInternals give it the role (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, or from title. role="slider" is name-from-author-only, so subtree text is never accepted: text sitting inside a custom slider widget is not reliably exposed as its name. On a labelable element (&lt;input role="slider"&gt;) an associated &lt;label&gt; counts as well. On a text-like &lt;input&gt; or a &lt;textarea&gt;, the placeholder counts last (HTML-AAM's final name source): a placeholder-only label is a 3.3.2 question, not a missing name.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | The slider has no accessible name from aria-label, aria-labelledby, title or an associated label. | WCAG 4.1.2; F68; accname 1.2; WAI-ARIA 1.2 slider role; ACT e086e5 |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `nameMissing` | The slider has no accessible name, or its name could not be read. | Screen reader users can't tell what value the slider sets without working it out from what is around it, and speech input users can't call it by name. |

### `spinbutton-name-present`

**Spinbuttons have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that elements with role="spinbutton" expose a non-empty accessible name.

**Applies to.** Applies to elements whose role attribute resolves to spinbutton: its first token naming a known role, matched in any case, is spinbutton, so role="foo spinbutton" and role="SPINBUTTON" count while role="link spinbutton" (a link) does not. The element must be included in the accessibility tree. An element with the matching implicit role but no role attribute is out of scope. A custom element whose ElementInternals give it the role (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, or from title. role="spinbutton" is name-from-author-only, so subtree text is never accepted: text sitting inside a custom spinbutton widget is not reliably exposed as its name. On a labelable element (&lt;input role="spinbutton"&gt;) an associated &lt;label&gt; counts as well. On a text-like &lt;input&gt; or a &lt;textarea&gt;, the placeholder counts last (HTML-AAM's final name source): a placeholder-only label is a 3.3.2 question, not a missing name.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | The spin button has no accessible name from aria-label, aria-labelledby, title, an associated label or a placeholder. | WCAG 4.1.2; F68; accname 1.2; HTML-AAM 4.1.1; WAI-ARIA 1.2 spinbutton role; ACT e086e5 |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `nameMissing` | The spin button has no accessible name, or its name could not be read. | Screen reader users can't tell what value the spin button sets without working it out from what is around it, and speech input users can't call it by name. |

### `summary-name-present`

**Summary elements have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that &lt;summary&gt; elements expose a non-empty accessible name.

**Applies to.** Applies to &lt;summary&gt; elements included in the accessibility tree that work as the summary button of their parent &lt;details&gt;: the first &lt;summary&gt; child of a &lt;details&gt;. Any other &lt;summary&gt; (outside a &lt;details&gt;, nested deeper, or a second one) is not a control at all, it neither takes focus nor toggles anything, so it has nothing to name (as ACT 2t702h has it).

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, from title, or from its own subtree text, where a descendant's own name (an &lt;img alt&gt;, aria-label or title) counts as that descendant's contribution.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | The summary of a details element has no accessible name from aria-label, aria-labelledby, title or its content. | WCAG 4.1.2; F68; accname 1.2; ACT 2t702h |
| `name_closedContent` | cantTell | The summary may take its name from content inside a closed shadow root, which no script can read, so whether it has a name could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |
| `name_contentTooDeep` | cantTell | The summary's content is nested too deeply for its name to be worked out, so whether it has a name could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `nameMissing` | The summary of a details element has no accessible name, or its name could not be read. | Screen reader users can't tell what the section it opens holds without working it out from what is around it, and speech input users can't call it by name. |

### `svg-image-text-alternative-present`

**SVG &lt;image&gt; must have a text alternative**

automatic · WCAG 1.1.1 (A) · confidence medium · default severity serious

Checks that SVG &lt;image&gt; elements provide a text alternative via a &lt;title&gt; element or an ARIA accessible name (a &lt;desc&gt; element alone does not count).

**Applies to.** Applies to SVG &lt;image&gt; elements that are exposed to assistive technologies. Elements otherwise hidden from the accessibility tree remain applicable if they are tabbable or referenced by IDREF relationships (per engine eligibility checks). SVG &lt;image&gt; elements whose role attribute resolves to presentation or none (the first known role token, in any case) are excluded only when they are not focusable. An &lt;image&gt; inside an element whose children are presentational (role img, button, checkbox, tab..., by its role attribute, its ElementInternals or, for &lt;button&gt;, &lt;meter&gt;, &lt;option&gt; and &lt;progress&gt;, natively) or inside an &lt;svg&gt; with no role that is already named (a &lt;title&gt; child, aria-label, aria-labelledby) is out of scope: it is part of that image or control, whose name speaks for it, and no image of its own in the accessibility tree (Chromium leaves it out).

**Expectation.**

Each applicable SVG &lt;image&gt; element has a text alternative via:

- a non-empty direct &lt;title&gt; child, OR
- an accessible name (aria-label / aria-labelledby / title attribute).

The first &lt;title&gt; child counts, wherever it is among the children, as SVG-AAM reads it. A &lt;desc&gt; child does not: SVG-AAM maps it to the accessible description, never the name, as svg-text-alternative-present has it.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_MISSING` | fail | An SVG &lt;image&gt; has no &lt;title&gt; child with text and no name from aria-label, aria-labelledby or title; a &lt;desc&gt; describes it but doesn't name it. | WCAG 1.1.1; SVG-AAM; accname 1.2 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `noTextAlternative` | An SVG &lt;image&gt; has no &lt;title&gt; child with text and no name from aria-label, aria-labelledby or title. | A screen reader user gets no text for what the image shows, so its content is lost to them unless nearby text says the same. |

### `svg-text-alternative-present`

**&lt;svg&gt; must provide a text alternative**

automatic · WCAG 1.1.1 (A) · confidence high · default severity serious

Checks that inline &lt;svg&gt; elements provide a text alternative via a &lt;title&gt; element or an ARIA name (a &lt;desc&gt; element alone does not count).

**Applies to.**

Applies to inline &lt;svg&gt; elements that are exposed to assistive technologies AND appear intended to be conveyed. "Intended to be conveyed" is approximated deterministically by at least one of:

- role="img" or role="graphics-symbol" on the SVG root element itself (the WAI-ARIA Graphics Module role, alongside img). role="graphics-document" is the &lt;svg&gt;'s implicit role (SVG-AAM), so restating it signals nothing: such an &lt;svg&gt; is judged as a plain one, as Chromium exposes it. Does NOT extend to arbitrary role="img"/"graphics-symbol"/"graphics-document" descendants nested inside an &lt;svg&gt;. This check's scope is the &lt;svg&gt; root only; role-img-text-alternative-present covers those same three roles on any other element, including nested SVG shapes (ACT 7d6734's own failed example: a bare `<svg>` root with a nested `<circle role="graphics-symbol">`).
- a non-blank aria-label / aria-labelledby (aria-label="" names nothing and signals no intent)
- &lt;title&gt; or &lt;desc&gt; present as a direct child, wherever it is among the children (SVG-AAM); the first of each counts (desc alone is an applicability signal only, see @expectation)
- focusable/tabbable (e.g., tabindex, native focusability)

Images with role="presentation" or role="none" are excluded only when they are not focusable. Elements otherwise hidden from the accessibility tree remain applicable if they are tabbable-focusable or referenced by IDREF relationships (per engine eligibility checks).

**Expectation.**

Each applicable &lt;svg&gt; element provides a text alternative via:

- non-empty text in its first direct child &lt;title&gt;, wherever it is among the children (an empty first &lt;title&gt; names nothing), OR
- an ARIA name (aria-label / aria-labelledby).

A &lt;desc&gt; element alone does NOT satisfy this, per the SVG Accessibility API Mappings spec §7.1, &lt;desc&gt; only ever contributes to the accessible DESCRIPTION, never the accessible NAME. An &lt;svg&gt; with only a &lt;desc&gt; and no &lt;title&gt;/ARIA name is still "applicable" (desc signals authorial intent) but fails.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_MISSING` | fail | An &lt;svg&gt; that appears meant to convey something has no &lt;title&gt; child with text and no name from aria-label or aria-labelledby. | WCAG 1.1.1; ACT 7d6734; SVG-AAM; accname 1.2 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `noTextAlternative` | An &lt;svg&gt; that appears meant to convey something has no &lt;title&gt; child with text and no name from aria-label or aria-labelledby. | A screen reader user gets no text for what the image shows, so its content is lost to them unless nearby text says the same. |

### `svg-text-alternative-quality`

**&lt;svg&gt; text alternative must be appropriate (manual review)**

manual · WCAG 1.1.1 (A) · confidence medium · default severity serious

Flags applicable &lt;svg&gt; graphics with a detected text alternative for human review of appropriateness.

**Applies to.** Applies to inline &lt;svg&gt; elements that already carry a text alternative: non-empty &lt;title&gt; or &lt;desc&gt; text, a non-empty aria-label, or an aria-labelledby that resolves to non-empty text. &lt;desc&gt; counts here as something to review even though it never contributes to the accessible name: that distinction is svg-text-alternative-present's. The element must be included in the accessibility tree, and role="presentation"/"none" takes it out of scope unless it is focusable, which restores its role.

**Expectation.** Human review is required to confirm that the provided text alternative is accurate and appropriate.

**What a finding reports.**

- `hasNonEmptyTitle`: `true` when the first &lt;title&gt; inside the &lt;svg&gt; has text.
- `hasNonEmptyDesc`: `true` when the first &lt;desc&gt; inside the &lt;svg&gt; has text.
- `ariaLabel`: the `aria-label` value, or `null` when there is none.
- `ariaLabelledBy`: the `aria-labelledby` value, the ids it points to, or `null` when there is none.
- `ariaLabelledByText`: the text of the elements `aria-labelledby` points to, up to 120 characters. Only looked up when there is no `aria-label`; `null` otherwise or when it resolves to nothing.
- `reasonCode`: `IMAGE_ONLY_CONTROL_CONTENT` when the &lt;svg&gt; is the only content of a link or button (no text and no other image in it), so its text alternative is the control's name, with `controlContent` naming the control's role (`link` or `button`); `TEXT_ALTERNATIVE_REVIEW` otherwise.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_REVIEW` | cantTell | An &lt;svg&gt; has a text alternative, and a person checks that it conveys what the graphic shows. It leans fail when its name (aria-label, aria-labelledby, else &lt;title&gt;) is a leftover of the drawing tool or the export ("Layer 1", "Group 3", "Created with Sketch.", "icon-search"), a file name or a placeholder word. | WCAG 1.1.1 (not settled); ACT qt1vmo; SVG-AAM |
| `IMAGE_ONLY_CONTROL_CONTENT` | cantTell | The &lt;svg&gt; is the only content of a link or button, so its text alternative is the control's name and should say what the control does. It leans fail on the same names as TEXT_ALTERNATIVE_REVIEW. | WCAG 1.1.1 (not settled); ACT qt1vmo; accname 1.2 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `alternativeInadequate` | The &lt;svg&gt;'s text alternative doesn't convey what the graphic shows, as a drawing tool's layer name, a file name or a placeholder doesn't. | Users who can't see the graphic know it is there but get little of what it shows, and must work it out from the text around it. |
| serious | `controlNameInadequate` | The &lt;svg&gt; is the only content of a link or button, and its text alternative doesn't say what the control does. | Screen reader users can't tell what the control does without trying it, so they may avoid it or set off the wrong action. |

### `symbol-graphic-contrast`

**Symbols used as a graphic should have a contrast of at least 3:1**

manual · WCAG 1.4.11 (AA) · confidence medium · default severity serious

Asks about symbols drawn as text with no letter or digit, such as rating stars, dots, arrows or check marks, whose contrast against their background is under the 3:1 a graphic needed to understand the content must reach.

**Applies to.**

Elements whose whole visible text is made of symbols, with no letter or digit at all, such as rating stars (★★★★☆), dots (●○○), arrows (→) or check marks (✓): text with at least one character of a Unicode symbol category (Sm, Sc, Sk, So), 40 characters at most, that is a direct text child of the element, which is rendered and not screen-reader-only. Only visible text counts: text in a descendant that is not drawn (display:none), hidden (visibility:hidden), not seen (opacity:0, font-size:0, a box of no width hiding its overflow) or visually hidden (a screen-reader-only clip or 1px box) is left out of the element's text, so ★★★★☆ with a screen-reader-only "4 of 5" is symbols only; aria-hidden doesn't matter to sight. Left out:

- text with a visible letter or digit anywhere in the element ("4.5 ★", "Next →"): the text-contrast rules judge it as text, at its own ratio; letter-free text is the only text they leave out (ACT afw4f7), so the two never judge the same text;
- a currency sign (Unicode Sc, such as € $ £ ¥) or 〒 whose nearest visible character on its line, not past a block boundary (an element whose computed display is not inline: in a browser a flex or grid item, a float and an absolutely positioned box too, which jsdom computes as inline), a line break or a link's text (unless its nearest character is a digit, a linked amount), is a letter or a digit ("€" in &lt;span&gt;€&lt;/span&gt;45,00): it is read with that text, and contrast-minimum judges it as text, at 4.5:1 or 3:1 if large. A separator between links, such as a breadcrumb's "&gt;", stays here;
- emoji drawn in their own colors, and text that is only separators (`|`, `¦`, `~`, `·`, `•`, `/`, dashes), which decorate;
- symbols in an inactive user interface component (a disabled control, one in a disabled fieldset, or one with aria-disabled, set as an attribute or through ElementInternals), which 1.4.11 exempts, as contrast-minimum leaves its text out. aria-disabled counts only on a user interface component (a widget role, a native control, a focusable element) or an ancestor of one the symbols are in: on a plain &lt;span&gt; with no control it exempts nothing;
- text in `<svg>`, `<math>`, form controls (`<select>`, `<option>`, `<textarea>`) and elements that are not drawn (`<script>`, `<style>`, `<template>`, `<title>`), and text whose colors can't be measured (a background image, a gradient, a filter or blending: the reasons the text-contrast rules give).

**Expectation.** A symbol drawn as text in place of a picture is a graphic under WCAG 1.4.11 when a person needs it to understand the content, as rating stars or status marks are: its color against its background reaches 3:1. Below 3:1 it is asked about (cantTell), leaning fail: whether the symbols carry information, rather than decorate or repeat a text beside them, is for a person to judge. At 3:1 or more, pass.

**What a finding reports.**

- `symbols`: the element's own symbols (its text nodes), with spacing collapsed, up to 20 characters.
- `ratio`: their contrast against their background, to two decimals.
- `foreground`, `background`: the colors measured, as hex.
- `threshold`: 3.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `SYMBOLS_BELOW_GRAPHIC_THRESHOLD` | cantTell | Symbols drawn as text, with no letter or digit, are under 3:1 against their background; whether they carry information a person needs is for a person to judge. It leans fail: symbols such as rating stars or status marks usually do. | WCAG 1.4.11 (not settled); G207 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `belowThreshold` | Symbols that carry information are under 3:1 against their background. | Users with low vision may not make out the symbols, which miss 3:1, the lowest contrast required of any text or graphic. |

### `tab-name-present`

**Tabs have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that elements with role="tab" expose a non-empty accessible name.

**Applies to.** Applies to elements whose role attribute resolves to tab (the attribute is a fallback list: its first known, non-abstract token, in any case, is the role, so role="foo tab" counts and role="link tab" does not) that are included in the accessibility tree. An element with the matching implicit role but no role attribute is out of scope. A custom element whose ElementInternals give it the role (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, from title, or, role="tab" being name-from-content, from its own subtree text, where a descendant's own name (an &lt;img alt&gt;, aria-label or title) counts as that descendant's contribution rather than only its text nodes.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | The tab has no accessible name from aria-label, aria-labelledby, title or its content. | WCAG 4.1.2; F68; accname 1.2 |
| `name_closedContent` | cantTell | The tab may take its name from content inside a closed shadow root, which no script can read, so whether it has a name could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |
| `name_contentTooDeep` | cantTell | The tab's content is nested too deeply for its name to be worked out, so whether it has a name could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `nameMissing` | The tab has no accessible name, or its name could not be read. | Screen reader users can't tell which panel the tab opens without working it out from what is around it, and speech input users can't call it by name. |

### `tabindex`

**tabindex should not be greater than 0**

manual · no formal WCAG SC mapping · confidence medium · default severity moderate

Checks that tabindex values are 0 or negative, not a positive number.

**Applies to.** Applies to elements with a tabindex attribute whose value HTML's rules for parsing integers read as a number, as a browser does ("1.5" is 1, "2abc" is 2, "0x1" is 0).

**Expectation.** The tabindex value is 0 or negative. A positive tabindex reorders keyboard tab order explicitly, which is fragile to maintain as a page changes and usually indicates the natural DOM order should be fixed instead.

**What a finding reports.**

- `value`: the `tabindex` value, a whole number above 0.
- `skippedCount`, `firstSkipped`: when Tab reaches it before tab stops earlier in the document, how many, and the first, as the message names it (`<a> "Home"`).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TABINDEX_POSITIVE` | cantTell | The element has a tabindex above 0, which moves it ahead of the page's natural tab order. It leans fail when Tab reaches the element before a tab stop that comes earlier in the document, and pass when the page's tab order is its document order all the same (the positive tabindex values are on its first tab stops, in increasing order). | WCAG 2.4.3 (best practice); F44 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `orderChanged` | A positive tabindex moves the element ahead of the page's natural tab order, so focus leaves the reading order. | Keyboard users meet controls in an unexpected order and must work out where focus went, though they can still reach everything. |

### `table-duplicate-name`

**Table caption must not duplicate its summary attribute**

automatic · no formal WCAG SC mapping · confidence high · default severity minor

Checks that a &lt;table&gt;'s &lt;caption&gt; text is not identical to its (deprecated) summary attribute.

**Applies to.** Applies to &lt;table&gt; elements that have both a &lt;caption&gt; with text content and a (deprecated but still encountered) summary attribute.

**Expectation.** The caption text and the summary attribute text are not identical (case-insensitive, normalized). When both are present and say the same thing, assistive technology that surfaces both announces the same text twice for one table.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TABLE_CAPTION_SUMMARY_DUPLICATE` | fail | The table's caption and its summary attribute say the same text, which may be announced twice. | HTML table element summary attribute (best practice); H39 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `announcedTwice` | A table's caption and its summary attribute say the same text. | Screen reader users may hear the same text twice, which is redundant but takes nothing away. |

### `table-fake-caption`

**A table's first row should not stand in for a real &lt;caption&gt;**

manual · WCAG 1.3.1 (A) · confidence low · default severity minor

Flags tables with no &lt;caption&gt; whose first row has a single non-empty cell while other rows have multiple cells, for manual review of whether that cell is acting as a fake caption.

**Applies to.** `<table>` elements with no `<caption>` child, at least two rows, and a first row containing exactly one non-empty-text cell while at least one other row has more than one cell. Left out: a table whose role (the first token of its role attribute that names a real role, in any case) is anything but table, grid or treegrid, such as a layout table with role="presentation", which needs no caption; and a table already named by a non-empty aria-label, an aria-labelledby that resolves to text, or a non-empty title, which WCAG accepts as the table's title.

**Expectation.** A single lone cell in the first row, sitting above rows that clearly have multiple columns, strongly suggests the author is using it as a visual caption/title rather than as a real table cell. Structure conveyed only through this positional convention is not programmatically associated with the table the way a real `<caption>` element is (1.3.1).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `SINGLE_CELL_FIRST_ROW_NO_CAPTION` | cantTell | A table with no caption or name has a first row of one text cell above rows of several cells, which may be a title shown as a cell instead of a caption. It leans fail when that cell spans the table's full width and no later row is a single cell; otherwise no lean. | WCAG 1.3.1 (not settled); H39 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| minor | `titleInCell` | A table's title is the only cell of its first row instead of a caption. | Screen reader users still hear the title as the first cell, but it isn't given as the table's name when they move to the table. |

### `table-headers-attr-valid`

**Table cell "headers" attribute must reference valid header cells**

automatic · WCAG 1.3.1 (A) · confidence high · default severity serious

Checks that each id in a &lt;td&gt;/&lt;th&gt; headers attribute resolves to a cell (&lt;td&gt; or &lt;th&gt;) within the same table (not missing, not a non-cell element, not itself).

**Applies to.** Applies to &lt;td&gt;/&lt;th&gt; elements that carry a non-empty headers attribute, within a &lt;table&gt; whose semantic role is still table/grid/treegrid -- an explicit role of anything else (role="presentation"/"none", but also role="heading" or any other real role) replaces the native table semantics, leaving no table for headers to describe. A presentational role on a table with a global ARIA attribute or a tabindex is ignored, as WAI-ARIA's conflict resolution has it, and the table stays one. Matches ACT a25f45's applicability.

**Expectation.** Every id token in the headers attribute resolves to an element that: (a) exists, (b) is a cell (&lt;td&gt; or &lt;th&gt;) of the same &lt;table&gt; as the referencing cell, and (c) is not the cell itself. A &lt;td&gt; serving as a header via role="columnheader"/"rowheader" is a valid target, same as a plain &lt;th&gt; -- ACT a25f45 does not require the native tag.

**What a finding reports.**

- `invalid`: one item per id in the headers attribute that does not point at a valid header: `id`, and `reason`, which is `missing` (no element has that id), `self-reference` (the cell points at itself), `not-a-cell` (the element is not a &lt;td&gt; or &lt;th&gt;) or `different-table` (the cell is in another table).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TABLE_HEADERS_ATTR_INVALID` | fail | A cell's headers attribute names an id that is missing, is the cell itself, is not a cell, or is a cell of another table. | WCAG 1.3.1; H43; ACT a25f45; HTML table model headers attribute (MUST) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `someHeaders` | At least one id in the cell's headers attribute points at another cell of its table, and at least one does not. | The cell is still announced with some of its headers, so a screen reader user misses only part of what it means and can usually find the rest along its row or column. |
| serious | `noHeader` | None of the ids in the cell's headers attribute points at another cell of its table. | A screen reader user is not told the cell's headers, so what its value means must be worked out by moving along its row and column. |

### `table-th-has-data-cells`

**&lt;th&gt; elements must describe at least one data cell**

automatic · WCAG 1.3.1 (A) · confidence high · default severity moderate

Checks that a table containing &lt;th&gt; elements also contains at least one &lt;td&gt; data cell for those headers to describe.

**Applies to.** Applies to &lt;table&gt; elements that keep their table semantics and are included in the accessibility tree, and that contain at least one &lt;th&gt; which is visible, included in the accessibility tree, and not overridden by an explicit role other than rowheader/columnheader. Also applies to the ARIA-only equivalent: an element whose role resolves to grid/treegrid (no native &lt;table&gt; involved) that contains at least one in-scope columnheader/rowheader-role element. Roles are resolved as user agents do: the first token of the role attribute naming a known role, matched in any case; a role attribute with no known token leaves the implicit role in place. In the ARIA-only form, a custom element whose ElementInternals give it the grid, treegrid, header or cell role (this.attachInternals().role), with no role attribute naming another, counts as one with that role attribute does.

**Expectation.** The table also contains at least one &lt;td&gt; somewhere in it, and, in a table with no colspan or rowspan (or a grid with no aria-colspan, aria-rowspan or aria-colindex), each header cell has a data cell assigned to it by the HTML table model: one after it in its column or row, as its scope allows, with no headers attribute, or one whose headers attribute names it.

**What a finding reports.**

- `row`, `column`: where an unassigned header sits, counting from 0: rows from the top, cells from the left within the row.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TABLE_TH_NO_DATA_CELLS` | fail | The table has header cells but no data cell at all, so no header describes anything. | WCAG 1.3.1; H51; ACT d0f69e; HTML table model |
| `TABLE_TH_NO_ASSIGNED_CELL` | fail, cantTell | No data cell is assigned to the header, so it describes nothing. It fails where every cell of the header's column (or row) is a data cell whose headers attribute names other headers of the table and leaves this one out. Otherwise a person checks whether the table lacks the cells or leaves them out on purpose. A header with scope rowgroup or colgroup is left out, and so is the corner where a row of headers meets a column of them. It leans fail when no cell follows the header at all where its scope looks (short rows) and no cell in the table has a headers attribute; otherwise no lean. | WCAG 1.3.1; F90; H51; H43; ACT d0f69e; HTML table model |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `describesNothing` | A header cell has no data cell to describe: the table has none, or none is assigned to the header. | A screen reader user hears a header that labels nothing, which misrepresents how the table is built, though all its content can still be read. |

### `target-size-enhanced`

**Pointer targets must be at least 44x44px large**

automatic · WCAG 2.5.5 (AAA) · confidence medium · default severity moderate

Checks that pointer-operable targets have an effective hit region of at least 44 by 44 CSS pixels, or meet an allowed exception (inline, user-agent sizing, essential).

**Applies to.** The targets target-size-minimum applies to: &lt;button&gt;, &lt;summary&gt;, &lt;a href&gt;, &lt;area href&gt;, &lt;input&gt;, &lt;select&gt;, &lt;textarea&gt; and elements whose role resolves to button, link or another interactive widget role (checkbox, combobox, menuitem, menuitemcheckbox, menuitemradio, option, radio, scrollbar, searchbox, slider, spinbutton, switch, tab, textbox, treeitem, and gridcell where it has a tabindex), that a pointer can reach and hit.

**Expectation.** Each target is at least 44 by 44 CSS pixels, measured as target-size-minimum measures 24 (the region a pointer can hit, and the largest square aligned to the page that fits in it), or meets one of the SC 2.5.5 exceptions this rule can establish: the inline exception for a target in a sentence, or user-agent sizing (an unstyled native form control other than a button, as target-size-minimum reads it). 2.5.5 has no spacing exception, so a target under 44 fails however far it is from others. Where an exception may apply but cannot be confirmed (two inline links side by side between separators alone, as in "Edit | Delete", or a target inside an SVG, canvas or image map that may be essential), the result is cantTell. The equivalent exception (the same function offered by a target that is large enough, elsewhere on the page) is not established: a target it would cover fails. It is target-size-minimum run with `minSizePx: 44` and `spacingException: 'none'` (a variant of it), so a fix to that rule's measuring reaches this one. Margin (`target-size-px`): of the targets that are at least 44 by 44, the smallest, as the side of the largest square that fits in it against 44. Only a target within 6px of 44 (up to 50) counts as close.

**What a finding reports.**

- As target-size-minimum's, against 44: `metrics.widthPx`, `metrics.heightPx`, `metrics.squarePx` against `metrics.minSizePx` (44), `measured` and `viewport`. No distance to other targets, which decides nothing here, but for an inline link run (`conflictWith`, the link beside it).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `undersized` | fail | A target smaller than 44 by 44 CSS pixels, with no exception that applies. | WCAG 2.5.5 |
| `undersized-inline-link-run` | cantTell | An undersized inline link beside another inline link in a run with separators but no words, as in "Edit \| Delete"; whether the inline exception covers it is for a person to judge. | WCAG 2.5.5 (exception: inline) |
| `undersized-plausibly-essential` | cantTell | An undersized target inside an SVG, a canvas or an image map, where its size may be essential. | WCAG 2.5.5 (exception: essential) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `underMinimum` | The part of the target a pointer can hit fits no 24 by 24 CSS px square, the minimum target size. | People with a tremor or limited precision often need several tries to hit it, though they can use it in the end. |
| minor | `meetsMinimum` | The target fits a 24 by 24 CSS px square, the minimum target size, but no 44 by 44 square. | Most people, those with limited precision included, can hit a target of the minimum size; a larger one only makes it easier. |

**Margin.** `target-size-px`, in CSS pixels: the value must reach the threshold, and the result's `margin` names the element that came closest while meeting it, if it is within 6 px of the threshold.

### `target-size-minimum`

**Pointer targets must be at least 24x24px large, or leave sufficient distance to other targets**

automatic · WCAG 2.5.8 (AA) · confidence medium · default severity serious

Checks that pointer-operable targets have an effective hit region of at least 24 by 24 CSS pixels, or meet an allowed exception (e.g. sufficient spacing).

**Applies to.** Applies to &lt;button&gt;, &lt;summary&gt;, &lt;a href&gt;, &lt;area href&gt;, &lt;input&gt;, &lt;select&gt;, &lt;textarea&gt; and elements whose role resolves to button, link or another interactive widget role (checkbox, combobox, menuitem, menuitemcheckbox, menuitemradio, option, radio, scrollbar, searchbox, slider, spinbutton, switch, tab, textbox, treeitem, and gridcell where it has a tabindex) (the first real role in the role attribute, in any case) that are pointer-reachable: rendered, not suppressed by pointer-events:none, and with something left for a pointer to hit (a target clipped away is none; one with display: contents is its content). Accessibility-tree exclusion isn't a filter here: an aria-hidden control is still a target a pointer can hit. &lt;area&gt; is matched but never actually evaluated: it has no box of its own to measure. A custom element whose ElementInternals give it one of those roles (this.attachInternals().role), with no role attribute naming another, counts as a native element with that role does.

**Expectation.** Each target is at least 24 by 24 CSS pixels, or meets one of the SC 2.5.8 exceptions this rule can establish from geometry. A target is the region a pointer can hit: its border box with its rounded corners and 2D transforms, clipped by clip and clip-path: inset() on its containing-block chain and no larger than a box there that clips its overflow, with content sticking out of it. What is painted over a target takes nothing from it, another target included: whether a decorative layer, an overlay or a pinned row covers a target depends on the moment and the scroll position of the scan, so it says nothing about the target's size, and 2.5.8 measures the target itself. Two targets that overlap are within each other's circle, so an undersized one is still too close. A box that clips its overflow (overflow other than visible, or contain: paint), scrolled by the reader or by a script, doesn't cut it where its edge is now: the target is measured whole, as scrolled into it, no larger than the box, and only the boxes and targets inside the box are near a target it keeps out of view. It is large enough when a 24 by 24 square aligned to the page fits in that region, as Understanding 2.5.8 measures it. The exceptions: spacing (a 24px-diameter circle centred on the region's bounding box reaches no unrelated target's region, nor the circle of another undersized one), the inline exception for a target in a sentence, a link or a button written into the text (the stretch of its block container between line breaks holds text outside any target with a letter or a digit in it), or user-agent sizing (an unstyled native form control other than a button: a checkbox, radio, range, color, file, date or text input, or a drop-down select, with its appearance not reset to none, no CSS zoom on it or an ancestor, and drawn at the size the browser draws it at unstyled: the author's declarations count only where they change that size). An undersized target too close to a neighbour fails. Where an exception may apply but cannot be confirmed (two inline links crowding each other between separators alone, as in "Edit | Delete", or a target inside an SVG, canvas or image map that may be essential), the result is cantTell rather than a guess. Targets are spaced only against the targets that move with them as the page scrolls, so the verdict is the same at any scroll position: those in a position: fixed box placed against the viewport against each other (all such boxes are one layer, still against each other), those in one position: sticky box against each other, and the page's against the page's. An undersized fixed or sticky target clear of its own layer's targets is asked about where the page's undersized targets can pass within its reach as the page scrolls (its circle reaching one's region, or their centres under 24px apart): for a fixed one, any the page's scroll range can bring there, for a sticky one, any in the box that holds it, which it moves through on the axes it has an inset on (`top` or `bottom` down the page, `left` or `right` across). A page target counts only at scroll positions where it is not wholly under the background the pinned box paints around the target (the bar's background hides it there, a question for focus-not-obscured); a bar that paints none shows it. On a page whose root doesn't scroll, nothing moves, and every target is the page's. Settings, for a variant: `minSizePx`, the size needed (24), and `spacingException`, `'none'` to drop the spacing exception, so that every target under the size that no other exception covers fails (`undersized`), however far it is from others. target-size-enhanced is this rule at 2.5.5's 44px with none. Margin (`target-size-px`): of the targets that are at least 24 by 24, the smallest, as the side of the largest square that fits in it against 24 (for a rectangle, the smaller of its width and height); `context.widthPx` and `context.heightPx` give its extent. A target under 24 that passes through the spacing exception is not a candidate. Only a target within 6px of 24 (up to 30) counts as close, so a page whose smallest target is larger gives no margin. `measuredCount` counts every target measured.

**What a finding reports.**

- `metrics.widthPx`, `metrics.heightPx`: the extent of the region a pointer can hit, in CSS pixels; `metrics.squarePx`: the side of the largest square that fits in it, against `metrics.minSizePx` (24). Rounded to a tenth, but down where that would reach the limit, so a size under 24 never reads as 24.
- `metrics.decidedBy`: what found the target too close to another: `centerDistance`, the circle of another undersized target, or `regionDistance`, another target's region within the circle.
- `metrics.centerDistancePx`, `metrics.minDistancePx` (`centerDistance`): the distance from the target's centre to its neighbour's, against the 24px it needs.
- `metrics.regionDistancePx`, `metrics.minDistancePx` (`regionDistance`): how far the neighbour's region is from the target's centre, against the circle's 12px radius.
- `conflictWith`: a selector for the neighbour it is too close to.
- `clippedBy`, `clipProperty`: where the region is smaller than the target's box, the ancestor that clips it, as `<div class="toolbar">`, and the CSS that does, as `overflow: hidden`.
- The fail hint (`targetSizeMinimum_hint_fail_centerDistance` or `targetSizeMinimum_hint_fail_regionDistance`, by `decidedBy`) states the same distance: `i18n.params.distancePx` against `i18n.params.minDistancePx`, and `i18n.params.shortfallPx`, how much further apart the two need to be, rounded up to a tenth.
- `measured.width`, `measured.height`, `measured.square`: the region's extent and the largest square, unrounded.
- `viewport.width`, `viewport.height`: the viewport the page was laid out in, in CSS pixels. A responsive page can size or place a target differently at another width.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `undersized-and-too-close` | fail | A target smaller than 24 by 24 CSS pixels is too close to another target for the spacing exception, and no other exception applies. | WCAG 2.5.8 |
| `undersized` | fail | Under `spacingException: 'none'` (a variant's setting, as target-size-enhanced's), a target smaller than the size needed, with no exception that applies; spacing excuses none. | WCAG 2.5.5 |
| `undersized-inline-link-run` | cantTell | An undersized inline link is too close only to another inline link in a run with separators but no words, as in "Edit \| Delete"; whether the inline exception covers it is for a person to judge. | WCAG 2.5.8 (exception: inline) |
| `undersized-pinned-over-page` | cantTell | An undersized target in a fixed or sticky box, clear of the targets that move with it, over a page whose undersized targets pass within its reach as the page scrolls, at a scroll position where they are not wholly under the background the pinned box paints around it; whether one comes too close where both are shown depends on the scroll position, and is for a person to check. A page target within reach only while it passes under that background is hidden, which focus-not-obscured asks about. | WCAG 2.5.8 (exception: spacing) |
| `undersized-plausibly-essential` | cantTell | An undersized target too close to another (or, under `spacingException: 'none'`, any undersized target) sits inside an SVG, a canvas or an image map, where its size may be essential. | WCAG 2.5.8 (exception: essential) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `underMinimum` | The target fits no 24 by 24 CSS px square and is too close to another target for the spacing exception. | People with a tremor or limited precision often miss it or hit the target next to it, and need several tries to use it. |
| minor | `meetsMinimum` | The target fits a 24 by 24 CSS px square, the minimum target size, but not the larger size the rule is set to require. | Most people, those with limited precision included, can hit a target of the minimum size; a larger one only makes it easier. |

**Margin.** `target-size-px`, in CSS pixels: the value must reach the threshold, and the result's `margin` names the element that came closest while meeting it, if it is within 6 px of the threshold.

**Settings a variant can change.** See [`RULE_SETTINGS.md`](./RULE_SETTINGS.md).

| Setting | Default | Takes | What it changes | Basis |
|---|---|---|---|---|
| `minSizePx` | `24` | a number above 0 | The size a target needs, in CSS pixels: a square this size on a side fits in the region a pointer can hit. | WCAG 2.5.8: 24 (2.5.5: 44) |
| `spacingException` | `"apply"` | `"apply"`, `"none"` | Whether an undersized target passes when a 24px circle centred on it reaches no other target ('apply'), or fails on its size alone, reported as undersized ('none'). | WCAG 2.5.8 exception: Spacing (2.5.5 has none) |

### `td-has-header`

**Data cells in tables must have an associated header**

automatic · WCAG 1.3.1 (A) · confidence high · default severity serious

Checks that every &lt;td&gt; in a simple (no colspan/rowspan) table of at least 2 rows and 2 columns has an associated header, via a headers attribute, an implicit column &lt;th&gt; above it, or an implicit row &lt;th&gt; to its left.

**Applies to.** `<table>` elements with at least 2 rows and at least 2 columns as a reader meets them: rows shown that hold something, columns with something in some row (a single row or column has no rows and columns for a header to relate, and an empty or hidden row or an empty column doesn't make one a table of two). A table with header cells is checked only with NO `colspan`/`rowspan` anywhere in it (a `rowspan` of 0, which grows the cell to the end of its row group, is a span; a `colspan` of 0 is 1, and so is a negative or unreadable value; a value past HTML's limit, 1000 for colspan and 65534 for rowspan, is clamped to it, as Chromium does, so it is a span); one with none is asked about, spans or not. A table whose role (the role attribute's first known, non-abstract token, in any case) is anything but table, grid or treegrid, such as a layout table with role="presentation", is left out: it has no data cells. A presentation or none role that browsers ignore, on a table with a global ARIA attribute or that can take focus, leaves it a table.

**Expectation.**

A table with no header cell at all is asked about once, on the table: markup can't tell a layout table, which needs no headers, from a data table without them. In a table with header cells, every non-empty `<td>` has an associated header, via one of:

- a non-empty `headers` attribute (trusted here; whether it resolves to real `<th>` ids is `table-headers-attr-valid`'s concern, not this rule's), OR
- an implicit column header: a header cell in the same column, in an earlier row, OR
- an implicit row header: a header cell earlier in the same row.

When every implicit header of a cell is empty (no text, no ARIA name or title, nothing inside that could name it), the empty header is asked about once, unless its cells hold only controls or images, or all the same text. A header cell is a `<th>` with no other role, or any cell with role="columnheader" or role="rowheader" (such a `<td>` is a header, not a data cell). A `<td>` with no text and no content that could carry a name (an image, a control, an element with an ARIA label) holds no data, so it needs no header; the empty corner cell above row headers is the usual case.

**What a finding reports.**

- `row`, `column`: where the cell sits in the table, counting from 0: rows from the top, cells from the left within the row.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TD_NO_ASSOCIATED_HEADER` | fail | A non-empty data cell in a table that has header cells has no headers attribute and no header cell above it in its column or before it in its row. | WCAG 1.3.1; H51; H43; HTML table model |
| `TD_TABLE_NO_HEADERS` | cantTell | A table with data in it has no header cell at all; a person checks whether it holds data, which needs headers, or only lays out content, which needs none (F46). It leans fail when the table shows signs of data (most body cells numbers, a caption or thead, a first row or column bold apart from the rest) and none of layout; it leans pass when its cells hold a nested table, form controls, images or blocks of prose and nothing marks it as data; otherwise no lean. | WCAG 1.3.1 (not settled); H51; F46 |
| `TD_HEADER_EMPTY` | cantTell | Data cells have no header but an empty one, reported on that header; a person checks whether the cells label their rows, and should be row headers, or need the header named. It leans fail over a first column whose texts all differ and are not row numbers, as row labels do. | WCAG 1.3.1 (not settled); H51; H63 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `noHeader` | A data cell has no header: no headers attribute, no header cell above it in its column or before it in its row, or none in the table at all. | A screen reader user is not told the cell's headers, so what its value means must be worked out by moving along its row and column. |

### `text-spacing-content-loss`

**Text stays readable when the user increases text spacing**

automatic · WCAG 1.4.12 (AA) · confidence medium · default severity serious

Applies increased text spacing (line height 1.5, paragraph spacing 2 times the font size, letter spacing 0.12 and word spacing 0.16 times the font size) in the browser and checks that no text is cut off or made to overlap, and asks about style sheet rules that force spacing with !important.

**Applies to.** Applies to a page with visible text, including text its box already cuts off where part of it shows (more than a pixel in every box that clips it). The loss of content needs a layout (a browser): without one, only the style sheets are read.

**Expectation.**

WCAG 1.4.12: with line height at 1.5 times the font size, spacing after paragraphs at 2 times, letter spacing at 0.12 times and word spacing at 0.16 times, no content or functionality is lost.

- In a browser, the spacing is applied as a style sheet that wins over the page's own (inline `!important` aside, which avoid-inline-spacing reports), and each line of text is measured before and after against the boxes that clip it: those on its containing block chain with `overflow: hidden` or `clip`, or `contain: paint` (which `content-visibility: auto` gives), or cut by a `clip-path: inset()` or a `clip: rect()` (other shapes are not measured), and the viewport on an axis the page keeps from scrolling, or for text in a fixed box, which doesn't scroll with the page. A line that was inside and ends at least half outside (half its height, or half an em across) fails: the container cuts that text off (TEXT_CLIPPED). A line pushed out by less is asked about (TEXT_CLIPPED_PARTLY), and so is text that comes to overlap other text it did not overlap before (TEXT_OVERLAPS). Text moved by an animation that repeats for ever (a ticker), in the document or in an open shadow root, is asked about however far it goes (TEXT_CLIPPED_MOVING): it passes through the edge anyway, and one frame can't tell whether any of it is lost. Where the page is scroll-locked, both of the viewport's axes hidden while content already lay beyond it, as behind a cookie banner, text the spacing moves out of the viewport is asked about (VIEWPORT_SCROLL_LOCKED): the lock is usually a passing state, and the engine can't see past it. Text inside a &lt;marquee&gt; is left out: browsers move it outside the Web Animations API, so the engine can't hold it still, and its finding would depend on when the scan ran; deprecated-elements-not-used asks about the marquee (2.2.2). Text its box already cut off before the spacing (a fixed-height excerpt) is asked about when the spacing cuts off lines it showed in full (TEXT_CLIPPED_FURTHER): the excerpt was cut on purpose, but shows less. A line-clamped box is judged as a whole: one that already cut its text short before shows as many lines and is left alone, as an excerpt; one that showed all of its text before fails when the spacing cuts any off, as any other box does. Lines are counted by rows (by columns, in vertical text), so the text a clamp hides after its ellipsis, laid out beside the last row it shows, isn't counted as shown.
- In any environment, a style sheet rule that sets line-height, letter-spacing or word-spacing below those values with `!important` is asked about (STYLESHEET_IMPORTANT): a tool that adds its own style sheet to the page cannot override it, though a user style sheet can. A value relative to the font size is read as declared, and a computed one meets the value within the rounding browsers report lengths with, so a rule setting exactly the minimum is not asked about.
- The spacing is applied with a &lt;style&gt; element, or, where the page's Content Security Policy blocks one, as a style sheet the document adopts. Where neither applies, the page is asked about (SPACING_NOT_APPLIED) instead of measured, never passed.

Without a layout and with no such rule, the rule is notApplicable, with `data.reason: 'noLayout'`.

- Only text inside the scan's scope (contextSelector) and not excluded (excludeSelectors) is judged. Text elsewhere on the page is still measured, since text in scope can come to overlap it. While a modal dialog is open, the page behind it is left out altogether: the browser makes it inert, and the scan judges the dialog.
- Margin (`overflow-px`): of the text a clipping box keeps in full, the line that came closest to being cut off. `value` is how far it reaches past the box's edge, negative while it is still inside, against 2px, past which a line is partly cut off (the first finding); `context.axis` and `context.text` say which edge and which text. It is measured where text grows with more spacing, the inline end (the right, or the left in right-to-left text) and the bottom; a start edge counts only once a line is past it. An axis on which the box grew with the spacing (a block of auto height) follows its content and is left out, and vertical text gets no margin. Text a repeating animation moves (a ticker) is left out, since where it stands depends on the point the animation was held at, and so is a box that cuts off other text: it is a finding. Only a line within 8px of the limit (from 6px inside the edge) counts as close, so text deeper inside its box gives no margin. `measuredCount` counts the pairs of text and clipping box compared; like the findings, the margin covers the text measured (3,000 text nodes at most).

**What a finding reports.**

- `text`: the start of the text, up to 60 characters. Not on a style sheet rule's finding.
- `lines.shownBefore`, `lines.shownAfter` (TEXT_CLIPPED_FURTHER): how many lines of the text its box showed in full without and with the spacing.
- `metrics.overflowPx` (cut-off text): how far, in CSS pixels, the line went past the edge of the box that clips it, with the spacing applied.
- `metrics.thresholdPx` (cut-off text): how far it may go before it fails: half an em across, or half the line's height down.
- `metrics.axis` (cut-off text): `x` when the line went past a side, `y` past the top or bottom.
- `container.widthPx`, `container.heightPx` (cut-off text): the size of the clipping box with the spacing applied.
- `edge` (cut-off text): the edge of the box the line went furthest past: `top`, `right`, `bottom` or `left`.
- `clipCss` (cut-off text, where it can be read): the CSS that cuts it off there, as declarations: what fixes the box's size on that axis (`white-space: nowrap`, `width`, `max-height`...) and its overflow, as `height: 48px; overflow: hidden`; for a clamped box that grew with the spacing, its clamp (`-webkit-line-clamp: 2; overflow: hidden`). Not for the viewport.
- `clippedBy` (cut-off text): `content-visibility` when the box clips only for its `content-visibility: auto`, which clips what overflows it, on screen as well as off it, as `contain: paint` does, though its computed `contain` doesn't say so. The finding names it.
- `hiddenText` (`TEXT_CLIPPED`): the characters the box hides with the spacing applied, each at least half outside it, in text order, runs apart joined by a space, cut at 200 characters with an ellipsis. Absent where it can't be read, or once a page has measured 10,000 characters of text crossing a box's edge.
- `viewport.width`, `viewport.height` (cut-off or overlapping text): the viewport the page was laid out in, in CSS pixels. Text that fits at one width can be cut off at another.
- `other` (overlapping text): the text it comes to overlap.
- `selector`, `property`, `value` (a style sheet rule): the rule's selector and the declaration that forces the spacing.
- `evidenceState` (cut-off, overlapping or scroll-locked text): `text-spacing`, as the finding shows only with the spacing applied, which the rule takes off the page again before the browser paints. A tool applies it again with evidenceState() to picture the finding.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_CLIPPED` | fail | With the WCAG text spacing applied, a line of text ends at least half outside the box that clips it, so it is cut off. | WCAG 1.4.12; F104 |
| `TEXT_CLIPPED_PARTLY` | cantTell | With the spacing applied, a line of text reaches past the edge of the box that clips it by less than half; whether it can still be read is for a person to judge. | WCAG 1.4.12 (not settled); F104 (not settled) |
| `TEXT_CLIPPED_MOVING` | cantTell | Text moved by an animation that repeats for ever reaches past the edge of its clipping box with the spacing applied; whether any of it is lost is for a person to judge. | WCAG 1.4.12 (not settled) |
| `TEXT_CLIPPED_SCRIPT_SIZED` | cantTell | Text cut off as TEXT_CLIPPED is, by a box the page's script sized to fit that text before the spacing (an inline width or height on the box, or on the box its percentage size is taken from, equal to the text's own size). The script may size it again once the text grows, after the moment the scan measures in. It leans pass for the floating label of an Angular Material outlined form field, whose script fits the outline to the label again. | WCAG 1.4.12 (not settled) |
| `TEXT_CLIPPED_FURTHER` | cantTell | Text its box already cut off shows fewer lines in full once the spacing is applied; whether the excerpt still serves its purpose is for a person to judge. It leans fail when the excerpt shows no line in full with the spacing. | WCAG 1.4.12 (not settled) |
| `TEXT_OVERLAPS` | cantTell | With the spacing applied, text comes to overlap other text it did not overlap before. It leans fail when the overlap covers more than half the smaller line's height and more than an em across. | WCAG 1.4.12 (not settled); F104 (not settled) |
| `VIEWPORT_SCROLL_LOCKED` | cantTell | The page is scroll-locked, and the spacing moves text out of the viewport, where it can't be scrolled to while the lock lasts. It leans pass when an overlay is open: a dialog, or a fixed box at the bottom of the viewport or covering half of it. | WCAG 1.4.12 (not settled) |
| `SPACING_NOT_APPLIED` | cantTell | The page's Content Security Policy kept the spacing from being applied, so the text could not be measured with it. | WCAG 1.4.12 (not settled) |
| `TEXT_LIMIT_REACHED` | cantTell | The page holds more text than the engine measures in one scan, so text was left out. The text the scan judges is kept first; what is left out could be cut off or overlap it. | WCAG 1.4.12 (not settled) |
| `STYLESHEET_IMPORTANT` | cantTell | A style sheet rule sets line-height, letter-spacing or word-spacing below the WCAG values with !important, which a tool's own style sheet cannot override. It leans fail when the value is resolved and the text can wrap. | WCAG 1.4.12 (not settled); CSS Cascade important declarations |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `wordEnd` | Only the end of the last word is cut off: letters, no digit or symbol, with the start of the word still shown. | The word can usually still be read from what shows, though the text is not all there. |
| moderate | `partlyCut` | A line reaches past the edge of its box by less than half its size. | Only part of the line's letters is cut off, so the text can usually still be read. |
| serious | `contentLost` | A whole word or more, a digit or symbol, or all the text is cut off, or text is drawn over other text or out of reach. | Words, numbers or whole labels can no longer be read with the spacing a user needs. |
| moderate | `spacingBlocked` | A style sheet forces a spacing with !important. | People who widen text spacing to read, as many with dyslexia do, can't widen it for this text with tools that restyle the page, though it stays readable as it is. |
| serious | `notChecked` | The spacing could not be applied, or not all the text was measured. | Some text was not checked, so words in it may be cut off for people who widen text spacing. |

**Margin.** `overflow-px`, in CSS pixels: the value must stay under the threshold, and the result's `margin` names the element that came closest while meeting it, if it is within 8 px of the threshold.

### `textbox-name-present`

**Textboxes have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that elements with role="textbox" expose a non-empty accessible name.

**Applies to.** Applies to elements whose role attribute resolves to textbox (the first token naming a known role, matched case-insensitively, so role="foo textbox" and role="TEXTBOX" count) that are included in the accessibility tree. An element with the matching implicit role but no role attribute is out of scope. A custom element whose ElementInternals give it the role (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, or from title. role="textbox" is name-from-author-only, so subtree text is never accepted: text sitting inside a custom textbox widget is not reliably exposed as its name. On a labelable element (&lt;input role="textbox"&gt;) an associated &lt;label&gt; counts as well. On a text-like &lt;input&gt; or a &lt;textarea&gt;, the placeholder counts last (HTML-AAM's final name source): a placeholder-only label is a 3.3.2 question, not a missing name. An element named by nothing but aria-placeholder fails: accname gives it no name, and only some browsers name it from aria-placeholder.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | The text box has no accessible name from aria-label, aria-labelledby, title, an associated label or a placeholder; aria-placeholder alone does not count. | WCAG 4.1.2; F68; accname 1.2; HTML-AAM 4.1.1; WAI-ARIA 1.2 textbox role; ACT e086e5 |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `nameMissing` | The text box has no accessible name, or its name could not be read. | Screen reader users can't tell what the text box asks for without working it out from what is around it, and speech input users can't call it by name. |

### `tooltip-name-present`

**Tooltips have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity moderate

Checks that elements with role="tooltip" expose a non-empty accessible name.

**Applies to.** Applies to elements whose role attribute resolves to tooltip: its first token naming a known role, matched in any case, is tooltip, so role="foo tooltip" and role="TOOLTIP" count while role="link tooltip" (a link) does not. The element must be included in the accessibility tree. An element with the matching implicit role but no role attribute is out of scope. A custom element whose ElementInternals give it the role (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, from title, or, role="tooltip" being name-from-content, from its own subtree text, where a descendant's own name (an &lt;img alt&gt;, aria-label or title) counts as that descendant's contribution rather than only its text nodes. A missing name is reported at CANTTELL, not FAIL. WAI-ARIA requires a tooltip to have one, but a tooltip is not a user interface component in WCAG's sense, "a single control for a distinct function", and its name comes from its content, so a tooltip with none also shows no text: no information shown in text is missing from the accessibility tree. What it shows otherwise (an image with no text alternative) is the image rules' decision under SC 1.1.1. So the missing name proves the WAI-ARIA violation, not a failure of SC 4.1.2; a person settles whether the page relies on what the tooltip shows.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | cantTell | The tooltip has no accessible name from aria-label, aria-labelledby, title or its content. A WAI-ARIA violation; whether it also fails a WCAG criterion depends on what the tooltip shows. | WAI-ARIA 1.2 tooltip role; accname 1.2; WCAG 4.1.2 (not settled) |
| `name_closedContent` | cantTell | The tooltip may take its name from content inside a closed shadow root, which no script can read, so whether it has a name could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |
| `name_contentTooDeep` | cantTell | The tooltip's content is nested too deeply for its name to be worked out, so whether it has a name could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `nameMissing` | The tooltip has no accessible name, or its name could not be read. | Screen reader users miss the extra information the tooltip gives, though the control it belongs to stays usable. |

### `treeitem-name-present`

**Tree items have an accessible name**

automatic · WCAG 4.1.2 (A) · confidence high · default severity serious

Checks that elements with role="treeitem" expose a non-empty accessible name.

**Applies to.** Applies to elements whose role attribute resolves to treeitem: its first token naming a known role, matched in any case, is treeitem, so role="foo treeitem" and role="TREEITEM" count while role="link treeitem" (a link) does not. The element must be included in the accessibility tree. An element with the matching implicit role but no role attribute is out of scope. A custom element whose ElementInternals give it the role (this.attachInternals().role), with no role attribute naming another, is in scope too: that is its default role, and no other rule checks it.

**Expectation.** The element has a non-empty accessible name from aria-label, from an aria-labelledby that resolves to non-empty text, from title, or, role="treeitem" being name-from-content, from its own subtree text, where a descendant's own name (an &lt;img alt&gt;, aria-label or title) counts as that descendant's contribution rather than only its text nodes.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `name_missing` | fail | The tree item has no accessible name from aria-label, aria-labelledby, title or its content. | WCAG 4.1.2; F68; accname 1.2; WAI-ARIA 1.2 treeitem role |
| `name_closedContent` | cantTell | The tree item may take its name from content inside a closed shadow root, which no script can read, so whether it has a name could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |
| `name_contentTooDeep` | cantTell | The tree item's content is nested too deeply for its name to be worked out, so whether it has a name could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |
| `name_internals` | cantTell | The element is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told. | WCAG 4.1.2 (not settled); accname 1.2 (not settled) |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `nameMissing` | The tree item has no accessible name, or its name could not be read. | Screen reader users can't tell what the tree item is without working it out from what is around it, and speech input users can't call it by name. |

### `valid-lang`

**Element lang attribute must be syntactically valid**

automatic · WCAG 3.1.2 (AA) · confidence high · default severity moderate

Checks that any element (other than the root &lt;html&gt;) with a non-empty lang attribute uses a syntactically valid language tag.

**Applies to.**

Applies to any element other than the root &lt;html&gt; with a non-empty lang attribute AND at least some non-whitespace "governed text" that actually inherits its language from that element, per ACT de46e4:

- Descendant text/alt is governed by the nearest lang-carrying ancestor only, a nested descendant with its own non-empty lang re-scopes everything inside it, so that subtree no longer counts toward the outer element's applicability (it counts toward the nested element's own, if that one is also being evaluated).
- A non-empty alt attribute on img/area/input[type=image] counts as governed text, the same as a text node.
- Text (or alt) that CSS keeps out of the render tree (display:none, the hidden attribute, ...) does not count. An &lt;area&gt; is drawn by the image that uses its map, so its own display and its map's don't keep its alt out. aria-hidden and offscreen positioning do NOT exempt text, per ACT's own failed examples for both, only actual non-rendering does.

**Expectation.** The primary language subtag of the lang value (the part before the first hyphen) is a registered language subtag, as ACT de46e4 requires. WCAG 3.1.2 (Language of Parts) requires that when a passage's language differs from the page's default, it is identified programmatically. A tag whose primary subtag is unknown fails to identify a real language at all; a malformed later subtag (lang="en-US_x") still identifies English and passes here, since it is a markup validity error rather than a missing language.

**What a finding reports.**

- `reasonCode`: `DEFAULT_LANG_INVALID` when no ancestor (through shadow hosts, &lt;html&gt; included) has a non-empty lang, so this one sets the language its text starts from, as `<body lang>` does on a page whose &lt;html&gt; has none; `ELEMENT_LANG_INVALID` when it changes an inherited language. Both fail 3.1.2, as ACT de46e4 does.
- `value`: the lang attribute's value, with surrounding whitespace removed.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `DEFAULT_LANG_INVALID` | fail | An element that sets the starting language of its text, with no lang above it, has a lang whose primary subtag is not a registered language subtag. | WCAG 3.1.2; ACT de46e4; HTML lang attribute (MUST); BCP 47 |
| `ELEMENT_LANG_INVALID` | fail | An element that changes the inherited language has a lang whose primary subtag is not a registered language subtag. | WCAG 3.1.2; ACT de46e4; H58; HTML lang attribute (MUST); BCP 47 |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `invalidLanguage` | An element below html has a lang whose primary subtag is not an accepted language code. | The text it covers is read in the surrounding or default language and may be mispronounced, while the rest of the page is unaffected and context usually carries it. |

**Settings a variant can change.** See [`RULE_SETTINGS.md`](./RULE_SETTINGS.md).

| Setting | Default | Takes | What it changes | Basis |
|---|---|---|---|---|
| `codes` | `"registry"` | `"registry"`, `"iso639"` | The codes a primary language subtag is checked against: registry, the IANA Language Subtag Registry, which lists a three-letter code only for a language with no two-letter one; or iso639, any ISO 639 code, which also accepts the three-letter ISO 639-2 and 639-3 codes of languages that have a two-letter one (eng, fra, fre, ger). Both accept the qaa to qtz range reserved for private use, which the registry lists. | BCP 47 and ACT de46e4 (registry); standards that accept any ISO 639 code, such as RGAA 4.1.2, glossary "Code de langue" (iso639) |

### `video-caption`

**Prerecorded video should provide complete captions**

manual · WCAG 1.2.2 (A) · confidence low · default severity serious

Asks about each &lt;video&gt;: with no &lt;track kind="captions"&gt; child, whether it has an audio track that needs captions (a subtitles track alone may be a translation only); with one, whether its captions are complete and match the audio.

**Applies to.** Any &lt;video&gt; element in the composed DOM, inert ones included: an inert video is still shown and can still play.

**Expectation.** SC 1.2.2 requires captions for prerecorded synchronized media, but only when the video actually has an audio track that conveys information (a silent/decorative video needs none), which cannot be verified from static markup alone (jsdom does not decode media). This rule is therefore `type: 'manual'` (cantTell-capped, never fail), matching the precedent set by `media-alternative-transcript-evidence` for the same class of "normatively mapped but not statically verifiable" gap. Every &lt;video&gt; is asked about: one with a `<track kind="captions">` whose `src` is non-empty, whether its captions are complete and match the audio, which a declared track says nothing of (F8); any other, whether it needs captions. A video whose only text tracks are subtitles (`kind="subtitles"`, or no `kind`, which HTML treats as subtitles) gets its own question: subtitles may be a translation of the dialogue only, without the speaker and sound information captions carry.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `CAPTIONS_REVIEW` | cantTell | A &lt;video&gt; has a captions track; a person checks that the captions carry all the dialogue and the sounds that matter. | WCAG 1.2.2 (not settled); G87; F8; ACT f51b46 |
| `CAPTIONS_TRACK_NOT_DETECTED` | cantTell | A &lt;video&gt; has no &lt;track kind="captions"&gt; with a source; a person checks whether it has audio that needs captions. It leans pass when the video is muted, autoplays and loops with no controls attribute: a background video whose sound users can't turn on with the browser's controls. | WCAG 1.2.2 (not settled); G87; H95; ACT f51b46 |
| `SUBTITLES_TRACK_ONLY` | cantTell | A &lt;video&gt; has only subtitles tracks, which may carry the dialogue without the speaker and sound information that captions add. | WCAG 1.2.2 (not settled); H95; HTML track kind |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| serious | `captionsMissing` | A video whose sound carries information has no captions. | Deaf and hard-of-hearing users miss the video's dialogue and sounds unless a transcript or captioned version is offered elsewhere. |
| moderate | `captionsIncomplete` | A video's captions or subtitles leave out dialogue, who is speaking, or sounds that matter. | Deaf and hard-of-hearing users follow most of the video but miss what the captions leave out. |

### `video-poster-text-alternative-present`

**&lt;video&gt; poster must have a text alternative**

automatic · WCAG 1.1.1 (A) · confidence medium · default severity moderate

Checks that &lt;video&gt; elements with a poster image provide a text alternative (accessible name).

**Applies to.** Applies to &lt;video&gt; elements that: 1) have a non-empty poster attribute, AND 2) are exposed to assistive technologies (per engine eligibility checks). Elements otherwise hidden from the accessibility tree remain applicable if they are tabbable or referenced by IDREF relationships (per eligibility checks). Videos with role="presentation" or role="none" are excluded only when they are not focusable.

**Expectation.**

Each applicable &lt;video&gt; element is identified by a text alternative, via:

- an accessible name (aria-label / aria-labelledby / title).

A &lt;video&gt; is time-based media, whose text alternative only has to give descriptive identification under WCAG 1.1.1's exception, and its poster is a frame of that media, not a separate image. So a poster video with no name is asked about (cantTell), leaning fail, not failed: whether something else identifies it is for a person to judge. A video without a poster is not judged here. Between-tag fallback content inside &lt;video&gt; is NOT accepted: it is only rendered by browsers that don't support &lt;video&gt;, so it is not reliably exposed to assistive technologies in practice. &lt;video&gt; is also not a labelable element, so native &lt;label for="..."&gt; associations are not accepted either. A &lt;video&gt; with no name that is the only content of a &lt;figure&gt; with a non-empty &lt;figcaption&gt; is asked about with no lean, naming the caption: the caption names the figure, not the video (HTML-AAM; Chromium gives the video no name), but it may describe the poster, and only a person can tell.

**What a finding reports.**

- `reasonCode`: `VIDEO_POSTER_FIGCAPTION_REVIEW`, with `figcaption`, the caption's text up to 100 characters, or `TEXT_ALTERNATIVE_MISSING`; both are asked about.

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `TEXT_ALTERNATIVE_MISSING` | cantTell | A &lt;video&gt; with a poster image has no name from aria-label, aria-labelledby or title; whether something else identifies it is for a person to judge. It leans fail: a screen reader announces it with nothing that identifies it. | WCAG 1.1.1 (exception: time-based media); HTML video poster; accname 1.2 |
| `VIDEO_POSTER_FIGCAPTION_REVIEW` | cantTell | A &lt;video&gt; with a poster has no name but is the only content of a figure with a caption, and a person checks that the caption describes the poster. | WCAG 1.1.1 (not settled); HTML-AAM figcaption |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| moderate | `notIdentified` | A video with a poster image has no name from aria-label, aria-labelledby or title, and nothing else, such as its figure caption, identifies it. | A screen reader user is not told what the video is, but can still play it to find out. |

### `widget-keyboard-focusable`

**Widgets should be reachable with the keyboard**

manual · WCAG 2.1.1, 2.1.3 (A, AAA) · confidence medium · default severity critical

Flags an element with a widget role that cannot take focus or is out of the tab order, and a composite widget with no tab stop, for manual review.

**Applies to.**

Elements the page shows with `aria-activedescendant`, and those whose role, from the `role` attribute or a custom element's `ElementInternals`, is a widget a user operates:

- single widgets: button, link, checkbox, switch, radio, slider, spinbutton, textbox, searchbox, combobox;
- composite widgets: grid, treegrid, listbox, menu, menubar, tree, tablist, toolbar, radiogroup.

Left out:

- an element out of the accessibility tree (`aria-hidden="true"`), or disabled (`disabled`, or `aria-disabled="true"` on it or an ancestor): it offers nothing to operate;
- a widget inside a composite widget, or inside an element that can take focus and whose `aria-activedescendant` points at an item (by id, or set from script as `ariaActiveDescendantElement`; an empty attribute points at nothing): the composite moves focus among its items (a roving tabindex) or keeps it and points at the active one, so the outer element is judged instead (for a submenu, its menubar);
- an element with an inline `onclick`, or a click listener the listener hook (`listenerHookScript`) saw, which `click-handler-keyboard-operable` judges.

**Expectation.**

A keyboard user can reach the widget with Tab (WCAG 2.1.1). Only the markup's focusability is read: a script may move focus or handle keys in ways the markup doesn't show, so a finding is a question, never a failure.

- A single widget that is in the tab order, or holds an element that is, passes.
- A single widget that can't take focus, and holds nothing that can: cantTell (`WIDGET_NOT_FOCUSABLE`). Check that a keyboard user can reach it, or what it does, another way.
- A single widget that takes focus only from script (`tabindex="-1"`): cantTell (`WIDGET_NOT_IN_TAB_ORDER`). Tab never reaches it; check that a script moves focus to it, or that what it does is offered elsewhere.
- A composite widget passes when it is in the tab order (with `aria-activedescendant` pointing at its active item, or not) or holds an element that is. One that no other element names in `aria-controls` or `aria-owns` (a popup opened by a button or combobox gets focus from it) and that has neither: cantTell (`COMPOSITE_NO_TAB_STOP`).
- An element of any role carrying `aria-activedescendant` that can't take focus: cantTell (`ACTIVEDESCENDANT_HOST_NOT_FOCUSABLE`). The active item is announced only while that element has focus. Such an element doesn't manage focus for the widgets inside it, so they are judged on their own.

**What a finding reports.**

- `role`: the element's role.
- `focusable`: whether the element itself can take focus.
- `scriptFocusable`: for a composite, whether any element in it takes focus from script (`tabindex="-1"`).

**Reason codes.**

| Code | Outcome | Meaning | Basis |
|---|---|---|---|
| `WIDGET_NOT_FOCUSABLE` | cantTell | A widget that cannot take focus and holds nothing that can; whether a keyboard user can reach it or what it does another way is for a person to check. It leans fail unless another element in the tab order has the same role and name. | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled); F42 |
| `WIDGET_NOT_IN_TAB_ORDER` | cantTell | A widget that takes focus only from script (tabindex="-1"), so Tab never reaches it. It leans pass when another element in the tab order has the same role and name, and fail when, with a listener hook installed before the page's scripts, no key listener is on an ancestor, the document or the window to move focus to it. | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled) |
| `COMPOSITE_NO_TAB_STOP` | cantTell | A composite widget that no other element controls or owns, with no tab stop on it or on any of its items. It leans fail unless the element just before it, or before its parent, says it opens a popup (aria-haspopup, or aria-expanded="true"). | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled) |
| `ACTIVEDESCENDANT_HOST_NOT_FOCUSABLE` | cantTell | An element with aria-activedescendant that cannot take focus, so its active item is never announced. It leans fail: ARIA gives aria-activedescendant effect only on the element that has focus. | WCAG 2.1.1 (not settled); WCAG 2.1.3 (not settled); WAI-ARIA 1.2 aria-activedescendant |

**Severity by finding.** Each finding carries the severity of the criterion it meets, and the result the highest.

| Severity | Key | When | Why |
|---|---|---|---|
| critical | `notReachable` | A widget, or the element that holds its active item, can't be reached with the keyboard, and no other control in the tab order does what it does. | Keyboard users can't use the widget at all, and have no other way to do what it does. |
