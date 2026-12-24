# WCAG Coverage Report

Rules directories: `src/checks`
Facets: `src/coverage/wcag-facets.js`

## Summary

Total rules (loaded without error): **155**

### Coverage by WCAG Level (Version-agnostic, cumulative)

| Scope | A | AA | AAA |
|---|---:|---:|---:|
| Any WCAG version | 125 | 38 | 18 |

### Coverage by WCAG Level (Per version, cumulative)

| Scope | A | AA | AAA |
|---|---:|---:|---:|
| WCAG 2.0 | 111 | 25 | 15 |
| WCAG 2.1 | 11 | 10 | 1 |
| WCAG 2.2 | 6 | 6 | 3 |

### Raw WCAG tag counts (non-cumulative)

| Tag | Rules |
|---|---:|
| wcag21a | 1 |
| wcag21aa | 9 |
| wcag21aaa | 1 |
| wcag22aa | 3 |
| wcag22aaa | 3 |
| wcag2a | 97 |
| wcag2aa | 12 |
| wcag2aaa | 15 |

## SC Coverage (A): Enforced requirements only (normativeMappings)

### 1.1.1

Facet coverage: **13/20** facets covered.
Automation mix: **full 6, partial 11, manual 3**.

| Facet | Automation | Covered by |
|---|---|---|
| text-alternative-mechanism | partial | — |
| functional-nontext-name | partial | — |
| decorative-null | manual | — |
| text-alt-quality-review | manual | — |
| text-alternative-quality | partial | area-alt-quality, canvas-text-alternative-quality, embed-text-alternative-quality, img-alt-decorative, img-alt-quality, input-image-alt-decorative, input-image-alt-quality, object-text-alternative-quality, svg-text-alternative-quality |
| img-alt-attr-present | full | img-alt-present |
| role-img-text-alternative-present | full | role-img-text-alternative-present |
| input-image-alt-attr-present | full | input-image-alt-present |
| area-alt-attr-present | full | area-alt-present |
| canvas-text-alternative-present | partial | canvas-text-alternative-present |
| embed-text-alternative-present | partial | embed-text-alternative-present |
| svg-text-alt-present | partial | — |
| svg-text-alternative-present | partial | svg-text-alternative-present |
| svg-image-text-alt-present | partial | svg-image-text-alternative-present |
| object-text-alternative-present | partial | object-text-alternative-present |
| video-poster-text-alt-present | partial | video-poster-text-alternative-present |
| alt-suspicious-patterns | partial | — |
| meter-name-present | full | meter-name-present |
| progressbar-name-present | full | progressbar-name-present |
| captcha-alternative | manual | — |

Uncovered facets: text-alternative-mechanism, functional-nontext-name, decorative-null, text-alt-quality-review, svg-text-alt-present, alt-suspicious-patterns, captcha-alternative

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| area-alt-present | automatic | &lt;area&gt; must have an accessible name | src/checks/automatic/area-alt-present.js | area-alt-attr-present |  |
| canvas-text-alternative-present | automatic | &lt;canvas&gt; must provide a text alternative | src/checks/automatic/canvas-text-alternative-present.js | canvas-text-alternative-present |  |
| embed-text-alternative-present | automatic | &lt;embed&gt; must provide a text alternative | src/checks/automatic/embed-text-alternative-present.js | embed-text-alternative-present |  |
| img-alt-present | automatic | &lt;img&gt; must have an alt attribute | src/checks/automatic/img-alt-present.js | img-alt-attr-present |  |
| input-image-alt-present | automatic | &lt;input type="image"&gt; must have an alt attribute | src/checks/automatic/input-image-alt-present.js | input-image-alt-attr-present |  |
| meter-name-present | automatic | Meters have an accessible name | src/checks/automatic/meter-name-present.js | meter-name-present |  |
| object-text-alternative-present | automatic | &lt;object&gt; must provide a text alternative | src/checks/automatic/object-text-alternative-present.js | object-text-alternative-present |  |
| progressbar-name-present | automatic | Progress bars have an accessible name | src/checks/automatic/progressbar-name-present.js | progressbar-name-present |  |
| role-img-text-alternative-present | automatic | [role="img"/"graphics-symbol"/"graphics-document"] must have an accessible text alternative | src/checks/automatic/role-img-text-alternative-present.js | role-img-text-alternative-present |  |
| svg-image-text-alternative-present | automatic | SVG &lt;image&gt; must have a text alternative | src/checks/automatic/svg-image-text-alternative-present.js | svg-image-text-alt-present |  |
| svg-text-alternative-present | automatic | &lt;svg&gt; must provide a text alternative | src/checks/automatic/svg-text-alternative-present.js | svg-text-alternative-present |  |
| video-poster-text-alternative-present | automatic | &lt;video&gt; poster must have a text alternative | src/checks/automatic/video-poster-text-alternative-present.js | video-poster-text-alt-present |  |
| area-alt-quality | manual | &lt;area&gt; text alternative must be appropriate (manual review) | src/checks/manual/area-alt-quality-manual.js | text-alternative-quality |  |
| canvas-text-alternative-quality | manual | &lt;canvas&gt; text alternative must be appropriate (manual review) | src/checks/manual/canvas-text-alternative-quality-manual.js | text-alternative-quality |  |
| embed-text-alternative-quality | manual | &lt;embed&gt; text alternative must be appropriate (manual review) | src/checks/manual/embed-text-alternative-quality-manual.js | text-alternative-quality |  |
| img-alt-decorative | manual | Excluded &lt;img&gt;/&lt;canvas&gt;/&lt;svg&gt; must be decorative (manual review) | src/checks/manual/img-alt-decorative-manual.js | text-alternative-quality |  |
| img-alt-quality | manual | &lt;img&gt; alt text must be appropriate (manual review) | src/checks/manual/img-alt-quality-manual.js | text-alternative-quality |  |
| input-image-alt-decorative | manual | &lt;input type="image"&gt; with alt="" must be appropriate (manual review) | src/checks/manual/input-image-alt-decorative-manual.js | text-alternative-quality |  |
| input-image-alt-quality | manual | &lt;input type="image"&gt; text alternative must be appropriate (manual review) | src/checks/manual/input-image-alt-quality-manual.js | text-alternative-quality |  |
| object-text-alternative-quality | manual | &lt;object&gt; text alternative must be appropriate (manual review) | src/checks/manual/object-text-alternative-quality-manual.js | text-alternative-quality |  |
| svg-text-alternative-quality | manual | &lt;svg&gt; text alternative must be appropriate (manual review) | src/checks/manual/svg-text-alternative-quality-manual.js | text-alternative-quality |  |

### 1.2.1

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| transcript-evidence | partial | media-alternative-transcript-evidence |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| media-alternative-transcript-evidence | manual | Time-based media: transcript or text alternative evidence | src/checks/manual/media-alternative-transcript-evidence-manual.js | transcript-evidence |  |

### 1.2.2

Facet coverage: **1/2** facets covered.
Automation mix: **full 0, partial 0, manual 2**.

| Facet | Automation | Covered by |
|---|---|---|
| video-captions-track-evidence | manual | video-caption |
| captions-complete | manual | — |

Uncovered facets: captions-complete

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| video-caption | manual | Prerecorded video should provide complete captions | src/checks/manual/video-caption-manual.js | video-captions-track-evidence |  |

### 1.3.1

Facet coverage: **17/24** facets covered.
Automation mix: **full 13, partial 6, manual 5**.

| Facet | Automation | Covered by |
|---|---|---|
| form-control-programmatic-label-present | full | form-control-programmatic-label-present |
| form-control-label-quality-review | manual | — |
| table-headers-attr-valid | full | table-headers-attr-valid |
| table-th-has-data-cells | partial | table-th-has-data-cells |
| aria-hidden-body-absent | full | aria-hidden-body |
| list-children-valid | full | list-children-valid |
| listitem-parent-valid | full | listitem-parent-valid |
| definition-list-children-valid | full | definition-list-children-valid |
| dlitem-parent-valid | full | dlitem-parent-valid |
| aria-role-required-owned-children | full | aria-required-children |
| aria-role-owned-children-allowed | full | aria-prohibited-children |
| aria-role-required-context-parent | full | aria-required-parent |
| p-as-heading-evidence | manual | p-as-heading |
| table-fake-caption-evidence | manual | table-fake-caption |
| form-group-name-evidence | manual | form-group-name-present |
| td-has-header | full | td-has-header |
| aria-role-valid | full | aria-roles-valid |
| aria-owns-valid | full | aria-owns-valid |
| headings-marked-up | partial | — |
| lists-marked-up | partial | — |
| tables-marked-up | partial | — |
| form-labels-associated | partial | — |
| aria-structure-valid | partial | — |
| visual-cues-conveyed | manual | — |

Uncovered facets: form-control-label-quality-review, headings-marked-up, lists-marked-up, tables-marked-up, form-labels-associated, aria-structure-valid, visual-cues-conveyed

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| aria-hidden-body | automatic | The document &lt;body&gt; must not be aria-hidden | src/checks/automatic/aria-hidden-body.js | aria-hidden-body-absent |  |
| aria-owns-valid | automatic | aria-owns must give each element one owner, and never an ancestor of the owner | src/checks/automatic/aria-owns-valid.js | aria-owns-valid |  |
| aria-prohibited-children | automatic | Container roles must not own a child with a disallowed role | src/checks/automatic/aria-prohibited-children.js | aria-role-owned-children-allowed |  |
| aria-required-children | automatic | Container roles must own at least one required child role | src/checks/automatic/aria-required-children.js | aria-role-required-owned-children |  |
| aria-required-parent | automatic | Roles requiring a specific context role must be in that context | src/checks/automatic/aria-required-parent.js | aria-role-required-context-parent |  |
| aria-roles-valid | automatic | role attribute must be a valid, non-abstract ARIA role | src/checks/automatic/aria-roles-valid.js | aria-role-valid |  |
| definition-list-children-valid | automatic | Description lists must be structured correctly | src/checks/automatic/definition-list-children-valid.js | definition-list-children-valid |  |
| dlitem-parent-valid | automatic | Description-list items must be inside a description list | src/checks/automatic/dlitem-parent-valid.js | dlitem-parent-valid |  |
| form-control-programmatic-label-present | automatic | Form controls must have a programmatic label | src/checks/automatic/form-control-programmatic-label-present.js | form-control-programmatic-label-present |  |
| list-children-valid | automatic | Lists must only directly contain list items | src/checks/automatic/list-children-valid.js | list-children-valid |  |
| listitem-parent-valid | automatic | List items must be inside a list container | src/checks/automatic/listitem-parent-valid.js | listitem-parent-valid |  |
| table-headers-attr-valid | automatic | Table cell "headers" attribute must reference valid header cells | src/checks/automatic/table-headers-attr-valid.js | table-headers-attr-valid |  |
| table-th-has-data-cells | automatic | &lt;th&gt; elements must describe at least one data cell | src/checks/automatic/table-th-has-data-cells.js | table-th-has-data-cells |  |
| td-has-header | automatic | Data cells in tables must have an associated header | src/checks/automatic/td-has-header.js | td-has-header |  |
| form-group-name-present | manual | Radio buttons and checkboxes that share a name should be in a named group | src/checks/manual/form-group-name-present-manual.js | form-group-name-evidence |  |
| p-as-heading | manual | Text styled to look like a heading should probably be a real heading | src/checks/manual/p-as-heading-manual.js | p-as-heading-evidence |  |
| table-fake-caption | manual | A table's first row should not stand in for a real &lt;caption&gt; | src/checks/manual/table-fake-caption-manual.js | table-fake-caption-evidence |  |

### 1.3.4

Facet coverage: **1/2** facets covered.
Automation mix: **full 1, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| css-orientation-lock | full | css-orientation-lock |
| orientation-not-locked | partial | — |

Uncovered facets: orientation-not-locked

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| css-orientation-lock | automatic | CSS must not lock the page to a single orientation | src/checks/automatic/css-orientation-lock.js | css-orientation-lock |  |

