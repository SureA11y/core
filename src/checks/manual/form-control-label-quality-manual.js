/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check form-control-label-quality
 * @atomic true
 * @summary A form field's visible label text should describe that field, not repeat another one
 * @standard WCAG 2.2
 * @sc 2.4.6
 * @applicability
 *   Visible form fields: native `input` (excluding hidden and the
 *   button-like types), `select`, `textarea`, or an element with one of
 *   the ARIA widget roles ACT cc0f0a lists (checkbox, combobox, listbox,
 *   menuitemcheckbox, menuitemradio, radio, searchbox, slider,
 *   spinbutton, switch, textbox; the first real role token of the role
 *   attribute, in any case) that carry a visible programmatic
 *   label: a `<label>` association, or the elements `aria-labelledby`
 *   points at. A field named only by `aria-label`/`title` has no visible
 *   label to judge and is out of scope here (its labelling mechanism is
 *   `form-control-programmatic-label-quality`'s concern, its presence
 *   `form-control-programmatic-label-present`'s).
 *   A custom element whose ElementInternals give it one of those roles
 *   (this.attachInternals().role), with no role attribute naming another,
 *   counts as a native element with that role does.
 *   Finding nothing to ask about, it reports notApplicable, not pass: it
 *   applies only to what its check flags, and finding nothing there
 *   doesn't show that all is well.
 * @expectation
 *   The visible label text (a) is not a placeholder left in the markup
 *   ("label", "field", "enter text", ...), (b) is not shared with another
 *   field that no visible context tells apart (the same "Name" twice,
 *   with nothing visible on screen saying which is shipping and which is
 *   billing), and (c) is the whole of the field's programmatic label, not
 *   the visible fragment of a label whose descriptive part is hidden.
 * @reports
 *   - `label`: the visible label text of the field.
 *   - `sharedWithFields`: on `DUPLICATE_LABEL_TEXT`, the first three of
 *     those other fields, as the message names them (`#last (name="last")`).
 *   - `sharedWith`: how many other fields have the same label with nothing
 *     visible telling them apart, a count. 0 when no other field shares it.
 *   - `hiddenLabelParts`: how many parts of the field's label are hidden
 *     from sight, a count. 0 when the whole label is visible.
 * @reason-codes
 *   - `DUPLICATE_LABEL_TEXT` (cantTell): the field's visible label is the same
 *     as another field's, with no visible legend, heading or row text telling
 *     them apart, nor, for radio buttons and checkboxes, the question their
 *     group answers. A label of punctuation alone ("*", ":") has no words
 *     to share, and is never another field's. A combobox and its own popup
 *     (a listbox it references through aria-controls or aria-owns, or that
 *     references the combobox so) are one field, and never each other's
 *     duplicate.
 *     It leans pass when each field is in a form of its own with the same
 *     name, type and action (copies of one widget), and fail when they are
 *     fields of one form with different names (not radio buttons or
 *     checkboxes); otherwise no lean.
 *     Basis: WCAG 2.4.6 (not settled); G131; ACT cc0f0a.
 *   - `PARTIALLY_HIDDEN_LABEL` (cantTell): part of the field's programmatic
 *     label is hidden from sight, so the visible part may not identify the
 *     field on its own.
 *     Basis: WCAG 2.4.6 (not settled); G131; ACT cc0f0a.
 *   - `PLACEHOLDER_LABEL_TEXT` (cantTell): the field's visible label is
 *     generic placeholder text, such as "label" or "enter text", rather than a
 *     description of the field.
 *     It leans fail when the label is a phrase only a template leaves
 *     ("label", "enter text", "untitled"); words that can be a real field's
 *     name ("text", "value", "test") have no lean.
 *     Basis: WCAG 2.4.6 (not settled); G131; ACT cc0f0a.
 * @implementation-notes
 * - Phrase lists exist for en, de, es, fr and ja. English is always
 *   checked; the list for the element's own language (nearest lang
 *   attribute, across shadow roots) is added on top. Matching every list
 *   everywhere would flag words that are generic in one language and a
 *   real name in another ("Suite", "Plus" on an English page).
 * - Authored as `type: 'manual'` (cantTell-capped, never fail). Whether a
 *   label describes its field is a reading judgment: ACT cc0f0a fails
 *   `<label>Menu<input type="text" name="fname"></label>` on the meaning
 *   of the word alone, which no markup-level check can reach. What is
 *   deterministic is a placeholder string, a label repeated with no
 *   visible differentiator, and a label split between visible and hidden
 *   parts: the three shapes this rule reports.
 * - Only PROGRAMMATIC labels count, per ACT: a `<label>` or the targets
 *   of `aria-labelledby`. `aria-label` is invisible text, so it can carry
 *   no visual context and is not what a sighted user reads.
 * - Visibility is ACT's, not the accessibility tree's: a label positioned
 *   off screen or clipped is programmatically fine and visually absent,
 *   which is exactly what makes ACT's failed example 4 (`<h2>` at
 *   `top: -9999px`) a failure rather than a pass. Hence
 *   `isDomVisibleEligible` for rendering plus the shared visibility
 *   hints for the off-screen/clipped/transparent patterns.
 * - The context a duplicate label is judged against is the visible
 *   context nearest the field: its `<fieldset>`'s visible `<legend>`, or
 *   failing that the nearest visible heading before it. A row of a table
 *   or a list item contributes its own text too, which is what keeps a
 *   repeated "Quantity" field in a product table (differentiated by the
 *   product name in the same row) from being reported.
 * - A radio button or checkbox also takes its group's visible question as
 *   context, since a form of Yes/No questions often puts each question in
 *   a plain `<p>` with no fieldset: (a) the accessible name of the nearest
 *   enclosing role=radiogroup or role=group, and (b) the visible text of
 *   the smallest element holding every field of its group (same name, same
 *   form owner) and no other field, less the options' own labels. Where
 *   that element holds only the options, the next one up is read, as long
 *   as it still holds no other field; where no element holds the group
 *   alone, (b) gives nothing. So "Yes" under "Do you smoke?" and "Yes"
 *   under "Do you drink?" are not a duplicate, while two groups under the
 *   same question still are.
 *   Groups placed straight in one container, with no element of their
 *   own, are still asked about: which text belongs to which group is
 *   then a matter of layout, which a person reads and markup doesn't say.
 * - A combobox and its popup listbox share a label in the ARIA Authoring
 *   Practices patterns (both aria-labelledby the same element), and a
 *   person sees one control. When either references the other through
 *   aria-controls or aria-owns, they are left out of each other's
 *   duplicates; a third field with the same label is still a duplicate of
 *   both. A tree, grid or dialog popup is not a field here, so only a
 *   listbox can be the other half.
 * - Two fields conflict only when their label text AND their context are
 *   both identical. Same label under two different visible headings is
 *   ACT's passed example 5 and is not reported.
 * - A label split across visible and hidden parts is reported on its own:
 *   `aria-labelledby="submit search"` where "Search" is `display: none`
 *   and only the "Go" button renders leaves a sighted user reading a
 *   different label than a screen reader announces. ACT's failed example
 *   5 is exactly that. The hidden part may well be a deliberate
 *   AT-only addition, which is why this is a review signal rather than a
 *   defect.
 */

