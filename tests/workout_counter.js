// A workout counter at the top of Today: tap + for the chosen day, the year's total is shown. Not a habit.
// Run:  osascript -l JavaScript tests/workout_counter.js
ObjC.import('Foundation');
function read(p){ return $.NSString.stringWithContentsOfFileEncodingError(p, $.NSUTF8StringEncoding, null).js; }
const root = $.NSFileManager.defaultManager.currentDirectoryPath.js;
const html = read(root + '/index.html');
const fails = [];
function check(c, m){ if(!c) fails.push(m); }
const m = /\/\* gym:pure \*\/([\s\S]*?)\/\* gym:end \*\//.exec(html);
check(!!m, 'no pure logic between /* gym:pure */ and /* gym:end */');
if(m){
  const G = new Function(m[1] + '; return {gymAdd:gymAdd, gymDay:gymDay, gymYear:gymYear, gymMonth:gymMonth, gymWeek:gymWeek};')();
  const d = {};
  G.gymAdd(d, '2027-01-04', 1); G.gymAdd(d, '2027-01-04', 1); G.gymAdd(d, '2027-02-10', 1); G.gymAdd(d, '2026-12-30', 1);
  check(G.gymDay(d, '2027-01-04') === 2, 'two taps on one day are two workouts');
  check(G.gymYear(d, '2027') === 3 && G.gymYear(d, '2026') === 1, 'each calendar year counts on its own');
  check(G.gymMonth(d, '2027-01') === 2, 'the month total');
  G.gymAdd(d, '2027-02-10', -1); G.gymAdd(d, '2027-02-10', -1);
  check(G.gymDay(d, '2027-02-10') === 0 && !('2027-02-10' in d), 'minus never goes below zero and leaves no empty day');
  G.gymAdd(d, '2027-01-10', 1);
  check(G.gymWeek(d, '2027-01-06') === 3, 'the week runs Monday to Sunday: ' + G.gymWeek(d, '2027-01-06'));
}
const body = function(n){ const i = html.indexOf('function ' + n + '('); const j = html.indexOf('\nfunction ', i + 10); return i < 0 ? '' : html.slice(i, j); };
const rt = body('renderToday');
check(/gymCard\(\)/.test(rt) && rt.indexOf('gymCard()') < rt.indexOf('wqTodayCard()') && rt.indexOf('gymCard()') > rt.indexOf('dayBar()'), 'the counter sits near the top of Today, under the day switcher, and works on past days too');
check(!/selDay \? '' : gymCard/.test(rt), 'a past day can get its workout added');
check(/act==='gym-add'/.test(html) && /act==='gym-sub'/.test(html), 'plus and minus are handled');
check(/state\.gym/.test(html) && /gymAdd\(state\.gym, today\(\), 1\)/.test(html), 'a tap counts for the chosen day');
// after «Start over» or restoring an older backup there is no state.gym yet: the card must still draw
const card = (/function gymCard\(\)\{[\s\S]*?\n\}/.exec(html) || [''])[0];
if(m && card){
  const run = new Function('state', 'today', 'selDay', m[1] + card + '; return gymCard();');
  let out = ''; try{ out = run({}, function(){ return '2027-01-04'; }, null); }catch(e){ out = 'threw ' + e; }
  check(/workouts in 2027/.test(out), 'the card draws without saved workouts: ' + out.slice(0, 80));
} else check(false, 'gymCard not found');
check(/aria-label="Remove one workout"'\+\(here \? '' : ' disabled'\)/.test(html), 'the minus is always there, so plus does not move under the finger');
if(fails.length) throw new Error('FAIL:\n  ' + fails.join('\n  '));
console.log('OK: the workout counter');