### 1.3.5

Facet coverage: **1/2** facets covered.
Automation mix: **full 1, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| autocomplete-valid | full | autocomplete-valid |
| input-purpose-identified | partial | — |

Uncovered facets: input-purpose-identified

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| autocomplete-valid | automatic | autocomplete attribute must be a valid autofill value | src/checks/automatic/autocomplete-valid.js | autocomplete-valid |  |

### 1.4.1

Facet coverage: **1/2** facets covered.
Automation mix: **full 0, partial 2, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| link-in-text-block | partial | link-in-text-block |
| color-not-only-means | partial | — |

Uncovered facets: color-not-only-means

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| link-in-text-block | automatic | Links in text blocks must be distinguishable from surrounding text without relying on color alone | src/checks/automatic/link-in-text-block.js | link-in-text-block |  |

### 1.4.2

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 0, manual 1**.

| Facet | Automation | Covered by |
|---|---|---|
| no-autoplay-audio-evidence | manual | no-autoplay-audio |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| no-autoplay-audio | manual | Autoplaying audio should provide a pause/stop or volume-control mechanism | src/checks/manual/no-autoplay-audio-manual.js | no-autoplay-audio-evidence |  |

### 1.4.3

Facet coverage: **2/2** facets covered.
Automation mix: **full 0, partial 2, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| contrast-computability-143 | partial | contrast-computable |
| contrast-minimum-text | partial | contrast-minimum |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| contrast-computable | automatic | Color contrast is computable for rendered text | src/checks/automatic/contrast-computable.js | contrast-computability-143 |  |
| contrast-minimum | automatic | Text meets minimum color contrast (AA) | src/checks/automatic/contrast-minimum.js | contrast-minimum-text |  |

### 1.4.4

Facet coverage: **2/3** facets covered.
Automation mix: **full 1, partial 1, manual 1**.

| Facet | Automation | Covered by |
|---|---|---|
| meta-viewport-zoom-enabled | full | meta-viewport-zoom-enabled |
| text-not-clipped-640 | manual | resize-text-content-loss |
| text-resizes-200 | partial | — |

Uncovered facets: text-resizes-200

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| meta-viewport-zoom-enabled | automatic | Viewport meta tag must not disable zoom | src/checks/automatic/meta-viewport-zoom-enabled.js | meta-viewport-zoom-enabled |  |
| resize-text-content-loss | manual | Text is not cut off at 640 CSS pixels wide (200% zoom) | src/checks/manual/resize-text-content-loss-manual.js | text-not-clipped-640 |  |

### 1.4.5

Facet coverage: **1/2** facets covered.
Automation mix: **full 0, partial 0, manual 2**.

| Facet | Automation | Covered by |
|---|---|---|
| image-of-text-evidence | manual | image-of-text |
| text-not-as-image | manual | — |

Uncovered facets: text-not-as-image

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| image-of-text | manual | Text should be real text, not an image of text | src/checks/manual/image-of-text-manual.js | image-of-text-evidence |  |

### 1.4.6

Facet coverage: **2/2** facets covered.
Automation mix: **full 0, partial 2, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| contrast-computability-146 | partial | contrast-computable |
| contrast-enhanced-text | partial | contrast-enhanced |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| contrast-computable | automatic | Color contrast is computable for rendered text | src/checks/automatic/contrast-computable.js | contrast-computability-146 |  |
| contrast-enhanced | automatic | Text meets enhanced color contrast (AAA) | src/checks/automatic/contrast-enhanced.js | contrast-enhanced-text |  |

### 1.4.10

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| reflow-320 | partial | reflow-horizontal-scroll |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| reflow-horizontal-scroll | manual | Content reflows at 320 CSS pixels wide without scrolling sideways | src/checks/manual/reflow-horizontal-scroll-manual.js | reflow-320 |  |

### 1.4.11

Facet coverage: **3/5** facets covered.
Automation mix: **full 0, partial 0, manual 5**.

| Facet | Automation | Covered by |
|---|---|---|
| focus-indicator-not-suppressed | manual | css-focus-indicator-suppressed |
| ui-component-contrast | manual | — |
| graphics-contrast | manual | — |
| link-line-contrast-evidence | manual | link-line-contrast |
| symbol-graphic-contrast-evidence | manual | symbol-graphic-contrast |

Uncovered facets: ui-component-contrast, graphics-contrast

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| css-focus-indicator-suppressed | manual | Focus indicator must not be removed without a replacement | src/checks/manual/css-focus-indicator-suppressed-manual.js | focus-indicator-not-suppressed |  |
| link-line-contrast | manual | The line that sets a link apart should have a contrast of at least 3:1 | src/checks/manual/link-line-contrast-manual.js | link-line-contrast-evidence |  |
| symbol-graphic-contrast | manual | Symbols used as a graphic should have a contrast of at least 3:1 | src/checks/manual/symbol-graphic-contrast-manual.js | symbol-graphic-contrast-evidence |  |

### 1.4.12

Facet coverage: **2/4** facets covered.
Automation mix: **full 0, partial 2, manual 2**.

| Facet | Automation | Covered by |
|---|---|---|
| avoid-inline-spacing | partial | avoid-inline-spacing |
| text-spacing-content-loss | partial | text-spacing-content-loss |
| text-spacing-functionality-kept | manual | — |
| text-spacing-other-states | manual | — |

Uncovered facets: text-spacing-functionality-kept, text-spacing-other-states

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| avoid-inline-spacing | automatic | Inline style must not keep users from increasing text spacing | src/checks/automatic/avoid-inline-spacing.js | avoid-inline-spacing |  |
| text-spacing-content-loss | automatic | Text stays readable when the user increases text spacing | src/checks/automatic/text-spacing-content-loss.js | text-spacing-content-loss |  |

### 2.1.1

Facet coverage: **7/8** facets covered.
Automation mix: **full 1, partial 2, manual 5**.
Rules missing facet mapping for this SC: manual-review

| Facet | Automation | Covered by |
|---|---|---|
| iframe-tabindex-negative-content-not-focusable | partial | iframe-focusable-content |
| server-side-image-map-absent | full | server-side-image-map-absent |
| scrollable-region-focusable-evidence | manual | scrollable-region-focusable |
| mouse-only-event-handlers-evidence | manual | mouse-only-event-handlers |
| click-handler-keyboard-operable | partial | click-handler-keyboard-operable |
| widget-keyboard-focusable-evidence | manual | widget-keyboard-focusable |
| focus-not-removed-by-script-evidence | manual | focus-not-removed-by-script |
| keyboard-operable-all-functionality | manual | — |

Uncovered facets: keyboard-operable-all-functionality

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| click-handler-keyboard-operable | automatic | Click handlers on elements that are not native controls must work by keyboard | src/checks/automatic/click-handler-keyboard-operable.js | click-handler-keyboard-operable |  |
| focus-not-removed-by-script | automatic | A script must not remove focus from an element as it receives it | src/checks/automatic/focus-not-removed-by-script.js | focus-not-removed-by-script-evidence |  |
| iframe-focusable-content | automatic | Frames with tabindex="-1" must not contain focusable content | src/checks/automatic/iframe-focusable-content.js | iframe-tabindex-negative-content-not-focusable |  |
| server-side-image-map-absent | automatic | Server-side image maps must have a keyboard-operable alternative | src/checks/automatic/server-side-image-map-absent.js | server-side-image-map-absent |  |
| mouse-only-event-handlers | manual | Pointer-only event handlers should have a keyboard-reachable equivalent | src/checks/manual/mouse-only-event-handlers-manual.js | mouse-only-event-handlers-evidence |  |
| scrollable-region-focusable | manual | Scrollable regions with no focusable content should be keyboard-focusable | src/checks/manual/scrollable-region-focusable-manual.js | scrollable-region-focusable-evidence |  |
| widget-keyboard-focusable | manual | Widgets should be reachable with the keyboard | src/checks/manual/widget-keyboard-focusable.js | widget-keyboard-focusable-evidence |  |
| manual-review | manual | Manual review: keyboard navigation and focus order | src/checks/manual-review.js |  |  |

### 2.1.3

Facet coverage: **7/8** facets covered.
Automation mix: **full 1, partial 2, manual 5**.

| Facet | Automation | Covered by |
|---|---|---|
| scrollable-region-focusable-evidence | manual | scrollable-region-focusable |
| mouse-only-event-handlers-evidence | manual | mouse-only-event-handlers |
| click-handler-keyboard-operable | partial | click-handler-keyboard-operable |
| iframe-tabindex-negative-content-not-focusable | partial | iframe-focusable-content |
| server-side-image-map-absent | full | server-side-image-map-absent |
| widget-keyboard-focusable-evidence | manual | widget-keyboard-focusable |
| focus-not-removed-by-script-evidence | manual | focus-not-removed-by-script |
| keyboard-no-exception | manual | — |

Uncovered facets: keyboard-no-exception

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| click-handler-keyboard-operable | automatic | Click handlers on elements that are not native controls must work by keyboard | src/checks/automatic/click-handler-keyboard-operable.js | click-handler-keyboard-operable |  |
| focus-not-removed-by-script | automatic | A script must not remove focus from an element as it receives it | src/checks/automatic/focus-not-removed-by-script.js | focus-not-removed-by-script-evidence |  |
| iframe-focusable-content | automatic | Frames with tabindex="-1" must not contain focusable content | src/checks/automatic/iframe-focusable-content.js | iframe-tabindex-negative-content-not-focusable |  |
| server-side-image-map-absent | automatic | Server-side image maps must have a keyboard-operable alternative | src/checks/automatic/server-side-image-map-absent.js | server-side-image-map-absent |  |
| mouse-only-event-handlers | manual | Pointer-only event handlers should have a keyboard-reachable equivalent | src/checks/manual/mouse-only-event-handlers-manual.js | mouse-only-event-handlers-evidence |  |
| scrollable-region-focusable | manual | Scrollable regions with no focusable content should be keyboard-focusable | src/checks/manual/scrollable-region-focusable-manual.js | scrollable-region-focusable-evidence |  |
| widget-keyboard-focusable | manual | Widgets should be reachable with the keyboard | src/checks/manual/widget-keyboard-focusable.js | widget-keyboard-focusable-evidence |  |

### 2.2.1

Facet coverage: **1/2** facets covered.
Automation mix: **full 1, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| meta-refresh-timing-absent | full | meta-refresh-timing-absent |
| time-limits-adjustable | partial | — |

Uncovered facets: time-limits-adjustable

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| meta-refresh-timing-absent | automatic | Page must not use a timed meta refresh | src/checks/automatic/meta-refresh-timing-absent.js | meta-refresh-timing-absent |  |

### 2.2.2

Facet coverage: **2/3** facets covered.
Automation mix: **full 1, partial 0, manual 2**.

| Facet | Automation | Covered by |
|---|---|---|
| deprecated-non-stoppable-elements-absent | full | deprecated-elements-not-used |
| auto-moving-content-pausable | manual | moving-content-pausable |
| auto-updating-content-controllable | manual | — |

Uncovered facets: auto-updating-content-controllable

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| deprecated-elements-not-used | automatic | Scrolling &lt;marquee&gt; content must be possible to pause, stop, or hide | src/checks/automatic/deprecated-elements-not-used.js | deprecated-non-stoppable-elements-absent |  |
| moving-content-pausable | manual | Content that moves by itself should be possible to pause, stop or hide | src/checks/manual/moving-content-pausable-manual.js | auto-moving-content-pausable |  |

### 2.2.4

Facet coverage: **2/3** facets covered.
Automation mix: **full 2, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| meta-refresh-no-exceptions | full | meta-refresh-no-exceptions |
| meta-refresh-timing-absent | full | meta-refresh-timing-absent |
| interruptions-postponable | partial | — |

