/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check aria-prohibited-attr
 * @atomic true
 * @summary Certain ARIA naming attributes are explicitly prohibited on specific roles
 * @standard WCAG 2.2
 * @sc 4.1.2
 * @applicability
 *   Applies to (a) elements whose explicit, valid role is one of the ARIA
 *   1.2 roles with a documented "Prohibited ARIA States and Properties"
 *   list for naming attributes (pure text-semantics / non-naming
 *   structural roles: caption, code, deletion, emphasis, generic,
 *   insertion, mark, none, paragraph, presentation, strong, subscript,
 *   suggestion, superscript, time), plus a native element with no valid
 *   explicit role whose implicit role (HTML-AAM) is one of them: <caption>
 *   (caption), <p> (paragraph), <code> (code), <strong> (strong), <em>
 *   (emphasis), <time> (time), <del> and <s> (deletion), <ins>
 *   (insertion), <sub> (subscript), <sup> (superscript), <mark> (mark),
 *   and (b) elements with no role at all:
 *   native HTML tags verified to carry no implicit role other than generic
 *   (such as <div>, <span>, <b> and <small>), or any autonomous
 *   custom element (a hyphenated, author-defined tag per the Custom
 *   Elements spec), or an <a> without href, which HTML-AAM maps to generic.
 *   In both cases, only elements that
 *   also carry aria-label or aria-labelledby, and that are in the
 *   accessibility tree: aria-hidden content has no name to lose.
 *   A custom element whose ElementInternals give it a role
 *   (this.attachInternals().role) is judged by that role, its default role:
 *   one of the roles above puts it in (a), any other keeps it out of (b).
 *   Where that role can't be known (the internals are private, or the
 *   element is not defined yet), it stays in (b) and is asked about.
 * @expectation
 *   Prohibited attributes must not be present on (a); for (b), the naming
 *   attribute is at best unreliable (nothing accessible-name-aware to hang
 *   it off) and at worst silently ignored by assistive technology. A
 *   roleless element whose own content already gives it a name is
 *   reported as CANTTELL, since the attribute may be a deliberate override;
 *   one with no other source for a name FAILs where something shows it is a
 *   control, and is CANTTELL otherwise, or where it is a custom element whose
 *   role can't be known: WCAG 4.1.2 asks a role of a control, and what else
 *   the element is for, such as an icon (WCAG 1.1.1), a person has to see. A
 *   click handler that does something, a tabindex of 0 or more, or a
 *   misspelled role of a control shows it is one. The same holds for (a): an
 *   element whose own text already names it loses nothing WCAG requires for
 *   certain when the prohibited label is ignored, so the WAI-ARIA violation
 *   is reported at CANTTELL (ACT kb1m8s maps it to WAI-ARIA, with SC 1.3.1
 *   only as a secondary requirement); without such text it FAILs where
 *   something shows it is a control, and is CANTTELL otherwise. A role
 *   description on generic or on an element with no role refines no control,
 *   so it is a WAI-ARIA violation reported at CANTTELL whatever the content.
 *   Inside a control named from its content (a link, a button, a tab...), the
 *   label may be part of that control's name: it is CANTTELL where the control
 *   has no aria-label or aria-labelledby and its text lacks a word of the
 *   label, and not reported otherwise.
 * @reports
 *   - `attr`: the naming attribute found, `aria-label` or
 *     `aria-labelledby`.
 *   - `role`: the role that prohibits it; `null` on an element with no role.
 * @reason-codes
 *   - `ARIA_ATTR_PROHIBITED` (fail, cantTell): aria-label or aria-labelledby
 *     on an element whose role cannot be named, such as paragraph, generic or
 *     presentation, or a role description on generic. It fails on a control
 *     with no other source for a name, and is asked about where its own text
 *     already names it, or for a role description.
 *     Basis: WAI-ARIA 1.2 prohibited states and properties (MUST); ACT
 *     kb1m8s; WCAG 4.1.2.
 *   - `ARIA_ATTR_PROHIBITED_CONTROL_UNKNOWN` (cantTell): a naming attribute
 *     on an element whose role cannot be named, with no text of its own, where
 *     nothing shows whether it is a control.
 *     It leans fail when the element draws an image: what the label says of
 *     it may reach nobody who can't see it.
 *     Basis: WCAG 4.1.2 (not settled); WCAG 1.1.1 (not settled); ACT kb1m8s;
 *     WAI-ARIA 1.2 prohibited states and properties.
 *   - `ARIA_ATTR_PROHIBITED_ROLELESS` (fail, cantTell): a naming attribute on
 *     a control with no role and no other source for a name (fail), or a role
 *     description on an element with no role (cantTell: it refines no
 *     control).
 *     Basis: WAI-ARIA 1.2 generic (MUST); HTML-AAM; ACT kb1m8s; WCAG 4.1.2.
 *   - `ARIA_ATTR_PROHIBITED_ROLELESS_NEEDS_REVIEW` (cantTell): a naming
 *     attribute on an element with no role whose own text gives it a name, so
 *     the attribute may be a deliberate override.
 *     It leans pass when the label's words already appear, in order, in the
 *     element's text, and fail when the label has words the text lacks.
 *     Basis: WCAG 4.1.2 (not settled); ACT kb1m8s; WAI-ARIA 1.2 generic.
 *   - `ARIA_ATTR_PROHIBITED_ROLELESS_CONTROL_UNKNOWN` (cantTell): a naming
 *     attribute on an element with no role and no text of its own, where
 *     nothing shows whether it is a control.
 *     It leans fail when the element draws an image: what the label says of
 *     it may reach nobody who can't see it.
 *     Basis: WCAG 4.1.2 (not settled); WCAG 1.1.1 (not settled); ACT kb1m8s;
 *     WAI-ARIA 1.2 generic.
 *   - `ARIA_ATTR_PROHIBITED_NO_HREF` (cantTell): a label on an <a> without
 *     href and with no text of its own, where nothing shows whether it is a
 *     control.
 *     Basis: WCAG 4.1.2 (not settled); F59 (not settled); HTML-AAM.
 *   - `ARIA_ATTR_PROHIBITED_IN_CONTROL` (cantTell): a label on an element that
 *     can't be named, inside a link, button or other control named from its
 *     content, with a word the control's text lacks.
 *     Basis: WCAG 4.1.2 (not settled); ACT kb1m8s; WAI-ARIA 1.2 generic.
 *   - `role_internals` (cantTell): a label on a custom element with no role
 *     attribute and no text of its own, which may get a role from its script:
 *     its ElementInternals can't be read, or it is not defined yet.
 *     Basis: WCAG 4.1.2 (not settled); HTML ElementInternals (not settled).
 * @implementation-notes
 * - Scoped to the single, well-established prohibition class
 *   (naming attributes on pure text-semantics roles) rather than an
 *   exhaustive per-role prohibited-attribute table; see
 *   src/core/aria-helpers.js file header for this engine's confidence-
 *   scoping rationale. The 14-role list comes from the W3C WAI-ARIA 1.2
 *   spec's §5.2.8.6 "Roles which cannot be named"; only roles/attrs with
 *   high confidence from the spec text are included, since a wrong entry
 *   here causes a false-positive fail.
 * - The pre-existing presentation-role-conflict rule already treats
 *   aria-label/aria-labelledby as conflicting on presentation/none, but at
 *   manual/cantTell confidence across a broad attribute list; this rule's
 *   narrower, unambiguous naming-prohibition case fires as a hard,
 *   WCAG-normative fail instead, matching this engine's "one rule = one
 *   normative decision" pattern.
 * - Excludes `definition`/`term` on purpose, despite both appearing on
 *   MDN's aria-label "not supported" list: both support name from author
 *   (`nameFrom: ['author']` for definition, `['author', 'contents']` for
 *   term), and the W3C spec's §5.2.8.4 "Roles Supporting Name From Author"
 *   index lists both by name.
 * - Gated on isIncludedInAccessibilityTree, as ACT kb1m8s is: a label no
 *   assistive technology can reach is not lost.
 * - Second, independent branch: naming attributes on ROLELESS elements (no
 *   explicit role="", no implicit/native role either), e.g. icon-only
 *   `<span aria-label="...">` tiles with no other accessible-name source.
 *   ROLELESS_NATIVE_TAGS below is a curated, intentionally conservative
 *   list of native tags confirmed to carry no implicit role other than
 *   generic (`<b>`, `<i>`, `<small>`, `<abbr>`..., the same as a bare
 *   `<div>`/`<span>`). The text-level tags HTML-AAM maps to a role that
 *   prohibits a name (`<p>` paragraph, `<strong>` strong, `<em>` emphasis,
 *   `<code>` code, `<mark>` mark, `<time>` time, `<del>`/`<s>` deletion,
 *   `<ins>` insertion, `<sub>` subscript, `<sup>` superscript) are judged
 *   by that role, as role="paragraph" is, with the message naming it;
 *   `<section>`/`<form>`/`<a>` are excluded even though they can also
 *   resolve to no role, because their native role is conditional
 *   (name-dependent/href-dependent) and already has dedicated handling in
 *   `getElementRoleKey`'s `section`/`section[named]`/`header`/
 *   `header[toplevel]` branches that this rule doesn't duplicate.
 *   Two confidence tiers instead of a flat fail: if the element's subtree
 *   already produces a non-empty accessible name from its content (via
 *   `helpers.getContentNameInfo`, same as
 *   link-name-present/button-name-present), the naming attribute might
 *   just be a redundant/intentional override, so it's reported as `cantTell`, not
 *   a hard fail. Only a roleless control with no other accessible-name
 *   source at all is a confident, deterministic `fail`. The
 *   widget-ancestor exemption (skip when the closest real ancestor role is
 *   a "widget"-type role) avoids over-flagging roleless helper spans/divs
 *   used as internal decoration inside a custom composite widget.
 * - The Tier-2 "already has a role, not this branch's concern" guard
 *   validates the explicit role via `isValidConcreteRole` before treating
 *   it as real (matching `getNearestAncestorWithRole`'s own pattern): an
 *   unrecognized role token (e.g. `role="totally-bogus"`) is ignored by
 *   the accessibility tree, not honored, so the element is still
 *   effectively roleless and must still be checked by this branch.
 */

const id = 'aria-prohibited-attr';

const meta = {
  title: 'ARIA naming attributes must not be used on roles that prohibit them',
  description:
    'Checks that aria-label/aria-labelledby are not present on WAI-ARIA roles whose specification explicitly prohibits ARIA naming (e.g. generic, emphasis, strong, paragraph).',
  i18n: {
    titleKey: 'ariaProhibitedAttr_title',
    descriptionKey: 'ariaProhibitedAttr_description'
  },
  helpUrl: null,
  tags: ['wcag2a', 'wcag412', 'aria', 'structure', 'atomic', 'automatic'],
  wcagSc: ['4.1.2'],
  normativeMappings: [
    {
      standard: 'WCAG',
      version: '2.2',
      requirement: '4.1.2',
      title: 'Name, Role, Value',
      conformanceLevel: 'A'
    }
  ],
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'labelProhibited',
      when: 'aria-label, aria-labelledby or aria-roledescription on an element whose role, or lack of one, does not allow it.',
      why: "A screen reader user may not hear the label or role description the attribute gives, though the element's content is still read.",
      i18n: {
        whenKey: 'ariaProhibitedAttr_severity_labelProhibited_when',
        whyKey: 'ariaProhibitedAttr_severity_labelProhibited_why'
      }
    }
  ],
  category: 'robust',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: { facetsBySc: { '4.1.2': ['aria-attr-not-prohibited'] } }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  const ariaHelpers = helpers && helpers.aria ? helpers.aria : null;
  if (!ariaHelpers) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  // Roles whose WAI-ARIA 1.2 definition lists a "Prohibited ARIA States and
  // Properties" entry for naming attributes (these roles must never carry an
  // accessible name). Declared inside runInPage (rather than at module
  // scope) because the build inlines only this function's own source text.
  // See scripts/build-core.js header ("runInPage MUST be self-contained").
  const ROLES_PROHIBITING_NAME = new Set([
    'caption',
    'code',
    'deletion',
    'emphasis',
    'generic',
    'insertion',
    'mark',
    'none',
    'paragraph',
    'presentation',
    'strong',
    'subscript',
    'suggestion',
    'superscript',
    'time'
  ]);

  // WAI-ARIA 1.3 prohibits aria-braillelabel wherever it prohibits a name,
  // since a braille label only stands in for one, and on generic also
  // prohibits a role description, braille or not: there is no role for it to
  // describe. ACT kb1m8s tests all five.
  const PROHIBITED_NAMING_ATTRS = ['aria-label', 'aria-labelledby', 'aria-braillelabel'];
  const PROHIBITED_ROLE_DESCRIPTION_ATTRS = ['aria-roledescription', 'aria-brailleroledescription'];
  function prohibitedAttrsFor(role) {
    return role === 'generic' || role === null
      ? PROHIBITED_NAMING_ATTRS.concat(PROHIBITED_ROLE_DESCRIPTION_ATTRS)
      : PROHIBITED_NAMING_ATTRS;
  }

  const failOccurrences = [];
  const cantTellOccurrences = [];
  let applicableCount = 0;

  const NATIVE_CONTROLS = new Set(['button', 'input', 'select', 'summary', 'textarea']);

  // Whether something shows that el is a control: its tag, a click handler
  // that does something, inline or seen by the listener hook, or a place in
  // the tab order.
  let clickListeners = null;
  function looksOperable(el) {
    const tag = String(dom.localName(el) || '').toLowerCase();
    if (NATIVE_CONTROLS.has(tag) || (tag === 'a' && dom.hasAttribute(el, 'href'))) return true;
    const onclick = String(dom.getAttribute(el, 'onclick') || '').trim();
    if (onclick && !helpers.isNoOpHandler(onclick)) return true;
    const tabindex = helpers.parseHtmlInteger(dom.getAttribute(el, 'tabindex'));
    if (tabindex !== null && tabindex >= 0) return true;
    if (!clickListeners) clickListeners = new Set(helpers.getListenerElements(['click']));
    return clickListeners.has(el);
  }

  // Whether el draws a picture: one inside it, or a background or mask image.
  function drawsImage(el) {
    try {
      if (/^(svg|img|canvas)$/i.test(dom.localName(el))) return true;
      if (dom.querySelector(el, 'svg,img,canvas')) return true;
      const cs = helpers.computedStyle(el);
      return !!cs && /url\(/.test(`${cs.backgroundImage || ''} ${cs.maskImage || ''}`);
    } catch {
      return false;
    }
  }

  // The findings for an element whose role, explicit or implicit, prohibits
  // the attributes in `present`: a fail where something shows it is a control
  // with no other name, else a question.
  // `implicitTag` names the element when the role is its tag's (a <p> is a
  // paragraph), which the message says, as no role attribute shows it.
  function reportProhibited(el, role, present, hasOwnContent, implicitTag) {
    const unnamed = !hasOwnContent && !looksOperable(el);
    const drawn = unnamed && drawsImage(el);
    for (const attr of present) {
      const roleDescription = PROHIBITED_ROLE_DESCRIPTION_ATTRS.includes(attr);
      const controlUnknown = unnamed && !roleDescription;
      const asked = roleDescription || hasOwnContent || controlUnknown;
      (asked ? cantTellOccurrences : failOccurrences).push(
        helpers.reportOccurrence(el, {
          occurrenceOutcome: asked ? 'cantTell' : 'fail',
          summary: implicitTag
            ? `${attr} is prohibited on a <${implicitTag}>, whose role, ${role}, can't be named.`
            : 'This attribute is prohibited on this element’s role.',
          hint: controlUnknown
            ? `If it shows something users need, such as an icon, give it role="img"; if it groups content, role="group"; if users can operate it, that control’s role. Otherwise remove ${attr}.`
            : "Remove this attribute. Elements with this role can't be named, so assistive technology may ignore it.",
          i18n: {
            summaryKey: implicitTag
              ? 'ariaProhibitedAttr_summary_fail_implicitRole'
              : 'ariaProhibitedAttr_summary_fail',
            hintKey: controlUnknown
              ? 'ariaProhibitedAttr_hint_controlUnknown'
              : 'ariaProhibitedAttr_hint_fail',
            params: implicitTag ? { attr, role, element: implicitTag } : { attr, role }
          },
          ...(controlUnknown
            ? {
                uncertainty: {
                  code: 'judgement-required',
                  needed: 'What the element shows or does, and whether its label is needed for it.',
                  evidence: { attribute: attr, role, drawsImage: drawn }
                }
              }
            : {}),
          ...(controlUnknown && drawn
            ? {
                lean: {
                  toward: 'fail',
                  why: 'The element draws an image and has no text, so what its label says may not reach someone who can’t see it.',
                  signals: [{ signal: 'draws-image', value: true }],
                  i18n: { whyKey: 'ariaProhibitedAttr_lean_why_drawsImage' }
                }
              }
            : {}),
          ...(asked && !controlUnknown
            ? {
                uncertainty: {
                  code: 'spec-only',
                  needed: roleDescription
                    ? 'Nothing for a WCAG criterion: the role description refines no role a user operates. Remove it to conform to WAI-ARIA.'
                    : 'Whether the label says something the element’s own text does not, which is lost where it is ignored.',
                  evidence: { attribute: attr, role, hasOwnContent }
                }
              }
            : {}),
          data: {
            details: {
              reasonCode: controlUnknown
                ? 'ARIA_ATTR_PROHIBITED_CONTROL_UNKNOWN'
                : 'ARIA_ATTR_PROHIBITED',
              attr,
              role
            }
          }
        })
      );
    }
  }

  // --- Tier 1: explicit, valid role from the naming-prohibited set ---

  // A native <caption> has the caption role without saying so, and is judged
  // the same way as role="caption"; only one that carries a naming attribute
  // needs visiting.
  const tier1Selector =
    '[role], caption[aria-label], caption[aria-labelledby], caption[aria-braillelabel]';
  // A custom element's internals may give it one of these roles too.
  const roleNodes = helpers.queryAllSmart
    ? helpers.queryAllSmart(tier1Selector, { internalsRoles: true })
    : helpers.queryAll(tier1Selector);

  for (const el of roleNodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;

    const explicitRole = ariaHelpers.getAuthorRole(el);
    let role = explicitRole;
    if (
      (!explicitRole || !ariaHelpers.isValidConcreteRole(explicitRole)) &&
      String(dom.localName(el) || '').toLowerCase() === 'caption'
    ) {
      role = 'caption';
    }
    if (!role || !ROLES_PROHIBITING_NAME.has(role)) continue;

    applicableCount += 1;

    const present = [];
    for (const attr of prohibitedAttrsFor(role)) {
      const v = dom.getAttribute(el, attr);
      if (v != null && String(v).trim() !== '') present.push(attr);
    }

    if (!present.length) continue;

    // As for an element with no role (Tier 2): where the element's own text
    // already gives it a name, an ignored label loses nothing WCAG requires
    // for certain, and a role description describes no control. Both are
    // WAI-ARIA violations asked about; a label on a control with no other
    // name fails.
    const tier1NameInfo = helpers.getContentNameInfo ? helpers.getContentNameInfo(el, ctx) : null;
    const tier1HasContent = !!(
      tier1NameInfo &&
      tier1NameInfo.present &&
      String(tier1NameInfo.value || '').trim() !== ''
    );

    reportProhibited(el, role, present, tier1HasContent);
  }

  // --- Tier 2: no role at all (see header comment for the full rationale
  // and how ROLELESS_NATIVE_TAGS/WIDGET_TYPE_ROLES were derived) ---

  // Small, curated set of native tags verified to carry no explicit or
  // implicit ARIA role. Excludes <section>/<form>/<a>, which are
  // conditionally roleless too, but already handled with more nuance
  // elsewhere in this engine (see header comment).
  const ROLELESS_NATIVE_TAGS = new Set([
    'b',
    'i',
    'span',
    'div',
    'small',
    'abbr',
    'cite',
    'q',
    'kbd',
    'samp',
    'var',
    'address',
    'blockquote',
    'pre',
    'figcaption',
    'picture',
    'template',
    'hgroup',
    'wbr',
    'br',
    'legend'
  ]);

  // Native tags whose implicit role (HTML-AAM) is one of the roles that
  // prohibit a name: judged by that role, as Tier 1 judges role="paragraph",
  // not as an element with no role.
  const IMPLICIT_NAME_PROHIBITED_ROLES = {
    code: 'code',
    del: 'deletion',
    em: 'emphasis',
    ins: 'insertion',
    mark: 'mark',
    p: 'paragraph',
    s: 'deletion',
    strong: 'strong',
    sub: 'subscript',
    sup: 'superscript',
    time: 'time'
  };

  // WAI-ARIA roles typed as "widget" (the role set the roleless-branch
  // exemption below branches on, not the six-category WAI-ARIA taxonomy).
  const WIDGET_TYPE_ROLES = new Set([
    'alert',
    'alertdialog',
    'button',
    'checkbox',
    'combobox',
    'dialog',
    'gridcell',
    'link',
    'listbox',
    'log',
    'marquee',
    'menuitem',
    'menuitemcheckbox',
    'menuitemradio',
    'option',
    'progressbar',
    'radio',
    'scrollbar',
    'searchbox',
    'slider',
    'spinbutton',
    'status',
    'switch',
    'tab',
    'tabpanel',
    'textbox',
    'timer',
    'treeitem'
  ]);

  // Of those, the controls whose name comes from their content.
  const NAMED_FROM_CONTENT_CONTROLS = new Set([
    'button',
    'checkbox',
    'gridcell',
    'link',
    'menuitem',
    'menuitemcheckbox',
    'menuitemradio',
    'option',
    'radio',
    'switch',
    'tab',
    'treeitem'
  ]);

  // Whether el is an <a> of HTML without href: no link, and no role.
  function isAnchorWithoutHref(el, tag) {
    return (
      tag === 'a' &&
      !dom.hasAttribute(el, 'href') &&
      dom.namespaceURI(el) === 'http://www.w3.org/1999/xhtml'
    );
  }

  const getComposedParent =
    helpers && typeof helpers.composedParent === 'function'
      ? helpers.composedParent
      : function (n) {
          return n && dom.parentElement(n) ? dom.parentElement(n) : null;
        };

  // Nearest ancestor with a real role (explicit-if-valid, else native/implicit)
  // and that role, skipping roleless/presentation/none ancestors. Used only to check
  // whether that role is a "widget"-type one (the roleless-branch
  // exemption). Not the same helper as aria-required-parent's containment
  // walk: this one also accepts non-required-context roles.
  function getNearestAncestorWithRole(el) {
    let cur = getComposedParent(el);
    let guard = 0;
    while (cur && guard++ < 200) {
      if (dom.nodeType(cur) !== 1) {
        cur = getComposedParent(cur);
        continue;
      }
      const explicit = ariaHelpers.getExplicitRole(cur);
      const role =
        explicit && ariaHelpers.isValidConcreteRole(explicit)
          ? explicit
          : ariaHelpers.getNativeRoleForElement(cur);
      if (!role || role === 'presentation' || role === 'none') {
        cur = getComposedParent(cur);
        continue;
      }
      return { host: cur, role };
    }
    return { host: null, role: '' };
  }

  const wordsOf = (v) =>
    String(v || '')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) || [];

  function labelText(el, attr) {
    try {
      if (attr === 'aria-label') return dom.getAttribute(el, 'aria-label');
      if (attr === 'aria-labelledby')
        return helpers.getTextFromIdRefs(dom.getAttribute(el, attr), ctx, {}, el).text;
    } catch {
      return '';
    }
    return '';
  }

  // Asks about a label of el that adds a word to the control el is in.
  function reportInControl(el, tag, present, { host, role: control }) {
    if (!NAMED_FROM_CONTENT_CONTROLS.has(control)) return;
    const authorName = ['aria-label', 'aria-labelledby'].some((attr) =>
      String(dom.getAttribute(host, attr) || '').trim()
    );
    if (authorName) return;
    let said = null;
    for (const attr of present) {
      const label = wordsOf(labelText(el, attr));
      if (!label.length) continue;
      if (!said) {
        said = new Set(wordsOf(dom.textContent(host)));
        for (const img of dom.querySelectorAll(host, 'img,[role~="img" i],[role~="image" i]')) {
          const role = ariaHelpers.getExplicitRole(img);
          if (role && role !== 'img' && role !== 'image') continue;
          for (const a of ['alt', 'aria-label'])
            for (const w of wordsOf(dom.getAttribute(img, a))) said.add(w);
        }
      }
      if (label.every((w) => said.has(w))) continue;
      cantTellOccurrences.push(
        helpers.reportOccurrence(el, {
          occurrenceOutcome: 'cantTell',
          summary: `ARIA doesn't allow ${attr} on this <${tag}>, so assistive technology may leave it out of the name of the ${control} it is in.`,
          hint: `Put the label on the ${control} itself, or write it as text inside it, visually hidden if need be.`,
          i18n: {
            summaryKey: 'ariaProhibitedAttr_summary_cantTell_inControl',
            hintKey: 'ariaProhibitedAttr_hint_inControl',
            params: { attr, element: tag, control }
          },
          uncertainty: {
            code: 'judgement-required',
            needed: 'Whether the control’s name is still right where the label is ignored.',
            evidence: { attribute: attr, element: tag, controlRole: control }
          },
          data: {
            details: {
              reasonCode: 'ARIA_ATTR_PROHIBITED_IN_CONTROL',
              attr,
              role: null,
              element: tag,
              controlRole: control
            }
          }
        })
      );
    }
  }

  // A small, spec-reserved set of hyphenated tag names that are NOT
  // autonomous custom elements despite containing a hyphen (legacy SVG/
  // MathML tags predating the Custom Elements spec). See
  // https://html.spec.whatwg.org/#valid-custom-element-name's own
  // exclusion list. Excluded so this doesn't misclassify them as
  // always-roleless the same way a real custom element is.
  const RESERVED_HYPHENATED_TAGS = new Set([
    'annotation-xml',
    'color-profile',
    'font-face',
    'font-face-src',
    'font-face-uri',
    'font-face-format',
    'font-face-name',
    'missing-glyph'
  ]);

  // An autonomous custom element (author-defined tag, always containing a
  // hyphen per the Custom Elements spec's naming grammar) has no implicit
  // ARIA role of its tag -- only the one its ElementInternals may give it,
  // which getNativeRoleForElement reads -- unlike native tags, there is no conditional-role
  // nuance to worry about here (a native <a>/<section>/<form> can gain an
  // implicit role depending on other attributes, which is exactly why
  // ROLELESS_NATIVE_TAGS is a hand-verified allowlist rather than a
  // blanket rule; a custom element has no such spec-defined conditional
  // role logic whatsoever). Covers e.g. a `<play-button aria-label="...">`
  // or `<app-carousel aria-label="...">` with no other name source, which
  // the fixed native-tag allowlist below would otherwise skip.
  function isRolelessCustomElementTag(tag) {
    return tag.includes('-') && !RESERVED_HYPHENATED_TAGS.has(tag);
  }

  const namingSelector =
    '[aria-label],[aria-labelledby],[aria-braillelabel],[aria-roledescription],[aria-brailleroledescription]';
  const namingNodes = helpers.queryAllSmart
    ? helpers.queryAllSmart(namingSelector)
    : helpers.queryAll(namingSelector);

  for (const el of namingNodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;
    if (!helpers.isIncludedInAccessibilityTree(el)) continue;

    const tag = String(dom.tagName(el) || '').toLowerCase();
    const implicitRole = Object.prototype.hasOwnProperty.call(IMPLICIT_NAME_PROHIBITED_ROLES, tag)
      ? IMPLICIT_NAME_PROHIBITED_ROLES[tag]
      : '';
    const bareAnchor = isAnchorWithoutHref(el, tag);
    if (
      !implicitRole &&
      !bareAnchor &&
      !ROLELESS_NATIVE_TAGS.has(tag) &&
      !isRolelessCustomElementTag(tag)
    )
      continue;
    const explicitRole = ariaHelpers.getExplicitRole(el);
    if (explicitRole && ariaHelpers.isValidConcreteRole(explicitRole)) continue; // has a real, recognized role: Tier 1's concern (if in ROLES_PROHIBITING_NAME) or a role this rule has no opinion on. An INVALID role token (e.g. a typo) is ignored per spec, same as no role attribute at all, and must still fall through to this branch.
    if (implicitRole) {
      // A <p>, <strong>, <code>... has its tag's role, which prohibits a
      // name, as an explicit one does in Tier 1.
      const named = prohibitedAttrsFor(implicitRole).filter((attr) => {
        const v = dom.getAttribute(el, attr);
        return v != null && String(v).trim() !== '';
      });
      if (!named.length) continue;
      applicableCount += 1;
      const within = getNearestAncestorWithRole(el);
      if (WIDGET_TYPE_ROLES.has(within.role)) {
        reportInControl(el, tag, named, within);
        continue;
      }
      const own = helpers.getContentNameInfo ? helpers.getContentNameInfo(el, ctx) : null;
      const hasOwn = !!(own && own.present && String(own.value || '').trim() !== '');
      reportProhibited(el, implicitRole, named, hasOwn, tag);
      continue;
    }
    if (ariaHelpers.getNativeRoleForElement(el)) continue; // has a real implicit role after all, not this branch's concern

    const present = [];
    for (const attr of prohibitedAttrsFor(null)) {
      const v = dom.getAttribute(el, attr);
      if (v != null && String(v).trim() !== '') present.push(attr);
    }
    if (!present.length) continue;

    applicableCount += 1;

    const within = getNearestAncestorWithRole(el);
    if (WIDGET_TYPE_ROLES.has(within.role)) {
      reportInControl(el, tag, present, within);
      continue;
    }

    // A hidden="until-found" panel's content is not rendered until it is
    // found, but it is the panel's own text, shown as soon as the page
    // search or a fragment reaches it: it still gives the panel a name.
    const untilFound =
      String(dom.getAttribute(el, 'hidden') || '')
        .trim()
        .toLowerCase() === 'until-found';
    const nameInfo = helpers.getContentNameInfo
      ? helpers.getContentNameInfo(el, ctx, untilFound ? { includeHidden: true } : undefined)
      : null;
    const hasContentFallback = !!(
      nameInfo &&
      nameInfo.present &&
      String(nameInfo.value || '').trim() !== ''
    );

    // Which way a naming attribute's finding points: a label the element's
    // own text already says loses nothing if it is ignored; one with words
    // the text lacks loses them.
    const contentWords = hasContentFallback ? wordsOf(nameInfo.value) : [];
    function leanFor(attr) {
      const labelWords = wordsOf(labelText(el, attr));
      if (!labelWords.length || !contentWords.length) return null;
      const inContent = (' ' + contentWords.join(' ') + ' ').includes(
        ' ' + labelWords.join(' ') + ' '
      );
      if (inContent) {
        return {
          toward: 'pass',
          why: 'The element’s own text already says what its label says, so nothing is lost if the label is ignored.',
          signals: [{ signal: 'label-in-content', value: true }],
          caution:
            'ACT kb1m8s fails a naming attribute on an element with no role, whatever its text.',
          i18n: {
            whyKey: 'ariaProhibitedAttr_lean_why_inContent',
            cautionKey: 'ariaProhibitedAttr_lean_caution_inContent'
          }
        };
      }
      const missingWords = labelWords.filter((w) => !contentWords.includes(w)).length;
      if (!missingWords) return null;
      return {
        toward: 'fail',
        why: 'The label says something the element’s text does not, which is lost where a label on an element with no role is ignored.',
        signals: [
          { signal: 'label-in-content', value: false },
          { signal: 'label-words-missing-from-content', value: missingWords }
        ],
        caution:
          'Some browser and screen reader pairs still announce a label on an element with no role.',
        i18n: {
          whyKey: 'ariaProhibitedAttr_lean_why_extraWords',
          cautionKey: 'ariaProhibitedAttr_lean_caution_extraWords'
        }
      };
    }

    // A role attribute that names no ARIA role (helpers.roleTypo) is why
    // the element has none: the reader sees a role in the markup, so the
    // message says so, and the role it likely misspells.
    const typo = typeof helpers.roleTypo === 'function' ? helpers.roleTypo(el) : null;
    // With no near role, a word authors write for a role ARIA names
    // otherwise (role="icon" for img) gives the role meant.
    const typoParams = typo
      ? {
          written: typo.written,
          suggestion: typo.suggestion,
          ...(typo.meant ? { word: typo.word, meant: typo.meant } : {})
        }
      : {};
    const typoHint =
      typo && typo.suggestion
        ? (attr) => `Did you mean role="${typo.suggestion}"? Fix the role, or remove ${attr}.`
        : typo && typo.meant
          ? (attr) =>
              `ARIA has no role "${typo.word}"; use role="${typo.meant}", the ARIA role for it, or remove ${attr}.`
          : null;
    const typoDetails = typo ? { roleTypo: typo } : {};
    const meantRole = typo ? typo.suggestion || typo.meant : '';
    const operable = (!!meantRole && WIDGET_TYPE_ROLES.has(meantRole)) || looksOperable(el);

    for (const attr of present) {
      // A role description has nothing to describe without a role, whatever
      // the element's content: content can stand in for a name, not a role.
      // It describes no control either, so nothing a WCAG criterion asks for
      // is lost: a WAI-ARIA violation, asked about.
      if (PROHIBITED_ROLE_DESCRIPTION_ATTRS.includes(attr)) {
        cantTellOccurrences.push(
          helpers.reportOccurrence(el, {
            occurrenceOutcome: 'cantTell',
            summary: typo
              ? `This <${tag}>’s role "${typo.written}" is not an ARIA role, so it has none, and its ${attr} describes nothing and assistive technology ignores it.`
              : `This <${tag}> has no role, so its ${attr} describes nothing and assistive technology ignores it.`,
            hint: typoHint
              ? typoHint(attr)
              : 'Give the element the role the description refines, or remove the attribute.',
            i18n: {
              summaryKey: typo
                ? 'ariaProhibitedAttr_summary_fail_roleDescription_typo'
                : 'ariaProhibitedAttr_summary_fail_roleDescription',
              hintKey: typoHint
                ? typo.suggestion
                  ? 'ariaProhibitedAttr_hint_typoNear'
                  : 'ariaProhibitedAttr_hint_typoMeant'
                : 'ariaProhibitedAttr_hint_fail_roleDescription',
              params: { attr, element: tag, ...typoParams }
            },
            uncertainty: {
              code: 'spec-only',
              needed:
                'Whether the element is a control whose role the description was meant to refine; if so, it needs that role.',
              evidence: { attribute: attr, element: tag, role: null }
            },
            data: {
              details: {
                reasonCode: 'ARIA_ATTR_PROHIBITED_ROLELESS',
                attr,
                role: null,
                element: tag,
                ...typoDetails
              }
            }
          })
        );
      } else if (hasContentFallback) {
        const lean = leanFor(attr);
        cantTellOccurrences.push(
          helpers.reportOccurrence(el, {
            occurrenceOutcome: 'cantTell',
            summary: typo
              ? `This <${tag}>’s role "${typo.written}" is not an ARIA role, so it has none, and assistive technology may not announce its ${attr}; its own text gives it a name anyway.`
              : `This <${tag}> has no role, so assistive technology may not announce its ${attr}; its own text gives it a name anyway.`,
            hint: typoHint
              ? typoHint(attr)
              : 'Verify whether the existing text content already serves as this element’s label; if so the naming attribute is redundant, otherwise give the element a role that supports naming (e.g. role="img").',
            i18n: {
              summaryKey: typo
                ? 'ariaProhibitedAttr_summary_cantTell_roleless_typo'
                : 'ariaProhibitedAttr_summary_cantTell_roleless',
              hintKey: typoHint
                ? typo.suggestion
                  ? 'ariaProhibitedAttr_hint_typoNear'
                  : 'ariaProhibitedAttr_hint_typoMeant'
                : 'ariaProhibitedAttr_hint_cantTell_roleless',
              params: { attr, element: tag, ...typoParams }
            },
            uncertainty: {
              code: 'judgement-required',
              needed: 'Whether the element’s own content already serves as its label.',
              evidence: { attribute: attr, element: tag, role: null, hasOwnContent: true }
            },
            ...(lean ? { lean } : {}),
            data: {
              details: {
                reasonCode: 'ARIA_ATTR_PROHIBITED_ROLELESS_NEEDS_REVIEW',
                attr,
                role: null,
                element: tag,
                ...typoDetails
              }
            }
          })
        );
      } else if (bareAnchor && !typo && !operable) {
        cantTellOccurrences.push(
          helpers.reportOccurrence(el, {
            occurrenceOutcome: 'cantTell',
            summary: `This <a> has no href, so it has no role, and no text of its own: assistive technology may not announce its ${attr}. Whether it is a control could not be told.`,
            hint: `If it is a link, give it an href; if it runs a script, use a <button>. If it does nothing, remove ${attr}.`,
            i18n: {
              summaryKey: 'ariaProhibitedAttr_summary_cantTell_noHref',
              hintKey: 'ariaProhibitedAttr_hint_noHref',
              params: { attr }
            },
            uncertainty: {
              code: 'judgement-required',
              needed: 'Whether a user can operate the element.',
              evidence: { attribute: attr, element: tag, role: null }
            },
            data: {
              details: {
                reasonCode: 'ARIA_ATTR_PROHIBITED_NO_HREF',
                attr,
                role: null,
                element: tag
              }
            }
          })
        );
      } else if (!typo && helpers.mayHaveUnreadRole(el)) {
        cantTellOccurrences.push(
          helpers.reportOccurrence(el, {
            occurrenceOutcome: 'cantTell',
            ...helpers.internalsQuestion(el, 'role', attr)
          })
        );
      } else if (!operable) {
        const drawn = drawsImage(el);
        cantTellOccurrences.push(
          helpers.reportOccurrence(el, {
            occurrenceOutcome: 'cantTell',
            summary: typo
              ? `This <${tag}>’s role "${typo.written}" is not an ARIA role, so it has none, and with no other source of a name, assistive technology may not announce its ${attr}.`
              : `This <${tag}> has no role and no other source of a name, so assistive technology may not announce its ${attr}.`,
            hint: typoHint
              ? typoHint(attr)
              : `If it shows something users need, such as an icon, give it role="img"; if it groups content, role="group"; if users can operate it, that control’s role. Otherwise remove ${attr}.`,
            i18n: {
              summaryKey: typo
                ? 'ariaProhibitedAttr_summary_fail_roleless_typo'
                : 'ariaProhibitedAttr_summary_fail_roleless',
              hintKey: typoHint
                ? typo.suggestion
                  ? 'ariaProhibitedAttr_hint_typoNear'
                  : 'ariaProhibitedAttr_hint_typoMeant'
                : 'ariaProhibitedAttr_hint_controlUnknown',
              params: { attr, element: tag, ...typoParams }
            },
            uncertainty: {
              code: 'judgement-required',
              needed: 'What the element shows or does, and whether its label is needed for it.',
              evidence: { attribute: attr, element: tag, role: null, drawsImage: drawn }
            },
            ...(drawn
              ? {
                  lean: {
                    toward: 'fail',
                    why: 'The element draws an image and has no text, so what its label says may not reach someone who can’t see it.',
                    signals: [{ signal: 'draws-image', value: true }],
                    caution:
                      'Some browser and screen reader pairs still announce a label on an element with no role.',
                    i18n: {
                      whyKey: 'ariaProhibitedAttr_lean_why_drawsImage',
                      cautionKey: 'ariaProhibitedAttr_lean_caution_extraWords'
                    }
                  }
                }
              : {}),
            data: {
              details: {
                reasonCode: 'ARIA_ATTR_PROHIBITED_ROLELESS_CONTROL_UNKNOWN',
                attr,
                role: null,
                element: tag,
                ...typoDetails
              }
            }
          })
        );
      } else {
        failOccurrences.push(
          helpers.reportOccurrence(el, {
            occurrenceOutcome: 'fail',
            summary: typo
              ? `This <${tag}>’s role "${typo.written}" is not an ARIA role, so it has none, and with no other source of a name, assistive technology may not announce its ${attr}.`
              : `This <${tag}> has no role and no other source of a name, so assistive technology may not announce its ${attr}.`,
            hint: typoHint
              ? typoHint(attr)
              : bareAnchor
                ? `If it is a link, give it an href; if it runs a script, use a <button>. If it does nothing, remove ${attr}.`
                : 'Give it a role that can be named, such as role="img" or role="button", or remove the attribute if it does nothing without one.',
            i18n: {
              summaryKey: typo
                ? 'ariaProhibitedAttr_summary_fail_roleless_typo'
                : 'ariaProhibitedAttr_summary_fail_roleless',
              hintKey: typoHint
                ? typo.suggestion
                  ? 'ariaProhibitedAttr_hint_typoNear'
                  : 'ariaProhibitedAttr_hint_typoMeant'
                : bareAnchor
                  ? 'ariaProhibitedAttr_hint_noHref'
                  : 'ariaProhibitedAttr_hint_fail_roleless',
              params: { attr, element: tag, ...typoParams }
            },
            data: {
              details: {
                reasonCode: 'ARIA_ATTR_PROHIBITED_ROLELESS',
                attr,
                role: null,
                element: tag,
                ...typoDetails
              }
            }
          })
        );
      }
    }
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }

  // See helpers.resolveTieredOutcome's own header comment (src/core/dom-helpers.js):
  // a fail-tier finding never silently discards cantTell-tier findings from
  // the same run. Both are returned together when the outcome is 'fail'.
  const resolved = helpers.resolveTieredOutcome(
    failOccurrences,
    cantTellOccurrences,
    rule.defaultSeverity || 'moderate'
  );
  return { ruleId: rule.ruleId, ...resolved };
}

module.exports = { id, meta, runInPage };
