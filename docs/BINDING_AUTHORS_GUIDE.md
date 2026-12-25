# Binding authors' guide

Written for whoever builds the _next_ framework binding on top of `@surea11y/core` (Puppeteer, Cypress, Selenium, WebdriverIO, whatever comes after) — not for someone consuming a binding, and not for someone calling the engine directly. If that's you, see [`INTEGRATION.md`](./INTEGRATION.md) instead. For a tool of another kind (a CLI, an extension, a dashboard, a report generator), [`BUILDING_ON_CORE.md`](./BUILDING_ON_CORE.md) covers what every tool built on core should know; this guide adds what is particular to a binding.

The first real binding, `@surea11y/playwright` (a sibling project, not part of this repo), has already worked through most of the design questions a new binding hits. This doc exists so the next one doesn't have to re-derive them — it's a checklist and a map of "what the engine already gives you for free" vs. "what every binding has to build itself," backed by what that binding actually did, not theory.

## Core-engine vs. binding-layer: know which side you're on

Some features are **engine-level** — call the engine, get the behavior, no binding code required. Others are **binding-layer** — the engine doesn't own them, because they only make sense once you have a real automation driver (a `Page`/`Browser`/`ElementHandle`-shaped object) in front of you. Building a new binding without knowing which is which leads to either reimplementing something the engine already does, or missing something because "surely the engine handles that."

**Already engine-level, works the moment you call `runa11yCoreInPage`/`runDomRulesInPage` — no binding code needed:**

- All rule execution, WCAG SC mapping, composite rollups.
- `runOnly`/`engineOptions.rules`/`.tags`/`.tests` rule selection — including [WCAG-version filtering](./ENGINE_OPTIONS.md#filtering-by-wcag-version-21-vs-22) (`wcag21a`/`wcag22aa`-style tags): if your binding has any kind of `.withTags()`/`.options()` passthrough that forwards `runOnly`/`engineOptions` generically, WCAG-version filtering already works through it with zero extra code — just document the tag vocabulary for your users, the way `@surea11y/playwright`'s README does. The same passthrough carries [`runOnly.wcag`](./ENGINE_OPTIONS.md#selecting-by-wcag-target-runonlywcag) (`{ wcag: { version: '2.2', level: 'AA' } }`, the rules for a WCAG target) and [`runOnly.bestPractices`](./ENGINE_OPTIONS.md#adding-the-best-practices-runonlybestpractices) (`true` adds the rules that name no criterion); forward `runOnly` whole rather than rebuilding it from the fields you know.
- `structuralPath` on every `fail`/`cantTell` occurrence — if your binding passes occurrences through unreshaped (don't strip fields you don't recognize), this reaches your consumers automatically.
- `engineOptions.customRules` — runtime rule registration. Works through a generic `engineOptions` passthrough too, **but** see the caveat below: if your binding crosses a serialization boundary (see next section), your consumers must pass `runInPage`/`applicability` as `fn.toString()` source, not a live function. Worth a dedicated `.withCustomRules([...])` convenience method for ergonomics, but not required for the feature to work.
- Cross-frame scanning **if** your driver reaches every frame itself already (Puppeteer/Cypress/Selenium all can, via CDP or equivalent) — you don't need `runa11yCoreAcrossFrames`/`a11yCoreEnableFrameResponder` at all. Just call the engine once per frame your driver already gives you and merge the results yourself (see `@surea11y/playwright`'s `.frames(true)`, which does exactly this — no engine change was needed for it). The `postMessage`-based cross-frame functions exist specifically for the _no-automation-driver_ case (a plain injected script) and are the wrong tool for a driver-based binding. If your binding does hand on a result from `runa11yCoreAcrossFrames`, it is a tree, not a flat list: `{ topFrame, frames }`, where each frame entry has the frame's `url`, `selector` (a CSS selector for the `<iframe>`/`<frame>` in its parent's document) and `title` (its `title` attribute, or `null`), then either `topFrame` and its own `frames` or, for a frame that did not answer, `error`. `flattenCrossFrameResult(result)` from `@surea11y/core` lists every frame, the top one first, each with its `frame` position (`path`, `title`, `url`) and its `result` or `error`. The reporters read this shape as it is (see [`OUTPUT_SCHEMA.md`](./OUTPUT_SCHEMA.md#cross-frame-result-runa11ycoreacrossframes)).

**Binding-layer — your binding has to build these itself, the engine won't:**

- **How to check.** Each undecided finding of a core rule can say how a person answers it (`howToCheck`, see [`OUTPUT_SCHEMA.md`](./OUTPUT_SCHEMA.md#how-to-check)). The steps are kept out of the in-page engine, so a result from `runa11yCoreInPage` comes back without them. Pass it through `addHowToCheck(result)` from `@surea11y/core` in your Node process before handing it on: one call, and it returns a copy, leaving the result you got untouched. A cross-frame tree works as it is, and so does a frames result (`{ topFrame, frames }` with each frame a result of its own, or `{ url, error }` where it could not be scanned): every frame's result gains its steps, and an error entry is left as it is. A binding that scans with packs passes them too, `addHowToCheck(result, { packs })`, so a pack rule's own steps are added; a pack variant's finding gets its base rule's steps either way. `addHowToCheck` reads core's review dictionaries from disk, so it needs Node: in a browser bundle of `@surea11y/core` it adds nothing and warns once (a scan through `runDomRulesInPage` there stays silent). A binding whose code runs in the browser, as Cypress specs do, gets the steps from `@surea11y/core/how-to-check` instead, which needs no file system: import `applyHowToCheck` and the review dictionary of each locale it shows (`@surea11y/core/review/<locale>`, plain JSON, 230 to 300 KB each; English is the fallback for every step, so always include it), and call it on the result:

  ```js
  import { applyHowToCheck } from '@surea11y/core/how-to-check';
  import en from '@surea11y/core/review/en';
  import fr from '@surea11y/core/review/fr'; // only the locales your users scan in

  const withSteps = applyHowToCheck(result, { en, fr });
  ```

  It gives the same steps as `addHowToCheck` for the dictionaries passed, in the scan's locale, falling back from `fr-CA` to `fr` to English, and takes a single result, a cross-frame tree or a frames result alike. `howToCheckFrom(dictionaries, prefix, reasonCode, locale)` gives one finding's, by the rule's prefix (its `i18n.titleKey` without `_title`). The dictionaries can also be a function from a locale to its dictionary, for a binding that loads them on demand. For a report in another language than the scan's, both take `{ locale }` (`addHowToCheck(result, { locale: 'fr' })`, `applyHowToCheck(result, { en, fr }, { locale: 'fr' })`): the steps are given in it, those the result already carries included. To sort or count what needs review as core's reporters do, use `occurrenceOutcome(check, occurrence)` and `reviewGroupOf(check, occurrence)` (`'fail'`, `'leanFail'`, `'leanPass'` or `'open'`), from either entry, rather than reading `check.outcome`: a rule's findings can sit in different tiers.

- **Style sheets from another origin.** A page's script can't read a style sheet another origin serves unless the server shares it, so the rules that read CSS (`css-orientation-lock`, `css-hidden-focus`, `css-focus-indicator-suppressed`) ask about what such a sheet may hold. Your binding drives the browser from outside the page, where no CORS applies: fetch each sheet the page couldn't read (its `href` among `document.styleSheets`, or one they `@import`) with the driver's request API, and pass `[{ href, text }]` in `engineOptions.styleSheetTexts`. `preloadStyleSheets()` from `@surea11y/core`, sent into the page as `runa11yCoreInPage` is, fetches the ones the server shares. Each result echoes the option as the sheets' hrefs, without their text. See [Style sheets from another origin](./INTEGRATION.md#style-sheets-from-another-origin).
- **Element references.** The engine returns `selector`/`structuralPath` strings, never a live handle — it has no concept of your driver's element-reference type. Resolve `occurrences[i].selector` back to a real handle yourself (Playwright's approach: `page.evaluateHandle` instead of `page.evaluate`, then `elementHandle.$(selector)` per occurrence — see `.elementRef(true)` in `@surea11y/playwright`).
- **Result verbosity/reporter filtering.** The engine always returns every rule's outcome, including `pass`/`notApplicable` — "not a violations-only list" is a stated engine design choice (see [`OUTPUT_SCHEMA.md`](./OUTPUT_SCHEMA.md)), not an oversight to work around. If your consumers want a trimmed view for CI-scale output, that's a post-filter your binding adds (`@surea11y/playwright`'s `.reportOnly(['fail','cantTell'])` is a simple array-filter over the full result — no engine change). A result trimmed by hand is no longer the scan's result to the reporters: JUnit counts one test per rule it finds, and EARL makes one assertion per rule, so the rules you dropped are missing from both. The supported compact form is `engineOptions.output.detail: 'findings'`: it keeps every rule's outcome, drops only what the catalog can give back, and every reporter reads it as the full result (see `engine.outputDetail` in [`OUTPUT_SCHEMA.md`](./OUTPUT_SCHEMA.md#top-level-result)).
- **Formatted failure output for your framework's own assertion/reporting style** (e.g. Playwright/Jest-style multi-line failure messages). The engine's raw result is framework-agnostic on purpose; shaping it into "what shows up in a failed test's stack trace" is squarely binding territory.

## The serialization-boundary caveat

If your binding drives a _separate JS realm_ (a browser page/tab is a different realm than your Node test process — this is Playwright/Puppeteer/Selenium's situation, not Cypress's, since Cypress test code already runs in-browser), anything you hand to `page.evaluate()`-equivalent gets structurally cloned/JSON-serialized. **Live functions do not survive that boundary.** This bit `@surea11y/playwright` in two places:

1. `runa11yCoreInPage` itself is designed around this — it's fully self-contained (`.toString()`-serializable, no closure over outer scope) specifically so it can be reconstructed from source inside the page realm.
2. `engineOptions.customRules[].runInPage`/`.applicability` accept a function-source string for exactly this reason — a binding crossing this boundary must tell its consumers to pass `fn.toString()`, not `fn`. Document this prominently; it's an easy trap (a function looks like it should just work as an argument until it silently fails to serialize).

If your binding runs in the _same_ realm as the page (a browser extension content script, or Cypress-style in-browser test code), this whole section doesn't apply to you — pass live functions freely.

## Things to check before shipping a new binding

A short list, derived from what the audit pass on `@surea11y/playwright` actually found missing on a first pass (per its own `ROADMAP.md`) — worth checking explicitly rather than assuming your binding's generic passthrough covers them:

- [ ] Combinations of your own filtering methods behave sanely together (e.g. include+exclude on the same ID, tag-include + tag-exclude on the same tag) — these interact through the engine's `includeMode`/exclude-always-wins semantics ([`ENGINE_OPTIONS.md`](./ENGINE_OPTIONS.md)), test them explicitly rather than assuming.
- [ ] `structuralPath` and `customRules` still work correctly when combined with whatever binding-layer features you build (verbosity filtering, element refs, per-frame scanning) — a filter applied after the fact should never silently drop fields a consumer expects on a surviving occurrence.
- [ ] If you support cross-frame scanning via your own driver, leave out the frames core's `runa11yCoreAcrossFrames` leaves out (an `<iframe>` the page doesn't show, by `checkVisibility({ visibilityProperty: true })` unless `includeHiddenElements`, one behind an open modal dialog (the topmost, where several are open), one in excluded content, and one in a shadow root under `includeShadowDom: false`), and scan one under `aria-hidden="true"` with `engineOptions.embeddedAriaHidden: true` and one under `[inert]` with `engineOptions.embeddedInert: true`, reading the elements around it in the flat tree, through its shadow hosts ([`ENGINE_OPTIONS.md`](./ENGINE_OPTIONS.md)). If your test runner shows the page under test in a frame of its own, scan it with `engineOptions.topLevelDocument: true`, or the rules about the page don't apply to it. Confirm each frame's result gets the same normalization (selector/structuralPath/severity) as a single-document scan — don't let a "per-frame" code path silently skip the shared result-shaping logic.
- [ ] TypeScript types (if you ship any) stay in sync with actual engine output — `structuralPath: number[] | null` and any new fields ([`OUTPUT_SCHEMA.md`](./OUTPUT_SCHEMA.md) is the source of truth) are easy to leave stale after an engine update.

## Getting the engine into the page without paying for it twice

A binding that crosses a realm boundary has to get the engine into the page
somehow. The obvious way — serialize `runa11yCoreInPage` with `.toString()` and
hand it to the driver's evaluate-in-page call — works, and is what
`@surea11y/playwright` did first, but it sends the whole engine **on every
call**: about 3.9 MB per frame, per scan. A five-frame scan sends it five times,
and the next scan sends it all again.

The package ships a smaller way. `@surea11y/core/browser` is the standalone
bundle: the same `runa11yCoreInPage`, minified, about 1.5 MB, which defines
`window.a11ycore`. Load it into the document once and every later scan costs a
few hundred bytes.

The shape below is deliberately driver-neutral — `evaluateInPage` stands for
whatever your driver calls it (`page.evaluate` in Playwright and Puppeteer,
`browser.execute` in WebdriverIO, `driver.executeScript` in Selenium, which
takes a _string_ of script text rather than a function):

```js
const fs = require('fs');
const BUNDLE = fs.readFileSync(require.resolve('@surea11y/core/browser'), 'utf8');

// Returns true when window.a11ycore is ready to use in this document.
async function ensureEngine(target) {
  if (await evaluateInPage(target, () => typeof window.a11ycore !== 'undefined')) return true;
  try {
    await evaluateInPage(target, (src) => (0, eval)(src), BUNDLE);
  } catch {
    return false;
  }
  // Confirm it actually landed rather than assuming: see the CSP note below.
  return evaluateInPage(target, () => typeof window.a11ycore !== 'undefined');
}
```

Then use it if it is there, and keep the serialize path as the fallback:

```js
async function scan(target, args) {
  if (await ensureEngine(target)) {
    return evaluateInPage(
      target,
      (a) =>
        window.a11ycore.runa11yCoreInPage(a.url, a.contextSelector, a.engineOptions, a.runOnly),
      args
    );
  }
  return evaluateInPage(target, serializedRunnerFn, args); // what your binding does today
}
```

Four things to know before adapting it:

- **Verify the global appeared; don't assume.** That is what makes this safe to
  adopt across drivers without auditing each one's execution model. A driver
  whose script execution is subject to the page's own CSP will fail to define
  the global, `ensureEngine` returns false, and the scan falls back to the
  payload it uses today rather than breaking.
- **Don't reach for `addScriptTag`.** It injects an inline `<script>`, which a
  page serving `script-src 'self'` refuses — confirmed in Chromium against both
  a page and a sub-frame. Playwright's and Puppeteer's `evaluate` run through
  CDP, outside the page's CSP, so the snippet above was confirmed working under
  `script-src 'self'` with no `unsafe-eval`. Other drivers execute scripts by
  other means; the presence check above is what covers the difference.
- **A navigation clears it.** `window.a11ycore` belongs to the document, so the
  check has to run per frame and after every navigation. That is why `scan`
  calls `ensureEngine` unconditionally rather than caching a flag on the
  binding.
- **The bundle carries English only.** Every other locale is a side file, so a
  binding forwarding `engineOptions.locale` must load the matching one the same
  way, before the scan:

  ```js
  const primary = String(locale || 'en')
    .trim()
    .toLowerCase()
    .split('-')[0];
  if (primary && primary !== 'en') {
    let localePath;
    try {
      localePath = require.resolve(`@surea11y/core/i18n/${primary}`);
    } catch {
      localePath = null; // not a locale this build ships; English is the fallback
    }
    if (localePath) {
      await evaluateInPage(target, (src) => (0, eval)(src), fs.readFileSync(localePath, 'utf8'));
    }
  }
  ```

  Without it the scan still succeeds, but in English, with
  `engine.locale.reason` reporting `dictionary-not-loaded` — the engine saying
  this step was missed, rather than a failure to swallow.

Results are identical either way: same rules, same composites, same `engine`
block, verified over a page seeded with a spread of violations. This is only
about what crosses the wire.

### Sending the engine from Node: the driver build

A binding that sends the engine with each call, rather than loading the bundle, can send less. `@surea11y/core/in-page-engine` (since 1.19.0) is `runa11yCoreInPage` built for that: minified, ASCII only, English built in, 2.1 million characters against `.toString()`'s 5.7 million, and the same results.

- `inPageEngine.source()` evaluates to `runa11yCoreInPage`. Embed it as it is, as an expression (`const run = <source>;`), or `(0, eval)` it as data: another function wrapped around it makes V8 parse it twice. Loaded as data, it also scans faster where a style sheet of another origin can't be read: with a driver attached, Chromium then reads again every function that is running, and a function with the engine in its source is one of them.
- `inPageEngine.id` names the build. Keep the evaluated engine in the page under that id, and send it again only when the page doesn't hold it.
- A scan in another language takes `JSON.parse(inPageEngine.localeSource(locale))` as the engine's fifth argument, not through `engineOptions.messages`, which layers differently. `localeSource` is null for English and for a locale with no dictionary. Send it once per document too.

Feature-detect it: where `require('@surea11y/core/in-page-engine')` throws, an older core, send `.toString()` as before. See [`INTEGRATION.md`](./INTEGRATION.md#sending-the-engine-once-per-document).

### Which situation is your binding in

Only the first row pays the serialization cost this section is about.

| Binding                                                 | Realm                                                                                 | What to do                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Playwright, Puppeteer, Selenium, WebdriverIO            | Node drives a separate browser realm                                                  | Everything above: load `@surea11y/core/browser` into the document once, scan through `window.a11ycore`, keep the serialize path as fallback.                                                                                                                                                                                                                                                                                |
| Cypress                                                 | Test code already runs in the browser, with the app under test in a same-origin frame | No serialization boundary, so nothing crosses the wire — but the engine still has to be evaluated into the app's realm rather than called from the runner's, or it reads the wrong `document`. `require` the engine and `win.eval` its source there (what `@surea11y/cypress` does), or read the bundle with `cy.readFile` and evaluate that instead; both put it in the right realm. Size is not the deciding factor here. |
| Jest, Vitest, or anything else driving jsdom in-process | One realm, in Node                                                                    | None of this applies. `require('@surea11y/core')` and call `runDomRulesInPage` against the DOM you already have — see [`INTEGRATION.md`](./INTEGRATION.md) Pattern 1. Injecting a bundle here would be strictly worse.                                                                                                                                                                                                      |
| Browser extension, bookmarklet, injected script         | Already in the page                                                                   | Load the bundle once and call it; that is the case it was built for.                                                                                                                                                                                                                                                                                                                                                        |

## Reporting by criterion

A binding that lets its users pick checks (`.withRules([...])`, say) gets the criteria of those checks in `rulesResults`, partly checked where only some of a criterion's checks ran. Pass `wcagVersion` and `wcagLevel` in `engineOptions`, not version/level tags, to say the conformance target without changing which checks run, and use `getRulesForRunOnly` to show what a scan will cover before it runs. See [`INTEGRATION.md`](./INTEGRATION.md#reporting-by-criterion-letting-users-choose-checks).

## Packs

A pack (rules, a standard or a checklist from a package of its own; see [`PACKS.md`](./PACKS.md#8-use-it)) is prepared in Node, so it reaches a page as a script. Inject `packScript(packs)` from `@surea11y/core/pack` after the bundle, in every frame you scan and again after each navigation, as for the bundle itself. Then name the packs in `engineOptions.packs` as `name@version`.

- **One call for packs used together.** The page runs packs only as one `packScript` call registered them, so pass every pack a scan needs to one call and name them all in `engineOptions.packs`. A page can't combine two calls' packs.
- **The same core version.** A pack script is prepared with the core that wrote it, so take `packScript` from the same `@surea11y/core` as the bundle you inject.
- **Send it once per document.** Since 1.19.0 the script names itself: `packScriptId(script)` reads its id, and `packScriptRegistered(id)`, sent to the page as a function, says whether it has run there. Build the script once per set of packs, not per scan: for a large standard it takes tens of milliseconds. A script from an older core has no id (`null`): send it every time.
- **Pass `skippedPacks` on.** Named packs the page doesn't run (no call registered exactly that set, or the script came from another core version) are not an error by default: the scan runs without them, warns, and lists each in the result's `skippedPacks` with the reason; under `strictOptions` it throws. Keep the field in what your binding returns, so a caller can tell a scan that ran without a pack it asked for from one that ran with it. See [Packs in `ENGINE_OPTIONS.md`](./ENGINE_OPTIONS.md#packs--rules-and-standards-from-outside-core).

`@surea11y/playwright`'s `.withPacks(policy)` does all of this; see [`INTEGRATION.md`](./INTEGRATION.md#packs-in-a-page) for the plain driver calls.

## A gate on fails only

A binding that offers a gate reading only `fail` outcomes can leave out the rules that can't give one: `rulesWithoutFailOutcome(engineOptions)` from `@surea11y/core/rule-outcomes` (since 1.19.0), merged into `engineOptions.rules.exclude`, or into `runOnly.excludeRuleIds` when the scan has a `runOnly` filter. The fails are unchanged, and the scan is faster. Pass the scan's full engine options: the list leaves out the rules its packs and custom rules change. Make it an opt-in: the excluded rules' criteria read as not evaluated and their `cantTell` findings are gone, which a report, a baseline or a gate on leaning findings would miss. See [`INTEGRATION.md`](./INTEGRATION.md#only-the-fails).

## The hooks

Core has three opt-in hooks, scripts that a page runs before its own scripts so a scan can see what no later script can read:

- `internalsHookScript()` records the `ElementInternals` custom elements keep in private fields, so the name rules read a name set there instead of asking about it (`name_internals`), `aria-prohibited-attr` knows whether the element has a role (`role_internals`), and an element with a role only through its internals is checked for that role. See [The internals hook in `INTEGRATION.md`](./INTEGRATION.md#reading-private-elementinternals-the-internals-hook).
- `listenerHookScript()` records the event listeners a page adds from script, so `click-handler-keyboard-operable` and the other keyboard rules judge them, not only inline `onclick` attributes. See [The listener hook](./INTEGRATION.md#seeing-listeners-added-from-script-the-listener-hook).
- `liveRegionHookScript()` records what the page's live regions are given while the test runs, so `live-region-announcements` asks about a region added with its text, or shown and filled at once, and `getAnnouncements()` returns what the page made available to announce. See [The live-region hook](./INTEGRATION.md#seeing-what-live-regions-are-given-the-live-region-hook).

Each wraps or watches something on the page, so a user should ask for it, and each must run before the page's scripts, in every frame, to be of full use.

### Why a static method, not a builder option

A hook only sees what happens after it is installed, so it has to be registered with the driver before the page is opened or navigated: an init script. Core runs inside the page at scan time, which is too late, and a binding that injects a hook just before a scan gets a late one, which reads only what is created afterwards.

A builder can't do it either. Every binding's builder is handed a page that is already loaded (`new A11yCoreBuilder({ page })` after `page.goto`), so a builder option such as `.withListenerHook()` would always install the hook late: the page's own scripts have already run, and the scan would see only what they do afterwards. That is why `@surea11y/binding-base` and the bindings built on it install the internals hook with a static method called before navigation, and the other two hooks follow the same pattern (see [binding-base's README](https://github.com/SureA11y/binding-base#the-internals-hook)):

- **`A11yCoreBuilder.installInternalsHook(target)`**, **`A11yCoreBuilder.installListenerHook(target)`** and **`A11yCoreBuilder.installLiveRegionHook(target)`**: static, opt-in, called with whatever the driver registers init scripts on (a Playwright `page` or `context`, a Puppeteer `page`, a WebDriver session), before navigating. Each registers its script and does nothing else, and returns what the driver's call returns (a Promise in most bindings).
- Users who want two or three hooks call two or three methods; each is its own script.

```js
const { internalsHookScript, listenerHookScript, liveRegionHookScript } = require('@surea11y/core');

class A11yCoreBuilder extends A11yCoreBuilderBase {
  // Playwright: every frame, and again after each navigation.
  static installInternalsHook(page) {
    return page.addInitScript({ content: internalsHookScript() });
  }
  static installListenerHook(page) {
    return page.addInitScript({ content: listenerHookScript() });
  }
  static installLiveRegionHook(page) {
    return page.addInitScript({ content: liveRegionHookScript() });
  }
}
// Puppeteer:        page.evaluateOnNewDocument(script)
// Selenium (CDP):   cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: script })
// WebdriverIO:      WebDriver BiDi script.addPreloadScript, with the script wrapped in a function
// Cypress:          cy.on('window:before:load', (win) => win.eval(script)), before cy.visit
```

A user then writes:

```js
await A11yCoreBuilder.installListenerHook(page); // before goto
await page.goto('https://example.com/');
const results = await new A11yCoreBuilder({ page }).analyze();
results.engine.environment.listenerHook; // 'early'
```

A driver with no before-load call can only install a hook late: say so in the binding's docs rather than injecting it at scan time without a word. Cypress's `window:before:load` reaches the app's frame only, not frames inside it.

What a binding's docs should say about each hook, in its own words: what it changes (the table below), that it must be installed before the page is opened, and that the result records it in `engine.environment.internalsHook`, `.listenerHook` or `.liveRegionHook`: `'early'` when installed before the page's scripts, `'late'` after, absent without one. Only an early hook proves that something is absent (no internals, no key listener), so only an early one lets a rule fail for lack of it.

For the live-region hook, offer a way to read the announcements (`A11yCoreBuilder.announcements(page)`, say) that sends core's `getAnnouncements` into the page (self-contained like `runa11yCoreInPage`: its `.toString()` evaluated in the page works there) with `{ selectors: true }`, so each entry names its region by `selector` (and `shadowHostSelectors`) instead of holding an element, which can't cross the driver. `@surea11y/binding-base` does this in `_announcementsIn(frame, options)`, through the binding's `_evaluateInFrame()`, so a binding's method is one line. By default it leaves out text given to a region behind an open modal dialog, which assistive technology did not get; pass `{ includeBehindModal: true }` through if your users ask for those, which come marked `behindModal: true`.

### What each hook changes

The reason codes whose outcome or lean a hook's record decides, so a binding can document them, or branch on them, without hard-coding them: `HOOK_REASON_CODES` from `@surea11y/core`, or from `@surea11y/core/how-to-check` for code that runs in a browser (a Cypress spec), holds the same list, `{ internals, listener, liveRegion }`, each a frozen list of `{ ruleId, reasonCode, effect }`. The effect is `reports` (the code is given only where the hook ran: its record is the evidence), `decides` (the hook's record settles it: a question becomes a pass or a fail, or a fail a question) or `leans` (the record sets or changes its lean). A minor release may add entries, as it may add reason codes.

| Hook        | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Reason code                                     | Effect                                                                                                                          |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| internals   | `aria-role-name-present`, `binary-control-name-present`, `button-name-present`, `combobox-name-present`, `dialog-name-present`, `empty-heading`, `link-name-present`, `listbox-name-present`, `menuitem-name-present`, `meter-name-present`, `option-name-present`, `progressbar-name-present`, `role-img-text-alternative-present`, `searchbox-name-present`, `slider-name-present`, `spinbutton-name-present`, `tab-name-present`, `textbox-name-present`, `tooltip-name-present`, `treeitem-name-present` | `name_internals`                                | decides: an early hook reads the name set through internals, or shows there is none                                             |
| internals   | `aria-prohibited-attr`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `role_internals`                                | decides: the same for a required state                                                                                          |
| internals   | `aria-required-attr`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `state_internals`                               | decides: the same for a required state                                                                                          |
| listener    | `click-handler-keyboard-operable`                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `CLICK_HANDLER_NO_KEY_LISTENER`                 | reports: a fail only an early hook can give, when it saw no key or focus listener anywhere                                      |
| listener    | `click-handler-keyboard-operable`                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `CLICK_HANDLER_KEY_LISTENER_ABOVE`              | reports: a key listener the hook saw only above the element                                                                     |
| listener    | `click-handler-keyboard-operable`                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `CLICK_HANDLER_FOCUS_LISTENER`                  | reports: a focus listener the hook saw, which may add a key listener                                                            |
| listener    | `click-handler-keyboard-operable`                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `CLICK_HANDLER_CONTROL_NOT_FOCUSABLE`           | decides: a key listener the hook saw above the control keeps it from failing                                                    |
| listener    | `click-handler-keyboard-operable`                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `CLICK_HANDLER_NO_KEY_HANDLER`                  | leans: fail when an early hook saw no key or focus listener; the code a late hook gives where an early one fails                |
| listener    | `click-handler-keyboard-operable`                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `CLICK_HANDLER_NOT_IN_TAB_ORDER`                | leans: fail when an early hook saw no key or focus listener                                                                     |
| listener    | `click-handler-keyboard-operable`                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `CLICK_HANDLER_NOT_FOCUSABLE`                   | leans: a key listener the hook saw above changes it                                                                             |
| listener    | `mouse-only-event-handlers`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `MOUSE_ONLY_HANDLER_NO_KEYBOARD_EQUIVALENT`     | leans: fail when an early hook saw no key listener                                                                              |
| listener    | `password-paste-enabled`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `PASTE_CANCELLED`                               | leans: fail with no caution when an early hook saw no paste listener                                                            |
| listener    | `widget-keyboard-focusable`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `WIDGET_NOT_IN_TAB_ORDER`                       | leans: fail when an early hook saw no key listener above                                                                        |
| listener    | `css-focus-indicator-suppressed`                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `FOCUS_INDICATOR_SUPPRESSED`                    | leans: a focus listener the hook saw takes away the lean toward fail                                                            |
| listener    | `focus-order-semantics`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `TABBABLE_WITH_NON_INTERACTIVE_ROLE`            | leans: a click or key listener the hook saw counts as a handler                                                                 |
| listener    | `skip-link`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `SKIP_LINK_TARGET_MISSING`                      | leans: fail when an early hook saw no click listener                                                                            |
| listener    | `css-hidden-focus`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `cssHiddenTabbable_needsFocusStateVerification` | leans: a focus listener the hook saw takes away the lean toward fail; with an early hook that saw none, the lean has no caution |
| live-region | `live-region-announcements`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `LIVE_REGION_INSERTED_WITH_CONTENT`             | reports: a region the hook saw added with its text                                                                              |
| live-region | `live-region-announcements`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `LIVE_REGION_SHOWN_AND_FILLED`                  | reports: a region the hook saw shown and filled at once                                                                         |
| live-region | `live-region-announcements`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `LIVE_REGION_HIDDEN`                            | leans: fail behind a modal dialog when the hook saw it given text after a region in the dialog                                  |

Beyond these codes, the internals hook lets a role set through internals count, so an element with that role only there is checked like any other element with it (an unnamed `switch` fails `binary-control-name-present`), and the listener hook makes an element with a click or pointer listener added from script a candidate, as one with an inline handler is, so any code of `click-handler-keyboard-operable` and `mouse-only-event-handlers` can be reported on it.

### What to test

In a real browser, before navigation, for each hook the binding offers:

- **Internals:** a component that keeps its internals in a `#private` field and sets `ariaLabel`: without the hook the name rule reports `cantTell` (`name_internals`); with it the rule passes and `engine.environment.internalsHook` is `'early'`; a frame gets it too, where the binding scans frames; and the page's components work as before (they get their internals, and attaching twice still throws).
- **Listener:** a `role="button"` given a click listener and no key listener: without the hook `click-handler-keyboard-operable` reports `notApplicable`; with it, `fail` with `CLICK_HANDLER_NO_KEY_LISTENER`, and `pass` once the page adds a `keydown` listener to the button.
- **Live region:** an empty `role="status"` that the page fills after load: `getAnnouncements()` returns its text, and a region added with its text in it is asked about with `LIVE_REGION_INSERTED_WITH_CONTENT`.

## A page's other color scheme

The contrast rules measure text on a page with no background of its own against the canvas of the color scheme the page is drawn in, which the page's `color-scheme` decides, and on a page that supports light and dark (`light dark`), in the other scheme too wherever the text's colors can't change with the scheme. Where they can, the scan can't see them in the scheme the browser isn't in: each `contrast-minimum` and `contrast-enhanced` finding, and their pass, carries `data.details.colorSchemesChecked` with the schemes it was measured in (`['light']` or `['dark']`). A finding that fails in one scheme and passes in the other names the one it fails in, `data.details.colorScheme`.

A binding that wants every scheme can read `colorSchemesChecked` and scan again with the browser in the scheme missing from it: in Playwright `await page.emulateMedia({ colorScheme: 'dark' })`, in Puppeteer `await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }])`, then the same scan; report each scan's findings with the scheme it was taken in. A page that declares no scheme is drawn in light whatever the browser prefers, so it carries no `colorSchemesChecked` and needs no second scan. One difference to know of: Chromium driven by Playwright with a dark scheme paints such a page's canvas `#121212` in screenshots, though its `Canvas` color, which the engine follows as CSS Color Adjustment defines it, stays white ([`LIMITATIONS.md`](./LIMITATIONS.md)).

## Pictures of findings made in a state

A binding that takes screenshots of the elements a scan flags pictures the page as it is. Some findings show only in a state the rule put the page in: `text-spacing-content-loss` applies the WCAG 1.4.12 text spacing, measures, and takes it off again in the same task, so the browser never paints it, and a picture of a box whose text the spacing cuts off shows the text fitting. Such a finding names the state in `data.details.evidenceState` (`text-spacing`).

To picture it as found, send core's `evidenceState` into the page (self-contained like `runa11yCoreInPage`: its `.toString()` evaluated in the page works there) with `{ op: 'apply', state, token }`, measure the element again (the spacing changes its size), let the browser paint, take the picture, and send `{ op: 'release', token }`, in a `finally` so the state never stays on the user's page. Keep the picture of the page as it is too: the two side by side show what the state changed. `apply` returns `{ applied: false, reason }` when the state couldn't apply (`blocked` by a Content Security Policy where the browser has no constructed style sheets, or `unknown-state` from a core older than the finding); say so instead of picturing the page as it is under the state's name. `@surea11y/binding-base` does this in its screenshots step, so a binding built on it needs nothing more.

## A time limit on a scan

Nothing in the page can stop a scan once it has started, and most drivers' evaluate-in-page call has no time limit of its own. A binding should put one on that call and give up on the tab when it passes; see [A time limit on a scan](./INTEGRATION.md#a-time-limit-on-a-scan) in `INTEGRATION.md`.

## A page that broke JavaScript built-ins

A page whose scripts change a JavaScript built-in the engine relies on (`Array.prototype.filter`, `Map`, `JSON.stringify` and others) stops the scan with an error whose `code` is `PAGE_BUILTINS_BROKEN` and whose message names each one, rather than giving a result that reads well and is wrong (see [`LIMITATIONS.md`](./LIMITATIONS.md#environment-dependent--depends-on-how-you-run-it)). Retrying does not help. Report it to your users as its own case, not as a failure of your binding. A driver that rethrows an in-page error may keep only its message, so if your users need the code, catch the error in the page and return `code` and `message` from there.

## Scans of several profiles

`engineOptions.profile` may be a list (`['wcag22-aa', 'wai-aria-1.2']`). The in-page runner scans each profile in turn and merges the results ([`OUTPUT_SCHEMA.md`](./OUTPUT_SCHEMA.md#several-profiles)), so a binding passes the option through as it is and needs nothing of its own; with packs, it registers them as for one profile (`packScript`). Scanning frames, each frame's result is a merged one, with its own `verdicts`, `profiles` and `engine.profilesNotRun`. A binding that reads `engine.profile` to say what a scan targeted reads `engine.profiles` when it is there.
