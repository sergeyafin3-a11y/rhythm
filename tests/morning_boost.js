/* Morning boost: a 5–10 minute wake-up on the phone instead of scrolling in bed.
   Run: osascript -l JavaScript tests/morning_boost.js */
ObjC.import('Foundation');
function read(p){ return $.NSString.stringWithContentsOfFileEncodingError(p, $.NSUTF8StringEncoding, null).js; }
const html = read('index.html');
const fails = [];
function check(cond, msg){ if(!cond) fails.push(msg); }

const m = /\/\* morning:pure \*\/([\s\S]*?)\/\* morning:end \*\//.exec(html);
if(!m) fails.push('no pure logic between /* morning:pure */ and /* morning:end */');
else {
  const A = new Function(m[1] + '; return {MB_GAMES:MB_GAMES, MB_MOVES:MB_MOVES, MB_TALK:MB_TALK, MB_AFFIRM:MB_AFFIRM, MB_GOOD:MB_GOOD, mbDay:mbDay, mbPlan:mbPlan, mbRand:mbRand, mbColors:mbColors, mbMath:mbMath, mbPattern:mbPattern, mbMemory:mbMemory};')();

  check(A.MB_GAMES.length >= 5, 'five kinds of brain game');
  check(A.MB_AFFIRM.length >= 30, 'a month of affirmations');
  check(A.MB_TALK.length >= 30, 'a month of speaking prompts');
  check(A.MB_MOVES.length >= 5, 'several ways to get moving');
  check(A.MB_GOOD.length >= 10, 'several closing questions');
  check(A.MB_AFFIRM.every(function(t){ return t.length <= 260; }), 'affirmations are short');
  [A.MB_AFFIRM, A.MB_TALK, A.MB_GOOD].forEach(function(list){ check(new Set(list).size === list.length, 'no repeated texts'); });

  const day = function(i){ const d = new Date(Date.UTC(2027, 0, 1) + i * 86400000); return d.toISOString().slice(0, 10); };
  check(A.mbDay(day(1)) - A.mbDay(day(0)) === 1, 'mbDay counts days');
  const games = [], affirm = new Set();
  for(let i = 0; i < 40; i++){
    const p = A.mbPlan(day(i), 0);
    games.push(p.game);
    if(i < A.MB_AFFIRM.length) affirm.add(p.affirm);
    check(A.MB_GAMES.indexOf(p.game) >= 0 && A.MB_AFFIRM.indexOf(p.affirm) >= 0 && A.MB_TALK.indexOf(p.talk) >= 0 && A.MB_GOOD.indexOf(p.good) >= 0 && Array.isArray(p.move), 'the plan is made of the lists');
  }
  check(games.every(function(g, i){ return !i || g !== games[i - 1]; }), 'a different game every day');
  check(new Set(games.slice(0, A.MB_GAMES.length)).size === A.MB_GAMES.length, 'every game comes round');
  check(affirm.size === Math.min(40, A.MB_AFFIRM.length), 'affirmations do not repeat until all were seen: ' + affirm.size);
  check(JSON.stringify(A.mbPlan(day(3), 0)) === JSON.stringify(A.mbPlan(day(3), 0)), 'the same day gives the same morning');
  check(A.mbPlan(day(3), 1).affirm !== A.mbPlan(day(3), 0).affirm, '«Another» gives another one');

  const sound = function(q, name){
    check(q.options.length === 4 && new Set(q.options).size === 4, name + ': four different options ' + JSON.stringify(q));
    check(q.options.filter(function(o){ return o === q.answer; }).length === 1, name + ': the answer is among them ' + JSON.stringify(q));
  };
  for(let s = 1; s <= 300; s++){
    const c = A.mbColors(A.mbRand(s));
    sound(c, 'colours');
    check(c.answer === c.ink && c.word !== c.ink, 'colours: the ink is the answer and the word says something else');
    const q = A.mbMath(A.mbRand(s));
    sound(q, 'math');
    const value = new Function('return ' + q.q.replace(/−/g, '-').replace(/×/g, '*'))();
    check(value === q.answer, 'math: ' + q.q + ' is ' + value + ', not ' + q.answer);
    sound(A.mbPattern(A.mbRand(s)), 'pattern');
    const seq = A.mbMemory(A.mbRand(s), 5);
    check(seq.items.length === 5 && new Set(seq.items).size === 5 && seq.items.every(function(x){ return seq.pad.indexOf(x) >= 0; }), 'memory: five different pictures from the pad');
    if(fails.length) break;
  }
}

/* wiring */
const body = function(name){ return (new RegExp('\nfunction ' + name + '\\([^)]*\\)\\{[\\s\\S]*?\\n\\}').exec(html) || [''])[0]; };
const today = body('renderToday');
check(/todayView === 'morning'\) return renderMorning\(\)/.test(today), 'the morning screen opens from Today');
check(/selDay \? '' : morningCard\(\)/.test(today), 'the card shows only on the real today');
check(today.indexOf('morningCard()') >= 0 && today.indexOf('morningCard()') < today.indexOf('gymCard()'), 'the morning card is above the rest');
check(/mbStop\(\)/.test(body('go')), 'leaving the tab stops the timers');
check(/clearInterval\(mbTimer\)/.test(body('mbStop')), 'mbStop clears the timer');
check(/\^mb-\/\.test\(act\)\) mbAct\(act, btn\)/.test(html), 'morning buttons are handled');
check(/data-act="mb-start"/.test(body('morningCard')), 'the card has a start button');
const ui = (/\/\* ---------- Morning boost[\s\S]*?\/\* ---------- Storage ---------- \*\//.exec(html) || [''])[0];
check(ui && !/speechSynthesis|engSpeak/.test(ui), 'no voice outside English');
check(!/streak|badge|points/i.test(ui), 'no streaks, badges or points');

// review findings
check(/e\.target\.id === 'mbGood' && mb\) mb\.good = e\.target\.value/.test(html), 'what she types survives a redraw');
check(/act === 'mb-next'\)\{ if\(Date\.now\(\) - \(mb\.at \|\| 0\) < 500\) return;/.test(html), 'a double tap does not jump over the next step');
check(/textContent = 'Next →'/.test(body('mbTick')), 'after the minute the way on is not called skipping');
if(fails.length) throw new Error('FAIL:\n  ' + fails.join('\n  '));
console.log('OK: morning boost');
