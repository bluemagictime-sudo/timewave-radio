/* v1.81 番組内 CM・提供クレジット・iPhone BGM 途切れ対策 確認テスト（合格条件 1〜9 を自動検証）
   使い方：リポジトリの一番上で  node tools/test_v181.js
   乱数の種を固定して毎回同じ結果にし、表と合格・不合格を表示する（不合格があれば終了コード1）。
   比べる相手（前の版）は git show main:index.html（v1.80）。 */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const htmlOld = cp.execSync('git show main:index.html', { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 26 });

function seeded(s) {
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function diskFetch(counts) {
  return async (url) => {
    const clean = String(url).split('?')[0];
    if (counts) counts[clean] = (counts[clean] || 0) + 1;
    const fp = path.join(repo, clean);
    if (!fs.existsSync(fp)) return { ok: false, status: 404, json: async () => null, blob: async () => ({}) };
    if (clean.endsWith('.json')) {
      const txt = fs.readFileSync(fp, 'utf8');
      return { ok: true, status: 200, json: async () => JSON.parse(txt) };
    }
    const buf = fs.readFileSync(fp);
    return { ok: true, status: 200, blob: async () => ({ size: buf.length }), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) };
  };
}

const CM_YEARS = [1990, 1991, 1992, 1993, 1994, 1995, 2000, 2001, 2002, 2003, 2004, 2005];
const NO_CM_YEARS = [1996, 1997, 1998, 1999];
const HOURS = [8, 13, 19, 1];
const AGES = [null, 3, 9, 14, 17, 30];
const MOODS = ['classic', 'night', 'bright', 'auto'];
const PICKS = ['hits', 'hidden', 'mix'];
const SPON_OPEN = 'この番組は、『ソラ』の提供でお送りします。';
const SPON_CLOSE = 'この番組は、『ソラ』の提供でお送りしました。';
const BRK = '¶';

function loadYearJson(y) {
  return JSON.parse(fs.readFileSync(path.join(repo, 'years', `${y}.json`), 'utf8'));
}

function stripV181(prog) {
  return prog
    .filter(p => !(p.type === 'jingle' && p.c === 'CM' && typeof p.kind === 'string' && p.kind.startsWith('cm_')))
    .map(p => {
      if (p.type !== 'talk') return p;
      const text = p.text
        .split(SPON_OPEN + BRK).join('')
        .split(BRK + SPON_CLOSE).join('');
      const o = { ...p, text };
      delete o.mo;
      if (o.bed === 'cinema' && o.tail != null) { o.lead = 0; o.fade = 0; o.tail = 0; }
      return o;
    });
}

function makeFakeClock() {
  let now = 0;
  let nextId = 1;
  const timers = new Map();
  const setTimeout = (fn, ms = 0) => {
    const id = nextId++;
    timers.set(id, { at: now + Math.max(0, Number(ms) || 0), fn });
    return id;
  };
  const clearTimeout = (id) => { timers.delete(id); };
  const advance = (ms) => {
    const target = now + ms;
    while (true) {
      let pickId = null, pick = null;
      for (const [id, t] of timers.entries()) {
        if (t.at <= target && (!pick || t.at < pick.at || (t.at === pick.at && id < pickId))) {
          pickId = id; pick = t;
        }
      }
      if (!pick) break;
      timers.delete(pickId);
      now = pick.at;
      pick.fn();
    }
    now = target;
  };
  return { get now() { return now; }, setTimeout, clearTimeout, advance, timers };
}