Uncovered facets: interruptions-postponable

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| meta-refresh-no-exceptions | automatic | Page must not use a timed meta refresh (AAA) | src/checks/automatic/meta-refresh-no-exceptions.js | meta-refresh-no-exceptions |  |
| meta-refresh-timing-absent | automatic | Page must not use a timed meta refresh | src/checks/automatic/meta-refresh-timing-absent.js | meta-refresh-timing-absent |  |

### 2.4.1

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| bypass-blocks-present | partial | bypass-blocks-present |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| bypass-blocks-present | manual | Page must provide a way to bypass repeated blocks | src/checks/manual/bypass-blocks-present-manual.js | bypass-blocks-present |  |

### 2.4.2

Facet coverage: **2/3** facets covered.
Automation mix: **full 1, partial 2, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| page-title-present | full | page-title-present |
| page-title-patterns | partial | page-title-patterns |
| page-title-descriptive | partial | — |

Uncovered facets: page-title-descriptive

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| page-title-present | automatic | Page has a non-empty title | src/checks/automatic/page-title-present.js | page-title-present |  |
| page-title-patterns | manual | Page title patterns that may be insufficiently descriptive | src/checks/manual/page-title-patterns-manual.js | page-title-patterns |  |

### 2.4.3

Facet coverage: **0/3** facets covered.
Automation mix: **full 0, partial 0, manual 3**.
Rules missing facet mapping for this SC: manual-review

| Facet | Automation | Covered by |
|---|---|---|
| focus-order-preserves-meaning | manual | — |
| focus-order-opened-content | manual | — |
| focus-order-no-hidden-stops | manual | — |

Uncovered facets: focus-order-preserves-meaning, focus-order-opened-content, focus-order-no-hidden-stops

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| manual-review | manual | Manual review: keyboard navigation and focus order | src/checks/manual-review.js |  |  |

### 2.4.4

Facet coverage: **2/3** facets covered.
Automation mix: **full 1, partial 1, manual 1**.

| Facet | Automation | Covered by |
|---|---|---|
| link-name-present | full | link-name-present |
| link-text-descriptive-evidence | manual | link-name-quality |
| link-purpose-clear | partial | — |

Uncovered facets: link-purpose-clear

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| link-name-present | automatic | Links have an accessible name | src/checks/automatic/link-name-present.js | link-name-present |  |
| link-name-quality | manual | Link text should be descriptive, not generic | src/checks/manual/link-name-quality-manual.js | link-text-descriptive-evidence |  |

### 2.4.6

Facet coverage: **2/2** facets covered.
Automation mix: **full 0, partial 0, manual 2**.

| Facet | Automation | Covered by |
|---|---|---|
| heading-text-descriptive-evidence | manual | heading-quality |
| form-control-label-descriptive-evidence | manual | form-control-label-quality |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| form-control-label-quality | manual | Form field labels should be descriptive and distinguishable | src/checks/manual/form-control-label-quality-manual.js | form-control-label-descriptive-evidence |  |
| heading-quality | manual | Heading text should be descriptive, not a placeholder | src/checks/manual/heading-quality-manual.js | heading-text-descriptive-evidence |  |

### 2.4.7

Facet coverage: **3/4** facets covered.
Automation mix: **full 1, partial 1, manual 2**.
Rules missing facet mapping for this SC: manual-review

| Facet | Automation | Covered by |
|---|---|---|
| css-hidden-focusable | full | css-hidden-focus |
| focus-indicator-not-suppressed | manual | css-focus-indicator-suppressed |
| focus-not-removed-by-script-evidence | manual | focus-not-removed-by-script |
| focus-indicator-visible | partial | — |

Uncovered facets: focus-indicator-visible

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| focus-not-removed-by-script | automatic | A script must not remove focus from an element as it receives it | src/checks/automatic/focus-not-removed-by-script.js | focus-not-removed-by-script-evidence |  |
| css-focus-indicator-suppressed | manual | Focus indicator must not be removed without a replacement | src/checks/manual/css-focus-indicator-suppressed-manual.js | focus-indicator-not-suppressed |  |
| css-hidden-focus | manual | Focusable elements must not be visually hidden | src/checks/manual/css-hidden-focus-manual.js | css-hidden-focusable |  |
| manual-review | manual | Manual review: keyboard navigation and focus order | src/checks/manual-review.js |  |  |

### 2.4.9

Facet coverage: **3/3** facets covered.
Automation mix: **full 1, partial 1, manual 1**.
Unknown facet ids referenced by rules: link-text-descriptive-evidence

| Facet | Automation | Covered by |
|---|---|---|
| identical-links-same-purpose-evidence | manual | identical-links-same-purpose |
| link-name-present | full | link-name-present |
| link-text-alone-clear | partial | link-name-quality-link-only |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| link-name-present | automatic | Links have an accessible name | src/checks/automatic/link-name-present.js | link-name-present |  |
| identical-links-same-purpose | manual | Links with the same accessible name should lead to the same destination | src/checks/manual/identical-links-same-purpose-manual.js | identical-links-same-purpose-evidence |  |
| link-name-quality-link-only | manual | A link's text should say where it leads on its own | src/checks/manual/link-name-quality-link-only-manual.js | link-text-alone-clear |  |
| link-name-quality | manual | Link text should be descriptive, not generic | src/checks/manual/link-name-quality-manual.js | link-text-descriptive-evidence |  |

### 2.4.11

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| focus-not-obscured | partial | focus-not-obscured-minimum |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| focus-not-obscured-minimum | manual | A focused element must not be entirely hidden | src/checks/manual/focus-not-obscured-minimum-manual.js | focus-not-obscured |  |

### 2.4.12

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| focus-fully-visible | partial | focus-not-obscured-enhanced |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| focus-not-obscured-enhanced | manual | No part of a focused element should be hidden | src/checks/manual/focus-not-obscured-enhanced-manual.js | focus-fully-visible |  |

### 2.4.13

Facet coverage: **2/3** facets covered.
Automation mix: **full 0, partial 0, manual 3**.

| Facet | Automation | Covered by |
|---|---|---|
| focus-indicator-not-suppressed | manual | css-focus-indicator-suppressed |
| focus-not-removed-by-script-evidence | manual | focus-not-removed-by-script |
| focus-appearance | manual | — |

Uncovered facets: focus-appearance

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| focus-not-removed-by-script | automatic | A script must not remove focus from an element as it receives it | src/checks/automatic/focus-not-removed-by-script.js | focus-not-removed-by-script-evidence |  |
| css-focus-indicator-suppressed | manual | Focus indicator must not be removed without a replacement | src/checks/manual/css-focus-indicator-suppressed-manual.js | focus-indicator-not-suppressed |  |

### 2.5.3

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| label-in-name | partial | label-in-name |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| label-in-name | automatic | Label in Name: accessible name contains visible text | src/checks/automatic/label-in-name.js | label-in-name |  |

### 2.5.5

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| target-size-enhanced | partial | target-size-enhanced |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| target-size-enhanced | automatic | Pointer targets must be at least 44x44px large | src/checks/automatic/target-size-enhanced.js | target-size-enhanced |  |

### 2.5.8

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| target-size-minimum-pointer | partial | target-size-minimum |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| target-size-minimum | automatic | Pointer targets must be at least 24x24px large, or leave sufficient distance to other targets | src/checks/automatic/target-size-minimum.js | target-size-minimum-pointer |  |

### 3.1.1

Facet coverage: **2/3** facets covered.
Automation mix: **full 2, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| html-lang-attr-present | full | html-lang-attr-present |
| html-xml-lang-mismatch | full | html-xml-lang-mismatch |
| page-language-correct | partial | — |

Uncovered facets: page-language-correct

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| html-xml-lang-mismatch | automatic | lang and xml:lang must not disagree | src/checks/automatic/html-xml-lang-mismatch.js | html-xml-lang-mismatch |  |
| html-lang-attr-present | automatic | Page language is declared | src/checks/automatic/language-page-present.js | html-lang-attr-present |  |

### 3.1.2

Facet coverage: **1/2** facets covered.
Automation mix: **full 1, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| element-lang-valid | full | valid-lang |
| parts-language-marked | partial | — |

Uncovered facets: parts-language-marked

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| valid-lang | automatic | Element lang attribute must be syntactically valid | src/checks/automatic/valid-lang.js | element-lang-valid |  |

### 3.2.5

Facet coverage: **2/3** facets covered.
Automation mix: **full 2, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| meta-refresh-no-exceptions | full | meta-refresh-no-exceptions |
| meta-refresh-timing-absent | full | meta-refresh-timing-absent |
| changes-on-request | partial | — |

Uncovered facets: changes-on-request

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| meta-refresh-no-exceptions | automatic | Page must not use a timed meta refresh (AAA) | src/checks/automatic/meta-refresh-no-exceptions.js | meta-refresh-no-exceptions |  |
| meta-refresh-timing-absent | automatic | Page must not use a timed meta refresh | src/checks/automatic/meta-refresh-timing-absent.js | meta-refresh-timing-absent |  |

### 3.3.1

Facet coverage: **1/2** facets covered.
Automation mix: **full 0, partial 2, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| invalid-field-error-message | partial | invalid-field-error-message |
| errors-identified | partial | — |

Uncovered facets: errors-identified

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| invalid-field-error-message | automatic | Fields marked invalid should have a shown error message | src/checks/automatic/invalid-field-error-message.js | invalid-field-error-message |  |

### 3.3.2

Facet coverage: **3/4** facets covered.
Automation mix: **full 2, partial 1, manual 1**.

| Facet | Automation | Covered by |
|---|---|---|
| form-control-labels-or-instructions-present | full | form-control-programmatic-label-present |
| form-control-single-label | full | form-control-single-label |
| form-control-visible-label-quality | manual | form-control-programmatic-label-quality |
| labels-instructions-provided | partial | — |

Uncovered facets: labels-instructions-provided

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| form-control-programmatic-label-present | automatic | Form controls must have a programmatic label | src/checks/automatic/form-control-programmatic-label-present.js | form-control-labels-or-instructions-present |  |
| form-control-single-label | automatic | Form controls should not have multiple labels | src/checks/automatic/form-control-single-label.js | form-control-single-label |  |
| form-control-programmatic-label-quality | manual | Form controls should have a label shown on screen | src/checks/manual/form-control-programmatic-label-quality-manual.js | form-control-visible-label-quality |  |

### 3.3.8

Facet coverage: **1/2** facets covered.
Automation mix: **full 0, partial 0, manual 2**.

| Facet | Automation | Covered by |
|---|---|---|
| authentication-paste-not-blocked | manual | password-paste-enabled |
| authentication-no-cognitive-test | manual | — |

Uncovered facets: authentication-no-cognitive-test

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| password-paste-enabled | manual | Authentication fields must not block pasting | src/checks/manual/password-paste-enabled-manual.js | authentication-paste-not-blocked |  |

### 4.1.1

Facet coverage: **1/1** facets covered.
Automation mix: **full 1, partial 0, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| id-unique-page-wide | full | duplicate-id |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| duplicate-id | automatic | IDs must be unique | src/checks/automatic/duplicate-id.js | id-unique-page-wide |  |

### 4.1.2

Facet coverage: **39/43** facets covered.
Automation mix: **full 36, partial 5, manual 2**.

