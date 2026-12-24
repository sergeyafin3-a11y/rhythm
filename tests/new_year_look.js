// New Year look: a new home-screen icon and five more themes. The older themes stay.
// Run:  osascript -l JavaScript tests/new_year_look.js
ObjC.import('Foundation');
function read(p){ return $.NSString.stringWithContentsOfFileEncodingError(p, $.NSUTF8StringEncoding, null).js; }
const root = $.NSFileManager.defaultManager.currentDirectoryPath.js;
const html = read(root + '/index.html'), sw = read(root + '/sw.js'), readme = read(root + '/README.md');
const fails = [];
function check(c, m){ if(!c) fails.push(m); }
function lum(hex){
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function(v){ v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a, b){ const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
const SKINS = new Function('return ' + /const SKINS = (\[[\s\S]*?\n\]);/.exec(html)[1])();
const TC = new Function('return ' + /const THEME_COLOR = (\{[^}]*\});/.exec(html)[1])();
const decor = /const DECOR = \{([\s\S]*?)\n\};/.exec(html)[1];
const NEW = ['noel', 'cherry', 'butter', 'velvet', 'porcelain'];
['orangery', 'midnight', 'peach', 'riso', 'dusk', 'charcoal', 'frost', 'aurora', 'doodle', 'bloom'].concat(NEW).forEach(function(id){
  check(SKINS.some(function(s){ return s.id === id; }), id + ' is missing from SKINS');
});
NEW.forEach(function(id){
  const m = new RegExp('\\[data-skin="' + id + '"\\]\\{([\\s\\S]*?)\\n\\}').exec(html);
  check(!!m, id + ' has no CSS block');
  check(!!TC[id], id + ' has no THEME_COLOR');
  check(new RegExp('\\b' + id + ':\\s*\\n?\\s*\'<svg').test(decor), id + ' has no header drawing');
  if(!m) return;
  const v = {}; m[1].replace(/--([a-z0-9-]+):\s*([^;]+);/g, function(_, k, x){ v[k] = x.trim(); return ''; });
  ['ground','surface','surface-2','line','ink','ink-soft','ink-mute','accent','accent-ink','accent-soft','gold','font-display','font-body','shadow','radius','radius-lg','ok','bad'].forEach(function(k){ check(v[k] !== undefined, id + ' lacks --' + k); });
  if(!v.ink) return;
  const pair = function(a, b, min){ check(ratio(v[a], v[b]) >= min, id + ': ' + a + ' on ' + b + ' is ' + ratio(v[a], v[b]).toFixed(1) + ' (need ' + min + ')'); };
  pair('ink', 'ground', 7); pair('ink', 'surface', 7);
  ['surface','ground'].forEach(function(bg){ pair('ink-soft', bg, 4.5); pair('gold', bg, 4.5); pair('ok', bg, 4.5); pair('bad', bg, 4.5); pair('accent', bg, 4.5); });
  ['surface','ground','accent-soft','surface-2'].forEach(function(bg){ pair('ink-mute', bg, 4.5); });
  pair('accent-ink', 'accent', 4.5);
});
// the icons: the right pixel sizes, drawn from a kept source
function size(p){
  const d = $.NSData.dataWithContentsOfFile(p); if(!d || d.isNil && d.isNil()) return null;
  const r = $.NSBitmapImageRep.imageRepWithData(d); return r ? [Number(r.pixelsWide), Number(r.pixelsHigh)] : null;
}
ObjC.import('AppKit');
[['icon-180.png', 180], ['icon-192.png', 192], ['icon-512.png', 512], ['icon-512-maskable.png', 512]].forEach(function(x){
  const s = size(root + '/' + x[0]); check(!!s && s[0] === x[1] && s[1] === x[1], x[0] + ' must be ' + x[1] + ' square, got ' + s);
});
check($.NSFileManager.defaultManager.fileExistsAtPath(root + '/design/icon.swift'), 'design/icon.swift, the drawing the icons come from, is missing');
check(/const CACHE = 'ritm-v([89]|\d\d)'/.test(sw), 'the offline cache is bumped so the new icon arrives');
check(/Noël/.test(readme) && /fifteen themes/i.test(readme), 'the README lists the new themes');
check(!/\.lv-B2\{[^}]*color:#9A5E1C/.test(html), 'the B2 badge follows the theme, so dark themes can read it');
if(fails.length) throw new Error('FAIL:\n  ' + fails.join('\n  '));
console.log('OK: the new icon and five new themes');