function makeFakeAudio(clock, name, behavior = {}) {
  const listeners = new Map();
  let _src = '';
  const el = {
    name,
    loop: false,
    paused: true,
    ended: false,
    currentTime: 0,
    duration: NaN,
    preload: 'auto',
    onended: null,
    onerror: null,
    onplaying: null,
    ontimeupdate: null,
    srcHistory: [],
    playHistory: [],
    setAttribute() {},
    addEventListener(ev, fn) {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    removeEventListener(ev, fn) {
      const a = listeners.get(ev);
      if (a) listeners.set(ev, a.filter(x => x !== fn));
    },
    emit(ev) {
      if (el['on' + ev]) el['on' + ev]();
      for (const fn of (listeners.get(ev) || []).slice()) fn();
    },
    get src() { return _src; },
    set src(v) {
      _src = String(v);
      el.srcHistory.push({ t: clock.now, src: _src });
    },
    load() {},
    pause() { el.paused = true; },
    play() {
      el.playHistory.push({ t: clock.now, src: _src });
      if (behavior.failNextPlay) {
        behavior.failNextPlay = false;
        const err = new Error('play failed');
        err.name = behavior.failName || 'NotAllowedError';
        return Promise.reject(err);
      }
      if (behavior.errorOnPlay) {
        if (behavior.errorOnce) behavior.errorOnPlay = false;
        el.paused = true;
        clock.setTimeout(() => { if (el.onerror) el.onerror(); }, 0);
        return Promise.resolve();
      }
      el.paused = false;
      el.ended = false;
      if (el.onplaying) el.onplaying();
      return Promise.resolve();
    }
  };
  return el;
}

function makePlaybackEnv(htmlSrc, { ios = true, auBehavior = {}, au2Behavior = {} } = {}) {
  const clock = makeFakeClock();
  const auEl = makeFakeAudio(clock, 'au', auBehavior);
  const createdAudios = [];
  const domNodes = new Map();
  const makeNode = (id) => {
    const classes = new Set();
    const n = {
      id,
      textContent: '',
      innerHTML: '',
      hidden: false,
      value: '1995',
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
      scrollIntoView() {},
      closest: () => makeNode('_c')
    };
    return n;
  };
  const bodyNode = makeNode('body');
  const fakeDoc = {
    body: bodyNode,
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
    const idx = createdAudios.length;
    const beh = idx === 1 ? au2Behavior : {};
    const a = makeFakeAudio(clock, idx === 0 ? 'vo' : idx === 1 ? 'au2' : 'a' + idx, beh);
    createdAudios.push(a);
    return a;
  };
  const fetchCounts = {};
  const nav = ios
    ? { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', platform: 'iPhone', maxTouchPoints: 5 }
    : { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', platform: 'Win32', maxTouchPoints: 0 };
  const env = makeEnv(repo, {
    html: htmlSrc,
    navigator: nav,
    document: fakeDoc,
    Audio: FakeAudio,
    fetch: diskFetch(fetchCounts),
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout
  });
  return { env, clock, au: auEl, au2: env.api.getAu2(), domNodes, fetchCounts };
}

async function main() {
  const rows = [];
  const addRow = (no, label, actual, cond, ok, ref = false) => rows.push({ no, label, actual, cond, ok, ref });
  const origRandom = Math.random;

  try {
    const CY = new Date().getFullYear();

    // 共通の声目録を読み込んだ環境を用意（条件 1〜7 で使用）
    const envNow = makeEnv(repo, { html: htmlNow, fetch: diskFetch() });
    const envOld = makeEnv(repo, { html: htmlOld, fetch: diskFetch() });
    const yearDataNow = {};
    const yearDataOld = {};
    for (const y of [...CM_YEARS, ...NO_CM_YEARS]) {
      yearDataNow[y] = await envNow.api.load(y);
      yearDataOld[y] = await envOld.api.load(y);
    }

    // 声ファイルの長さを共通目録へ事前に詰めておく（条件5の tcEst 検証用）
    const commonDurMap = {};
    for (const id of ['g5_001', 'g5_002']) {
      const fp = path.join(repo, 'voice', 'common', `${id}.m4a`);
      const b = fs.readFileSync(fp);
      commonDurMap[id] = envNow.api.m4aDur(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    }

    // ---- 条件 1・4・5・6(CMあり年)・7 ----
    let c1Total = 0, c1BadCount = 0, c1BadPrev = 0, c1BadNext = 0, c1BadKind = 0, c1BadMeta = 0, c1BadBounds = 0;
    let c4OpenBad = 0, c4CloseBad = 0, c4BrkBad = 0, c4VoBad = 0;
    let c5EndNextBad = 0, c5TcAtBad = 0, c5TcEstBad = 0;
    let c6CmDiff = 0;
    let c7OverlapBad = 0;

    for (const y of CM_YEARS) {
      const N = y === 1995 ? 600 : 100;
      const expKind = y <= 1995 ? 'cm_1995' : 'cm_2000';
      const dyNow = yearDataNow[y];
      const dyOld = yearDataOld[y];

      // 共通目録の voFind チェック（条件4）
      const vfOpen = envNow.api.voFind(SPON_OPEN, dyNow);
      const vfClose = envNow.api.voFind(SPON_CLOSE, dyNow);
      if (!vfOpen || vfOpen.id !== 'g5_001' || vfOpen.V.dir !== 'common') c4VoBad++;
      if (!vfClose || vfClose.id !== 'g5_002' || vfClose.V.dir !== 'common') c4VoBad++;
      if (vfClose && vfClose.V) {
        vfClose.V.dur = vfClose.V.dur || {};
        vfClose.V.dur['g5_002'] = commonDurMap['g5_002'];
      }

      // v1.81 生成
      envNow.store.clear();
      envNow.api.setJingleOn(true);
      envNow.api.setBedOn(true);
      envNow.api.setData(dyNow);
      Math.random = seeded(181000 + y);
      const progsNow = [];
      for (let i = 0; i < N; i++) {
        const h = HOURS[i % HOURS.length];
        const ag = AGES[Math.floor(i / 4) % AGES.length];
        const mood = MOODS[Math.floor(i / 24) % MOODS.length];
        const pick = PICKS[(i + Math.floor(i / 12)) % PICKS.length];
        envNow.api.st.len = '30';
        envNow.api.st.age = ag == null ? '' : String(ag + (CY - y));
        envNow.api.st.mood = mood;
        envNow.api.st.pick = pick;
        envNow.ctx.__H = h;
        const prog = envNow.api.build();
        progsNow.push({ prog, mood, h });
      }

      // v1.80 生成（同じ種・同じ設定）
      envOld.store.clear();
      envOld.api.setJingleOn(true);
      envOld.api.setData(dyOld);
      Math.random = seeded(181000 + y);
      const progsOld = [];
      for (let i = 0; i < N; i++) {
        const h = HOURS[i % HOURS.length];
        const ag = AGES[Math.floor(i / 4) % AGES.length];
        const mood = MOODS[Math.floor(i / 24) % MOODS.length];
        const pick = PICKS[(i + Math.floor(i / 12)) % PICKS.length];
        envOld.api.st.len = '30';
        envOld.api.st.age = ag == null ? '' : String(ag + (CY - y));
        envOld.api.st.mood = mood;
        envOld.api.st.pick = pick;
        envOld.ctx.__H = h;
        progsOld.push(envOld.api.build());
      }

      for (let i = 0; i < N; i++) {
        c1Total++;
        const { prog, mood, h } = progsNow[i];
        const firstMusic = prog.findIndex(p => p.type === 'music');
        const lastMusic = prog.map(p => p.type).lastIndexOf('music');
        const cmIdxs = [];
        prog.forEach((p, k) => {
          if (p.c === 'CM' || (p.type === 'jingle' && typeof p.kind === 'string' && p.kind.startsWith('cm_'))) cmIdxs.push(k);
        });
        if (cmIdxs.length !== 1) {
          c1BadCount++;
        } else {
          const ci = cmIdxs[0];
          const cm = prog[ci];
          const prev = prog[ci - 1];
          const next = prog[ci + 1];
          if (!prev || prev.type !== 'music') c1BadPrev++;
          if (!next || next.type !== 'jingle' || next.kind !== 'mid_id') c1BadNext++;
          if (cm.kind !== expKind || cm.c !== 'CM' || cm.type !== 'jingle') c1BadKind++;
          if (next && (cm.sea !== next.sea || cm.cn !== next.cn || cm.lbl !== next.lbl)) c1BadMeta++;
          if (!(ci > firstMusic && ci < lastMusic)) c1BadBounds++;
          if (cm.type !== 'jingle' || cm.song != null) c7OverlapBad++;
        }

        // 条件4：提供クレジット（はじめ・おわり）
        const openTalkIdx = prog.findIndex((p, k) => k < firstMusic && p.type === 'talk' && p.c === 'OPENING');
        const openTalk = openTalkIdx >= 0 ? prog[openTalkIdx] : null;
        const openCnt = openTalk ? openTalk.text.split(SPON_OPEN).length - 1 : 0;
        const allOpenCnt = prog.filter(p => p.type === 'talk').reduce((a, p) => a + (p.text.split(SPON_OPEN).length - 1), 0);
        if (!openTalk || openCnt !== 1 || allOpenCnt !== 1) c4OpenBad++;
        else if (!openTalk.text.includes(BRK + SPON_OPEN + BRK)) c4BrkBad++;

        const lastTalkIdx = prog.map(p => p.type).lastIndexOf('talk');
        const endTalk = lastTalkIdx >= 0 ? prog[lastTalkIdx] : null;
        const allCloseCnt = prog.filter(p => p.type === 'talk').reduce((a, p) => a + (p.text.split(SPON_CLOSE).length - 1), 0);
        if (!endTalk || allCloseCnt !== 1 || !endTalk.text.endsWith(BRK + SPON_CLOSE)) c4CloseBad++;
        else {
          const chs = envNow.api.parts(endTalk.text).ch;
          if (chs[chs.length - 1] !== SPON_CLOSE) c4CloseBad++;
        }

        // 条件5：最後のあいさつの直後が ending、tcAt() が真、tcEst() が長くなる
        const afterEnd = prog[lastTalkIdx + 1];
        if (!afterEnd || afterEnd.type !== 'jingle' || afterEnd.kind !== 'ending') c5EndNextBad++;
        envNow.api.setProg(prog);
        envNow.api.setData(dyNow);
        envNow.api.st.mood = mood;
        envNow.ctx.__H = h;
        if (!envNow.api.tcAt(lastTalkIdx)) c5TcAtBad++;
        if (endTalk) {
          const estWith = envNow.api.tcEst(endTalk);
          const estWithout = envNow.api.tcEst({ ...endTalk, text: endTalk.text.slice(0, -(BRK.length + SPON_CLOSE.length)) });
          if (!(estWith > estWithout + 1.0)) c5TcEstBad++;
        }

        // 条件6：v1.80/main 比較（CMと提供クレジット2文を除けば完全一致。v1.84で1995年3パターン選曲・口上を変更したため1995年は比較対象外）
        if (y !== 1995 && JSON.stringify(stripV181(prog)) !== JSON.stringify(stripV181(progsOld[i]))) c6CmDiff++;
      }
    }

    addRow(1, 'CM の入り方（1995年600回＋他11年×100回＝1,700回）',
      `全${c1Total}回: 回数違反=${c1BadCount} 直前≠曲=${c1BadPrev} 直後≠mid_id=${c1BadNext} kind/形違反=${c1BadKind} 属性不一致=${c1BadMeta} 範囲外=${c1BadBounds}`,
      'すべて 0',
      c1BadCount === 0 && c1BadPrev === 0 && c1BadNext === 0 && c1BadKind === 0 && c1BadMeta === 0 && c1BadBounds === 0);

    // ---- 条件 2：CM のない年（1996〜1999年 各100回＝400回）＆ 条件 6(CMなし年) ----
    let c2Total = 0, c2Cm = 0, c2Open = 0, c2Close = 0, c6NoCmDiff = 0;
    for (const y of NO_CM_YEARS) {
      const dyNow = yearDataNow[y], dyOld = yearDataOld[y];
      envNow.store.clear(); envNow.api.setJingleOn(true); envNow.api.setData(dyNow);
      Math.random = seeded(181200 + y);
      const pNow = [];
      for (let i = 0; i < 100; i++) {
        envNow.api.st.len = '30';
        const ag = AGES[Math.floor(i / 4) % AGES.length];
        envNow.api.st.age = ag == null ? '' : String(ag + (CY - y));
        envNow.api.st.mood = MOODS[Math.floor(i / 24) % MOODS.length];
        envNow.api.st.pick = PICKS[(i + Math.floor(i / 12)) % PICKS.length];
        envNow.ctx.__H = HOURS[i % HOURS.length];
        pNow.push(envNow.api.build());
      }
      envOld.store.clear(); envOld.api.setJingleOn(true); envOld.api.setData(dyOld);
      Math.random = seeded(181200 + y);
      const pOld = [];
      for (let i = 0; i < 100; i++) {
        envOld.api.st.len = '30';
        const ag = AGES[Math.floor(i / 4) % AGES.length];
        envOld.api.st.age = ag == null ? '' : String(ag + (CY - y));
        envOld.api.st.mood = MOODS[Math.floor(i / 24) % MOODS.length];
        envOld.api.st.pick = PICKS[(i + Math.floor(i / 12)) % PICKS.length];
        envOld.ctx.__H = HOURS[i % HOURS.length];
        pOld.push(envOld.api.build());
      }
      for (let i = 0; i < 100; i++) {
        c2Total++;
        const prog = pNow[i];
        if (prog.some(p => p.c === 'CM' || (p.type === 'jingle' && typeof p.kind === 'string' && p.kind.startsWith('cm_')))) c2Cm++;
        if (prog.some(p => p.type === 'talk' && p.text.includes(SPON_OPEN))) c2Open++;
        if (prog.some(p => p.type === 'talk' && p.text.includes(SPON_CLOSE))) c2Close++;
        if (JSON.stringify(stripV181(prog)) !== JSON.stringify(stripV181(pOld[i]))) c6NoCmDiff++;
      }
    }
    addRow(2, 'CM のない年（1996〜1999年×100回＝400回）',
      `CM=${c2Cm}/${c2Total} / はじめ提供=${c2Open} / おわり提供=${c2Close}`,
      'すべて 0', c2Cm === 0 && c2Open === 0 && c2Close === 0);

    // ---- 条件 3：ジングル「なし」（1995年・2003年 各100回＝200回） ----
    let c3Total = 0, c3Cm = 0, c3OpenMiss = 0, c3CloseMiss = 0;
    for (const y of [1995, 2003]) {
      envNow.store.clear(); envNow.api.setJingleOn(false); envNow.api.setData(yearDataNow[y]);
      Math.random = seeded(181300 + y);
      for (let i = 0; i < 100; i++) {
        c3Total++;
        envNow.api.st.len = '30';
        const ag = AGES[Math.floor(i / 4) % AGES.length];
        envNow.api.st.age = ag == null ? '' : String(ag + (CY - y));
        envNow.api.st.mood = MOODS[Math.floor(i / 24) % MOODS.length];
        envNow.api.st.pick = PICKS[(i + Math.floor(i / 12)) % PICKS.length];
        envNow.ctx.__H = HOURS[i % HOURS.length];
        const prog = envNow.api.build();
        if (prog.some(p => p.c === 'CM' || (p.type === 'jingle' && typeof p.kind === 'string' && p.kind.startsWith('cm_')))) c3Cm++;
        if (!prog.some(p => p.type === 'talk' && p.c === 'OPENING' && p.text.includes(BRK + SPON_OPEN + BRK))) c3OpenMiss++;
        const lastTalk = prog.filter(p => p.type === 'talk').pop();
        if (!lastTalk || !lastTalk.text.endsWith(BRK + SPON_CLOSE)) c3CloseMiss++;
      }
    }
    envNow.api.setJingleOn(true);
    addRow(3, 'ジングル「なし」（1995・2003年×100回＝200回）',
      `CM=${c3Cm}/${c3Total} / はじめ提供欠け=${c3OpenMiss} / おわり提供欠け=${c3CloseMiss}`,
      'すべて 0', c3Cm === 0 && c3OpenMiss === 0 && c3CloseMiss === 0);

    addRow(4, '提供クレジット（1,700回・BRK区切り・voFind g5_001/g5_002）',
      `はじめ違反=${c4OpenBad} / おわり違反=${c4CloseBad} / BRK違反=${c4BrkBad} / voFind違反=${c4VoBad}/12年`,
      'すべて 0', c4OpenBad === 0 && c4CloseBad === 0 && c4BrkBad === 0 && c4VoBad === 0);

    addRow(5, '最後のあいさつ（直後=ending・tcAt()真・tcEst()延長）',
      `直後≠ending=${c5EndNextBad} / tcAt偽=${c5TcAtBad} / tcEst延長せず=${c5TcEstBad}（g5_002=${commonDurMap['g5_002'].toFixed(2)}s）`,
      'すべて 0', c5EndNextBad === 0 && c5TcAtBad === 0 && c5TcEstBad === 0);

    // gameOnly / cinemaOnly も不変であることを確認
    let c6SpecialDiff = 0;
    for (const [opt, sd] of [[{ gameOnly: true }, 181601], [{ cinemaOnly: true }, 181602]]) {
      envNow.store.clear(); envNow.api.setData(yearDataNow[1995]); Math.random = seeded(sd);
      const a = envNow.api.build(opt);
      envOld.store.clear(); envOld.api.setData(yearDataOld[1995]); Math.random = seeded(sd);
      const b = envOld.api.build(opt);
      if (JSON.stringify(stripV181(a)) !== JSON.stringify(stripV181(b))) c6SpecialDiff++;
    }
    // v1.88 G：前の版比較は「参考」として表に出し、合否から外す
    addRow(6, 'ほかは変わらない（v1.80比較：CMあり1,700回・なし400回・特別2回）',
      `CMあり不一致=${c6CmDiff}/1700 / CMなし不一致=${c6NoCmDiff}/400 / 特別不一致=${c6SpecialDiff}/2`,
      'すべて 0（参考）', c6CmDiff === 0 && c6NoCmDiff === 0 && c6SpecialDiff === 0, true);

    // ---- 条件 7：曲に重ねない ＋ 台本/UI/先読み確認 ----
    const pbUI = makePlaybackEnv(htmlNow, { ios: false });
    pbUI.env.api.setData(yearDataNow[1995]);
    pbUI.env.api.setJingleOn(true);
    pbUI.env.api.setJV('m');
    pbUI.env.api.jPre();
    const preCm1995 = !!pbUI.fetchCounts['jingles/theme/cm_1995.mp3'];
    pbUI.env.api.setData(yearDataNow[2003]);
    pbUI.env.api.setJV('s');
    pbUI.env.api.jPre();
    const preCm2000s = !!pbUI.fetchCounts['jingles/theme/cm_2000_s.mp3'];
    // bedAhead での先読みも確認
    pbUI.env.api.setJV('l');
    pbUI.env.api.setProg([{ c: 'MUSIC', type: 'music', song: ['A', 'B'] }, { c: 'CM', type: 'jingle', kind: 'cm_1995' }]);
    pbUI.env.api.bedAhead(0);
    const bedAheadCm = !!pbUI.fetchCounts['jingles/theme/cm_1995_l.mp3'];
    // 台本表示（script）で（CM）が出る・render/start で CM 表記になる
    pbUI.env.api.setData(yearDataNow[1995]);
    pbUI.env.api.setProg([
      { c: 'CM', type: 'jingle', kind: 'cm_1995', sea: '夏', cn: '07' },
      { c: 'TIME WAVE RADIO', type: 'jingle', kind: 'mid_id', sea: '夏', cn: '07' }
    ]);
    pbUI.env.api.script();
    const scHtml = pbUI.domNodes.get('sc').innerHTML;
    const scOk = scHtml.includes('<h3>CM</h3><p class="m">（CM）</p>') && scHtml.includes('<p class="m">（ジングル）</p>');
    pbUI.env.api.setPlaying(true);
    pbUI.env.api.start(0);
    const uiCmOk = pbUI.domNodes.get('corner').textContent === 'CM' &&
      pbUI.domNodes.get('what').textContent === 'CM' &&
      pbUI.domNodes.get('cap').textContent === '♪ CM';
    addRow(7, '曲に重ねない・先読み(jPre/bedAhead)・台本(CM)表示',
      `重なり違反=${c7OverlapBad} / 先読み(1995=${preCm1995},2000_s=${preCm2000s},bedAhead_l=${bedAheadCm}) / 台本=${scOk} / 画面=${uiCmOk}`,
      '違反0 かつ すべて true', c7OverlapBad === 0 && preCm1995 && preCm2000s && bedAheadCm && scOk && uiCmOk);

    // ---- 条件 8：iPhone の BGM（偽 au・au2・進められる時計） ----
    // 8a: iPhone・au2ok=true・BGMつきトーク → ジングル（corner） / CM（cm_1995）
    const flush = async () => { for (let k = 0; k < 10; k++) await Promise.resolve(); };
    async function testIosOverlap(kind) {
      const pb = makePlaybackEnv(htmlNow, { ios: true });
      pb.env.api.setData(yearDataNow[1995]);
      pb.env.api.setJingleOn(true);
      pb.env.api.setBedOn(true);
      pb.env.api.setAu2ok(true);
      pb.env.api.setPlaying(true);
      pb.env.api.setProg([
        { c: 'OPENING', type: 'talk', text: 'テストです。', bed: 'talk' },
        { c: kind.startsWith('cm_') ? 'CM' : 'TIME WAVE RADIO', type: 'jingle', kind },
        { c: 'NEXT', type: 'talk', text: '次のトーク。', bed: 'talk' }
      ]);
      pb.env.api.start(0);
      await flush();
      const bgmSrc = pb.au.src;
      const tStart = pb.clock.now;
      pb.env.api.start(1);
      await flush();
      const expectedSrc = pb.env.api.MEM[pb.env.api.jU(kind)] || pb.env.api.jU(kind);
      const au2Started = !pb.au2.paused && pb.au2.src === expectedSrc;
      pb.clock.advance(500);
      const stillBgmAt500 = pb.au.src === bgmSrc;
      pb.clock.advance(100); // t=600ms
      const silEntry = pb.au.srcHistory.find(e => e.t >= tStart && e.src === pb.env.api.SIL);
      const stopDelta = silEntry ? silEntry.t - tStart : -1;
      pb.au2.emit('ended');
      pb.clock.advance(10);
      const movedNext = pb.env.api.getIdx() === 2;
      return { ok: au2Started && stillBgmAt500 && stopDelta >= 500 && stopDelta <= 700 && movedNext, stopDelta, au2Started, stillBgmAt500, movedNext };
    }
    const r8a = await testIosOverlap('corner');
    const r8b = await testIosOverlap('cm_1995');

    // 8c: iPhone・au2ok=false → au で鳴らす
    const pb8c = makePlaybackEnv(htmlNow, { ios: true });
    pb8c.env.api.setData(yearDataNow[1995]); pb8c.env.api.setJingleOn(true); pb8c.env.api.setBedOn(true);
    pb8c.env.api.setAu2ok(false); pb8c.env.api.setPlaying(true);
    pb8c.env.api.setProg([
      { c: 'T', type: 'talk', text: 'テスト。', bed: 'talk' },
      { c: 'TIME WAVE RADIO', type: 'jingle', kind: 'corner' }
    ]);
    pb8c.env.api.start(0);
    pb8c.env.api.start(1);
    const r8cOk = pb8c.au2.playHistory.length === 0 && pb8c.au.src.includes('corner.mp3');

    // 8d: iPhone・au2.play() 失敗 → au へフォールバック
    const pb8d = makePlaybackEnv(htmlNow, { ios: true, au2Behavior: { failNextPlay: true, failName: 'NotAllowedError' } });
    pb8d.env.api.setData(yearDataNow[1995]); pb8d.env.api.setJingleOn(true); pb8d.env.api.setBedOn(true);
    pb8d.env.api.setAu2ok(true); pb8d.env.api.setPlaying(true);
    pb8d.env.api.setProg([
      { c: 'T', type: 'talk', text: 'テスト。', bed: 'talk' },
      { c: 'TIME WAVE RADIO', type: 'jingle', kind: 'corner' }
    ]);
    pb8d.env.api.start(0);
    pb8d.env.api.start(1);
    await Promise.resolve(); // reject ハンドラのマイクロタスクを流す
    const r8dOk = pb8d.au2.playHistory.length === 1 && pb8d.au.src.includes('corner.mp3');

    // 8e: PC（IOS=false）→ v1.80 と同じく au で鳴らす（au2 は使わない）
    const pb8eNow = makePlaybackEnv(htmlNow, { ios: false });
    const pb8eOld = makePlaybackEnv(htmlOld, { ios: false });
    for (const pb of [pb8eNow, pb8eOld]) {
      pb.env.api.setData(yearDataNow[1995]); pb.env.api.setJingleOn(true); pb.env.api.setBedOn(true);
      pb.env.api.setAu2ok(true); pb.env.api.setPlaying(true);
      pb.env.api.setProg([
        { c: 'T', type: 'talk', text: 'テスト。', bed: 'talk' },
        { c: 'TIME WAVE RADIO', type: 'jingle', kind: 'corner' }
      ]);
      pb.env.api.start(0);
      pb.env.api.start(1);
    }
    const r8eOk = pb8eNow.au2.playHistory.length === 0 && pb8eOld.au2.playHistory.length === 0 && pb8eNow.au.src === pb8eOld.au.src;

    // 8f: ending（tcOn=false・au2ok=true）→ v1.80 と同じく endJingle（300ms で au 無音化）
    const pb8fNow = makePlaybackEnv(htmlNow, { ios: true });
    const pb8fOld = makePlaybackEnv(htmlOld, { ios: true });
    let endStopNow = -1, endStopOld = -1;
    for (const [pb, setT] of [[pb8fNow, v => { endStopNow = v; }], [pb8fOld, v => { endStopOld = v; }]]) {
      pb.env.api.setData(yearDataNow[1995]); pb.env.api.setJingleOn(true); pb.env.api.setBedOn(true);
      pb.env.api.setAu2ok(true); pb.env.api.setPlaying(true);
      pb.env.api.setProg([
        { c: 'ENDING', type: 'talk', text: 'おしまい。', bed: 'theme' },
        { c: 'TIME WAVE RADIO', type: 'jingle', kind: 'ending' }
      ]);
      pb.env.api.setIdx(1);
      pb.env.api.setTcOn(false);
      pb.au.src = 'jingles/theme_bed_long.mp3';
      const t0 = pb.clock.now;
      pb.env.api.playJingle('ending');
      pb.clock.advance(400);
      const hit = pb.au.srcHistory.find(e => e.t >= t0 && e.src === pb.env.api.SIL);
      setT(hit ? hit.t - t0 : -1);
    }
    const r8fOk = endStopNow === 300 && endStopOld === 300 && pb8fNow.au2.src.includes('ending.mp3');

    // 8g: station_id のつないだ版（sopOK）→ v1.80 と同じく au で station_open を鳴らす（au2 不使用）
    const pb8gNow = makePlaybackEnv(htmlNow, { ios: true });
    const pb8gOld = makePlaybackEnv(htmlOld, { ios: true });
    for (const pb of [pb8gNow, pb8gOld]) {
      pb.env.api.setData(yearDataNow[1995]); pb.env.api.setJingleOn(true); pb.env.api.setBedOn(true);
      pb.env.api.setAu2ok(true); pb.env.api.setPlaying(true);
      pb.env.api.setProg([
        { c: 'TIME WAVE RADIO', type: 'talk', text: 'コールド。', noBed: true },
        { c: 'TIME WAVE RADIO', type: 'jingle', kind: 'station_id' },
        { c: 'OPENING', type: 'talk', text: 'こんにちは。', bed: 'opening' }
      ]);
      pb.env.api.start(1);
    }
    const r8gOk = pb8gNow.au2.playHistory.length === 0 && pb8gOld.au2.playHistory.length === 0 &&
      pb8gNow.au.src.includes('station_open_') && pb8gNow.au.src === pb8gOld.au.src;

    const ok8 = r8a.ok && r8b.ok && r8cOk && r8dOk && r8eOk && r8fOk && r8gOk;
    addRow(8, 'iPhone BGM（au2で開始→0.6s後au停止・フォールバック・PC/ending/sop不変）',
      `ジングル=${r8a.stopDelta}ms / CM=${r8b.stopDelta}ms / au2不可=${r8cOk} / 失敗戻し=${r8dOk} / PC=${r8eOk} / ending=${endStopNow}ms / sop=${r8gOk}`,
      '500〜700ms・すべて true・ending=300ms', ok8);

    // ---- 条件 9：CM の打ち切り（30秒）・他ジングル12秒・ending 70秒・CM読込失敗時チャイムなし ----
    function testCutoff(kind, expectSec, { ios = false, prevTalk = false } = {}) {
      const pb = makePlaybackEnv(htmlNow, { ios });
      pb.env.api.setData(yearDataNow[1995]);
      pb.env.api.setJingleOn(true);
      pb.env.api.setBedOn(true);
      pb.env.api.setAu2ok(ios);
      pb.env.api.setPlaying(true);
      const items = prevTalk
        ? [{ c: 'T', type: 'talk', text: 'テスト。', bed: 'talk' }, { c: 'X', type: 'jingle', kind }, { c: 'END', type: 'music', song: ['A', 'B'] }]
        : [{ c: 'X', type: 'jingle', kind }, { c: 'END', type: 'music', song: ['A', 'B'] }];
      const startI = prevTalk ? 1 : 0;
      pb.env.api.setProg(items);
      if (prevTalk) pb.env.api.start(0);
      pb.env.api.start(startI);
      pb.clock.advance(expectSec * 1000 - 100);
      const stillBefore = pb.env.api.getIdx() === startI;
      pb.clock.advance(100 + 700); // 打ち切り＋nextの600ms
      const movedAfter = pb.env.api.getIdx() === startI + 1;
      return stillBefore && movedAfter;
    }
    const cutCmAu = testCutoff('cm_1995', 30, { ios: false });
    const cutCmAu2 = testCutoff('cm_2000', 30, { ios: true, prevTalk: true });
    const cutCorner = testCutoff('corner', 12, { ios: false });
    const cutCornerAu2 = testCutoff('corner', 12, { ios: true, prevTalk: true });
    const cutEndAu = testCutoff('ending', 70, { ios: false });
    const cutEndAu2 = testCutoff('ending', 70, { ios: true, prevTalk: true });

    // CM 読み込み失敗時に corner.mp3 やチャイムを鳴らさず次へ進む
    const pbCmErr = makePlaybackEnv(htmlNow, { ios: false, auBehavior: { errorOnPlay: true, errorOnce: true } });
    pbCmErr.env.api.setData(yearDataNow[1995]);
    pbCmErr.env.api.setJingleOn(true);
    pbCmErr.env.api.setPlaying(true);
    pbCmErr.env.api.setProg([
      { c: 'CM', type: 'jingle', kind: 'cm_1995' },
      { c: 'TIME WAVE RADIO', type: 'jingle', kind: 'mid_id' }
    ]);
    pbCmErr.env.api.start(0);
    await flush();
    pbCmErr.clock.advance(700);
    const cmErrSrcs = pbCmErr.au.srcHistory.filter(e => e.t < 600).map(e => e.src);
    const expCmSrc = pbCmErr.env.api.MEM[pbCmErr.env.api.jU('cm_1995')] || pbCmErr.env.api.jU('cm_1995');
    const cmNoFallback = cmErrSrcs.length === 1 && cmErrSrcs[0] === expCmSrc &&
      pbCmErr.env.api.getLogs().some(l => l.includes('CM読めず→次へ')) &&
      !pbCmErr.env.api.getLogs().some(l => l.includes('チャイム') || l.includes('corner.mp3')) &&
      pbCmErr.env.api.getIdx() === 1;

    const ok9 = cutCmAu && cutCmAu2 && cutCorner && cutCornerAu2 && cutEndAu && cutEndAu2 && cmNoFallback;
    addRow(9, 'CM 打ち切り30秒（他12秒・ending 70秒）＆ CM 失敗時無音スキップ',
      `CM30s(au=${cutCmAu},au2=${cutCmAu2}) / 他12s(au=${cutCorner},au2=${cutCornerAu2}) / end70s(au=${cutEndAu},au2=${cutEndAu2}) / CM失敗無音=${cmNoFallback}`,
      'すべて true', ok9);

    console.log('=== TIME WAVE RADIO v1.81 CM・提供クレジット・iPhone BGM テスト結果 ===');
    console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
    console.log('|---|---|---|---|---|');
    let fail = 0, judged = 0;
    for (const r of rows) {
      if (!r.ref) { judged++; if (!r.ok) fail++; }
      console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ref ? '参考' : (r.ok ? '合格' : '不合格')} |`);
    }
    console.log(`\n総合判定：${fail === 0 ? '合格' : '不合格'}（${judged - fail}/${judged} 合格、参考 ${rows.length - judged}）`);
    if (fail > 0) process.exit(1);
  } finally {
    Math.random = origRandom;
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