| Facet | Automation | Covered by |
|---|---|---|
| form-control-name-present | full | form-control-programmatic-label-present |
| aria-hidden-focusable | full | aria-hidden-focus |
| link-name-present | full | link-name-present |
| button-name-present | full | button-name-present |
| input-image-name-present | full | input-image-alt-present |
| checkbox-name-present | full | binary-control-name-present |
| radio-name-present | full | binary-control-name-present |
| switch-name-present | full | binary-control-name-present |
| combobox-name-present | full | combobox-name-present |
| dialog-name-present | full | dialog-name-present |
| menuitem-name-present | full | menuitem-name-present |
| tab-name-present | full | tab-name-present |
| slider-name-present | full | slider-name-present |
| textbox-name-present | full | textbox-name-present |
| searchbox-name-present | full | searchbox-name-present |
| spinbutton-name-present | full | spinbutton-name-present |
| listbox-name-present | full | listbox-name-present |
| option-name-present | full | option-name-present |
| treeitem-name-present | full | treeitem-name-present |
| aria-role-name-present | full | aria-role-name-present |
| aria-role-valid | full | aria-roles-valid |
| aria-role-not-deprecated | full | aria-deprecated-role |
| aria-attr-name-valid | full | aria-valid-attr |
| aria-attr-value-valid | full | aria-valid-attr-value |
| aria-attr-allowed-for-role | full | aria-allowed-attr |
| aria-attr-not-prohibited | full | aria-prohibited-attr |
| aria-attr-required-for-role | full | aria-required-attr |
| iframe-name-present | full | iframe-name-present |
| identical-iframes-same-purpose | partial | identical-iframes-same-purpose |
| aria-hidden-body-absent | full | aria-hidden-body |
| duplicate-id-aria | full | duplicate-id-aria |
| summary-name-present | full | summary-name-present |
| tooltip-name-present | full | tooltip-name-present |
| nested-interactive-controls-absent | full | nested-interactive-controls-absent |
| presentational-children-focusable-absent | full | presentational-children-focusable-absent |
| aria-braille-equivalent | full | aria-braille-equivalent |
| aria-conditional-attr | full | aria-conditional-attr |
| aria-checked-state-mismatch | manual | aria-checked-state-mismatch |
| aria-expanded-state-mismatch | manual | aria-expanded-state-mismatch |
| components-named | partial | — |
| roles-match-behavior | partial | — |
| states-values-exposed | partial | — |
| aria-used-validly | partial | — |

Uncovered facets: components-named, roles-match-behavior, states-values-exposed, aria-used-validly

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| aria-allowed-attr | automatic | aria-* attributes must be permitted for the element’s role | src/checks/automatic/aria-allowed-attr.js | aria-attr-allowed-for-role |  |
| aria-braille-equivalent | automatic | aria-braillelabel/aria-brailleroledescription must have a non-braille equivalent | src/checks/automatic/aria-braille-equivalent.js | aria-braille-equivalent |  |
| aria-conditional-attr | automatic | aria-errormessage requires aria-invalid to be set to a non-false value | src/checks/automatic/aria-conditional-attr.js | aria-conditional-attr |  |
| aria-deprecated-role | automatic | role attribute should not use a deprecated or author-discouraged ARIA role | src/checks/automatic/aria-deprecated-role.js | aria-role-not-deprecated |  |
| aria-hidden-body | automatic | The document &lt;body&gt; must not be aria-hidden | src/checks/automatic/aria-hidden-body.js | aria-hidden-body-absent |  |
| aria-hidden-focus | automatic | ARIA hidden elements must not be focusable | src/checks/automatic/aria-hidden-focus.js | aria-hidden-focusable |  |
| aria-prohibited-attr | automatic | ARIA naming attributes must not be used on roles that prohibit them | src/checks/automatic/aria-prohibited-attr.js | aria-attr-not-prohibited |  |
| aria-required-attr | automatic | Roles with a required ARIA state/property must carry it | src/checks/automatic/aria-required-attr.js | aria-attr-required-for-role |  |
| aria-role-name-present | automatic | ARIA roles that require an accessible name have one | src/checks/automatic/aria-role-name-present.js | aria-role-name-present |  |
| aria-roles-valid | automatic | role attribute must be a valid, non-abstract ARIA role | src/checks/automatic/aria-roles-valid.js | aria-role-valid |  |
| aria-valid-attr-value | automatic | aria-* attribute values must match their declared type | src/checks/automatic/aria-valid-attr-value.js | aria-attr-value-valid |  |
| aria-valid-attr | automatic | aria-* attributes must be real, defined ARIA attributes | src/checks/automatic/aria-valid-attr.js | aria-attr-name-valid |  |
| binary-control-name-present | automatic | Binary controls have an accessible name | src/checks/automatic/binary-control-name-present.js | checkbox-name-present, radio-name-present, switch-name-present |  |
| button-name-present | automatic | Buttons have an accessible name | src/checks/automatic/button-name-present.js | button-name-present |  |
| combobox-name-present | automatic | Comboboxes have an accessible name | src/checks/automatic/combobox-name-present.js | combobox-name-present |  |
| dialog-name-present | automatic | Dialogs have an accessible name | src/checks/automatic/dialog-name-present.js | dialog-name-present |  |
| duplicate-id-aria | automatic | IDs referenced by ARIA must be unique | src/checks/automatic/duplicate-id-aria.js | duplicate-id-aria |  |
| form-control-programmatic-label-present | automatic | Form controls must have a programmatic label | src/checks/automatic/form-control-programmatic-label-present.js | form-control-name-present |  |
| identical-iframes-same-purpose | automatic | Frames with the same name embed the same resource | src/checks/automatic/identical-iframes-same-purpose.js | identical-iframes-same-purpose |  |
| iframe-name-present | automatic | Frames have an accessible name | src/checks/automatic/iframe-name-present.js | iframe-name-present |  |
| iframe-title-unique | automatic | Frame title uniqueness (deprecated) | src/checks/automatic/iframe-title-unique.js | identical-iframes-same-purpose |  |
| input-image-alt-present | automatic | &lt;input type="image"&gt; must have an alt attribute | src/checks/automatic/input-image-alt-present.js | input-image-name-present |  |
| link-name-present | automatic | Links have an accessible name | src/checks/automatic/link-name-present.js | link-name-present |  |
| listbox-name-present | automatic | Listboxes have an accessible name | src/checks/automatic/listbox-name-present.js | listbox-name-present |  |
| menuitem-name-present | automatic | Menu items have an accessible name | src/checks/automatic/menuitem-name-present.js | menuitem-name-present |  |
| nested-interactive-controls-absent | automatic | Interactive controls must not be nested | src/checks/automatic/nested-interactive-controls-absent.js | nested-interactive-controls-absent |  |
| option-name-present | automatic | Options have an accessible name | src/checks/automatic/option-name-present.js | option-name-present |  |
| presentational-children-focusable-absent | automatic | Roles with presentational children must not contain focusable content | src/checks/automatic/presentational-children-focusable-absent.js | presentational-children-focusable-absent |  |
| searchbox-name-present | automatic | Searchboxes have an accessible name | src/checks/automatic/searchbox-name-present.js | searchbox-name-present |  |
| slider-name-present | automatic | Sliders have an accessible name | src/checks/automatic/slider-name-present.js | slider-name-present |  |
| spinbutton-name-present | automatic | Spinbuttons have an accessible name | src/checks/automatic/spinbutton-name-present.js | spinbutton-name-present |  |
| summary-name-present | automatic | Summary elements have an accessible name | src/checks/automatic/summary-name-present.js | summary-name-present |  |
| tab-name-present | automatic | Tabs have an accessible name | src/checks/automatic/tab-name-present.js | tab-name-present |  |
| textbox-name-present | automatic | Textboxes have an accessible name | src/checks/automatic/textbox-name-present.js | textbox-name-present |  |
| tooltip-name-present | automatic | Tooltips have an accessible name | src/checks/automatic/tooltip-name-present.js | tooltip-name-present |  |
| treeitem-name-present | automatic | Tree items have an accessible name | src/checks/automatic/treeitem-name-present.js | treeitem-name-present |  |
| aria-checked-state-mismatch | manual | Native checkbox/radio aria-checked should match its actual state | src/checks/manual/aria-checked-state-mismatch-manual.js | aria-checked-state-mismatch |  |
| aria-expanded-state-mismatch | manual | aria-expanded should match whether the controlled content is shown | src/checks/manual/aria-expanded-state-mismatch.js | aria-expanded-state-mismatch |  |

### 4.1.3

Facet coverage: **2/3** facets covered.
Automation mix: **full 0, partial 0, manual 3**.

| Facet | Automation | Covered by |
|---|---|---|
| live-region-reachable-evidence | manual | live-region-announcements |
| live-region-changes-evidence | manual | live-region-announcements |
| status-messages-announced | manual | — |

Uncovered facets: status-messages-announced

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| live-region-announcements | manual | Live regions should be able to announce status messages | src/checks/manual/live-region-announcements.js | live-region-reachable-evidence, live-region-changes-evidence |  |

### (unmapped)

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| accesskeys | automatic | accesskey values must be unique | src/checks/automatic/accesskeys.js |  |  |
| aria-allowed-role | automatic | Explicit role must be permitted for its host element | src/checks/automatic/aria-allowed-role.js |  |  |
| aria-text | automatic | role="text" elements should have no focusable descendants | src/checks/automatic/aria-text.js |  |  |
| empty-heading | automatic | Headings must not be empty | src/checks/automatic/empty-heading.js |  |  |
| empty-table-header | automatic | Table header cells must not be empty | src/checks/automatic/empty-table-header.js |  |  |
| heading-order | automatic | Heading levels must not skip a level | src/checks/automatic/heading-order.js |  |  |
| label-for-valid | automatic | A label’s for attribute should name a control it can label | src/checks/automatic/label-for-valid.js |  |  |
| landmark-banner-is-top-level | automatic | Banner landmark must be top-level | src/checks/automatic/landmark-banner-is-top-level.js |  |  |
| landmark-contentinfo-is-top-level | automatic | Contentinfo landmark must be top-level | src/checks/automatic/landmark-contentinfo-is-top-level.js |  |  |
| landmark-main-is-top-level | automatic | Main landmark must be top-level | src/checks/automatic/landmark-main-is-top-level.js |  |  |
| landmark-no-duplicate-banner | automatic | Page must not have more than one banner landmark | src/checks/automatic/landmark-no-duplicate-banner.js |  |  |
| landmark-no-duplicate-contentinfo | automatic | Page must not have more than one contentinfo landmark | src/checks/automatic/landmark-no-duplicate-contentinfo.js |  |  |
| landmark-no-duplicate-main | automatic | Page must not have more than one main landmark | src/checks/automatic/landmark-no-duplicate-main.js |  |  |
| landmark-one-main | automatic | Page should have a main landmark | src/checks/automatic/landmark-one-main.js |  |  |
| landmark-role-name-present | automatic | Region and form roles must have an accessible name | src/checks/automatic/landmark-role-name-present.js |  |  |
| meta-viewport-large | automatic | Viewport meta tag should allow zooming up to 500% | src/checks/automatic/meta-viewport-large.js |  |  |
| page-has-heading-one | automatic | Page should have a level-one heading | src/checks/automatic/page-has-heading-one.js |  |  |
| region | automatic | Page content should be inside a landmark region | src/checks/automatic/region.js |  |  |
| scope-attr-valid | automatic | scope attribute must have a valid value | src/checks/automatic/scope-attr-valid.js |  |  |
| table-duplicate-name | automatic | Table caption must not duplicate its summary attribute | src/checks/automatic/table-duplicate-name.js |  |  |
| control-name-title-only | manual | A button or link should not take its name only from its title | src/checks/manual/control-name-title-only.js |  |  |
| focus-order-semantics | manual | Elements added to the tab order should have interactive semantics | src/checks/manual/focus-order-semantics-manual.js |  |  |
| image-redundant-alt | manual | Image alt text must not duplicate adjacent visible text | src/checks/manual/image-redundant-alt-manual.js |  |  |
| label-title-only | manual | Title-only form labels (deprecated) | src/checks/manual/label-title-only-manual.js |  |  |
| landmark-complementary-is-top-level | manual | Complementary landmark must be top-level | src/checks/manual/landmark-complementary-is-top-level-manual.js |  |  |
| landmark-unique | manual | Landmarks with the same role must have unique names | src/checks/manual/landmark-unique-manual.js |  |  |
| page-zones-landmark | manual | The page's header, navigation, search and footer are landmarks | src/checks/manual/page-zones-landmark-manual.js |  |  |
| presentation-role-conflict | manual | Presentational role must not conflict with a global ARIA attribute or focusability | src/checks/manual/presentation-role-conflict-manual.js |  |  |
| skip-link | manual | Skip link must have a resolvable, usable target | src/checks/manual/skip-link-manual.js |  |  |
| tabindex | manual | tabindex should not be greater than 0 | src/checks/manual/tabindex-manual.js |  |  |

## SC Coverage (B): Enforced + manual/informative (normativeMappings + informativeReferences)

### 1.1.1

Facet coverage: **13/20** facets covered.
Automation mix: **full 6, partial 11, manual 3**.

| Facet | Automation | Covered by |
|---|---|---|
| text-alternative-mechanism | partial | — |
| functional-nontext-name | partial | — |
| decorative-null | manual | — |
| text-alt-quality-review | manual | — |
| text-alternative-quality | partial | area-alt-quality, canvas-text-alternative-quality, embed-text-alternative-quality, img-alt-decorative, img-alt-quality, input-image-alt-decorative, input-image-alt-quality, object-text-alternative-quality, svg-text-alternative-quality |
| img-alt-attr-present | full | img-alt-present |
| role-img-text-alternative-present | full | role-img-text-alternative-present |
| input-image-alt-attr-present | full | input-image-alt-present |
| area-alt-attr-present | full | area-alt-present |
| canvas-text-alternative-present | partial | canvas-text-alternative-present |
| embed-text-alternative-present | partial | embed-text-alternative-present |
| svg-text-alt-present | partial | — |
| svg-text-alternative-present | partial | svg-text-alternative-present |
| svg-image-text-alt-present | partial | svg-image-text-alternative-present |
| object-text-alternative-present | partial | object-text-alternative-present |
| video-poster-text-alt-present | partial | video-poster-text-alternative-present |
| alt-suspicious-patterns | partial | — |
| meter-name-present | full | meter-name-present |
| progressbar-name-present | full | progressbar-name-present |
| captcha-alternative | manual | — |

Uncovered facets: text-alternative-mechanism, functional-nontext-name, decorative-null, text-alt-quality-review, svg-text-alt-present, alt-suspicious-patterns, captcha-alternative

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| area-alt-present | automatic | &lt;area&gt; must have an accessible name | src/checks/automatic/area-alt-present.js | area-alt-attr-present |  |
| canvas-text-alternative-present | automatic | &lt;canvas&gt; must provide a text alternative | src/checks/automatic/canvas-text-alternative-present.js | canvas-text-alternative-present |  |
| embed-text-alternative-present | automatic | &lt;embed&gt; must provide a text alternative | src/checks/automatic/embed-text-alternative-present.js | embed-text-alternative-present |  |
| img-alt-present | automatic | &lt;img&gt; must have an alt attribute | src/checks/automatic/img-alt-present.js | img-alt-attr-present |  |
| input-image-alt-present | automatic | &lt;input type="image"&gt; must have an alt attribute | src/checks/automatic/input-image-alt-present.js | input-image-alt-attr-present |  |
| meter-name-present | automatic | Meters have an accessible name | src/checks/automatic/meter-name-present.js | meter-name-present |  |
| object-text-alternative-present | automatic | &lt;object&gt; must provide a text alternative | src/checks/automatic/object-text-alternative-present.js | object-text-alternative-present |  |
| progressbar-name-present | automatic | Progress bars have an accessible name | src/checks/automatic/progressbar-name-present.js | progressbar-name-present |  |
| role-img-text-alternative-present | automatic | [role="img"/"graphics-symbol"/"graphics-document"] must have an accessible text alternative | src/checks/automatic/role-img-text-alternative-present.js | role-img-text-alternative-present |  |
| svg-image-text-alternative-present | automatic | SVG &lt;image&gt; must have a text alternative | src/checks/automatic/svg-image-text-alternative-present.js | svg-image-text-alt-present |  |
| svg-text-alternative-present | automatic | &lt;svg&gt; must provide a text alternative | src/checks/automatic/svg-text-alternative-present.js | svg-text-alternative-present |  |
| video-poster-text-alternative-present | automatic | &lt;video&gt; poster must have a text alternative | src/checks/automatic/video-poster-text-alternative-present.js | video-poster-text-alt-present |  |
| area-alt-quality | manual | &lt;area&gt; text alternative must be appropriate (manual review) | src/checks/manual/area-alt-quality-manual.js | text-alternative-quality |  |
| canvas-text-alternative-quality | manual | &lt;canvas&gt; text alternative must be appropriate (manual review) | src/checks/manual/canvas-text-alternative-quality-manual.js | text-alternative-quality |  |
| embed-text-alternative-quality | manual | &lt;embed&gt; text alternative must be appropriate (manual review) | src/checks/manual/embed-text-alternative-quality-manual.js | text-alternative-quality |  |
| img-alt-decorative | manual | Excluded &lt;img&gt;/&lt;canvas&gt;/&lt;svg&gt; must be decorative (manual review) | src/checks/manual/img-alt-decorative-manual.js | text-alternative-quality |  |
| img-alt-quality | manual | &lt;img&gt; alt text must be appropriate (manual review) | src/checks/manual/img-alt-quality-manual.js | text-alternative-quality |  |
| input-image-alt-decorative | manual | &lt;input type="image"&gt; with alt="" must be appropriate (manual review) | src/checks/manual/input-image-alt-decorative-manual.js | text-alternative-quality |  |
| input-image-alt-quality | manual | &lt;input type="image"&gt; text alternative must be appropriate (manual review) | src/checks/manual/input-image-alt-quality-manual.js | text-alternative-quality |  |
| object-text-alternative-quality | manual | &lt;object&gt; text alternative must be appropriate (manual review) | src/checks/manual/object-text-alternative-quality-manual.js | text-alternative-quality |  |
| svg-text-alternative-quality | manual | &lt;svg&gt; text alternative must be appropriate (manual review) | src/checks/manual/svg-text-alternative-quality-manual.js | text-alternative-quality |  |

### 1.2.1

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| transcript-evidence | partial | media-alternative-transcript-evidence |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| media-alternative-transcript-evidence | manual | Time-based media: transcript or text alternative evidence | src/checks/manual/media-alternative-transcript-evidence-manual.js | transcript-evidence |  |

### 1.2.2

Facet coverage: **1/2** facets covered.
Automation mix: **full 0, partial 0, manual 2**.

| Facet | Automation | Covered by |
|---|---|---|
| video-captions-track-evidence | manual | video-caption |
| captions-complete | manual | — |

Uncovered facets: captions-complete

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| video-caption | manual | Prerecorded video should provide complete captions | src/checks/manual/video-caption-manual.js | video-captions-track-evidence |  |

### 1.3.1

Facet coverage: **17/24** facets covered.
Automation mix: **full 13, partial 6, manual 5**.

| Facet | Automation | Covered by |
|---|---|---|
| form-control-programmatic-label-present | full | form-control-programmatic-label-present |
| form-control-label-quality-review | manual | — |
| table-headers-attr-valid | full | table-headers-attr-valid |
| table-th-has-data-cells | partial | table-th-has-data-cells |
| aria-hidden-body-absent | full | aria-hidden-body |
| list-children-valid | full | list-children-valid |
| listitem-parent-valid | full | listitem-parent-valid |
| definition-list-children-valid | full | definition-list-children-valid |
| dlitem-parent-valid | full | dlitem-parent-valid |
| aria-role-required-owned-children | full | aria-required-children |
| aria-role-owned-children-allowed | full | aria-prohibited-children |
| aria-role-required-context-parent | full | aria-required-parent |
| p-as-heading-evidence | manual | p-as-heading |
| table-fake-caption-evidence | manual | table-fake-caption |
| form-group-name-evidence | manual | form-group-name-present |
| td-has-header | full | td-has-header |
| aria-role-valid | full | aria-roles-valid |
| aria-owns-valid | full | aria-owns-valid |
| headings-marked-up | partial | — |
| lists-marked-up | partial | — |
| tables-marked-up | partial | — |
| form-labels-associated | partial | — |
| aria-structure-valid | partial | — |
| visual-cues-conveyed | manual | — |

Uncovered facets: form-control-label-quality-review, headings-marked-up, lists-marked-up, tables-marked-up, form-labels-associated, aria-structure-valid, visual-cues-conveyed

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| aria-hidden-body | automatic | The document &lt;body&gt; must not be aria-hidden | src/checks/automatic/aria-hidden-body.js | aria-hidden-body-absent |  |
| aria-owns-valid | automatic | aria-owns must give each element one owner, and never an ancestor of the owner | src/checks/automatic/aria-owns-valid.js | aria-owns-valid |  |
| aria-prohibited-children | automatic | Container roles must not own a child with a disallowed role | src/checks/automatic/aria-prohibited-children.js | aria-role-owned-children-allowed |  |
| aria-required-children | automatic | Container roles must own at least one required child role | src/checks/automatic/aria-required-children.js | aria-role-required-owned-children |  |
| aria-required-parent | automatic | Roles requiring a specific context role must be in that context | src/checks/automatic/aria-required-parent.js | aria-role-required-context-parent |  |
| aria-roles-valid | automatic | role attribute must be a valid, non-abstract ARIA role | src/checks/automatic/aria-roles-valid.js | aria-role-valid |  |
| definition-list-children-valid | automatic | Description lists must be structured correctly | src/checks/automatic/definition-list-children-valid.js | definition-list-children-valid |  |
| dlitem-parent-valid | automatic | Description-list items must be inside a description list | src/checks/automatic/dlitem-parent-valid.js | dlitem-parent-valid |  |
| form-control-programmatic-label-present | automatic | Form controls must have a programmatic label | src/checks/automatic/form-control-programmatic-label-present.js | form-control-programmatic-label-present |  |
| list-children-valid | automatic | Lists must only directly contain list items | src/checks/automatic/list-children-valid.js | list-children-valid |  |
| listitem-parent-valid | automatic | List items must be inside a list container | src/checks/automatic/listitem-parent-valid.js | listitem-parent-valid |  |
| table-headers-attr-valid | automatic | Table cell "headers" attribute must reference valid header cells | src/checks/automatic/table-headers-attr-valid.js | table-headers-attr-valid |  |
| table-th-has-data-cells | automatic | &lt;th&gt; elements must describe at least one data cell | src/checks/automatic/table-th-has-data-cells.js | table-th-has-data-cells |  |
| td-has-header | automatic | Data cells in tables must have an associated header | src/checks/automatic/td-has-header.js | td-has-header |  |
| form-group-name-present | manual | Radio buttons and checkboxes that share a name should be in a named group | src/checks/manual/form-group-name-present-manual.js | form-group-name-evidence |  |
| p-as-heading | manual | Text styled to look like a heading should probably be a real heading | src/checks/manual/p-as-heading-manual.js | p-as-heading-evidence |  |
| table-fake-caption | manual | A table's first row should not stand in for a real &lt;caption&gt; | src/checks/manual/table-fake-caption-manual.js | table-fake-caption-evidence |  |

### 1.3.4

Facet coverage: **1/2** facets covered.
Automation mix: **full 1, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| css-orientation-lock | full | css-orientation-lock |
| orientation-not-locked | partial | — |

Uncovered facets: orientation-not-locked

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| css-orientation-lock | automatic | CSS must not lock the page to a single orientation | src/checks/automatic/css-orientation-lock.js | css-orientation-lock |  |

### 1.3.5

Facet coverage: **1/2** facets covered.
Automation mix: **full 1, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| autocomplete-valid | full | autocomplete-valid |
| input-purpose-identified | partial | — |

Uncovered facets: input-purpose-identified

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| autocomplete-valid | automatic | autocomplete attribute must be a valid autofill value | src/checks/automatic/autocomplete-valid.js | autocomplete-valid |  |

### 1.4.1

Facet coverage: **1/2** facets covered.
Automation mix: **full 0, partial 2, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| link-in-text-block | partial | link-in-text-block |
| color-not-only-means | partial | — |