const id = 'form-control-label-quality';

const meta = {
  title: 'Form field labels should be descriptive and distinguishable',
  description:
    'Flags a visible form-field label that is a placeholder ("Label", "Field"), or that repeats another field\'s label with no visible context (heading, legend, or row) telling the two apart. English placeholders are always recognized, and German, Spanish, French or Japanese ones when the field is in that language.',
  i18n: {
    titleKey: 'formControlLabelQuality_title',
    descriptionKey: 'formControlLabelQuality_description'
  },
  helpUrl: null,
  tags: ['wcag2aa', 'wcag246', 'forms', 'labels', 'quality', 'atomic', 'manual'],
  wcagSc: ['2.4.6'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '2.4.6',
      title: 'Headings and Labels',
      conformanceLevel: 'AA'
    }
  ],
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'serious',
      key: 'placeholderLabel',
      when: 'The field\'s visible label is template text, such as "label" or "enter text", not a description of the field.',
      why: 'No one is told what the field asks for, so a person has to guess what to enter.',
      reasonCodes: ['PLACEHOLDER_LABEL_TEXT'],
      i18n: {
        whenKey: 'formControlLabelQuality_severity_placeholderLabel_when',
        whyKey: 'formControlLabelQuality_severity_placeholderLabel_why'
      }
    },
    {
      severity: 'moderate',
      key: 'notDistinct',
      when: "The field's visible label repeats another field's, or part of its label is hidden from sight.",
      why: 'The label says what kind of field it is, but not which one, so a person has to tell it from its neighbours.',
      reasonCodes: ['DUPLICATE_LABEL_TEXT', 'PARTIALLY_HIDDEN_LABEL'],
      i18n: {
        whenKey: 'formControlLabelQuality_severity_notDistinct_when',
        whyKey: 'formControlLabelQuality_severity_notDistinct_why'
      }
    }
  ],
  category: 'operable',
  type: 'manual',
  defaultConfidence: 'medium',
  coverage: { facetsBySc: { '2.4.6': ['form-control-label-descriptive-evidence'] } }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, helpers, rule } = ctx;

  // Declared inside runInPage; see scripts/build-core.js header
  // ("runInPage MUST be self-contained").
  const PLACEHOLDER_LABEL_TEXT_EN = new Set([
    'label',
    'field',
    'form field',
    'input',
    'input field',
    'text',
    'text field',
    'enter text',
    'type here',
    'value',
    'placeholder',
    'untitled',
    'tbd',
    'todo',
    'to do',
    'n/a',
    'test',
    'example',
    'default'
  ]);

  const PLACEHOLDER_LABEL_TEXT = {
    en: PLACEHOLDER_LABEL_TEXT_EN,
    de: new Set([
      'beschriftung',
      'label',
      'feld',
      'formularfeld',
      'eingabe',
      'eingabefeld',
      'text',
      'textfeld',
      'text eingeben',
      'hier eingeben',
      'wert',
      'platzhalter',
      'unbenannt',
      'test',
      'beispiel',
      'standard'
    ]),
    es: new Set([
      'etiqueta',
      'campo',
      'campo de formulario',
      'entrada',
      'campo de entrada',
      'texto',
      'campo de texto',
      'introduzca texto',
      'escriba aquí',
      'valor',
      'marcador de posición',
      'sin título',
      'prueba',
      'ejemplo',
      'predeterminado'
    ]),
    fr: new Set([
      'libellé',
      'étiquette',
      'champ',
      'champ de formulaire',
      'saisie',
      'champ de saisie',
      'texte',
      'champ de texte',
      'saisir du texte',
      'saisissez ici',
      'valeur',
      'espace réservé',
      'sans titre',
      'test',
      'exemple',
      'par défaut'
    ]),
    ja: new Set([
      'ラベル',
      'フィールド',
      '入力',
      '入力欄',
      '入力フィールド',
      'テキスト',
      'テキストフィールド',
      'ここに入力',
      '値',
      'プレースホルダー',
      '無題',
      '未定',
      'テスト',
      'サンプル'
    ])
  };

  // The part of each list that only a template leaves behind: words no
  // field is really called. The rest ("Text", "Value", "Test") name real
  // fields in key/value editors, messaging and test tools.
  const TEMPLATE_ONLY_LABEL_TEXT = {
    en: new Set([
      'label',
      'field',
      'form field',
      'input field',
      'text field',
      'enter text',
      'type here',
      'placeholder',
      'untitled',
      'tbd',
      'todo',
      'to do',
      'n/a'
    ]),
    de: new Set([
      'beschriftung',
      'label',
      'feld',
      'formularfeld',
      'eingabefeld',
      'textfeld',
      'text eingeben',
      'hier eingeben',
      'platzhalter',
      'unbenannt'
    ]),
    es: new Set([
      'etiqueta',
      'campo',
      'campo de formulario',
      'campo de entrada',
      'campo de texto',
      'introduzca texto',
      'escriba aquí',
      'marcador de posición',
      'sin título'
    ]),
    fr: new Set([
      'libellé',
      'étiquette',
      'champ',
      'champ de formulaire',
      'champ de saisie',
      'champ de texte',
      'saisir du texte',
      'saisissez ici',
      'espace réservé',
      'sans titre'
    ]),
    ja: new Set([
      'ラベル',
      'フィールド',
      '入力欄',
      '入力フィールド',
      'テキストフィールド',
      'ここに入力',
      'プレースホルダー',
      '無題',
      '未定'
    ])
  };

  // ARIA widget roles that make an element a field. The role attribute is a
  // fallback list matched in any case: role~= finds the token anywhere in
  // it, and hasResolvedRole below keeps only elements whose first real role
  // token is one of these (role="foo textbox" yes, role="button textbox" no).
  const FIELD_ROLES = [
    'checkbox',
    'combobox',
    'listbox',
    'menuitemcheckbox',
    'menuitemradio',
    'radio',
    'searchbox',
    'slider',
    'spinbutton',
    'switch',
    'textbox'
  ];
  const NATIVE_FIELD_SELECTOR =
    'input:not([type="hidden"]):not([type="submit"]):not([type="reset"]):not([type="button"]):not([type="image"]), select, textarea';
  const FIELD_SELECTOR = [
    NATIVE_FIELD_SELECTOR,
    ...FIELD_ROLES.map((r) => `[role~="${r}" i]`)
  ].join(', ');

  const ROW_TAGS = ['tr', 'li'];
  const ROW_ROLES = ['row', 'listitem'];
  const ROW_SELECTOR = 'tr, [role~="row" i], li, [role~="listitem" i]';
  const HEADING_TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
  const HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6, [role~="heading" i]';

  // Whether the element's role attribute resolves to one of `roles`, or a
  // custom element's internals give it one.
  function hasResolvedRole(el, roles) {
    try {
      return roles.includes(helpers.aria.getAuthorRole(el));
    } catch {
      return false;
    }
  }

  function isTagOrRole(el, tags, roles) {
    if (tags.includes(String(dom.localName(el) || '').toLowerCase())) return true;
    return hasResolvedRole(el, roles);
  }

  function isField(el) {
    try {
      if (typeof dom.get(el, 'matches') === 'function' && dom.matches(el, NATIVE_FIELD_SELECTOR))
        return true;
    } catch {
      // fall through to the role check
    }
    return hasResolvedRole(el, FIELD_ROLES);
  }

  // Nearest table row or list item ancestor (or self): a native tr/li, or an
  // element whose resolved role is row/listitem.
  function closestRow(el) {
    let cur = el;
    for (let steps = 0; cur && steps < 100000; steps++) {
      const hit = dom.get(cur, 'closest') ? dom.closest(cur, ROW_SELECTOR) : null;
      if (!hit) return null;
      if (isTagOrRole(hit, ROW_TAGS, ROW_ROLES)) return hit;
      cur = dom.parentElement(hit);
    }
    return null;
  }

  function normalizeWs(s) {
    return String(s || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // NFKC folds full-width forms (「入力：」 ends in a full-width colon).
  // Trims the characters in `chars` from the end of s by stepping back over
  // them: a regex like /[.,]+$/ retries the run from every position in it,
  // which takes seconds on a long value.
  function trimEndOf(s, chars) {
    let end = s.length;
    while (end > 0 && chars.includes(s[end - 1])) end--;
    return s.slice(0, end);
  }

  function normalize(s) {
    const folded = normalizeWs(String(s || '').normalize('NFKC')).toLowerCase();
    return trimEndOf(folded, '.,;:!?*。、').trim();
  }

  // Primary language subtag of the nearest lang attribute, crossing shadow
  // roots; '' when none is declared. Phrase lists are matched in English
  // plus this language, so a word that is generic in one language ("plus"
  // in French) is not flagged when it is a real name in another.
  function primaryLangOf(node) {
    let n = node;
    // Bounded as a safety net only: a walk up a real tree always ends.
    for (let steps = 0; n && steps < 100000; steps++) {
      if (dom.nodeType(n) === 1 && dom.get(n, 'getAttribute')) {
        const v = dom.getAttribute(n, 'lang');
        if (v != null) return v.trim().split('-')[0].toLowerCase();
      }
      n = dom.parentNode(n) || dom.host(n) || null;
    }
    return '';
  }

  function inPhraseList(byLang, normalized, lang) {
    if (byLang.en.has(normalized)) return true;
    return !!(
      lang &&
      lang !== 'en' &&
      Object.prototype.hasOwnProperty.call(byLang, lang) &&
      byLang[lang].has(normalized)
    );
  }

  const isDomVisibleEligible =
    helpers && typeof helpers.isDomVisibleEligible === 'function'
      ? helpers.isDomVisibleEligible
      : null;
  const getVisibilityHintsInfo =
    helpers && typeof helpers.getVisibilityHintsInfo === 'function'
      ? helpers.getVisibilityHintsInfo
      : null;

  const HIDING_HINTS = ['offscreen', 'clipped', 'opacityZero', 'zeroSize'];

  // ACT's "visible": rendered, and not hidden by one of the visually-hidden
  // CSS patterns. A label the user cannot read provides no visual context,
  // however well it is wired up programmatically.
  function isVisible(el) {
    if (!el) return false;
    if (isDomVisibleEligible) {
      try {
        const vis = isDomVisibleEligible(el, ctx, {
          visibilityMode: 'styleOnly',
          disableGeometry: true
        });
        if (vis && vis.eligible === false) return false;
      } catch {
        // treat as rendered
      }
    }
    if (getVisibilityHintsInfo) {
      try {
        const info = getVisibilityHintsInfo(el, ctx);
        const hints = (info && info.hints) || [];
        for (const hint of HIDING_HINTS) {
          if (hints.indexOf(hint) !== -1) return false;
        }
      } catch {
        // treat as visible
      }
    }
    return true;
  }

  function getReferencedElements(el, attr) {
    const raw = normalizeWs(dom.get(el, 'getAttribute') && dom.getAttribute(el, attr));
    if (!raw) return [];
    const out = [];
    for (const refId of raw.split(/\s+/).filter(Boolean)) {
      try {
        const ref = helpers.getElementByIdInTree(el, refId);
        if (ref) out.push(ref);
      } catch {
        // ignore an unusable reference
      }
    }
    return out;
  }

  // Index of `<label for="...">` elements by their `for` value, built once
  // per tree (not the native `el.labels`, deliberately -- see
  // getNativeLabels). A label labels a control in its own tree only: the
  // document, or the shadow root both are in.
  const labelsByForIdByTree = new Map();
  function labelsByForIdIn(tree) {
    let labelsByForId = labelsByForIdByTree.get(tree);
    if (labelsByForId) return labelsByForId;
    labelsByForId = new Map();
    labelsByForIdByTree.set(tree, labelsByForId);
    try {
      for (const label of dom.querySelectorAll(tree, 'label[for]')) {
        const forVal = normalizeWs(dom.getAttribute(label, 'for'));
        if (!forVal) continue;
        const bucket = labelsByForId.get(forVal);
        if (bucket) bucket.push(label);
        else labelsByForId.set(forVal, [label]);
      }
    } catch {
      // labelsByForId stays empty; getNativeLabels still has the wrapping-label check
    }
    return labelsByForId;
  }

  // Per HTML's label-control algorithm, a wrapping <label> with no `for`
  // attribute is associated with its own FIRST labelable descendant only --
  // these are exactly the tags that count (input excluding type=hidden,
  // which FIELD_SELECTOR already excludes from `el` itself, but a wrapping
  // label could still wrap a hidden input ahead of the real field).
  const LABELABLE_SELECTOR =
    'input:not([type="hidden"]), select, textarea, button, meter, output, progress';

  // The native `el.labels` accessor is spec-correct but, in this engine's
  // supported Node/jsdom runtime (see tests/node-runtime-parity.test.js),
  // jsdom implements it as a live query that walks the WHOLE document on
  // every access, and for every `<label for>` it passes, calls `.control`
  // -- itself another whole-document walk to resolve that id (jsdom's
  // form-controls.js getLabelsForLabelable / HTMLLabelElement-impl.js
  // `get control`). Called once per field, that's the O(fields * document
  // size) cost that used to dominate this rule under jsdom (a real browser
  // maintains an internal id index, so this cost is jsdom-specific, but
  // jsdom is a real, tested runtime for this engine, not just a benchmark
  // artifact). A `for`-attribute index built once above, plus a bounded
  // `closest('label')` walk, answers the same question in O(1) amortized
  // per field instead.
  function getNativeLabels(el) {
    const labels = [];
    const idVal = normalizeWs(dom.get(el, 'getAttribute') && dom.getAttribute(el, 'id'));
    if (idVal) {
      let tree = document;
      try {
        const root = dom.getRootNode(el);
        if (root && typeof dom.get(root, 'getElementById') === 'function') tree = root;
      } catch {
        // keep the document
      }
      const forLabels = labelsByForIdIn(tree).get(idVal);
      if (forLabels) {
        for (const label of forLabels) labels.push(label);
      }
    }
    try {
      const wrapping = dom.get(el, 'closest') ? dom.closest(el, 'label') : null;
      const hasForAttr = !!(
        wrapping &&
        dom.get(wrapping, 'hasAttribute') &&
        dom.hasAttribute(wrapping, 'for')
      );
      if (wrapping && !hasForAttr && labels.indexOf(wrapping) === -1) {
        let firstControl = null;
        try {
          firstControl = dom.get(wrapping, 'querySelector')
            ? dom.querySelector(wrapping, LABELABLE_SELECTOR)
            : null;
        } catch {
          firstControl = null;
        }
        if (firstControl === el) labels.push(wrapping);
      }
    } catch {
      // ignore
    }
    return labels;
  }

  // The programmatic labels of a field, per ACT: aria-labelledby targets when
  // present, otherwise the <label> elements associated with it. aria-label is
  // left out on purpose; see the header comment.
  function getVisibleLabelText(el) {
    const referenced = getReferencedElements(el, 'aria-labelledby');
    const labels = referenced.length ? referenced : getNativeLabels(el);
    const parts = [];
    let hiddenParts = 0;
    for (const label of labels) {
      const text = normalizeWs(dom.textContent(label));
      if (!text) continue;
      if (isVisible(label)) parts.push(text);
      else hiddenParts += 1;
    }
    return { text: normalizeWs(parts.join(' ')), hiddenParts };
  }

  const headings = (() => {
    try {
      return Array.prototype.slice
        .call(dom.querySelectorAll(document, HEADING_SELECTOR))
        .filter((h) => isTagOrRole(h, HEADING_TAGS, ['heading']));
    } catch {
      return [];
    }
  })();

  // Each element's place in the document's tree order, read once.
  // Chromium answers compareDocumentPosition by walking siblings, so a
  // comparison per field and heading made this rule quadratic on a form
  // whose fields are siblings; their places are compared instead. An
  // element without one (in a shadow tree) is compared as before.
  let treeOrder = null;
  function treeOrderOf(node) {
    if (!treeOrder) {
      treeOrder = new Map();
      try {
        const all = dom.querySelectorAll(document, '*');
        for (let i = 0; i < all.length; i++) treeOrder.set(all[i], i);
      } catch {}
    }
    const p = treeOrder.get(node);
    return p === undefined ? -1 : p;
  }

  function precedes(a, b) {
    const pa = treeOrderOf(a);
    const pb = treeOrderOf(b);
    if (pa >= 0 && pb >= 0) return pa < pb;
    try {
      // DOCUMENT_POSITION_PRECEDING (2) on b relative to a.
      return !!(dom.compareDocumentPosition(b, a) & 2);
    } catch {
      return false;
    }
  }

  // Nearest preceding *visible* heading text, per field. Precomputed below
  // (once `fields` is built) via a single document-order sweep rather than
  // scanning the full `headings` array backward for every field: `headings`
  // and `fields` are each already in document order (both come from
  // querySelectorAll/queryAllSmart), so a two-pointer merge answers every
  // field in one O(fields + headings) pass instead of the O(fields *
  // headings) pairwise compareDocumentPosition/isVisible calls a per-field
  // backward scan requires -- the dominant cost on heading/form-heavy pages.
  const nearestVisibleHeadingByField = new Map();
  function nearestVisibleHeadingText(el) {
    return nearestVisibleHeadingByField.get(el) || '';
  }

  function fieldsetLegendText(el) {
    let fieldset;
    try {
      fieldset = dom.get(el, 'closest') ? dom.closest(el, 'fieldset') : null;
    } catch {
      fieldset = null;
    }
    // Bounded as a safety net only: a walk up a real tree always ends.
    for (let steps = 0; fieldset && steps < 100000; steps++) {
      let legend;
      try {
        legend = dom.querySelector(fieldset, 'legend');
      } catch {
        legend = null;
      }
      if (legend && isVisible(legend)) {
        const text = normalizeWs(dom.textContent(legend));
        if (text) return text;
      }
      try {
        fieldset = dom.parentElement(fieldset)
          ? dom.closest(dom.parentElement(fieldset), 'fieldset')
          : null;
      } catch {
        fieldset = null;
      }
    }
    return '';
  }

  // A table row or list item carries its own context (the product name a
  // repeated "Quantity" field belongs to), so it takes part in the key.
  // `row.textContent` serializes the whole row subtree, so it's memoized per
  // row element -- several fields (one per column) commonly share a row.
  const rowTextCache = new Map();
  function rowContextText(el, labelText) {
    let row;
    try {
      row = closestRow(el);
    } catch {
      row = null;
    }
    if (!row || !isVisible(row)) return '';
    let text = rowTextCache.get(row);
    if (text === undefined) {
      text = normalizeWs(dom.textContent(row));
      rowTextCache.set(row, text);
    }
    if (!text) return '';
    return normalizeWs(text.split(labelText).join(' '));
  }

  // A radio button's or checkbox's options ("Yes", "No") are told apart by
  // the question their group answers, often a plain paragraph above them
  // rather than a legend or a heading. That question is read from two
  // places: the name of an enclosing role=radiogroup or role=group, and
  // the visible text of the smallest element holding every field of the
  // group (same name, same form) and no other field, less the options'
  // own labels.
  const CHOICE_ROLES = ['radio', 'checkbox'];
  const CHOICE_GROUP_ROLES = ['radiogroup', 'group'];
  const SKIPPED_TEXT_TAGS = ['script', 'style', 'template', 'noscript'];

  function isChoiceField(el) {
    if (String(dom.localName(el) || '').toLowerCase() === 'input') {
      const type = String(dom.getAttribute(el, 'type') || '')
        .trim()
        .toLowerCase();
      return type === 'radio' || type === 'checkbox';
    }
    return hasResolvedRole(el, CHOICE_ROLES);
  }

  function choiceGroupName(el) {
    let cur = dom.parentElement(el);
    // Bounded as a safety net only: a walk up a real tree always ends.
    for (let steps = 0; cur && steps < 100000; steps++) {
      if (hasResolvedRole(cur, CHOICE_GROUP_ROLES)) {
        try {
          const info = helpers.getAccessibleNameInfo(cur, ctx);
          return normalizeWs(info && info.value);
        } catch {
          return '';
        }
      }
      cur = dom.parentElement(cur);
    }
    return '';
  }

  // The radio buttons and checkboxes of each tree, by form owner and name.
  const choiceGroupsByTree = new Map();
  function choiceGroupMembers(el) {
    const name = normalizeWs(dom.getAttribute(el, 'name'));
    if (!name || String(dom.localName(el) || '').toLowerCase() !== 'input') return null;
    let tree;
    try {
      tree = dom.getRootNode(el);
    } catch {
      return null;
    }
    let byForm = choiceGroupsByTree.get(tree);
    if (!byForm) {
      byForm = new Map();
      choiceGroupsByTree.set(tree, byForm);
      try {
        for (const input of dom.querySelectorAll(tree, 'input[name]')) {
          if (!isChoiceField(input)) continue;
          const inputName = normalizeWs(dom.getAttribute(input, 'name'));
          if (!inputName) continue;
          const form = dom.get(input, 'form') || null;
          let byName = byForm.get(form);
          if (!byName) byForm.set(form, (byName = new Map()));
          const members = byName.get(inputName);
          if (members) members.push(input);
          else byName.set(inputName, [input]);
        }
      } catch {
        // no groups in this tree
      }
    }
    const byName = byForm.get(dom.get(el, 'form') || null);
    return (byName && byName.get(name)) || null;
  }

  // Visible text under `root`, leaving out the subtrees in `skip`.
  function visibleTextUnder(root, skip) {
    const parts = [];
    const stack = [root];
    for (let budget = 20000; stack.length && budget > 0; budget--) {
      const node = stack.pop();
      const type = dom.nodeType(node);
      if (type === 3) {
        parts.push(String(dom.nodeValue(node) || ''));
        continue;
      }
      if (type !== 1) continue;
      if (node !== root) {
        if (skip.has(node)) continue;
        if (SKIPPED_TEXT_TAGS.includes(String(dom.localName(node) || '').toLowerCase())) continue;
        if (!isVisible(node)) continue;
      }
      const children = [];
      for (let c = dom.firstChild(node); c; c = dom.nextSibling(c)) children.push(c);
      for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
    }
    return normalizeWs(parts.join(' '));
  }

  // How many fields (FIELD_SELECTOR and isField) each element holds, as
  // querySelectorAll finds them under it: in its own tree, itself left
  // out. Counted once per tree, so a page of many single checkboxes does
  // not search the whole form again for each of them.
  const fieldCountsByTree = new Map();
  function fieldCountsIn(node) {
    const tree = dom.getRootNode(node);
    let counts = fieldCountsByTree.get(tree);
    if (counts) return counts;
    counts = new Map();
    for (const f of dom.querySelectorAll(tree, FIELD_SELECTOR)) {
      if (!isField(f)) continue;
      for (let a = dom.parentElement(f); a; a = dom.parentElement(a)) {
        counts.set(a, (counts.get(a) || 0) + 1);
      }
    }
    fieldCountsByTree.set(tree, counts);
    return counts;
  }

  const groupQuestionCache = new Map();
  function choiceGroupContainerText(members) {
    if (groupQuestionCache.has(members)) return groupQuestionCache.get(members);
    let text = '';
    try {
      const skip = new Set(members);
      for (const m of members) {
        for (const label of getReferencedElements(m, 'aria-labelledby')) skip.add(label);
        for (const label of getNativeLabels(m)) skip.add(label);
      }
      // The members a field search under an ancestor of them all finds.
      const memberFields = new Set(
        members.filter((m) => {
          try {
            return dom.matches(m, FIELD_SELECTOR) && isField(m);
          } catch {
            return false;
          }
        })
      );
      let cur = dom.parentElement(members[0]);
      const counts = cur ? fieldCountsIn(cur) : null;
      // Bounded as a safety net only: a walk up a real tree always ends.
      for (let steps = 0; cur && steps < 100000; steps++) {
        if (members.every((m) => dom.contains(cur, m))) {
          // A field under cur other than the members (cur holds them all).
          const others =
            (counts.get(cur) || 0) > memberFields.size - (memberFields.has(cur) ? 1 : 0);
          if (others) break;
          // An element holding nothing but the options says nothing more:
          // the question is in the next one up.
          text = visibleTextUnder(cur, skip);
          if (text) break;
        }
        cur = dom.parentElement(cur);
      }
    } catch {
      text = '';
    }
    groupQuestionCache.set(members, text);
    return text;
  }

  function choiceQuestionText(el) {
    if (!isChoiceField(el)) return '';
    const members = choiceGroupMembers(el);
    const own = members && members.indexOf(el) !== -1 ? choiceGroupContainerText(members) : '';
    return normalizeWs(`${choiceGroupName(el)} ${own}`);
  }

  function contextKey(el, labelText) {
    const group = fieldsetLegendText(el) || nearestVisibleHeadingText(el);
    return `${normalize(group)}##${normalize(rowContextText(el, labelText))}##${normalize(choiceQuestionText(el))}`;
  }

  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart(FIELD_SELECTOR, { internalsRoles: true })
    : helpers.queryAll(FIELD_SELECTOR);

  const fields = [];
  for (const el of nodes) {
    if (!el || dom.nodeType(el) !== 1) continue;
    if (!isField(el)) continue;
    if (!isVisible(el)) continue;

    const label = getVisibleLabelText(el);
    const labelText = label.text;
    if (!labelText) continue; // no visible label to judge, a different rule's concern

    fields.push({
      el,
      labelText,
      normalized: normalize(labelText),
      hiddenParts: label.hiddenParts
    });
  }

  // Populate nearestVisibleHeadingByField (declared above nearestVisibleHeadingText)
  // via a single two-pointer sweep instead of, per field, scanning the full
  // `headings` array backward and calling compareDocumentPosition/isVisible
  // against every one of them -- the O(fields * headings) cost that used to
  // dominate this rule (and the whole engine) on heading/form-heavy pages.
  //
  // Two correctness precautions this needs, since a two-pointer merge only
  // works over sequences that are BOTH already in real document order:
  //
  // 1. A field inside a shadow root has no document-order relationship to
  //    any heading at all: per the DOM spec, compareDocumentPosition
  //    between nodes in different trees returns an implementation-specific
  //    (not document-order-derived) PRECEDING/FOLLOWING bit. Merging it in
  //    would be meaningless and could even desync the sweep for later
  //    fields, so it's filtered out up front and always answered '' --
  //    matching the "no light-DOM heading can be this field's visible
  //    context" reading rather than trusting that arbitrary bit.
  // 2. `fields` (from queryAllSmart) is NOT guaranteed to be globally
  //    document-order: it's built root by root (see resolveContextRoots),
  //    and a multi-region `engineOptions.contextSelector` array is resolved
  //    in the CALLER's array order, not sorted by document position. A
  //    fresh copy is sorted by real position before the sweep so the merge
  //    is correct regardless of contextSelector's region order (this is a
  //    cheap O(k log k) sort, not the O(n*m) cost being fixed).
  {
    const orderedFields = [];
    for (const field of fields) {
      let sameRoot;
      try {
        sameRoot =
          typeof dom.get(field.el, 'getRootNode') !== 'function' ||
          dom.getRootNode(field.el) === document;
      } catch {
        sameRoot = true;
      }

      if (!sameRoot) {
        nearestVisibleHeadingByField.set(field.el, '');
        continue;
      }
      orderedFields.push(field);
    }

    const placed = orderedFields.every((field) => treeOrderOf(field.el) >= 0);
    orderedFields.sort((a, b) => {
      if (placed) return treeOrderOf(a.el) - treeOrderOf(b.el);
      try {
        const bits = dom.compareDocumentPosition(a.el, b.el);
        if (bits & 4) return -1; // b follows a
        if (bits & 2) return 1; // b precedes a
      } catch {
        /* ignore -- treat as equal/unordered */
      }
      return 0;
    });

    let hIdx = 0;
    let current = '';
    for (const field of orderedFields) {
      while (hIdx < headings.length && precedes(headings[hIdx], field.el)) {
        const heading = headings[hIdx];
        hIdx += 1;
        if (!isVisible(heading)) continue;
        const text = normalizeWs(dom.textContent(heading));
        if (text) current = text;
      }
      nearestVisibleHeadingByField.set(field.el, current);
    }
  }

  if (!fields.length) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  // Group by label text plus the visible context that would tell two
  // same-named fields apart.
  const byKey = new Map();
  for (const field of fields) {
    // Defined, not assigned: a read-only key on Object.prototype refuses
    // none (round 12, F12-4).
    Object.defineProperty(field, 'key', {
      value: `${field.normalized}||${contextKey(field.el, field.labelText)}`,
      writable: true,
      enumerable: true,
      configurable: true
    });
    const bucket = byKey.get(field.key);
    if (bucket) bucket.push(field);
    else byKey.set(field.key, [field]);
  }

  // A native field's form owner and shape, read from attributes (a form's
  // `action` and `name` properties can be shadowed by its own fields).
  function attr(el, name) {
    try {
      return normalizeWs(dom.getAttribute(el, name));
    } catch {
      return '';
    }
  }
  function shapeOf(el) {
    let form = null;
    try {
      form = dom.get(el, 'form') || null;
    } catch {}
    const tag = String(dom.localName(el) || '').toLowerCase();
    const type = tag === 'input' ? attr(el, 'type').toLowerCase() || 'text' : tag;
    return { form, name: attr(el, 'name'), type, action: form ? attr(form, 'action') : '' };
  }

  // Which way a set of fields sharing a label points: copies of one widget
  // (each in a form of its own, same name, type and action: a header and a
  // footer search box) serve one purpose; distinct fields of one form
  // (different names) with nothing visible apart are G131's shape. Radio
  // buttons and checkboxes are left out: their question may be in text the
  // context doesn't reach, such as a group with no element of its own.
  //
  // Worked out once per set: every field of a set shares it, so working it
  // out per field made a page of same-labelled fields quadratic.
  const duplicateLeanCache = new Map();
  function duplicateLean(shared) {
    if (!duplicateLeanCache.has(shared)) duplicateLeanCache.set(shared, readDuplicateLean(shared));
    return duplicateLeanCache.get(shared);
  }
  function readDuplicateLean(shared) {
    const shapes = shared.map((f) => shapeOf(f.el));
    if (shapes.some((x) => !x.form)) return null;
    const forms = new Set(shapes.map((x) => x.form));
    const first = shapes[0];
    if (
      forms.size === shapes.length &&
      shapes.every(
        (x) => x.name === first.name && x.type === first.type && x.action === first.action
      )
    ) {
      return { toward: 'pass', sameForm: false, sameName: true };
    }
    const names = shapes.map((x) => x.name);
    if (
      forms.size === 1 &&
      names.every(Boolean) &&
      new Set(names).size === names.length &&
      shapes.every((x) => x.type !== 'radio' && x.type !== 'checkbox')
    ) {
      return { toward: 'fail', sameForm: true, sameName: false };
    }
    return null;
  }

  // A combobox and its own popup (a listbox, tree, grid or dialog it
  // controls or owns, or that names the combobox in its own aria-controls
  // or aria-owns) are one field: the authoring practices label both with
  // the same element, and a person sees one control. They are never each
  // other's duplicate.
  const POPUP_ROLES = ['listbox', 'tree', 'grid', 'dialog'];
  function idrefTargets(el, name) {
    try {
      const value = dom.getAttribute(el, name);
      if (!value) return [];
      return helpers.resolveIdRefs(value, ctx, {}, el).refs || [];
    } catch {
      return [];
    }
  }
  function roleOf(el) {
    try {
      return helpers.aria.getAuthorRole(el) || '';
    } catch {
      return '';
    }
  }
  // Each combobox field's popup fields, both ways round, worked out once:
  // only fields with one of these roles take part.
  const popupPartners = new Map();
  function pair(x, y) {
    if (!popupPartners.has(x)) popupPartners.set(x, new Set());
    popupPartners.get(x).add(y);
  }
  {
    const fieldEls = new Set(fields.map((f) => f.el));
    for (const field of fields) {
      const role = roleOf(field.el);
      const isCombo = role === 'combobox';
      if (!isCombo && !POPUP_ROLES.includes(role)) continue;
      for (const target of [
        ...idrefTargets(field.el, 'aria-controls'),
        ...idrefTargets(field.el, 'aria-owns')
      ]) {
        if (target === field.el || !fieldEls.has(target)) continue;
        const targetRole = roleOf(target);
        if (isCombo ? POPUP_ROLES.includes(targetRole) : targetRole === 'combobox') {
          pair(field.el, target);
          pair(target, field.el);
        }
      }
    }
  }

  const occurrences = [];
  const fieldNames = new Map();
  function describeField(f) {
    if (!fieldNames.has(f)) {
      const fid = String(dom.getAttribute(f.el, 'id') || '').trim();
      const fname = String(dom.getAttribute(f.el, 'name') || '').trim();
      const tagged = fid ? `#${fid}` : helpers.describeElement(f.el);
      fieldNames.set(f, fname ? `${tagged} (name="${fname}")` : tagged);
    }
    return fieldNames.get(f);
  }

  for (const field of fields) {
    const isPlaceholder = inPhraseList(
      PLACEHOLDER_LABEL_TEXT,
      field.normalized,
      primaryLangOf(field.el)
    );
    const bucket = byKey.get(field.key) || [];
    const partners = popupPartners.get(field.el);
    const shared =
      partners && bucket.length > 1 ? bucket.filter((f) => !partners.has(f.el)) : bucket;
    // A label of punctuation alone ("*", ":") has no words to share: the
    // trailing marks normalize drops leave it empty, so "*" and ":" read as
    // one label. Whatever it lacks, it is not another field's label.
    const isDuplicate = shared.length > 1 && /[\p{L}\p{N}]/u.test(field.normalized);
    const isPartiallyHidden = field.hiddenParts > 0;

    if (!isPlaceholder && !isDuplicate && !isPartiallyHidden) continue;

    const reasonCode = isPlaceholder
      ? 'PLACEHOLDER_LABEL_TEXT'
      : isDuplicate
        ? 'DUPLICATE_LABEL_TEXT'
        : 'PARTIALLY_HIDDEN_LABEL';

    let lean = null;
    if (reasonCode === 'PLACEHOLDER_LABEL_TEXT') {
      if (inPhraseList(TEMPLATE_ONLY_LABEL_TEXT, field.normalized, primaryLangOf(field.el))) {
        lean = {
          toward: 'fail',
          why: 'The label is a phrase only a template leaves behind, which names no field’s purpose.',
          signals: [{ signal: 'template-only-phrase', value: true }],
          caution: 'A tool page, such as a form builder, can have a field really called "Label".',
          i18n: {
            whyKey: 'formControlLabelQuality_lean_why_placeholder',
            cautionKey: 'formControlLabelQuality_lean_caution_placeholder'
          }
        };
      }
    } else if (reasonCode === 'DUPLICATE_LABEL_TEXT') {
      const d = duplicateLean(shared);
      if (d) {
        lean = {
          toward: d.toward,
          why:
            d.toward === 'pass'
              ? 'The fields sharing the label are copies of one widget, each in its own form with the same name, type and action, so they serve the same purpose.'
              : 'The fields sharing the label are different fields of one form, with different names, and nothing visible tells them apart.',
          signals: [
            { signal: 'same-form-owner', value: d.sameForm },
            { signal: 'same-name-attribute', value: d.sameName }
          ],
          caution:
            d.toward === 'pass'
              ? 'Copies of a widget can still differ in purpose if their forms send different hidden values.'
              : 'Visible text the rule does not read, such as a caption in a styled block, may tell the fields apart.',
          i18n: {
            whyKey: `formControlLabelQuality_lean_why_duplicate${d.toward === 'pass' ? 'Widget' : 'Fields'}`,
            cautionKey: `formControlLabelQuality_lean_caution_duplicate${d.toward === 'pass' ? 'Widget' : 'Fields'}`
          }
        };
      }
    }

    const eligInfo = helpers.getEligibilityInfo
      ? (() => {
          try {
            return helpers.getEligibilityInfo(field.el, ctx, { targetSet: 'acc' });
          } catch {
            return null;
          }
        })()
      : null;

    // The other fields with this label, the first three, named with their
    // name attribute: the evidence the reviewer weighs. Each field is
    // described once, so a page of many alike fields stays linear.
    const otherFields = [];
    if (isDuplicate) {
      for (const f of shared) {
        if (f === field) continue;
        if (otherFields.length === 3) break;
        otherFields.push(describeField(f));
      }
    }
    const others = otherFields.join(', ') + (shared.length - 1 > 3 ? ', …' : '');
    // The label as quoted in the message and its details, capped.
    const shownLabel = helpers.quoteText(field.labelText);
    const summaryByReason = {
      PLACEHOLDER_LABEL_TEXT: `This field's visible label ("${shownLabel}") is a placeholder rather than a description of what the field is for.`,
      DUPLICATE_LABEL_TEXT: `This field's visible label ("${shownLabel}") is also the label of ${others}, with no visible heading, legend or row text telling them apart.`,
      PARTIALLY_HIDDEN_LABEL: `This field's label is split: "${shownLabel}" is what renders, while ${field.hiddenParts} other part(s) of the label are hidden from sight.`
    };
    const hintByReason = {
      PLACEHOLDER_LABEL_TEXT:
        'Replace the label with one naming the information the field collects.',
      DUPLICATE_LABEL_TEXT:
        'Give each field a label of its own, or put the distinguishing context on screen: a visible heading or a fieldset legend above each group.',
      PARTIALLY_HIDDEN_LABEL:
        'Confirm the visible part alone identifies the field, or make the rest of the label visible.'
    };
    const SUMMARY_KEY_BY_REASON = {
      PLACEHOLDER_LABEL_TEXT: 'formControlLabelQuality_summary_cantTell_placeholder',
      DUPLICATE_LABEL_TEXT: 'formControlLabelQuality_summary_cantTell_duplicateOthers',
      PARTIALLY_HIDDEN_LABEL: 'formControlLabelQuality_summary_cantTell_partiallyHidden'
    };
    const HINT_KEY_BY_REASON = {
      PLACEHOLDER_LABEL_TEXT: 'formControlLabelQuality_hint_cantTell_placeholder',
      DUPLICATE_LABEL_TEXT: 'formControlLabelQuality_hint_cantTell_duplicate',
      PARTIALLY_HIDDEN_LABEL: 'formControlLabelQuality_hint_cantTell_partiallyHidden'
    };

    occurrences.push(
      helpers.reportOccurrence(field.el, {
        summary: summaryByReason[reasonCode],
        hint: hintByReason[reasonCode],
        i18n: {
          summaryKey: SUMMARY_KEY_BY_REASON[reasonCode],
          hintKey: HINT_KEY_BY_REASON[reasonCode],
          params: {
            label: shownLabel,
            count: String(shared.length - 1),
            hiddenCount: String(field.hiddenParts),
            others
          }
        },
        ...(lean ? { lean } : {}),
        data: {
          details: {
            reasonCode,
            label: shownLabel,
            sharedWith: isDuplicate ? shared.length - 1 : 0,
            ...(isDuplicate ? { sharedWithFields: otherFields } : {}),
            hiddenLabelParts: field.hiddenParts
          },
          visibilityFilter: eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] }
        }
      })
    );
  }

  if (occurrences.length) {
    return {
      ruleId: rule.ruleId,
      outcome: 'cantTell',
      severity: rule.defaultSeverity || 'serious',
      occurrences
    };
  }

  return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage };
