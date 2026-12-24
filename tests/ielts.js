/* The IELTS Academic course: the lessons, the exam card and the mock-test log.
   Run: osascript -l JavaScript tests/ielts.js */
ObjC.import('Foundation');
function read(p){ return $.NSString.stringWithContentsOfFileEncodingError(p, $.NSUTF8StringEncoding, null).js; }
const html = read('index.html');
const fails = [];
function check(c, m){ if(!c) fails.push(m); }
const body = function(name){ return (new RegExp('\nfunction ' + name + '\\([^)]*\\)\\{[\\s\\S]*?\\n\\}').exec(html) || [''])[0]; };

/* ---------- the exam card ---------- */
const pm = /\/\* ielts:pure \*\/([\s\S]*?)\/\* ielts:end \*\//.exec(html);
check(!!pm, 'no pure logic between /* ielts:pure */ and /* ielts:end */');
if(pm){
  const I = new Function(pm[1] + '; return {ieOverall:ieOverall, ieDays:ieDays, iePhase:iePhase};')();
  check(I.ieOverall([6, 6, 6, 6]) === 6 && I.ieOverall([6.5, 6.5, 5, 7]) === 6.5 && I.ieOverall([6.5, 6.5, 5.5, 6]) === 6 && I.ieOverall([7, 7, 6.5, 6.5]) === 7 && I.ieOverall([6, 6.5, 6, 6.5]) === 6.5, 'the overall band rounds like IELTS does (.25 and .75 go up)');
  check(I.ieOverall([6, '', 6, 6]) === null, 'no overall until all four are there');
  check(I.ieDays('2030-03-11', '2030-03-01') === 10 && I.ieDays('', '2030-03-01') === null, 'days to the exam');
  const names = [200, 90, 30, 7, 0].map(function(d){ return I.iePhase(d); });
  check(names.every(function(p){ return p && p[0] && p[1]; }) && new Set(names.map(function(p){ return p[0]; })).size === 5, 'five stages on the way to the exam');
  check(I.iePhase(-3) && I.iePhase(null) === null, 'after the exam there is a word, without a date there is none');
}
check(/ieCard\(\)/.test(body('renderCourse')), 'the Lessons page starts with the exam card');
check(!/exam['"]?\s*[:=]\s*['"]20\d\d-/.test(html), 'no exam date is written into the public code');

/* ---------- unit tests leave out questions that need a text in front of you ---------- */
const cm = /\/\* course:pure \*\/([\s\S]*?)\/\* course:end \*\//.exec(html), sm = /\/\* srs:pure \*\/([\s\S]*?)\/\* srs:end \*\//.exec(html);
const C = new Function('srsShuffle', cm[1] + '; return {crsTest:crsTest, crsGapOk:crsGapOk, speakAnalyze:speakAnalyze};')(new Function(sm[1] + '; return srsShuffle;')());
let seed = 11; const rnd = function(){ seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const lesson = {id:'x', parts:[{steps:[{t:'quiz', ctx:true, qs:[{q:'from the text', o:['a', 'b', 'c'], a:0}]}, {t:'gap', ctx:true, items:[{s:'___ text', a:['the']}]}, {t:'quiz', qs:[{q:'plain', o:['a', 'b', 'c'], a:0}]}]}]};
const made = C.crsTest([lesson], {lessons:['x']}, rnd);
check(made.length === 1 && made[0].q === 'plain', 'questions about a passage or a recording stay out of unit tests: ' + made.length);

/* ---------- the new steps ---------- */
const rs = body('renderCrsStep');
check(/st\.t === 'passage'/.test(rs) && /st\.t === 'listen'/.test(rs), 'reading passages and listening steps are drawn');
check(/st\.fixed/.test(rs), 'True / False / Not Given keeps its order');
check(/'listen'/.test(body('crsCanNext')), 'a listening step waits until she says she listened');
check(/act==='crs-play'/.test(html) && /crsPlay\(/.test(html), 'the recording plays on a tap');
check(/SpeechSynthesisUtterance/.test(body('crsPlay')), 'it is read by the phone voice, sentence by sentence');

/* ---------- the lessons ---------- */
let D = null;
try{ D = JSON.parse(read('english/lessons.json')); }catch(e){ fails.push('english/lessons.json is missing or is not valid JSON'); }
if(D){
  const skills = ['Listening', 'Reading', 'Writing', 'Speaking'], cyr = /[а-яё]/i, terms = {}, ids = {};
  check(D.units.length === 4 && D.lessons.length === 16, 'four rounds of four lessons, got ' + D.units.length + ' / ' + D.lessons.length);
  D.units.forEach(function(u){
    check(/^ie\d$/.test(u.id), 'new unit ids, so old test results are not read as these: ' + u.id);
    check(u.lessons.map(function(id){ const l = D.lessons.find(function(x){ return x.id === id; }); return l && l.tag; }).join() === skills.join(), u.id + ': one lesson for each skill');
  });
  D.lessons.forEach(function(l, i){
    const id = l.id;
    check(/^i\d\d$/.test(id) && !ids[id] && l.n === i + 1, id + ': new id and number');
    ids[id] = true;
    check(l.title && /^By the end you can/.test(l.goal) && skills.indexOf(l.tag) >= 0, id + ': title, goal and skill');
    check(l.sources.length >= 1 && l.sources.every(function(s){ return /^https:\/\/(www\.youtube\.com\/watch\?v=[\w-]{11}|ielts\.org\/)/.test(s.url) && s.title && s.by && s.min > 0; }), id + ': sources are a YouTube video or ielts.org');
    check(l.parts.length === 2 && l.parts.every(function(p){ return p.steps.length >= 3 && p.steps.every(function(s){ return s.title; }); }), id + ': two parts with titled steps');
    const steps = l.parts[0].steps.concat(l.parts[1].steps), has = function(t){ return steps.some(function(s){ return s.t === t; }); };
    check(has('words') && has('read') && has('quiz'), id + ': words, a video or page, and a check');
    const need = {Listening:['listen'], Reading:['passage'], Writing:['write'], Speaking:['speak']}[l.tag] || [];
    need.forEach(function(t){ check(has(t), id + ': a ' + l.tag + ' lesson needs a ' + t + ' step'); });
    let text = '';
    steps.forEach(function(st){
      if(st.t === 'listen') text = st.script.join(' ');
      if(st.t === 'passage') text = st.paras.join(' ');
      if(st.t === 'listen') check(st.how && st.script.join(' ').split(/\s+/).length >= 120, id + ': a recording of a real length');
      if(st.t === 'passage') check(st.paras.join(' ').split(/\s+/).length >= 220 && !cyr.test(st.paras.join(' ')), id + ': a passage of a real length');
      if(st.t === 'words'){
        check(st.items.length >= 8, id + ': at least 8 words');
        st.items.forEach(function(w){ check(w.w && w.ru && w.ex && cyr.test(w.ru) && !cyr.test(w.w + w.ex) && !/[()]|\.\.\./.test(w.w), id + ': word ' + w.w); check(!terms[w.w.toLowerCase()], id + ': "' + w.w + '" repeats'); terms[w.w.toLowerCase()] = true; });
      }
      if(st.t === 'quiz') st.qs.forEach(function(q){
        check(q.o.length === 3 && new Set(q.o).size === 3 && q.a >= 0 && q.a < 3 && q.why && !cyr.test(q.q + q.o.join('')), id + ': question "' + q.q.slice(0, 40) + '"');
        check(st.fixed || q.a === 0, id + ': only fixed-order quizzes may have another right option first');
      });
      if(st.t === 'gap') st.items.forEach(function(g){
        check((g.s.match(/___/g) || []).length === 1 && g.a.length && g.hint && g.a.every(function(x){ return C.crsGapOk(x, g.a); }), id + ': gap ' + g.s.slice(0, 40));
        if(st.ctx) check(text.toLowerCase().indexOf(g.a[0].toLowerCase()) >= 0, id + ': the answer "' + g.a[0] + '" is really in the text or recording');
      });
      if(st.t === 'write') check(st.prompt && st.hint && st.min >= 40 && st.model.split(/\s+/).length >= st.min && st.checklist.length >= 3, id + ': writing needs a prompt, a length, a model at least that long and a checklist');
      if(st.t === 'speak'){
        check(st.prompt && st.targets.length >= 4, id + ': speaking prompt and target phrases');
        const an = C.speakAnalyze(st.model, st.targets, 0);
        check(an.missed.length === 0, id + ': the model answer uses every target, missing: ' + an.missed.join('; '));
      }
    });
    check(steps.filter(function(s){ return s.t === 'quiz' && s.ctx; }).every(function(){ return l.tag === 'Listening' || l.tag === 'Reading'; }), id + ': only text-based lessons have text-based questions');
  });
}
// review findings
check(/q\.o\.slice\(\)\.sort\(\)/.test(body('crsAhead')), 'reading ahead does not show which option is right');
check(/data-act="crs-stop"/.test(body('crsAgain')), 'a replayed recording can be stopped');
check(/crsReread/.test(body('crsAgain')), 'the text she opened again stays open after an answer');
if(D){
  const all = [];
  D.lessons.forEach(function(l){ l.parts.forEach(function(p){ p.steps.forEach(function(st){ (st.items || []).forEach(function(g){ if(g.a) all.push(g); }); (st.qs || []).forEach(function(q){ all.push(q); }); }); }); });
  const gap = function(s){ return all.filter(function(g){ return g.s && g.s.indexOf(s) >= 0; })[0]; };
  [['toilets are ___', 'next'], ['as a ___', 'consequence'], ['to a large ___', 'degree'], ['cars are convenient', 'whilst'], ['rail travel grew', 'but'], ['remained ___ at 20%', 'unchanged'], ['It is costly', 'still']].forEach(function(p){
    const g = gap(p[0]); check(g && C.crsGapOk(p[1], g.a), 'a fair answer is accepted: ' + p[1]);
  });
  const time = gap('Start time');
  check(time && !C.crsGapOk('seven', time.a) && C.crsGapOk('7.30', time.a) && C.crsGapOk('7:30', time.a), 'the corrected time is the only right one');
  check(!all.some(function(q){ return q.q === 'Every conservation group is against urban hives.'; }), 'no False where the text says nothing');
}
if(fails.length) throw new Error('FAIL:\n  ' + fails.join('\n  '));
console.log('OK: IELTS course');
