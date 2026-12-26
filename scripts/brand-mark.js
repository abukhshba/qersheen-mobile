// Qershen mark v3: two interlocking open rings (the two piasters, "قرشين") in green and gold,
// crowned by the two dots of ق. Redrawn as clean vector geometry from the approved sketch
// (assets/brand/source-sketch.png is not shipped; the geometry below is the source of truth).
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');

const C = { green: '#0C4F33', gold: '#D2AA35', paper: '#F6F1E7', ink: '#14201B', white: '#FFFFFF' };

// Construction grid (1024 canvas, before fitting)
const R = 194;                 // ring centre-line radius
const SW = 92;                 // ring stroke weight
const CY = 568;
const left = { cx: 512 - 106, cy: CY };   // green
const right = { cx: 512 + 106, cy: CY };  // gold
const GAP = 14;                // breathing room where one ring passes through the other
// Each ring is a "C": its opening (screen degrees, y down) is rotationally symmetric with the other's.
const greenOpen = [-75, -33];
const goldOpen = [105, 147];
const dotR = 42;
const dots = [{ cx: right.cx - 52, cy: 245 }, { cx: right.cx + 52, cy: 245 }];

const rad = (d) => (d * Math.PI) / 180;
const pt = (c, a) => [c.cx + R * Math.cos(rad(a)), c.cy + R * Math.sin(rad(a))];
/** Arc drawn clockwise from the end of the opening round to its start (the long way). */
function arc(c, [openA, openB]) {
  const [x1, y1] = pt(c, openB);
  const [x2, y2] = pt(c, openA + 360);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 1 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

// The over/under: near the top the gold ring passes over the green; near the bottom the green
// passes over the gold. The ring that goes "under" is carved by the other's stroke + GAP.
function defs() {
  const knock = (c, open, half) => `
    <rect width="1024" height="1024" fill="#fff"/>
    <clipPath id="half-${half}"><rect x="0" y="${half === 'top' ? 0 : CY}" width="1024" height="${half === 'top' ? CY : 1024 - CY}"/></clipPath>
    <path d="${arc(c, open)}" fill="none" stroke="#000" stroke-width="${SW + GAP * 2}" clip-path="url(#half-${half})"/>`;
  return `<defs>
    <mask id="cut-green" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">${knock(right, goldOpen, 'top')}</mask>
    <mask id="cut-gold" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">${knock(left, greenOpen, 'bottom')}</mask>
  </defs>`;
}

const ring = (c, open, color, mask) =>
  `<path d="${arc(c, open)}" fill="none" stroke="${color}" stroke-width="${SW}" mask="url(#${mask})"/>`;
const greenRing = (color = C.green) => defs() + ring(left, greenOpen, color, 'cut-green');
const goldRing = (color = C.gold) => defs() + ring(right, goldOpen, color, 'cut-gold');
const rings = (g = C.green, o = C.gold) => defs() + ring(left, greenOpen, g, 'cut-green') + ring(right, goldOpen, o, 'cut-gold');
const dotsSvg = (color = C.gold, which = [0, 1]) =>
  which.map((i) => `<circle cx="${dots[i].cx}" cy="${dots[i].cy}" r="${dotR}" fill="${color}"/>`).join('');

// bbox of the construction → fit into a target box centred on 512,512
const bb = { x1: left.cx - R - SW / 2, x2: right.cx + R + SW / 2, y1: dots[0].cy - dotR, y2: CY + R + SW / 2 };
function fit(inner, size) {
  const k = size / Math.max(bb.x2 - bb.x1, bb.y2 - bb.y1);
  const cx = (bb.x1 + bb.x2) / 2, cy = (bb.y1 + bb.y2) / 2;
  return `<g transform="translate(512 512) scale(${k}) translate(${-cx} ${-cy})">${inner}</g>`;
}

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${body}</svg>`;
const bgSquare = (c) => `<rect width="1024" height="1024" fill="${c}"/>`;
const bgTile = (c) => `<rect width="1024" height="1024" rx="230" fill="${c}"/>`;

function png(outDir, file, svgText, size = 1024) {
  fs.mkdirSync(path.dirname(path.join(outDir, file)), { recursive: true });
  const r = new Resvg(svgText, { fitTo: { mode: 'width', value: size }, background: 'rgba(0,0,0,0)' });
  fs.writeFileSync(path.join(outDir, file), r.render().asPng());
  console.log('wrote', file);
}

module.exports = { C, rings, greenRing, goldRing, dotsSvg, fit, svg, bgSquare, bgTile, png };

if (require.main === module) { // quick drafts: node scripts/brand-mark.js <out>
  const out = process.argv[2] || 'out';
  png(out, 'try-light.png', svg(bgTile(C.paper) + fit(rings() + dotsSvg(), 640)));
}
