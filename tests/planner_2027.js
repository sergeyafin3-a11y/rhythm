// The 2027 planner replaces the Winter Arc: goals → small steps with dates, loaded from a private file, never shipped in the code.
// Run:  osascript -l JavaScript tests/planner_2027.js
ObjC.import('Foundation');
function read(p){ return $.NSString.stringWithContentsOfFileEncodingError(p, $.NSUTF8StringEncoding, null).js; }
const root = $.NSFileManager.defaultManager.currentDirectoryPath.js;
const html = read(root + '/index.html');
const fails = [];
function check(c, m){ if(!c) fails.push(m); }
const m = /\/\* plan:pure \*\/([\s\S]*?)\/\* plan:end \*\//.exec(html);
check(!!m, 'no pure logic between /* plan:pure */ and /* plan:end */');
if(m){
  const P = new Function(m[1] + '; return {plNew:plNew, plEnsure:plEnsure, plProgress:plProgress, plQuarter:plQuarter, plNext:plNext, plToggleFocus:plToggleFocus, plImport:plImport, plLastSunday:plLastSunday, plWheel:plWheel, PL_AREAS:PL_AREAS, plEditWeek:plEditWeek, plSavingsDue:plSavingsDue, plClosed:plClosed, plFocusFits:plFocusFits, plChanged:plChanged};')();
  const empty = P.plNew();
  check(empty.goals.length === 0 && Object.keys(empty.targets).length === 0, 'the app ships with no goals and no numbers: the plan comes from a file');
  check(P.PL_AREAS.length === 8, 'the balance wheel has eight areas');
  const st = {}; P.plEnsure(st);
  check(st.plan && Array.isArray(st.plan.goals), 'plEnsure creates the plan');
  const file = {format:'rhythm-plan', version:1, targets:{savings:500, books:3}, goals:[
    {id:'a', area:'health', title:'Goal A', done_when:'x', due:'2027-03-31', steps:[{id:'a1', title:'one', due:'2027-01-10'}, {id:'a2', title:'two', due:'2027-02-10'}]},
    {id:'b', area:'work', title:'Goal B', due:'2027-02-28', steps:[{id:'b1', title:'first', due:'2027-01-05'}]},
    {id:'c', area:'nonsense', title:'Goal C', steps:[]}
  ]};
  check(P.plImport(st.plan, file) === 3 && st.plan.goals.length === 3 && st.plan.targets.savings === 500, 'importing adds the goals and targets');
  check(st.plan.goals[2].area === 'home', 'an unknown area falls back to a real one');
  check(P.plImport(st.plan, {goals:[]}) === null && P.plImport(st.plan, {format:'rhythm-plan'}) === null && P.plImport(st.plan, null) === null, 'a wrong file is refused');
  let next = P.plNext(st.plan.goals, 4);
  check(next.map(function(x){ return x.step.id; }).join() === 'b1,a1', 'next steps: one per goal, the soonest first: ' + next.map(function(x){ return x.step.id; }).join());
  st.plan.goals[0].steps[0].done = true; st.plan.goals[0].status = 'doing';
  st.plan.goals.push({id:'mine', area:'rest', title:'Added by hand', steps:[], status:'todo'});
  P.plImport(st.plan, file);
  check(st.plan.goals[0].steps[0].done === true && st.plan.goals[0].status === 'doing', 'loading the file again keeps what she ticked');
  check(st.plan.goals.some(function(g){ return g.id === 'mine'; }), 'a goal she added herself stays');
  st.plan.goals[1].status = 'paused';
  check(P.plNext(st.plan.goals, 4).map(function(x){ return x.step.id; }).join() === 'a2', 'a paused goal asks for nothing');
  const pr = P.plProgress(st.plan.goals[0]);
  check(pr.done === 1 && pr.total === 2 && pr.pct === 50, 'progress counts ticked steps');
  check(P.plProgress({steps:[], status:'done'}).pct === 100 && P.plProgress({steps:[], status:'todo'}).pct === 0, 'a goal with no steps follows its status');
  check(P.plQuarter('2027-01-01') === 1 && P.plQuarter('2027-06-30') === 2 && P.plQuarter('2027-10-01') === 4, 'quarters');
  const gs = [1, 2, 3, 4, 5].map(function(i){ return {id:'f' + i, due:'2027-02-0' + i, steps:[]}; });
  for(let i = 1; i <= 4; i++) check(P.plToggleFocus(gs, 'f' + i) === true && gs[i - 1].focus === true, 'focus ' + i);
  check(P.plToggleFocus(gs, 'f5') === false && !gs[4].focus, 'no more than four focus goals in a quarter');
  check(P.plToggleFocus(gs, 'f1') === true && !gs[0].focus && P.plToggleFocus(gs, 'f5') === true, 'taking a star off frees a place');
  check(P.plLastSunday('2027-01-31') && !P.plLastSunday('2027-01-24') && !P.plLastSunday('2027-02-01'), 'the last Sunday of a month');
  check(P.plWheel([10, 10, 10, 10, 10, 10, 10, 10], 100, 80).split(' ').length === 8, 'the wheel has a point per area');
  // review findings
  check(P.plEditWeek('2027-01-03') === '2027-01-04' && P.plEditWeek('2027-01-04') === '2027-01-04' && P.plEditWeek('2027-01-09') === '2027-01-04', 'on Sunday the three things are written for the week ahead');
  check(P.plQuarter('2026-12-30') === 1 && P.plQuarter('2028-05-01') === 0, 'quarters are those of 2027: earlier things open it, later ones are not in it');
  const sd = function(k){ return P.plSavingsDue(1000, k); };
  check(sd('2026-12-24').sum === 250 && sd('2026-12-24').q === 1 && sd('2027-05-01').sum === 500 && sd('2028-01-01').sum === 1000, 'the savings milestone follows the year of the plan: ' + JSON.stringify(sd('2026-12-24')));
  const p2 = P.plNew();
  P.plImport(p2, file);
  p2.goals[0].title = 'My wording'; p2.goals[0].edited = true;
  p2.goals[0].steps[0].due = '2027-05-05'; p2.goals[0].steps[0].edited = true;
  p2.gone = {'s:a/a2':true, 'g:b':true};
  p2.goals[0].steps.splice(1, 1); p2.goals.splice(1, 1);
  P.plImport(p2, file);
  check(p2.goals[0].title === 'My wording' && p2.goals[0].steps[0].due === '2027-05-05', 'loading again keeps what she changed');
  check(p2.goals[0].steps.length === 1 && !p2.goals.some(function(g){ return g.id === 'b'; }), 'and what she deleted stays deleted');
  const p3 = P.plNew();
  P.plImport(p3, {format:'rhythm-plan', goals:[{id:'цель-1', title:'one', steps:[{id:'s', title:'x'}, {id:'s', title:'y'}]}, {id:'дом-1', title:'two'}, {id:'дом-1', title:'three'}]});
  check(p3.goals.length === 3 && new Set(p3.goals.map(function(g){ return g.id; })).size === 3, 'no two goals share an id: ' + p3.goals.map(function(g){ return g.id; }).join());
  check(p3.goals[0].steps[0].id !== p3.goals[0].steps[1].id, 'nor two steps');
  const paused = [1, 2, 3, 4, 5].map(function(i){ return {id:'p' + i, due:'2027-03-0' + i, steps:[], focus:i < 5, status:i === 1 ? 'paused' : 'todo'}; });
  check(P.plToggleFocus(paused, 'p5') === true, 'a paused goal does not take a star slot');
  check(P.plFocusFits(paused, {due:'2027-03-09'}) === false, 'four other stars in the quarter leave no room');
  const bk = {title:'t', ideas:'i', question:'q', retold:true, discussed:true, date:'2027-02-01'};
  check(P.plClosed(bk) && !P.plClosed(Object.assign({}, bk, {question:''})), 'a book needs its question too');
const two = {format:'rhythm-plan', goals:[{id:'x', title:'X', steps:[{id:'1', title:'x one'}]}, {id:'y', title:'Y', steps:[{id:'1', title:'y one'}]}]};
const p4 = P.plNew(); P.plImport(p4, two);
p4.goals[1].steps[0].done = true; p4.gone['g:x'] = true; p4.goals.splice(0, 1); P.plImport(p4, two);
check(p4.goals.length === 1 && p4.goals[0].steps[0].done === true, 'deleting one goal does not cost another its ticks');
const p5 = P.plNew(); p5.gone['s:x/y'] = true; P.plImport(p5, {format:'rhythm-plan', goals:[{id:'y', title:'Y'}, {id:'x', title:'X', steps:[{id:'y', title:'gone'}]}]});
check(p5.goals.length === 2 && p5.goals[1].steps.length === 0, 'a deleted step does not take a goal with the same id with it');
check(P.plChanged({title:'a', due:''}, {title:'a', due:'', status:'paused'}, ['title', 'due']) === false && P.plChanged({title:'a'}, {title:'b'}, ['title', 'due']) === true, 'pausing a goal is not rewording it');
}
// the Winter Arc is gone, the habit week it held stays
check(!/arc-card|arcTodayCard|renderArc\b|renderArcReview|arcEnsure|ARC_HABITS|Winter Arc/.test(html), 'nothing of the Winter Arc is left on screen or in code');
check(/function renderWeek\(/.test(html) && /data-act="wk-cell"/.test(html) && /data-act="wk-open"/.test(html), 'the habit week has its own screen');
check(!/delete state\.arc\b/.test(html), 'what she wrote in the check-ins stays on the phone');
const body = function(n){ const i = html.indexOf('function ' + n + '('); const j = html.indexOf('\nfunction ', i + 10); return i < 0 ? '' : html.slice(i, j); };
check(/planCard\(\)/.test(body('renderToday')) && /todayView === 'plan'/.test(body('renderToday')), 'the planner opens from Today');
check(/type="file"/.test(html) && /FileReader/.test(html), 'the plan can be loaded from a file');
check(/esc\(g\.title\)/.test(html) && /esc\(s\.title\)|esc\(x\.step\.title\)/.test(html), 'text from a file is escaped');
check(/if\(n && !selDay\) html \+= '<button class="td-arch-btn" data-act="wk-open"/.test(html), 'the habit week opens from today only, not from a past day');
check(/plDraft/.test(body('plTrackView')) && /data-pl-draft/.test(html), 'a half-typed tracker number survives a redraw');
check(/Last month you planned/.test(html), 'the note written at the month\'s end is still there when the month starts');
check(/your planner/.test((html.split("act==='reset'")[1] || '').slice(0, 300)), 'start over says it takes the planner too');
if(fails.length) throw new Error('FAIL:\n  ' + fails.join('\n  '));
console.log('OK: the 2027 planner');
