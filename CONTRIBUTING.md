# Contributing

This document describes the standard the project holds itself to — the same one any change, from anyone, is expected to meet. Most of it is about rules; a fix to the docs or a translation needs only the parts that apply to it (translations: [`docs/I18N.md`](./docs/I18N.md)).

## Before you start

- Internalize the engine's non-negotiables — every change is expected to preserve them: `fail` is reserved for deterministic, high-confidence, normative violations; output is deterministic (same input, same result, always); every rule is atomic (one normative decision per rule).
- If you're adding or changing a rule, read [`docs/RULE_AUTHORING.md`](./docs/RULE_AUTHORING.md) in full first — in particular §1.1's free-variable footgun. It's the single most common way to accidentally ship a silently-broken rule (the build succeeds; the rule just always returns `cantTell` with an unhelpful-looking `error`).
- Check [`docs/LIMITATIONS.md`](./docs/LIMITATIONS.md) before proposing something that might already be a deliberate, reasoned non-goal.
- Before working on an issue, check that nobody is assigned to it, and say in the issue that you'd like to take it. An assigned issue is already being worked on, often on a branch named in the issue, and a pull request for it will be closed in favour of that work, however good it is.

## How the repository is laid out

The repository is organised so that the accessibility engine, rule
implementations and supporting infrastructure remain clearly separated.

```text
surea11y.browser.js        # Generated standalone browser bundle (English)
surea11y.browser.mjs       # Its ES module entry (@surea11y/core/browser for import)
surea11y.i18n.<locale>.js  # Generated per-locale side files for that bundle
surea11y.report.js         # Generated HTML report the bundle's openReport() fetches

src/
  index.js                 # Public API
  core.js                  # Generated runtime bundle
  baseline.js              # Baseline entry point (@surea11y/core/baseline)
  report.js                # HTML report entry point (@surea11y/core/report)
  sarif.js                 # SARIF entry point (@surea11y/core/sarif)
  junit.js                 # JUnit XML entry point (@surea11y/core/junit)
  earl.js                  # EARL entry point (@surea11y/core/earl)
  en301549.js              # EN 301 549 clause table (@surea11y/core/en301549)
  wcag.js                  # WCAG criteria per version (@surea11y/core/wcag)
  pack.js                  # Packs: rules and standards from outside core (@surea11y/core/pack)
  pack-docs.js             # A pack's generated docs and example checks (@surea11y/core/pack-docs)
  pack-scaffold.js         # What surea11y-pack new writes (internal)
  testing.js               # Scanning HTML in Node for tests (@surea11y/core/testing)
  eslint-plugin.js         # Lint rules for rule code (@surea11y/core/eslint-plugin)
  profile-kit.js           # Mapping for a profile made with profile:new (internal, not exported)
  how-to-check-core.js     # Steps for undecided findings, no file system (@surea11y/core/how-to-check)
  how-to-check.js          # The same in Node, reading the review dictionaries (addHowToCheck)
  procedures-core.js       # How to assess each criterion by hand, no file system (@surea11y/core/procedures)
  procedures.js            # The same in Node, reading the procedures from disk (proceduresFor)
  hook-reason-codes.js     # The reason codes each opt-in hook decides or changes (HOOK_REASON_CODES)
  baseline-moves.json      # Reason codes moved in this minor release, for baselines written before

  checks/
    automatic/             # Deterministic automated rules
    manual/                # Advisory rules (maximum outcome: cantTell)

  core/                    # Shared engine runtime
  policy/                  # Policy implementations
  i18n/                    # Localized messages (JSON, one file per locale)
    procedures/            # The text of every assessment procedure, per locale (source)
    review/                # Generated from procedures: how-to-check steps (@surea11y/core/review/<locale>)
  procedures/              # How a person assesses each criterion, by facet (registry.js; rules.json generated)
  coverage/                # WCAG coverage definitions, and which criteria rules check in full
  catalogs/                # Composite rule catalogs

bin/
  surea11y-pack.js         # The surea11y-pack command: new and docs

templates/
  pack/                    # What surea11y-pack new writes, by kind

profiles/
  index.js                 # The profile folders built into the engine (none yet)
  README.md                # What a profile holds and how to add one

scripts/
  build-core.js            # Generates src/core.js
  build-browser.js         # Generates the browser bundle and its locale side files
  generate-*.js            # Generated docs and data tables (each supports --check)
  validate-*.js            # Rule module contract checks
  i18n-*.js                # Locale scaffolding, sync and coverage reporting
  data/                    # Finding-identity inventories, lean measures, the public-API classification

coverage/                  # Generated WCAG facet coverage report
docs/                      # Project documentation

tests/
  fixtures/                # Rule fixtures, plus the generated fixture index
  engine-checks/           # Per-rule tests
  core/ helpers/ i18n/     # Engine internals, shared test helpers, locale tests
  snapshots/               # Recorded output that must not change (how-to-check.json)
```