Uncovered facets: color-not-only-means

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| link-in-text-block | automatic | Links in text blocks must be distinguishable from surrounding text without relying on color alone | src/checks/automatic/link-in-text-block.js | link-in-text-block |  |

### 1.4.2

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 0, manual 1**.

| Facet | Automation | Covered by |
|---|---|---|
| no-autoplay-audio-evidence | manual | no-autoplay-audio |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| no-autoplay-audio | manual | Autoplaying audio should provide a pause/stop or volume-control mechanism | src/checks/manual/no-autoplay-audio-manual.js | no-autoplay-audio-evidence |  |

### 1.4.3

Facet coverage: **2/2** facets covered.
Automation mix: **full 0, partial 2, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| contrast-computability-143 | partial | contrast-computable |
| contrast-minimum-text | partial | contrast-minimum |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| contrast-computable | automatic | Color contrast is computable for rendered text | src/checks/automatic/contrast-computable.js | contrast-computability-143 |  |
| contrast-minimum | automatic | Text meets minimum color contrast (AA) | src/checks/automatic/contrast-minimum.js | contrast-minimum-text |  |

### 1.4.4

Facet coverage: **2/3** facets covered.
Automation mix: **full 1, partial 1, manual 1**.

| Facet | Automation | Covered by |
|---|---|---|
| meta-viewport-zoom-enabled | full | meta-viewport-zoom-enabled |
| text-not-clipped-640 | manual | resize-text-content-loss |
| text-resizes-200 | partial | — |

Uncovered facets: text-resizes-200

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| meta-viewport-zoom-enabled | automatic | Viewport meta tag must not disable zoom | src/checks/automatic/meta-viewport-zoom-enabled.js | meta-viewport-zoom-enabled |  |
| resize-text-content-loss | manual | Text is not cut off at 640 CSS pixels wide (200% zoom) | src/checks/manual/resize-text-content-loss-manual.js | text-not-clipped-640 |  |

### 1.4.5

Facet coverage: **1/2** facets covered.
Automation mix: **full 0, partial 0, manual 2**.

| Facet | Automation | Covered by |
|---|---|---|
| image-of-text-evidence | manual | image-of-text |
| text-not-as-image | manual | — |

Uncovered facets: text-not-as-image

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| image-of-text | manual | Text should be real text, not an image of text | src/checks/manual/image-of-text-manual.js | image-of-text-evidence |  |

### 1.4.6

Facet coverage: **2/2** facets covered.
Automation mix: **full 0, partial 2, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| contrast-computability-146 | partial | contrast-computable |
| contrast-enhanced-text | partial | contrast-enhanced |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| contrast-computable | automatic | Color contrast is computable for rendered text | src/checks/automatic/contrast-computable.js | contrast-computability-146 |  |
| contrast-enhanced | automatic | Text meets enhanced color contrast (AAA) | src/checks/automatic/contrast-enhanced.js | contrast-enhanced-text |  |

### 1.4.10

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| reflow-320 | partial | reflow-horizontal-scroll |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| reflow-horizontal-scroll | manual | Content reflows at 320 CSS pixels wide without scrolling sideways | src/checks/manual/reflow-horizontal-scroll-manual.js | reflow-320 |  |

### 1.4.11

Facet coverage: **3/5** facets covered.
Automation mix: **full 0, partial 0, manual 5**.

| Facet | Automation | Covered by |
|---|---|---|
| focus-indicator-not-suppressed | manual | css-focus-indicator-suppressed |
| ui-component-contrast | manual | — |
| graphics-contrast | manual | — |
| link-line-contrast-evidence | manual | link-line-contrast |
| symbol-graphic-contrast-evidence | manual | symbol-graphic-contrast |

Uncovered facets: ui-component-contrast, graphics-contrast

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| css-focus-indicator-suppressed | manual | Focus indicator must not be removed without a replacement | src/checks/manual/css-focus-indicator-suppressed-manual.js | focus-indicator-not-suppressed |  |
| link-line-contrast | manual | The line that sets a link apart should have a contrast of at least 3:1 | src/checks/manual/link-line-contrast-manual.js | link-line-contrast-evidence |  |
| symbol-graphic-contrast | manual | Symbols used as a graphic should have a contrast of at least 3:1 | src/checks/manual/symbol-graphic-contrast-manual.js | symbol-graphic-contrast-evidence |  |

### 1.4.12

Facet coverage: **2/4** facets covered.
Automation mix: **full 0, partial 2, manual 2**.

| Facet | Automation | Covered by |
|---|---|---|
| avoid-inline-spacing | partial | avoid-inline-spacing |
| text-spacing-content-loss | partial | text-spacing-content-loss |
| text-spacing-functionality-kept | manual | — |
| text-spacing-other-states | manual | — |

Uncovered facets: text-spacing-functionality-kept, text-spacing-other-states

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| avoid-inline-spacing | automatic | Inline style must not keep users from increasing text spacing | src/checks/automatic/avoid-inline-spacing.js | avoid-inline-spacing |  |
| text-spacing-content-loss | automatic | Text stays readable when the user increases text spacing | src/checks/automatic/text-spacing-content-loss.js | text-spacing-content-loss |  |

### 2.1.1

Facet coverage: **7/8** facets covered.
Automation mix: **full 1, partial 2, manual 5**.
Rules missing facet mapping for this SC: manual-review

| Facet | Automation | Covered by |
|---|---|---|
| iframe-tabindex-negative-content-not-focusable | partial | iframe-focusable-content |
| server-side-image-map-absent | full | server-side-image-map-absent |
| scrollable-region-focusable-evidence | manual | scrollable-region-focusable |
| mouse-only-event-handlers-evidence | manual | mouse-only-event-handlers |
| click-handler-keyboard-operable | partial | click-handler-keyboard-operable |
| widget-keyboard-focusable-evidence | manual | widget-keyboard-focusable |
| focus-not-removed-by-script-evidence | manual | focus-not-removed-by-script |
| keyboard-operable-all-functionality | manual | — |

Uncovered facets: keyboard-operable-all-functionality

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| click-handler-keyboard-operable | automatic | Click handlers on elements that are not native controls must work by keyboard | src/checks/automatic/click-handler-keyboard-operable.js | click-handler-keyboard-operable |  |
| focus-not-removed-by-script | automatic | A script must not remove focus from an element as it receives it | src/checks/automatic/focus-not-removed-by-script.js | focus-not-removed-by-script-evidence |  |
| iframe-focusable-content | automatic | Frames with tabindex="-1" must not contain focusable content | src/checks/automatic/iframe-focusable-content.js | iframe-tabindex-negative-content-not-focusable |  |
| server-side-image-map-absent | automatic | Server-side image maps must have a keyboard-operable alternative | src/checks/automatic/server-side-image-map-absent.js | server-side-image-map-absent |  |
| mouse-only-event-handlers | manual | Pointer-only event handlers should have a keyboard-reachable equivalent | src/checks/manual/mouse-only-event-handlers-manual.js | mouse-only-event-handlers-evidence |  |
| scrollable-region-focusable | manual | Scrollable regions with no focusable content should be keyboard-focusable | src/checks/manual/scrollable-region-focusable-manual.js | scrollable-region-focusable-evidence |  |
| widget-keyboard-focusable | manual | Widgets should be reachable with the keyboard | src/checks/manual/widget-keyboard-focusable.js | widget-keyboard-focusable-evidence |  |
| manual-review | manual | Manual review: keyboard navigation and focus order | src/checks/manual-review.js |  |  |

### 2.1.3

Facet coverage: **7/8** facets covered.
Automation mix: **full 1, partial 2, manual 5**.

| Facet | Automation | Covered by |
|---|---|---|
| scrollable-region-focusable-evidence | manual | scrollable-region-focusable |
| mouse-only-event-handlers-evidence | manual | mouse-only-event-handlers |
| click-handler-keyboard-operable | partial | click-handler-keyboard-operable |
| iframe-tabindex-negative-content-not-focusable | partial | iframe-focusable-content |
| server-side-image-map-absent | full | server-side-image-map-absent |
| widget-keyboard-focusable-evidence | manual | widget-keyboard-focusable |
| focus-not-removed-by-script-evidence | manual | focus-not-removed-by-script |
| keyboard-no-exception | manual | — |

Uncovered facets: keyboard-no-exception

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| click-handler-keyboard-operable | automatic | Click handlers on elements that are not native controls must work by keyboard | src/checks/automatic/click-handler-keyboard-operable.js | click-handler-keyboard-operable |  |
| focus-not-removed-by-script | automatic | A script must not remove focus from an element as it receives it | src/checks/automatic/focus-not-removed-by-script.js | focus-not-removed-by-script-evidence |  |
| iframe-focusable-content | automatic | Frames with tabindex="-1" must not contain focusable content | src/checks/automatic/iframe-focusable-content.js | iframe-tabindex-negative-content-not-focusable |  |
| server-side-image-map-absent | automatic | Server-side image maps must have a keyboard-operable alternative | src/checks/automatic/server-side-image-map-absent.js | server-side-image-map-absent |  |
| mouse-only-event-handlers | manual | Pointer-only event handlers should have a keyboard-reachable equivalent | src/checks/manual/mouse-only-event-handlers-manual.js | mouse-only-event-handlers-evidence |  |
| scrollable-region-focusable | manual | Scrollable regions with no focusable content should be keyboard-focusable | src/checks/manual/scrollable-region-focusable-manual.js | scrollable-region-focusable-evidence |  |
| widget-keyboard-focusable | manual | Widgets should be reachable with the keyboard | src/checks/manual/widget-keyboard-focusable.js | widget-keyboard-focusable-evidence |  |

### 2.2.1

Facet coverage: **1/2** facets covered.
Automation mix: **full 1, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| meta-refresh-timing-absent | full | meta-refresh-timing-absent |
| time-limits-adjustable | partial | — |

Uncovered facets: time-limits-adjustable

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| meta-refresh-timing-absent | automatic | Page must not use a timed meta refresh | src/checks/automatic/meta-refresh-timing-absent.js | meta-refresh-timing-absent |  |

### 2.2.2

Facet coverage: **2/3** facets covered.
Automation mix: **full 1, partial 0, manual 2**.

| Facet | Automation | Covered by |
|---|---|---|
| deprecated-non-stoppable-elements-absent | full | deprecated-elements-not-used |
| auto-moving-content-pausable | manual | moving-content-pausable |
| auto-updating-content-controllable | manual | — |

Uncovered facets: auto-updating-content-controllable

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| deprecated-elements-not-used | automatic | Scrolling &lt;marquee&gt; content must be possible to pause, stop, or hide | src/checks/automatic/deprecated-elements-not-used.js | deprecated-non-stoppable-elements-absent |  |
| moving-content-pausable | manual | Content that moves by itself should be possible to pause, stop or hide | src/checks/manual/moving-content-pausable-manual.js | auto-moving-content-pausable |  |

### 2.2.4

Facet coverage: **2/3** facets covered.
Automation mix: **full 2, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| meta-refresh-no-exceptions | full | meta-refresh-no-exceptions |
| meta-refresh-timing-absent | full | meta-refresh-timing-absent |
| interruptions-postponable | partial | — |

Uncovered facets: interruptions-postponable

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| meta-refresh-no-exceptions | automatic | Page must not use a timed meta refresh (AAA) | src/checks/automatic/meta-refresh-no-exceptions.js | meta-refresh-no-exceptions |  |
| meta-refresh-timing-absent | automatic | Page must not use a timed meta refresh | src/checks/automatic/meta-refresh-timing-absent.js | meta-refresh-timing-absent |  |

### 2.4.1

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| bypass-blocks-present | partial | bypass-blocks-present |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| bypass-blocks-present | manual | Page must provide a way to bypass repeated blocks | src/checks/manual/bypass-blocks-present-manual.js | bypass-blocks-present |  |

### 2.4.2

