/* v1.86 CM・ジングル終了後の一瞬の音（au.play 誤発火）修正テスト（合格条件 1〜3）
   使い方：リポジトリの一番上で  node tools/test_v186.js
   偽の Audio（HTML 仕様どおり loop=true で ended が false に戻る挙動を再現）と仮想時計で検証する */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const htmlOld = cp.execSync('git show main:index.html', { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 26 });
const d1995 = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1995.json'), 'utf8'));

function makeFakeClock() {
  let now = 0, nextId = 1;
  const timers = new Map();
  return {
    get now() { return now; },
    setTimeout(fn, ms) {
      const id = nextId++;
      timers.set(id, { at: now + Math.max(0, Number(ms) || 0), fn });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    advance(ms) {
      const target = now + ms;
      while (true) {
        let soonest = null;
        for (const [id, t] of timers) {
          if (t.at <= target && (!soonest || t.at < soonest.t.at || (t.at === soonest.t.at && id < soonest.id))) {
            soonest = { id, t };
          }
        }
        if (!soonest) break;
        timers.delete(soonest.id);
        now = soonest.t.at;
        soonest.t.fn();
      }
      now = target;
    }
  };
}

function makeFakeAudio(clock, name) {
  let _src = '';
  let _loop = false;
  let _atEnd = false;
  const listeners = new Map();
  const el = {
    name,
    paused: true,
    currentTime: 0,
    duration: 10,
    readyState: 4,
    preload: 'auto',
    onended: null,
    onerror: null,
    onplaying: null,
    ontimeupdate: null,
    srcHistory: [],
    playHistory: [],
    get loop() { return _loop; },
    set loop(v) { _loop = !!v; },
    // HTMLMediaElement 仕様：loop=true のあいだ ended は false
    get ended() { return !_loop && _atEnd; },
    setAttribute() {},
    addEventListener(ev, fn, opt) {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push({ fn, once: !!(opt && opt.once) });
    },
    removeEventListener(ev, fn) {
      const a = listeners.get(ev);
      if (a) listeners.set(ev, a.filter(x => x.fn !== fn));
    },
    emit(ev) {
      if (el['on' + ev]) el['on' + ev]();
      const arr = (listeners.get(ev) || []).slice();
      for (const item of arr) {
        if (item.once) el.removeEventListener(ev, item.fn);
        item.fn();
      }
    },
    get src() { return _src; },
    set src(v) {
      _src = String(v);
      _atEnd = false;
      el.srcHistory.push({ t: clock.now, src: _src });
    },
    load() {},
    pause() {
      el.paused = true;
    },
    play() {
      el.playHistory.push({ t: clock.now, src: _src, loop: _loop });
      el.paused = false;
      _atEnd = false;
      if (el.onplaying) el.onplaying();
      return Promise.resolve();
    },
    // 自然終了を再現（order: 'pause-first' は iPhone 実機ログ順、'ended-first' は逆順）
    finishNaturally(order = 'pause-first') {
      el.paused = true;
      _atEnd = true;
      if (order === 'pause-first') {
        el.emit('pause');
        el.emit('ended');
      } else {
        el.emit('ended');
        el.emit('pause');
      }
    },
    // 再生途中で端末に止められたケース（ended ではない pause）
    interruptPause() {
      el.paused = true;
      _atEnd = false;
      el.emit('pause');
    }
  };
  return el;
}

function makePlaybackEnv(htmlSrc, { ios = true } = {}) {
  const clock = makeFakeClock();
  const auEl = makeFakeAudio(clock, 'au');
  const created = [];
  const domNodes = new Map();
  const makeNode = (id) => {
    const classes = new Set();
    const n = {
      id,
      textContent: '',
      innerHTML: '',
      value: '1995',
      hidden: false,
      disabled: false,
      style: { setProperty() {}, width: '' },
      classList: {
        add: (...a) => a.forEach(x => classes.add(x)),
        remove: (...a) => a.forEach(x => classes.delete(x)),
        toggle: (x, f) => { const on = f == null ? !classes.has(x) : !!f; if (on) classes.add(x); else classes.delete(x); return on; },
        contains: (x) => classes.has(x)
      },
      setAttribute() {},
      addEventListener() {},
      querySelectorAll: () => [],
      replaceChildren() {},
      append() {},
      appendChild() {},
      closest: () => makeNode('_c')
    };
    return n;
  };
  const doc = {
    body: makeNode('body'),
    head: makeNode('head'),
    hidden: false,
    getElementById(id) {
      if (id === 'au') return auEl;
      if (!domNodes.has(id)) domNodes.set(id, makeNode(id));
      return domNodes.get(id);
    },
    querySelector: () => makeNode('_q'),
    querySelectorAll: () => [],
    createElement: () => makeNode('_e'),
    addEventListener() {}
  };
  const FakeAudio = function () {
    const a = makeFakeAudio(clock, 'audio_' + created.length);
    created.push(a);
    return a;
  };
  const ua = ios ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';
  const env = makeEnv(repo, {
    html: htmlSrc,
    document: doc,
    Audio: FakeAudio,
    speechSynthesis: { speaking: false, pending: false, cancel() {}, speak() {}, getVoices: () => [] },
    navigator: { userAgent: ua, maxTouchPoints: ios ? 5 : 0 },
    setTimeout: (fn, ms) => clock.setTimeout(fn, ms),
    clearTimeout: (id) => clock.clearTimeout(id)
  });
  // iPhone/PC とも au 経路（WebAudio bed なし）にする
  env.api.setData(JSON.parse(JSON.stringify(d1995)));
  env.api.setJingleOn(true);
  env.api.setBedOn(true);
  env.api.setAu2ok(false);
  env.api.setPlaying(true);
  return { env, clock, au: auEl, au2: env.api.getAu2() };
}

function makeNextPart(nextType) {
  if (nextType === 'mid_id') return { c: 'TIME WAVE RADIO', type: 'jingle', kind: 'mid_id', sea: '夏', cn: '07' };
  if (nextType === 'talk') return { c: '夏のニュース', type: 'talk', text: '次のトークです。', sea: '夏', cn: '07' };
  if (nextType === 'talk_nobed') return { c: 'TIME WAVE RADIO', type: 'talk', text: '無音トークです。', noBed: true, sea: '冬', cn: '09' };
  return { c: 'MUSIC', type: 'music', song: d1995.songs[0], sea: '夏', cn: '07' };
}

// ジングル/CM を au で再生→終了させて、次のパート開始までに au.play() が呼ばれた回数を返す
function runJingleEndCase(htmlSrc, { ios, kind, nextType, order }) {
  const pb = makePlaybackEnv(htmlSrc, { ios });
  // 直前は曲（CM・ジングルが au 経路になる条件）
  const prog = [
    { c: 'MUSIC', type: 'music', song: d1995.songs[1], sea: '春', cn: '08' },
    { c: kind.startsWith('cm_') ? 'CM' : 'TIME WAVE RADIO', type: 'jingle', kind, sea: '夏', cn: '07' },
    makeNextPart(nextType)
  ];
  // 先読み済みとして MEM へ登録（start(1) 内の bedAhead で pending Promise 待ちにならないように）
  pb.env.api.MEM[pb.env.api.jU(kind)] = 'blob:pre_' + kind;
  if (nextType === 'mid_id') pb.env.api.MEM[pb.env.api.jU('mid_id')] = 'blob:pre_mid_id';
  pb.env.api.setProg(prog);
  pb.env.api.start(1);
  // start(1) で au.play() が1回呼ばれ、au.onended がセットされていることを確かめる
  const beforeEndPlays = pb.au.playHistory.length;
  const startedOnAu = beforeEndPlays === 1 && typeof pb.au.onended === 'function';
  const endTime = pb.clock.now;
  // 終了イベント発火
  pb.au.finishNaturally(order);
  // 次のパートが BGM つきトークなら 0ms、それ以外は 600ms 待ち
  const waitMs = nextType === 'talk' ? 0 : 600;
  let blipPlays = 0;
  if (waitMs > 0) {
    // 599ms 時点（次のパートへ進む直前）までの play() 呼び出しを数える（400ms の pause 見張りを含む）
    pb.clock.advance(599);
    blipPlays = pb.au.playHistory.slice(beforeEndPlays).length;
    pb.clock.advance(1); // 600ms で start(2) が実行される
  } else {
    // 0ms の場合は即 start(2) が呼ばれるが、念のため 400ms 後の見張りが誤発火しないか（token 変化で無効）確認
    const playsBeforeNext = pb.au.playHistory.slice(beforeEndPlays).length;
    pb.clock.advance(1); // start(2) 発火
    const playsAfterStart2 = pb.au.playHistory.length;
    pb.clock.advance(500);
    // 400ms 見張りで「裏の音を流し直す」ログが出ないか + start(2) 以降の余分な play がないか
    const extraReplays = pb.env.api.getLogs().filter(l => l.includes('裏の音を流し直す')).length;
    blipPlays = playsBeforeNext + extraReplays + (pb.au.playHistory.length - playsAfterStart2);
  }
  const movedToNext = pb.env.api.getIdx() === 2;
  const replayLogs = pb.env.api.getLogs().filter(l => l.includes('裏の音を流し直す')).length;
  return { blipPlays, replayLogs, movedToNext, startedOnAu, endTime };
}

const rows = [];
const addRow = (no, label, actual, cond, ok) => rows.push({ no, label, actual, cond, ok });

// ---- 条件 1：CM（cm_1995）終了後の一瞬の音（iPhone/PC × 次が mid_id / talk / music / talk_nobed 各25回＝200回） ----
let c1Runs = 0, c1Blips = 0, c1Replays = 0, c1NotMoved = 0, c1NotAu = 0;
const c1Detail = [];
for (const ios of [true, false]) {
  for (const nextType of ['mid_id', 'talk', 'music', 'talk_nobed']) {
    let subBlips = 0;
    for (let k = 0; k < 25; k++) {
      c1Runs++;
      const order = k % 2 === 0 ? 'pause-first' : 'ended-first';
      const r = runJingleEndCase(htmlNow, { ios, kind: 'cm_1995', nextType, order });
      if (!r.startedOnAu) c1NotAu++;
      if (!r.movedToNext) c1NotMoved++;
      c1Blips += r.blipPlays;
      c1Replays += r.replayLogs;
      subBlips += r.blipPlays;
    }
    c1Detail.push(`${ios ? 'iOS' : 'PC'}/${nextType}:${subBlips}/25`);
  }
}
// 追加：CM 30秒打ち切り後に pause が来た場合（ended=false でも jDone=true で流し直さない）
let c1TimeoutBlip = 0;
{
  const pb = makePlaybackEnv(htmlNow, { ios: true });
  pb.env.api.MEM[pb.env.api.jU('cm_1995')] = 'blob:pre_cm_1995';
  pb.env.api.MEM[pb.env.api.jU('mid_id')] = 'blob:pre_mid_id';
  pb.env.api.setProg([
    { c: 'MUSIC', type: 'music', song: d1995.songs[1], sea: '春', cn: '08' },
    { c: 'CM', type: 'jingle', kind: 'cm_1995', sea: '夏', cn: '07' },
    makeNextPart('mid_id')
  ]);
  pb.env.api.start(1);
  const p0 = pb.au.playHistory.length;
  pb.clock.advance(30000); // 30秒打ち切り → next() → jDone=true
  pb.au.interruptPause();  // ended=false で pause 発火
  pb.clock.advance(599);
  c1TimeoutBlip = pb.au.playHistory.slice(p0).length;
}
// 再現性チェック：旧版（v1.85）で実際に blip が起きていたことを確認（main が v1.86 以降にマージ済みなら修正前の挙動を再現して確認）
const htmlPreFix = htmlOld.includes('jDone')
  ? htmlOld
      .replace('done=true;jDone=true;au.onended=au.onerror=null;', 'done=true;au.loop=true;au.onended=au.onerror=null;')
      .replace('||jDone))return;', '))return;')
  : htmlOld;
const oldRepro = runJingleEndCase(htmlPreFix, { ios: true, kind: 'cm_1995', nextType: 'mid_id', order: 'pause-first' });
const ok1 = c1Blips === 0 && c1Replays === 0 && c1NotMoved === 0 && c1NotAu === 0 && c1TimeoutBlip === 0 && oldRepro.blipPlays > 0;
addRow(1, 'CM終了後の一瞬の音（iOS/PC × 次4種 × 各25回＝200回＋30秒打ち切り）',
  `blip=${c1Blips}/${c1Runs} (流し直しログ=${c1Replays} / 30s打切=${c1TimeoutBlip} / 旧v1.85再現=${oldRepro.blipPlays}回) [${c1Detail.join(', ')}]`,
  'すべて 0 回（旧版で再現あり）', ok1);

// ---- 条件 2：ほかのジングル6種（iOS/PC × 次が mid_id / talk / music） ----
const OTHER_JINGLES = ['station_id', 'corner', 'letter_jingle', 'anokoro_jingle', 'game_jingle', 'cinema_jingle'];
let c2Runs = 0, c2Blips = 0, c2Replays = 0, c2NotMoved = 0;
for (const kind of OTHER_JINGLES) {
  for (const ios of [true, false]) {
    for (const nextType of ['mid_id', 'talk', 'music']) {
      for (let k = 0; k < 5; k++) {
        c2Runs++;
        const order = k % 2 === 0 ? 'pause-first' : 'ended-first';
        const r = runJingleEndCase(htmlNow, { ios, kind, nextType, order });
        c2Blips += r.blipPlays;
        c2Replays += r.replayLogs;
        if (!r.movedToNext) c2NotMoved++;
      }
    }
  }
}
const ok2 = c2Blips === 0 && c2Replays === 0 && c2NotMoved === 0;
addRow(2, '他ジングル6種終了後の一瞬の音（6種 × iOS/PC × 次3種 × 5回＝180回）',
  `blip=${c2Blips}/${c2Runs} / 流し直しログ=${c2Replays} / 次へ遷移漏れ=${c2NotMoved}`,
  'すべて 0 回', ok2);

// ---- 条件 3：流し直しは今までどおり効く（BGMつきトーク中・ジングル途中・CM途中） ----
function testMidPauseResume(mode) {
  const pb = makePlaybackEnv(htmlNow, { ios: true });
  if (mode === 'talk_bgm') {
    pb.env.api.setProg([
      { c: '春のニュース', type: 'talk', text: 'テストのトークです。', sea: '春', cn: '08' },
      { c: 'MUSIC', type: 'music', song: d1995.songs[0], sea: '春', cn: '08' }
    ]);
    pb.env.api.start(0);
  } else {
    const k = mode === 'cm_mid' ? 'cm_1995' : 'corner';
    pb.env.api.MEM[pb.env.api.jU(k)] = 'blob:pre_' + k;
    pb.env.api.setProg([
      { c: 'MUSIC', type: 'music', song: d1995.songs[1], sea: '春', cn: '08' },
      { c: mode === 'cm_mid' ? 'CM' : 'TIME WAVE RADIO', type: 'jingle', kind: k, sea: '夏', cn: '07' },
      makeNextPart('mid_id')
    ]);
    pb.env.api.start(1);
  }
  const p0 = pb.au.playHistory.length;
  pb.au.interruptPause();
  pb.clock.advance(399);
  const at399 = pb.au.playHistory.length - p0;
  pb.clock.advance(1); // 400ms
  const at400 = pb.au.playHistory.length - p0;
  const hasLog = pb.env.api.getLogs().some(l => l.includes('裏の音を流し直す'));
  return { ok: at399 === 0 && at400 === 1 && hasLog, at399, at400, hasLog };
}

const r3Talk = testMidPauseResume('talk_bgm');
const r3Jing = testMidPauseResume('jingle_mid');
const r3Cm = testMidPauseResume('cm_mid');
const ok3 = r3Talk.ok && r3Jing.ok && r3Cm.ok;
addRow(3, '途中停止時の流し直し（400ms後に au.play() が効く）',
  `BGMトーク(399ms=${r3Talk.at399},400ms=${r3Talk.at400}) / ジングル途中(399ms=${r3Jing.at399},400ms=${r3Jing.at400}) / CM途中(399ms=${r3Cm.at399},400ms=${r3Cm.at400})`,
  'すべて 399ms=0 かつ 400ms=1', ok3);

console.log('=== TIME WAVE RADIO v1.86 CM・ジングル終了後の一瞬の音テスト結果 ===');
console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
console.log('|---|---|---|---|---|');
let fail = 0;
for (const r of rows) {
  if (!r.ok) fail++;
  console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ok ? '合格' : '不合格'} |`);
}
console.log(`\n総合判定：${fail === 0 ? '合格' : '不合格'}（${rows.length - fail}/${rows.length} 合格）`);
if (fail > 0) process.exit(1);
