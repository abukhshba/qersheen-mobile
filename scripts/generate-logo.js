// Qershen brand assets generator (mark v3: two interlocking rings + the two dots of ق).
// Geometry lives in scripts/brand-mark.js.
//
// Regenerate (resvg is fetched on the fly; it is not an app dependency):
//   npx -y -p @resvg/resvg-js@2 node scripts/generate-logo.js assets
const fs = require('fs');
const path = require('path');
const { C, rings, greenRing, goldRing, dotsSvg, fit, svg, bgSquare, bgTile, png } = require('./brand-mark');

const out = process.argv[2] || 'assets';
const mark = (g = C.green, o = C.gold) => rings(g, o) + dotsSvg(o);

// App icon (iOS masks the corners itself) + Android adaptive layers (66% safe zone).
png(out, 'icon.png', svg(bgSquare(C.paper) + fit(mark(), 640)));
png(out, 'android-icon-background.png', svg(bgSquare(C.paper)));
png(out, 'android-icon-foreground.png', svg(fit(mark(), 520)));
png(out, 'android-icon-monochrome.png', svg(fit(mark(C.white, C.white), 520)));
png(out, 'favicon.png', svg(bgTile(C.paper) + fit(mark(), 760)), 48);

// Logos.
png(out, 'logo.png', svg(bgTile(C.paper) + fit(mark(), 640)));       // tile, for stores / sharing
png(out, 'brand/mark.png', svg(fit(mark(), 1000)), 512);              // on light backgrounds
png(out, 'brand/mark-on-dark.png', svg(fit(mark(C.paper), 1000)), 512); // on green / dark backgrounds

// Native splash: the two rings without the dots. The animated screen takes over from this
// exact frame, links the rings, then drops the dots in.
const S = 640;
png(out, 'splash-icon.png', svg(fit(rings(), S)));
// Animation layers share the splash canvas, so they stack exactly on top of it.
png(out, 'brand/layer-green.png', svg(fit(greenRing(), S)), 640);
png(out, 'brand/layer-gold.png', svg(fit(goldRing(), S)), 640);
png(out, 'brand/layer-dot-1.png', svg(fit(dotsSvg(C.gold, [0]), S)), 640);
png(out, 'brand/layer-dot-2.png', svg(fit(dotsSvg(C.gold, [1]), S)), 640);

// Vector masters.
fs.writeFileSync(path.join(out, 'brand', 'logo.svg'), svg(bgTile(C.paper) + fit(mark(), 640)));
fs.writeFileSync(path.join(out, 'brand', 'mark.svg'), svg(fit(mark(), 1000)));
console.log('done');