Facet coverage: **2/3** facets covered.
Automation mix: **full 1, partial 2, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| page-title-present | full | page-title-present |
| page-title-patterns | partial | page-title-patterns |
| page-title-descriptive | partial | — |

Uncovered facets: page-title-descriptive

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| page-title-present | automatic | Page has a non-empty title | src/checks/automatic/page-title-present.js | page-title-present |  |
| page-title-patterns | manual | Page title patterns that may be insufficiently descriptive | src/checks/manual/page-title-patterns-manual.js | page-title-patterns |  |

### 2.4.3

Facet coverage: **0/3** facets covered.
Automation mix: **full 0, partial 0, manual 3**.
Rules missing facet mapping for this SC: manual-review

| Facet | Automation | Covered by |
|---|---|---|
| focus-order-preserves-meaning | manual | — |
| focus-order-opened-content | manual | — |
| focus-order-no-hidden-stops | manual | — |

Uncovered facets: focus-order-preserves-meaning, focus-order-opened-content, focus-order-no-hidden-stops

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| manual-review | manual | Manual review: keyboard navigation and focus order | src/checks/manual-review.js |  |  |

### 2.4.4

Facet coverage: **2/3** facets covered.
Automation mix: **full 1, partial 1, manual 1**.

| Facet | Automation | Covered by |
|---|---|---|
| link-name-present | full | link-name-present |
| link-text-descriptive-evidence | manual | link-name-quality |
| link-purpose-clear | partial | — |

Uncovered facets: link-purpose-clear

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| link-name-present | automatic | Links have an accessible name | src/checks/automatic/link-name-present.js | link-name-present |  |
| link-name-quality | manual | Link text should be descriptive, not generic | src/checks/manual/link-name-quality-manual.js | link-text-descriptive-evidence |  |

### 2.4.6

Facet coverage: **2/2** facets covered.
Automation mix: **full 0, partial 0, manual 2**.

| Facet | Automation | Covered by |
|---|---|---|
| heading-text-descriptive-evidence | manual | heading-quality |
| form-control-label-descriptive-evidence | manual | form-control-label-quality |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| form-control-label-quality | manual | Form field labels should be descriptive and distinguishable | src/checks/manual/form-control-label-quality-manual.js | form-control-label-descriptive-evidence |  |
| heading-quality | manual | Heading text should be descriptive, not a placeholder | src/checks/manual/heading-quality-manual.js | heading-text-descriptive-evidence |  |

### 2.4.7

Facet coverage: **3/4** facets covered.
Automation mix: **full 1, partial 1, manual 2**.
Rules missing facet mapping for this SC: manual-review

| Facet | Automation | Covered by |
|---|---|---|
| css-hidden-focusable | full | css-hidden-focus |
| focus-indicator-not-suppressed | manual | css-focus-indicator-suppressed |
| focus-not-removed-by-script-evidence | manual | focus-not-removed-by-script |
| focus-indicator-visible | partial | — |

Uncovered facets: focus-indicator-visible

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| focus-not-removed-by-script | automatic | A script must not remove focus from an element as it receives it | src/checks/automatic/focus-not-removed-by-script.js | focus-not-removed-by-script-evidence |  |
| css-focus-indicator-suppressed | manual | Focus indicator must not be removed without a replacement | src/checks/manual/css-focus-indicator-suppressed-manual.js | focus-indicator-not-suppressed |  |
| css-hidden-focus | manual | Focusable elements must not be visually hidden | src/checks/manual/css-hidden-focus-manual.js | css-hidden-focusable |  |
| manual-review | manual | Manual review: keyboard navigation and focus order | src/checks/manual-review.js |  |  |

### 2.4.9

Facet coverage: **3/3** facets covered.
Automation mix: **full 1, partial 1, manual 1**.
Unknown facet ids referenced by rules: link-text-descriptive-evidence

| Facet | Automation | Covered by |
|---|---|---|
| identical-links-same-purpose-evidence | manual | identical-links-same-purpose |
| link-name-present | full | link-name-present |
| link-text-alone-clear | partial | link-name-quality-link-only |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| link-name-present | automatic | Links have an accessible name | src/checks/automatic/link-name-present.js | link-name-present |  |
| identical-links-same-purpose | manual | Links with the same accessible name should lead to the same destination | src/checks/manual/identical-links-same-purpose-manual.js | identical-links-same-purpose-evidence |  |
| link-name-quality-link-only | manual | A link's text should say where it leads on its own | src/checks/manual/link-name-quality-link-only-manual.js | link-text-alone-clear |  |
| link-name-quality | manual | Link text should be descriptive, not generic | src/checks/manual/link-name-quality-manual.js | link-text-descriptive-evidence |  |

### 2.4.11

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| focus-not-obscured | partial | focus-not-obscured-minimum |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| focus-not-obscured-minimum | manual | A focused element must not be entirely hidden | src/checks/manual/focus-not-obscured-minimum-manual.js | focus-not-obscured |  |

### 2.4.12

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| focus-fully-visible | partial | focus-not-obscured-enhanced |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| focus-not-obscured-enhanced | manual | No part of a focused element should be hidden | src/checks/manual/focus-not-obscured-enhanced-manual.js | focus-fully-visible |  |

### 2.4.13

Facet coverage: **2/3** facets covered.
Automation mix: **full 0, partial 0, manual 3**.

| Facet | Automation | Covered by |
|---|---|---|
| focus-indicator-not-suppressed | manual | css-focus-indicator-suppressed |
| focus-not-removed-by-script-evidence | manual | focus-not-removed-by-script |
| focus-appearance | manual | — |

Uncovered facets: focus-appearance

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| focus-not-removed-by-script | automatic | A script must not remove focus from an element as it receives it | src/checks/automatic/focus-not-removed-by-script.js | focus-not-removed-by-script-evidence |  |
| css-focus-indicator-suppressed | manual | Focus indicator must not be removed without a replacement | src/checks/manual/css-focus-indicator-suppressed-manual.js | focus-indicator-not-suppressed |  |

### 2.5.3

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| label-in-name | partial | label-in-name |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| label-in-name | automatic | Label in Name: accessible name contains visible text | src/checks/automatic/label-in-name.js | label-in-name |  |

### 2.5.5

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| target-size-enhanced | partial | target-size-enhanced |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| target-size-enhanced | automatic | Pointer targets must be at least 44x44px large | src/checks/automatic/target-size-enhanced.js | target-size-enhanced |  |

### 2.5.8

Facet coverage: **1/1** facets covered.
Automation mix: **full 0, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| target-size-minimum-pointer | partial | target-size-minimum |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| target-size-minimum | automatic | Pointer targets must be at least 24x24px large, or leave sufficient distance to other targets | src/checks/automatic/target-size-minimum.js | target-size-minimum-pointer |  |

### 3.1.1

Facet coverage: **2/3** facets covered.
Automation mix: **full 2, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| html-lang-attr-present | full | html-lang-attr-present |
| html-xml-lang-mismatch | full | html-xml-lang-mismatch |
| page-language-correct | partial | — |

Uncovered facets: page-language-correct

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| html-xml-lang-mismatch | automatic | lang and xml:lang must not disagree | src/checks/automatic/html-xml-lang-mismatch.js | html-xml-lang-mismatch |  |
| html-lang-attr-present | automatic | Page language is declared | src/checks/automatic/language-page-present.js | html-lang-attr-present |  |

### 3.1.2

Facet coverage: **1/2** facets covered.
Automation mix: **full 1, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| element-lang-valid | full | valid-lang |
| parts-language-marked | partial | — |

Uncovered facets: parts-language-marked

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| valid-lang | automatic | Element lang attribute must be syntactically valid | src/checks/automatic/valid-lang.js | element-lang-valid |  |

### 3.2.5

Facet coverage: **2/3** facets covered.
Automation mix: **full 2, partial 1, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| meta-refresh-no-exceptions | full | meta-refresh-no-exceptions |
| meta-refresh-timing-absent | full | meta-refresh-timing-absent |
| changes-on-request | partial | — |

Uncovered facets: changes-on-request

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| meta-refresh-no-exceptions | automatic | Page must not use a timed meta refresh (AAA) | src/checks/automatic/meta-refresh-no-exceptions.js | meta-refresh-no-exceptions |  |
| meta-refresh-timing-absent | automatic | Page must not use a timed meta refresh | src/checks/automatic/meta-refresh-timing-absent.js | meta-refresh-timing-absent |  |

### 3.3.1

Facet coverage: **1/2** facets covered.
Automation mix: **full 0, partial 2, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| invalid-field-error-message | partial | invalid-field-error-message |
| errors-identified | partial | — |

Uncovered facets: errors-identified

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| invalid-field-error-message | automatic | Fields marked invalid should have a shown error message | src/checks/automatic/invalid-field-error-message.js | invalid-field-error-message |  |

### 3.3.2

Facet coverage: **3/4** facets covered.
Automation mix: **full 2, partial 1, manual 1**.

| Facet | Automation | Covered by |
|---|---|---|
| form-control-labels-or-instructions-present | full | form-control-programmatic-label-present |
| form-control-single-label | full | form-control-single-label |
| form-control-visible-label-quality | manual | form-control-programmatic-label-quality |
| labels-instructions-provided | partial | — |

Uncovered facets: labels-instructions-provided

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| form-control-programmatic-label-present | automatic | Form controls must have a programmatic label | src/checks/automatic/form-control-programmatic-label-present.js | form-control-labels-or-instructions-present |  |
| form-control-single-label | automatic | Form controls should not have multiple labels | src/checks/automatic/form-control-single-label.js | form-control-single-label |  |
| form-control-programmatic-label-quality | manual | Form controls should have a label shown on screen | src/checks/manual/form-control-programmatic-label-quality-manual.js | form-control-visible-label-quality |  |

### 3.3.8

Facet coverage: **1/2** facets covered.
Automation mix: **full 0, partial 0, manual 2**.

| Facet | Automation | Covered by |
|---|---|---|
| authentication-paste-not-blocked | manual | password-paste-enabled |
| authentication-no-cognitive-test | manual | — |

Uncovered facets: authentication-no-cognitive-test

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| password-paste-enabled | manual | Authentication fields must not block pasting | src/checks/manual/password-paste-enabled-manual.js | authentication-paste-not-blocked |  |

### 4.1.1

Facet coverage: **1/1** facets covered.
Automation mix: **full 1, partial 0, manual 0**.

| Facet | Automation | Covered by |
|---|---|---|
| id-unique-page-wide | full | duplicate-id |

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| duplicate-id | automatic | IDs must be unique | src/checks/automatic/duplicate-id.js | id-unique-page-wide |  |

### 4.1.2

Facet coverage: **39/43** facets covered.
Automation mix: **full 36, partial 5, manual 2**.

