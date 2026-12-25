// Focus: one thing at a time. Write it, pick 10/15/25 minutes, put the phone away, say how it went.
// Run:  osascript -l JavaScript tests/focus.js
ObjC.import('Foundation');
function read(p){ return $.NSString.stringWithContentsOfFileEncodingError(p, $.NSUTF8StringEncoding, null).js; }
const html = read('index.html');
const fails = [];
function check(c, m){ if(!c) fails.push(m); }

const src = (/\/\* ---------- Focus:[\s\S]*?(?=\/\* ---------- Morning boost)/.exec(html) || [''])[0];
if(!src) fails.push('no Focus section before the Morning boost section');
else {
  /* the real section, run against stand-ins for the page around it */
  let now = 1000000000000, day = '2027-01-05', saved = '', fired = 0, toasts = [], timers = 0;
  const fields = {};
  const env = {
    state:{todos:[{id:'t1'}], habits:[1]}, todayView:'main', tab:'today', view:{innerHTML:''},
    Date:{now:function(){ return now; }},
    save:function(){ saved = JSON.stringify(env.state); },
    toast:function(t){ toasts.push(t); }, fireworks:function(){ fired++; },
    realToday:function(){ return day; },
    esc:function(s){ return String(s).replace(/</g, '&lt;').replace(/"/g, '&quot;'); },
    plLang:function(){ return ''; }, backBtn:function(a){ return '<button data-act="' + a + '">back</button>'; },
    mbClock:function(s){ return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); },
    window:{scrollTo:function(){}}, innerWidth:390, innerHeight:844, navigator:{},
    document:{getElementById:function(id){ return fields[id] || null; }},
    setInterval:function(){ return ++timers; }, clearInterval:function(){},
    renderToday:function(){ if(env.todayView === 'focus') api.renderFocus(); else env.view.innerHTML = api.focusCard(); }
  };
  const make = function(){
    return new Function('env', 'with(env){' + src + '; return {focusCard:focusCard, renderFocus:renderFocus, focusAct:focusAct, focusTick:focusTick, focusStop:focusStop, focusType:focusType, focusResume:focusResume, focusPhase:focusPhase, FOCUS_MINUTES:FOCUS_MINUTES};}')(env);
  };
  let api = make();
  const btn = function(v){ return {getAttribute:function(){ return v == null ? null : String(v); }}; };
  const act = function(a, v){ now += 600; api.focusAct(a, btn(v)); };
  const html0 = function(){ return env.view.innerHTML; };

  check(JSON.stringify(api.FOCUS_MINUTES) === '[10,15,25]', 'three lengths: 10, 15, 25');
  check(/data-act="fc-open"/.test(api.focusCard()), 'the card opens Focus');

  act('fc-open');
  check(env.todayView === 'focus', 'Focus opens');
  check(/id="fcWhat"/.test(html0()) && /data-act="fc-start"/.test(html0()), 'the setup asks what and offers Start');
  check(/another room/i.test(html0()) && /later/i.test(html0()), 'it says where the phone goes and what to do with stray thoughts');

  act('fc-start');
  check(!env.state.focus.run && toasts.length === 1, 'nothing starts without the one thing written');

  api.focusType('Read <one> chapter');
  api.renderFocus();
  check(/value="Read &lt;one> chapter"/.test(html0()), 'what she typed survives a redraw, safely');
  act('fc-min', 15);
  act('fc-start');
  const run = env.state.focus.run;
  check(run && run.what === 'Read <one> chapter' && run.min === 15 && run.start === now, 'the run is kept with its start time: ' + JSON.stringify(run));
  check(saved.indexOf('"run":{') >= 0, 'and saved at once, so closing the app loses nothing');
  check(/Read &lt;one> chapter/.test(html0()) && /15:00/.test(html0()) && /data-act="fc-done"/.test(html0()), 'the running screen shows the thing and the clock');
  check(env.state.todos.length === 1 && env.state.habits.length === 1, 'other saved things are left alone');

  /* the app was killed while the phone lay in another room */
  now += 5 * 60000; env.todayView = 'main'; api = make();
  api.focusResume();
  check(env.todayView === 'focus', 'reopening the app lands back on the running Focus');
  api.renderFocus();
  check(/10:00/.test(html0()) || /9:59/.test(html0()), 'the clock counts from the start time, not from the reopening');
  env.todayView = 'main';
  check(/in progress/i.test(api.focusCard()), 'the card says it is running');

  env.todayView = 'focus'; now += 11 * 60000;
  api.focusTick();
  check(/Did you stay with it/.test(html0()) && /data-act="fc-stayed"/.test(html0()) && /data-act="fc-drifted"/.test(html0()), 'when the time is up it asks how it went');
  env.todayView = 'main';
  check(/How did it go/.test(api.focusCard()), 'the card asks too');

  env.todayView = 'focus';
  act('fc-stayed');
  let f = env.state.focus;
  check(!f.run && f.log[day].length === 1 && f.log[day][0].stayed === true && f.log[day][0].min === 15, 'the answer is noted: ' + JSON.stringify(f));
  check(fired === 1, 'staying gets fireworks');
  const stored = function(){ return JSON.parse(saved).focus; };
  check(!stored().run && stored().log[day].length === 1, 'the answer is saved');
  check(/Read &lt;one> chapter/.test(html0()) && /15 min/.test(html0()), 'today\'s list shows it');

  /* finishing early, then drifting */
  api.focusType('Email'); act('fc-min', 25); act('fc-start');
  now += 4 * 60000; act('fc-done');
  check(/Did you stay with it/.test(html0()), 'done early asks the same question');
  check(stored().run.end === now, 'finishing early is saved');
  check(/data-act="fc-cancel"[^>]*>Don.t count it/.test(html0()), 'there is a way out without answering');
  api.focusAct('fc-drifted', btn());
  check(env.state.focus.run, 'a double tap does not answer the question by accident');
  act('fc-drifted');
  f = env.state.focus;
  check(f.log[day].length === 2 && f.log[day][1].stayed === false && f.log[day][1].min === 4, 'the real minutes are noted: ' + JSON.stringify(f.log));
  check(fired === 1, 'no fireworks for drifting');
  act('fc-start');
  api.focusType('Again'); act('fc-start');
  check(env.state.focus.run.min === 10, 'after drifting the shorter length is picked');
  act('fc-cancel');
  check(!env.state.focus.run && env.state.focus.log[day].length === 2, 'cancel notes nothing');
  check(!stored().run, 'cancel is saved');

  day = '2027-01-06';
  api.renderFocus();
  check(!/Email/.test(html0()), 'yesterday\'s list is not shown today');
  api.focusType('New day'); act('fc-start'); now += 11 * 60000; api.renderFocus(); act('fc-stayed');
  check(env.state.focus.log[day].length === 1 && env.state.focus.log['2027-01-05'].length === 2, 'each day has its own list and earlier days are kept');

  /* a run left unanswered overnight is dropped, not asked about */
  api.focusType('Forgotten'); act('fc-start'); now += 8 * 3600000;
  check(api.focusPhase(env.state.focus.run, now) === 'stale', 'a run many hours old is stale');
  env.todayView = 'main';
  check(!/How did it go/.test(api.focusCard()), 'and the card does not nag about it');
  env.todayView = 'main'; api.focusResume();
  check(env.todayView === 'main', 'nor does the app jump to it');
}

/* one scope holds the whole app: a repeated name silently replaces the earlier function */
const names = (html.match(/^function [A-Za-z0-9_$]+/gm) || []).map(function(x){ return x.slice(9); });
const twice = names.filter(function(n, i){ return names.indexOf(n) !== i; });
check(!twice.length, 'every function name is used once, repeated: ' + twice.join(', '));
check(/e\.key === 'Enter' && e\.target && e\.target\.id === 'fcWhat'/.test(html), 'Return on the keyboard starts it');
check(/id="fcWhat"[^>]*enterkeyhint="go"/.test(src), 'the keyboard shows Go');

/* wiring */
const body = function(name){ return (new RegExp('\nfunction ' + name + '\\([^)]*\\)\\{[\\s\\S]*?\\n\\}').exec(html) || [''])[0]; };
const today = body('renderToday');
check(/todayView === 'focus'\) return renderFocus\(\)/.test(today), 'the Focus screen opens from Today');
check(/selDay \? '' : focusCard\(\)/.test(today), 'the card shows only on the real today');
check(today.indexOf('focusCard()') < today.indexOf('gymCard()'), 'the Focus card is near the top');
check(/focusStop\(\)/.test(body('go')), 'leaving the tab stops the screen clock');
check(/focusResume\(\)/.test(body('start')), 'a running Focus is picked up on launch');
check(/\^fc-\/\.test\(act\)\) focusAct\(act, btn\)/.test(html), 'Focus buttons are handled');
check(/e\.target\.id === 'fcWhat'\) focusType\(e\.target\.value\)/.test(html), 'typing is remembered');
check(src && !/speechSynthesis|engSpeak|streak|badge|points/i.test(src), 'no voice, streaks, badges or points');
if(fails.length) throw new Error('FAIL:\n  ' + fails.join('\n  '));
console.log('OK: focus');
