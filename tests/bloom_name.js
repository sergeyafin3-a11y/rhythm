// The app is called Bloom and its icon is an opening flower. Her saved data stays where it was.
// Run:  osascript -l JavaScript tests/bloom_name.js
ObjC.import('Foundation');
ObjC.import('AppKit');
function read(p){ return $.NSString.stringWithContentsOfFileEncodingError(p, $.NSUTF8StringEncoding, null).js; }
const root = $.NSFileManager.defaultManager.currentDirectoryPath.js;
const html = read(root + '/index.html'), sw = read(root + '/sw.js'), readme = read(root + '/README.md');
const manifest = JSON.parse(read(root + '/manifest.json'));
const fails = [];
function check(c, m){ if(!c) fails.push(m); }

check(/<title>Bloom<\/title>/.test(html), 'the page is titled Bloom');
check(/name="apple-mobile-web-app-title" content="Bloom"/.test(html), 'the iPhone names the home-screen icon Bloom');
check(manifest.name === 'Bloom' && manifest.short_name === 'Bloom' && manifest.lang === 'en', 'the manifest says Bloom, in English');
check(!/рецепт|recipe/i.test(manifest.description), 'the description no longer promises recipes');
check(/^# Bloom/.test(readme), 'the README is headed Bloom');
check(/rel="apple-touch-icon" href="icon-180\.png\?v=bloom"/.test(html), 'the iPhone is asked for the new icon, not the one it remembers');
check(/const CACHE = 'ritm-v(1[4-9]|[2-9]\d)'/.test(sw), 'the offline cache is bumped');
// the name changes, the drawer the data lives in does not
check(/'ritm\.v1'/.test(html), 'saved data stays under the same key');
check(/SHELL = \[[^\]]*'\.\/icon-180\.png\?v=bloom'/.test(sw), 'the icon the page asks for is kept for offline');

// the icon: a flower on a light sky, golden at the heart
function pixel(file, fx, fy){
  const d = $.NSData.dataWithContentsOfFile(root + '/' + file);
  const r = $.NSBitmapImageRep.imageRepWithData(d);
  const c = r.colorAtXY(Math.floor(Number(r.pixelsWide) * fx), Math.floor(Number(r.pixelsHigh) * fy)).colorUsingColorSpace($.NSColorSpace.sRGBColorSpace);
  return {r:Number(c.redComponent), g:Number(c.greenComponent), b:Number(c.blueComponent)};
}
['icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png'].forEach(function(f){
  const heart = pixel(f, 0.5, 0.5), corner = pixel(f, 0.04, 0.04), petal = pixel(f, 0.5, 0.2);
  check(heart.r > 0.85 && heart.g > 0.6 && heart.b < 0.65, f + ': golden at the heart, got ' + JSON.stringify(heart));
  check(corner.b > 0.7 && corner.g > 0.6, f + ': a light sky in the corner, got ' + JSON.stringify(corner));
  check(petal.r > 0.85 && petal.r > petal.g + 0.08, f + ': a pink petal above the heart, got ' + JSON.stringify(petal));
});
check($.NSFileManager.defaultManager.fileExistsAtPath(root + '/design/icon.swift'), 'design/icon.swift, the drawing the icons come from, is kept');
if(fails.length) throw new Error('FAIL:\n  ' + fails.join('\n  '));
console.log('OK: Bloom, by name and icon');
