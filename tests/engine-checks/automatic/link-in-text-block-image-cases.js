'use strict';

// link-in-text-block: marks on a link over a gradient or an image, where the
// background color further out is not what the mark is seen against. Each
// case: [label, body, expected outcome].

const SVG = "url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E')";
const GRADIENT = 'background-image:linear-gradient(135deg,#f46a45,#cd491c)';
const NONE = 'text-decoration:none';
const UNDERLINE = 'text-decoration:underline';

const block = (background, linkStyle, inner = 'Web Awesome') =>
  `<div style="${background}"><p style="color:#fff">The project is now <a href="/x" style="color:#fff;${linkStyle}">${inner}</a> for everyone.</p></div>`;

module.exports = [
  ['an underline over a gradient', block(GRADIENT, UNDERLINE), 'pass'],
  ['an underline over an image', block(`background-image:${SVG}`, UNDERLINE), 'pass'],
  [
    'an underline over an image on a color it shares',
    block(`background:#fff ${SVG}`, UNDERLINE),
    'pass'
  ],
  [
    'an underline on the content, over a gradient',
    block(GRADIENT, NONE, `<span style="${UNDERLINE}">Web Awesome</span>`),
    'pass'
  ],
  ['a border over a gradient', block(GRADIENT, `${NONE};border-bottom:1px solid #fff`), 'pass'],
  ['no mark over a gradient', block(GRADIENT, NONE), 'cantTell'],
  [
    'a transparent underline over a gradient',
    block(GRADIENT, 'text-decoration:underline transparent'),
    'cantTell'
  ],
  ['an underline in the background color', block('background:#fff', UNDERLINE), 'cantTell'],
  [
    'an underline in an opaque color over a gradient',
    `<div style="${GRADIENT}">${block('background:#fff', UNDERLINE)}</div>`,
    'cantTell'
  ]
];