Everything under `src/` other than the entry points above is internal — see
[`docs/API_STABILITY.md`](./docs/API_STABILITY.md) for what the `exports` map
actually promises.

## Adding or changing a rule

Follow [`docs/RULE_AUTHORING.md`](./docs/RULE_AUTHORING.md) literally — it's derived from the actual rule modules and build pipeline, not aspirational. In short, every rule needs:

1. The module contract: `id`, `meta`, `runInPage(ctx)`, plus an optional `applicability(ctx)`. Nothing else — a helper you need inside `runInPage` goes inside it, since the function is serialized and runs with no access to this module's scope.
2. A scenario fixture (`tests/fixtures/<rule-slug>-all-scenarios.html`) covering every branch the rule's logic distinguishes, plus a fixture-coverage test. **This is not optional polish** — see `docs/RULE_AUTHORING.md` §11. A rule shipped without one is treated the same as a rule shipped without tests.
3. Correct `meta.wcagSc`/`normativeMappings`/`coverage.facetsBySc` if the rule maps to a WCAG Success Criterion — run `npm run coverage` afterward to confirm the facet-coverage report picks it up.
4. An `@reason-codes` header listing every reason code the rule gives, with its outcome, meaning and basis (`docs/RULE_AUTHORING.md` §10.1), and, for each `cantTell` code, the steps a person follows to answer it in `src/procedures` (§8.6). `tests/reason-codes-docs.test.js` and `tests/procedures.test.js` fail without them.

After adding/changing a rule:

```sh
npm run build              # regenerate src/core.js
npm run validate:rules     # rule module contract (exports, meta, no free variables in runInPage) -- also run by `npm test`, standalone for a quicker signal
npm run test:files -- tests/core tests/sarif.test.js  # build, then only the tests in these files and folders: a quick signal while you work
npm test                   # full suite must be green (~10 min on 4 cores: lint, format, build, rule contracts, then the tests)
npm run coverage           # if the rule touches WCAG facet coverage
npm run test:coverage      # code line/branch coverage (Node's built-in test runner) -- not the same thing as `coverage` above
npm run fixtures:index     # if you added/changed a fixture
npm run finding-ids        # if the rule is new or gives a new reason code (scripts/data/finding-ids.json)
npm run docs:rule-catalog  # regenerate docs/RULE_CATALOG.md and docs/RULE_SETTINGS.md
```

A reason code split by cause, or given to a rule that had none, also needs its move in `src/baseline-moves.json` (`tests/baseline-moves.test.js` checks it), so a baseline written by the release before keeps matching ([`docs/BASELINE.md`](./docs/BASELINE.md#upgrading)).

`coverage`, `procedures`, `fixtures:index` and `docs:rule-catalog` write generated files that are
committed, so run them and commit the result rather than leaving the tree stale.
Each generated file has a `:check` form that reports drift without writing.

### What CI runs

`npm test` does not cover everything CI checks. Before opening a PR, run the same
commands the `test` workflow (`.github/workflows/test.yml`) runs:

```sh
npm run lint                         # ESLint, including the safe-dom rules (see Code style)
npm run format:check                 # Prettier
npm test                             # lint, format, build, rule contracts, then the tests
npm run validate:rules               # rule module contract
npm run coverage:check               # the WCAG coverage report matches the rules
npm run procedures:check             # src/i18n/review/ is made from src/procedures (npm test checks it too)
npm run fixtures:check               # tests/fixtures/INDEX.md matches the fixtures
npm run fixtures:markers:check       # every fixture marker that disagrees with the engine is recorded
npm run docs:rule-catalog:check      # docs/RULE_CATALOG.md and docs/RULE_SETTINGS.md match the rules
npm run rule-examples:coverage:check # every rule has a section in docs/RULE_EXAMPLES.md, or is a recorded gap
npm run rule-examples:outcomes:check # every example whose outcome disagrees with its label is recorded
npm run aria-tables:check            # the ARIA tables in the rules match aria-query
npm run language-subtags:check       # the language subtag list matches the IANA registry
git diff --quiet                     # npm test rebuilt nothing that differs from what is committed
```

CI runs these in two kinds of job side by side: one runs lint, format, the build and every `:check` on Node 22, and the others run the whole test suite on each supported Node version (Node 20 only on pushes to `main` and on pull requests into a `release/**` branch), split into shards of about equal time (`node scripts/run-tests.js --test-shard=1/4`, and so on), in the Playwright image that has Chromium and its system libraries installed. A last job, `tests passed`, passes only when every one of them did; branch protection requires it and `checks`. The shards are balanced by each file's time in `tests/timings.json`; a new file counts as the median until `npm run test:timings` records it again, which is worth doing when the slowest shard drifts well past the others.

Once a week, [`latest-chromium.yml`](./.github/workflows/latest-chromium.yml) runs the browser tests on the Chromium of the latest Playwright rather than the locked one. It blocks no pull request: a failure there means Chromium changed something the engine or a test relies on.

Each `:check` command has a form without `:check` that rewrites the file; run it and commit the result. The ARIA tables and the subtag list have no such npm script: `node scripts/generate-aria-tables.js` and `node scripts/generate-language-subtags.js` rewrite them. `npm run i18n:check` reports locale files that `npm run i18n:sync` would rewrite; `npm test` fails on the same thing. CI also runs every ACT test case (`node scripts/act-report.js`) and fails on a false positive; it fetches the test cases over the network, so it is optional locally.

Note on coverage: `tests/node-runtime-parity.test.js` runs every rule's own fixture through `runDomRulesInPage` (the Node/require-based entry point), separately from the `runa11yCoreInPage` self-contained-bundle path nearly every other test uses (see that file's own header comment for why both exist and why coverage needs both) — don't remove it thinking it's a duplicate of the per-rule fixture-coverage test.

## Fixing a bug

Prefer finding the root cause over a narrow patch — this codebase's own convention is to verify against a primary source (the WAI-ARIA spec, HTML-AAM, direct probing of real browser/AT behavior) before changing rule logic, not to guess. If a false positive or false negative is confirmed, add a fixture case and a regression test that would have caught it.

## Contributing a translation

No code changes needed. Run `npm run i18n:new <locale>` to scaffold `src/i18n/<locale>.json` (and `npm run i18n:new -- <locale> --profile <key>` for a profile's messages, if you translate those too), fill in the strings, and check progress with `npm run i18n:report`. If you add or rename a key in `en.json`, run `npm run i18n:sync` so every other locale picks it up. A new language is merged once someone who speaks it natively and works in accessibility has reviewed it ([`docs/I18N.md`](./docs/I18N.md#review-by-a-native-speaker)). Full workflow and terminology guidance in [`docs/I18N.md`](./docs/I18N.md#adding-your-language). To report a wrong message or offer to review a language, open a translation issue.

## Commit and PR conventions

- Keep commits focused — one logical change per commit, with a message explaining *why*, not just *what* (the diff already shows what).
- Keep the message tight: a sentence or two on the cause and the fix. If several files changed for the same reason, one short line per file is enough — don't walk through the mechanism the diff already shows.
- Write the explanation in your own words each time rather than reusing the same phrasing commit after commit (e.g. always citing a source the same way, always closing with the same test-count line). Bugs differ; say what's different about this one.
- Run the full test suite (`npm test`) before opening a PR; it must be green.
- If your change affects a rule's documented scope, update that rule's implementation notes accordingly so the scope decision stays traceable.
- Add an entry under Unreleased in `CHANGELOG.md` for anything a consumer meets. When a change makes scans noticeably slower or faster, say so in its entry, with the page and the measurement ("full scans of an 8,600-element news page take 12% less"): a rule that now checks more is worth its time, but people running scans in CI notice the time before they read why. 1.11.0 made scans about 25% slower, mostly for rules that find more, and its changelog said what each rule found but not that scans took longer. [`docs/PERFORMANCE.md`](./docs/PERFORMANCE.md) says how scan time is measured.

## Sign-off

Contributions are accepted under the [Developer Certificate of Origin](https://developercertificate.org/) — a short statement that you wrote the patch, or otherwise have the right to submit it under this project's license. Sign off with `-s`:

```sh
git commit -s -m "..."
```

which appends a `Signed-off-by:` line from your git `user.name` and `user.email`. Please use a real name. CI checks every commit of a pull request for the line; to add it to commits already made, run `git rebase --signoff main` and push again.

There is no CLA. The engine is MPL-2.0 and stays that way, so there are no rights to reassign — the DCO records the same assurance without asking you to give anything up.

## Code style

ESLint and Prettier are enforced in CI (`npm run lint`, `npm run format:check`). Run `npm run format` to auto-format and `npm run lint:fix` to auto-fix what's fixable before opening a PR. Beyond what the tooling enforces, this codebase favors explicit, defensive, no-throw helper functions — see any existing rule in `src/checks/` for the prevailing pattern.

Code that runs in the page (`src/core`, `src/checks`, a profile's rules and the pack template's rules) is linted with the safe-dom rules from `@surea11y/core/eslint-plugin` (`src/eslint-plugin.js`), all errors:
- `safe-dom/use-safe-dom` (engine and rules): read DOM properties and call DOM methods through `ctx.helpers.dom`, since a page's named form controls and images can override a form's or the document's own. `node scripts/codemods/use-safe-dom.js` rewrites direct reads (`--check` lists them without writing). See [`docs/RULE_AUTHORING.md`](./docs/RULE_AUTHORING.md#12-read-the-dom-through-ctxhelpersdom) §1.2.
- `safe-dom/no-raw-role` (rules): resolve the `role` attribute with `helpers.aria.getExplicitRole` and select it with `[role~="x" i]`.
- `safe-dom/tree-scoped-ids` (rules): look an ID reference up in the referring element's own tree, its shadow root or its document.
- `safe-dom/self-contained` (rules): `runInPage` and `applicability` read nothing defined outside them (§1.1 of `RULE_AUTHORING.md`).

A flagged read that is right says why in an `eslint-disable-next-line` comment with a reason after `--`.

Two more things worth knowing about the config (`eslint.config.js`):
- `no-empty` allows empty `catch {}` blocks: this codebase swallows errors from optional/defensive helper calls on purpose, see `RULE_AUTHORING.md`.
- `src/core/dom-runner.js` and `src/core/frame-scan.js` reference shared runtime helper names as intentional free variables (they're inlined into `src/core.js` at build time — see each file's own header comment); this is declared via a `/* global ... */` directive at the top of each file, not suppressed globally.