| Facet | Automation | Covered by |
|---|---|---|
| form-control-name-present | full | form-control-programmatic-label-present |
| aria-hidden-focusable | full | aria-hidden-focus |
| link-name-present | full | link-name-present |
| button-name-present | full | button-name-present |
| input-image-name-present | full | input-image-alt-present |
| checkbox-name-present | full | binary-control-name-present |
| radio-name-present | full | binary-control-name-present |
| switch-name-present | full | binary-control-name-present |
| combobox-name-present | full | combobox-name-present |
| dialog-name-present | full | dialog-name-present |
| menuitem-name-present | full | menuitem-name-present |
| tab-name-present | full | tab-name-present |
| slider-name-present | full | slider-name-present |
| textbox-name-present | full | textbox-name-present |
| searchbox-name-present | full | searchbox-name-present |
| spinbutton-name-present | full | spinbutton-name-present |
| listbox-name-present | full | listbox-name-present |
| option-name-present | full | option-name-present |
| treeitem-name-present | full | treeitem-name-present |
| aria-role-name-present | full | aria-role-name-present |
| aria-role-valid | full | aria-roles-valid |
| aria-role-not-deprecated | full | aria-deprecated-role |
| aria-attr-name-valid | full | aria-valid-attr |
| aria-attr-value-valid | full | aria-valid-attr-value |
| aria-attr-allowed-for-role | full | aria-allowed-attr |
| aria-attr-not-prohibited | full | aria-prohibited-attr |
| aria-attr-required-for-role | full | aria-required-attr |
| iframe-name-present | full | iframe-name-present |
| identical-iframes-same-purpose | partial | identical-iframes-same-purpose |
| aria-hidden-body-absent | full | aria-hidden-body |
| duplicate-id-aria | full | duplicate-id-aria |
| summary-name-present | full | summary-name-present |
| tooltip-name-present | full | tooltip-name-present |
| nested-interactive-controls-absent | full | nested-interactive-controls-absent |
| presentational-children-focusable-absent | full | presentational-children-focusable-absent |
| aria-braille-equivalent | full | aria-braille-equivalent |
| aria-conditional-attr | full | aria-conditional-attr |
| aria-checked-state-mismatch | manual | aria-checked-state-mismatch |
| aria-expanded-state-mismatch | manual | aria-expanded-state-mismatch |
| components-named | partial | — |
| roles-match-behavior | partial | — |
| states-values-exposed | partial | — |
| aria-used-validly | partial | — |

Uncovered facets: components-named, roles-match-behavior, states-values-exposed, aria-used-validly

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| aria-allowed-attr | automatic | aria-* attributes must be permitted for the element’s role | src/checks/automatic/aria-allowed-attr.js | aria-attr-allowed-for-role |  |
| aria-braille-equivalent | automatic | aria-braillelabel/aria-brailleroledescription must have a non-braille equivalent | src/checks/automatic/aria-braille-equivalent.js | aria-braille-equivalent |  |
| aria-conditional-attr | automatic | aria-errormessage requires aria-invalid to be set to a non-false value | src/checks/automatic/aria-conditional-attr.js | aria-conditional-attr |  |
| aria-deprecated-role | automatic | role attribute should not use a deprecated or author-discouraged ARIA role | src/checks/automatic/aria-deprecated-role.js | aria-role-not-deprecated |  |
| aria-hidden-body | automatic | The document &lt;body&gt; must not be aria-hidden | src/checks/automatic/aria-hidden-body.js | aria-hidden-body-absent |  |
| aria-hidden-focus | automatic | ARIA hidden elements must not be focusable | src/checks/automatic/aria-hidden-focus.js | aria-hidden-focusable |  |
| aria-prohibited-attr | automatic | ARIA naming attributes must not be used on roles that prohibit them | src/checks/automatic/aria-prohibited-attr.js | aria-attr-not-prohibited |  |
| aria-required-attr | automatic | Roles with a required ARIA state/property must carry it | src/checks/automatic/aria-required-attr.js | aria-attr-required-for-role |  |
| aria-role-name-present | automatic | ARIA roles that require an accessible name have one | src/checks/automatic/aria-role-name-present.js | aria-role-name-present |  |
| aria-roles-valid | automatic | role attribute must be a valid, non-abstract ARIA role | src/checks/automatic/aria-roles-valid.js | aria-role-valid |  |
| aria-valid-attr-value | automatic | aria-* attribute values must match their declared type | src/checks/automatic/aria-valid-attr-value.js | aria-attr-value-valid |  |
| aria-valid-attr | automatic | aria-* attributes must be real, defined ARIA attributes | src/checks/automatic/aria-valid-attr.js | aria-attr-name-valid |  |
| binary-control-name-present | automatic | Binary controls have an accessible name | src/checks/automatic/binary-control-name-present.js | checkbox-name-present, radio-name-present, switch-name-present |  |
| button-name-present | automatic | Buttons have an accessible name | src/checks/automatic/button-name-present.js | button-name-present |  |
| combobox-name-present | automatic | Comboboxes have an accessible name | src/checks/automatic/combobox-name-present.js | combobox-name-present |  |
| dialog-name-present | automatic | Dialogs have an accessible name | src/checks/automatic/dialog-name-present.js | dialog-name-present |  |
| duplicate-id-aria | automatic | IDs referenced by ARIA must be unique | src/checks/automatic/duplicate-id-aria.js | duplicate-id-aria |  |
| form-control-programmatic-label-present | automatic | Form controls must have a programmatic label | src/checks/automatic/form-control-programmatic-label-present.js | form-control-name-present |  |
| identical-iframes-same-purpose | automatic | Frames with the same name embed the same resource | src/checks/automatic/identical-iframes-same-purpose.js | identical-iframes-same-purpose |  |
| iframe-name-present | automatic | Frames have an accessible name | src/checks/automatic/iframe-name-present.js | iframe-name-present |  |
| iframe-title-unique | automatic | Frame title uniqueness (deprecated) | src/checks/automatic/iframe-title-unique.js | identical-iframes-same-purpose |  |
| input-image-alt-present | automatic | &lt;input type="image"&gt; must have an alt attribute | src/checks/automatic/input-image-alt-present.js | input-image-name-present |  |
| link-name-present | automatic | Links have an accessible name | src/checks/automatic/link-name-present.js | link-name-present |  |
| listbox-name-present | automatic | Listboxes have an accessible name | src/checks/automatic/listbox-name-present.js | listbox-name-present |  |
| menuitem-name-present | automatic | Menu items have an accessible name | src/checks/automatic/menuitem-name-present.js | menuitem-name-present |  |
| nested-interactive-controls-absent | automatic | Interactive controls must not be nested | src/checks/automatic/nested-interactive-controls-absent.js | nested-interactive-controls-absent |  |
| option-name-present | automatic | Options have an accessible name | src/checks/automatic/option-name-present.js | option-name-present |  |
| presentational-children-focusable-absent | automatic | Roles with presentational children must not contain focusable content | src/checks/automatic/presentational-children-focusable-absent.js | presentational-children-focusable-absent |  |
| searchbox-name-present | automatic | Searchboxes have an accessible name | src/checks/automatic/searchbox-name-present.js | searchbox-name-present |  |
| slider-name-present | automatic | Sliders have an accessible name | src/checks/automatic/slider-name-present.js | slider-name-present |  |
| spinbutton-name-present | automatic | Spinbuttons have an accessible name | src/checks/automatic/spinbutton-name-present.js | spinbutton-name-present |  |
| summary-name-present | automatic | Summary elements have an accessible name | src/checks/automatic/summary-name-present.js | summary-name-present |  |
| tab-name-present | automatic | Tabs have an accessible name | src/checks/automatic/tab-name-present.js | tab-name-present |  |
| textbox-name-present | automatic | Textboxes have an accessible name | src/checks/automatic/textbox-name-present.js | textbox-name-present |  |
| tooltip-name-present | automatic | Tooltips have an accessible name | src/checks/automatic/tooltip-name-present.js | tooltip-name-present |  |
| treeitem-name-present | automatic | Tree items have an accessible name | src/checks/automatic/treeitem-name-present.js | treeitem-name-present |  |
| aria-checked-state-mismatch | manual | Native checkbox/radio aria-checked should match its actual state | src/checks/manual/aria-checked-state-mismatch-manual.js | aria-checked-state-mismatch |  |
| aria-expanded-state-mismatch | manual | aria-expanded should match whether the controlled content is shown | src/checks/manual/aria-expanded-state-mismatch.js | aria-expanded-state-mismatch |  |

### 4.1.3

Facet coverage: **2/3** facets covered.
Automation mix: **full 0, partial 0, manual 3**.

| Facet | Automation | Covered by |
|---|---|---|
| live-region-reachable-evidence | manual | live-region-announcements |
| live-region-changes-evidence | manual | live-region-announcements |
| status-messages-announced | manual | — |

Uncovered facets: status-messages-announced

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| live-region-announcements | manual | Live regions should be able to announce status messages | src/checks/manual/live-region-announcements.js | live-region-reachable-evidence, live-region-changes-evidence |  |

### (unmapped)

| Rule ID | Type | Title | File | Facet | Notes |
|---|---|---|---|---|---|
| accesskeys | automatic | accesskey values must be unique | src/checks/automatic/accesskeys.js |  |  |
| aria-allowed-role | automatic | Explicit role must be permitted for its host element | src/checks/automatic/aria-allowed-role.js |  |  |
| aria-text | automatic | role="text" elements should have no focusable descendants | src/checks/automatic/aria-text.js |  |  |
| empty-heading | automatic | Headings must not be empty | src/checks/automatic/empty-heading.js |  |  |
| empty-table-header | automatic | Table header cells must not be empty | src/checks/automatic/empty-table-header.js |  |  |
| heading-order | automatic | Heading levels must not skip a level | src/checks/automatic/heading-order.js |  |  |
| label-for-valid | automatic | A label’s for attribute should name a control it can label | src/checks/automatic/label-for-valid.js |  |  |
| landmark-banner-is-top-level | automatic | Banner landmark must be top-level | src/checks/automatic/landmark-banner-is-top-level.js |  |  |
| landmark-contentinfo-is-top-level | automatic | Contentinfo landmark must be top-level | src/checks/automatic/landmark-contentinfo-is-top-level.js |  |  |
| landmark-main-is-top-level | automatic | Main landmark must be top-level | src/checks/automatic/landmark-main-is-top-level.js |  |  |
| landmark-no-duplicate-banner | automatic | Page must not have more than one banner landmark | src/checks/automatic/landmark-no-duplicate-banner.js |  |  |
| landmark-no-duplicate-contentinfo | automatic | Page must not have more than one contentinfo landmark | src/checks/automatic/landmark-no-duplicate-contentinfo.js |  |  |
| landmark-no-duplicate-main | automatic | Page must not have more than one main landmark | src/checks/automatic/landmark-no-duplicate-main.js |  |  |
| landmark-one-main | automatic | Page should have a main landmark | src/checks/automatic/landmark-one-main.js |  |  |
| landmark-role-name-present | automatic | Region and form roles must have an accessible name | src/checks/automatic/landmark-role-name-present.js |  |  |
| meta-viewport-large | automatic | Viewport meta tag should allow zooming up to 500% | src/checks/automatic/meta-viewport-large.js |  |  |
| page-has-heading-one | automatic | Page should have a level-one heading | src/checks/automatic/page-has-heading-one.js |  |  |
| region | automatic | Page content should be inside a landmark region | src/checks/automatic/region.js |  |  |
| scope-attr-valid | automatic | scope attribute must have a valid value | src/checks/automatic/scope-attr-valid.js |  |  |
| table-duplicate-name | automatic | Table caption must not duplicate its summary attribute | src/checks/automatic/table-duplicate-name.js |  |  |
| control-name-title-only | manual | A button or link should not take its name only from its title | src/checks/manual/control-name-title-only.js |  |  |
| focus-order-semantics | manual | Elements added to the tab order should have interactive semantics | src/checks/manual/focus-order-semantics-manual.js |  |  |
| image-redundant-alt | manual | Image alt text must not duplicate adjacent visible text | src/checks/manual/image-redundant-alt-manual.js |  |  |
| label-title-only | manual | Title-only form labels (deprecated) | src/checks/manual/label-title-only-manual.js |  |  |
| landmark-complementary-is-top-level | manual | Complementary landmark must be top-level | src/checks/manual/landmark-complementary-is-top-level-manual.js |  |  |
| landmark-unique | manual | Landmarks with the same role must have unique names | src/checks/manual/landmark-unique-manual.js |  |  |
| page-zones-landmark | manual | The page's header, navigation, search and footer are landmarks | src/checks/manual/page-zones-landmark-manual.js |  |  |
| presentation-role-conflict | manual | Presentational role must not conflict with a global ARIA attribute or focusability | src/checks/manual/presentation-role-conflict-manual.js |  |  |
| skip-link | manual | Skip link must have a resolvable, usable target | src/checks/manual/skip-link-manual.js |  |  |
| tabindex | manual | tabindex should not be greater than 0 | src/checks/manual/tabindex-manual.js |  |  |

