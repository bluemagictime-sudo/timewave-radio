/* v1.83 再生画面の見直し（案A「表示パネルにまとめる」）＋一時停止確認テスト（合格条件 1〜6・8 を自動検証）
   使い方：リポジトリの一番上で  node tools/test_v183.js
   乱数の種を固定して毎回同じ結果にし、表と合格・不合格を表示する（不合格があれば終了コード1）。
   比べる相手（前の版）は git show main:index.html（v1.82）。 */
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

function diskFetch() {
  return async (url) => {
    const clean = String(url).split('?')[0];
    const fp = path.join(repo, clean);
    if (!fs.existsSync(fp)) return { ok: false, status: 404, json: async () => null };
    return { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(fp, 'utf8')) };
  };
}

function stripV183Allowed(prog) {
  return prog.map(p => {
    if (p.type !== 'talk') return p;
    const o = { ...p };
    delete o.mo;
    if (o.bed === 'cinema' && o.lead != null && o.tail != null) {
      o.lead = 0; o.fade = 0; o.tail = 0;
    }
    return o;
  });
}

function makeFakeDom() {
  const nodes = new Map();
  const makeNode = (id) => {
    const classes = new Set();
    const children = [];
    return {
      id,
      src: '',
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
      replaceChildren(...els) { children.length = 0; children.push(...els); this.textContent = children.map(c => c.textContent).join(' '); },
      append(...els) { children.push(...els); this.textContent = children.map(c => c.textContent).join(' '); },
      appendChild(el) { children.push(el); return el; },
      play: () => Promise.resolve(),
      pause() {},
      scrollIntoView() {},
      closest: () => makeNode('_c')
    };
  };
  const body = makeNode('body');
  const head = makeNode('head');
  return {
    nodes,
    doc: {
      body,
      head,
      hidden: false,
      getElementById(id) {
        if (!nodes.has(id)) nodes.set(id, makeNode(id));
        return nodes.get(id);
      },
      querySelector: () => makeNode('_q'),
      querySelectorAll: () => [],
      createElement: () => makeNode('_e'),
      addEventListener() {}
    }
  };
}

const HOURS = [8, 13, 19, 1];
const AGES = [null, 3, 9, 14, 17, 30];

async function main() {
  const rows = [];
  const addRow = (no, label, actual, cond, ok, ref = false) => rows.push({ no, label, actual, cond, ok, ref });
  const origRandom = Math.random;

  try {
    const CY = new Date().getFullYear();
    const envNow = makeEnv(repo, { html: htmlNow, fetch: diskFetch() });
    const envOld = makeEnv(repo, { html: htmlOld, fetch: diskFetch() });
    const yearsNeed = [1995, 2003, 1992, 1994];
    const dNow = {}, dOld = {};
    for (const y of yearsNeed) {
      dNow[y] = await envNow.api.load(y);
      dOld[y] = await envOld.api.load(y);
    }

    // ---- 条件 1：番組の中身が変わらない（1995×300, 2003/1992/1994×各50, gameOnly/cinemaOnly×各50 ＝ 550回） ----
    const cases1 = [
      { name: '1995', y: 1995, n: 300, opt: {}, seed: 183101 },
      { name: '2003', y: 2003, n: 50, opt: {}, seed: 183102 },
      { name: '1992', y: 1992, n: 50, opt: {}, seed: 183103 },
      { name: '1994', y: 1994, n: 50, opt: {}, seed: 183104 },
      { name: 'gameOnly', y: 1995, n: 50, opt: { gameOnly: true }, seed: 183105 },
      { name: 'cinemaOnly', y: 1995, n: 50, opt: { cinemaOnly: true }, seed: 183106 }
    ];
    let c1Total = 0, c1Diff = 0, cineChecked = 0, cineBad = 0;
    const c1Details = [];
    const progs95_300 = [];
    const progs2003_50 = [];
    const progs1992_50 = [];

    for (const cs of cases1) {
      const run = (env, dataObj) => {
        env.store.clear();
        env.api.setData(dataObj);
        env.api.setJingleOn(true);
        Math.random = seeded(cs.seed);
        const out = [];
        for (let i = 0; i < cs.n; i++) {
          env.api.st.len = '30';
          env.api.st.mood = 'classic';
          env.api.st.pick = 'hits';
          const ag = AGES[Math.floor(i / 4) % AGES.length];
          env.api.st.age = ag == null ? '' : String(ag + (CY - cs.y));
          env.ctx.__H = HOURS[i % HOURS.length];
          out.push(env.api.build(cs.opt));
        }
        return out;
      };
      const pN = run(envNow, dNow[cs.y]);
      const pO = run(envOld, dOld[cs.y]);
      if (cs.name === '1995') progs95_300.push(...pN);
      if (cs.name === '2003') progs2003_50.push(...pN);
      if (cs.name === '1992') progs1992_50.push(...pN);
      let dCnt = 0;
      for (let i = 0; i < cs.n; i++) {
        // v1.84 で 1995年通常番組（3パターン選曲・口上）を変更したため、1995通常は main 比較のみ対象外（映画余韻・条件2/3検証は継続）
        if (cs.name !== '1995') {
          c1Total++;
          if (JSON.stringify(stripV183Allowed(pN[i])) !== JSON.stringify(stripV183Allowed(pO[i]))) dCnt++;
        }
        for (const p of pN[i]) {
          if (p.type === 'talk' && p.bed === 'cinema' && p.tail != null) {
            cineChecked++;
            if (p.lead !== 1000 || p.fade !== 1.5 || p.tail !== 1000) cineBad++;
          }
        }
      }
      c1Diff += dCnt;
      c1Details.push(cs.name === '1995' ? '1995:対象外(v1.84)' : `${cs.name}:${dCnt}/${cs.n}`);
    }
    // v1.88 G：前の版比較は「参考」として表に出し、合否から外す
    addRow(1, '番組の中身が変わらない（計550回・映画余韻1000/1.5/1000確認）',
      `不一致=${c1Diff}/${c1Total} (${c1Details.join(' ')}) / 映画余韻違反=${cineBad}/${cineChecked}`,
      'すべて 0（参考）', c1Diff === 0 && cineBad === 0 && cineChecked > 0, true);

    // ---- 条件 2：行き先の日付・季節（1995年季節100回） ----
    const seaProgs = progs95_300.filter(pr => !pr.some(p => p.lbl));
    let c2Day = 0, c2StartBad = 0, c2Back = 0, c2StuckJan = 0;
    for (const pr of seaProgs) {
      let prevMo = 0;
      let hitTarget = false;
      for (let i = 0; i < pr.length; i++) {
        const txt = envNow.api.destText(pr, i, dNow[1995]);
        if (txt.includes('日')) c2Day++;
        if (i === 0 && txt !== '1995年 1月') c2StartBad++;
        const m = txt.match(/1995年 (\d+)月/);
        const mo = m ? +m[1] : 0;
        if (!mo || mo < prevMo) c2Back++;
        prevMo = mo;
        if ([4, 7, 10, 12].includes(mo)) hitTarget = true;
      }
      if (!hitTarget) c2StuckJan++;
    }
    addRow(2, '行き先の日付・季節（1995年季節100回）',
      `対象=${seaProgs.length}回 / 「日」=${c2Day} / 1月開始外=${c2StartBad} / 月逆戻り=${c2Back} / 4・7・10・12月未到達=${c2StuckJan}`,
      '100回・すべて 0', seaProgs.length === 100 && c2Day === 0 && c2StartBad === 0 && c2Back === 0 && c2StuckJan === 0);

    // ---- 条件 3：行き先の日付・ランキング100回・カルチャー100回 ----
    const rankProgs = progs95_300.filter(pr => pr.some(p => p.lbl === 'ヒット特集'));
    const cultProgs = progs95_300.filter(pr => pr.some(p => p.lbl === 'カルチャー'));
    let c3RankMonth = 0, c3RankBad = 0, c3RankNoHit = 0;
    for (const pr of rankProgs) {
      let sawRank = false;
      for (let i = 0; i < pr.length; i++) {
        const txt = envNow.api.destText(pr, i, dNow[1995]);
        if (txt.includes('月') || txt.includes('日')) c3RankMonth++;
        if (/年間 \d+位/.test(txt)) sawRank = true;
        else if (!txt.includes('ヒット特集') && !txt.includes('ベスト3')) c3RankBad++;
      }
      if (!sawRank) c3RankNoHit++;
    }
    let c3CultBad = 0, c3CultMonth = 0;
    for (const pr of cultProgs) {
      for (let i = 0; i < pr.length; i++) {
        const txt = envNow.api.destText(pr, i, dNow[1995]);
        if (txt.includes('月') || txt.includes('日')) c3CultMonth++;
        if (txt !== '1995年 カルチャー特集') c3CultBad++;
      }
    }
    addRow(3, '行き先の日付・ランキング(100回)＆カルチャー(100回)',
      `ランキング(${rankProgs.length}回): 月日=${c3RankMonth} 形式外=${c3RankBad} 順位未出=${c3RankNoHit} / カルチャー(${cultProgs.length}回): 月日=${c3CultMonth} 表記外=${c3CultBad}`,
      '各100回・すべて 0',
      rankProgs.length === 100 && cultProgs.length === 100 && c3RankMonth === 0 && c3RankBad === 0 && c3RankNoHit === 0 && c3CultBad === 0 && c3CultMonth === 0);

    // ---- 条件 4：ほかの年（2003年・1992年 各50回） ----
    let c4Day = 0, c4Back = 0, c4Stuck = 0;
    for (const [y, list] of [[2003, progs2003_50], [1992, progs1992_50]]) {
      for (const pr of list) {
        let prevMo = 0;
        for (let i = 0; i < pr.length; i++) {
          const txt = envNow.api.destText(pr, i, dNow[y]);
          if (txt.includes('日')) c4Day++;
          const m = txt.match(/(\d+)月/);
          const mo = m ? +m[1] : 0;
          if (!mo || mo < prevMo) c4Back++;
          prevMo = mo;
        }
        if (prevMo <= 1) c4Stuck++;
      }
    }
    addRow(4, 'ほかの年（2003年・1992年 各50回＝100回）',
      `「日」=${c4Day} / 月逆戻り=${c4Back} / 1月固定=${c4Stuck}`,
      'すべて 0', c4Day === 0 && c4Back === 0 && c4Stuck === 0);

    // ---- 条件 5：設定（DJの雰囲気・選曲方針を削除＆固定＆表示クリーン） ----
    const setupSec = (htmlNow.match(/<section[^>]*id="setup"[\s\S]*?<\/section>/) || [''])[0];
    const noMoodPickSetup = !!setupSec && !setupSec.includes('DJの雰囲気') && !setupSec.includes('選曲方針') && !setupSec.includes('data-k="mood"') && !setupSec.includes('data-k="pick"');
    const dom5 = makeFakeDom();
    const env5 = makeEnv(repo, {
      html: htmlNow,
      document: dom5.doc,
      initStore: {
        twr: JSON.stringify({ mood: 'bright', pick: 'mix', len: '15' }),
        twrhist: JSON.stringify({ year: 1994, at: Date.now() })
      }
    });
    const fixedState = env5.api.st.mood === 'classic' && env5.api.st.pick === 'hits' && env5.api.st.len === '30';
    env5.api.setData(dNow[1995]);
    env5.api.paint();
    env5.api.script();
    const prevTxt = dom5.nodes.get('prev').textContent;
    const sumTxt = dom5.nodes.get('sum').textContent;
    const scHead = (dom5.nodes.get('sc').innerHTML.match(/<h2[^>]*>.*?<\/h2>/) || [''])[0];
    const td0Before = dom5.nodes.get('td0').textContent;
    const td2Before = dom5.nodes.get('td2').textContent;
    const forbiddenWords = ['王道FM', '深夜', '明るい', 'ヒット曲中心', '隠れた名曲', 'ミックス'];
    const uiTextBad = forbiddenWords.filter(w => prevTxt.includes(w) || sumTxt.includes(w) || scHead.includes(w));
    const tpanPreOk = td0Before === '1995年' && td2Before === '1994年';
    addRow(5, '設定（2項目削除・localStorage上書き固定・UI表記・開始前td0/td2）',
      `設定無=${noMoodPickSetup} / 固定(classic/hits/30)=${fixedState} / 禁止語=${uiTextBad.length} / 開始前(td0="${td0Before}",td2="${td2Before}")`,
      'すべて true・禁止語0・年のみ', noMoodPickSetup && fixedState && uiTextBad.length === 0 && tpanPreOk);

    // ---- 条件 6：画面構造・CSS 検証 ----
    const noPmk = !htmlNow.includes('pmk');
    const noLcdlbl = !htmlNow.includes('lcdlbl') && !htmlNow.includes('>CORNER<');
    const tunerSec = (htmlNow.match(/<section class="tuner"[\s\S]*?<\/section>/) || [''])[0];
    const playerSec = (htmlNow.match(/<section id="player"[\s\S]*?<\/section>/) || [''])[0];
    const lcdInTuner = tunerSec.includes('id="lcdcn"') && !playerSec.includes('id="lcdcn"');
    const noZeroBlurNoise = !htmlNow.includes('lcdnoise') && !htmlNow.includes('lcddrift') && !htmlNow.includes('whendrift') && !htmlNow.includes('#when.zfx') &&
      envNow.api.LCD_FX.dimDelay === 1000 && envNow.api.LCD_FX.dimMs === 2000 && envNow.api.LCD_FX.totalMs === 3000;
    const noVset = !/animation:\s*vset|@keyframes\s+vset/.test(htmlNow) && htmlNow.includes('body.letter.mus .vn{animation:vnmus');
    const reelPauseOk = htmlNow.includes('body.anokoro:not(.mus) .reel{animation-play-state:paused}') && htmlNow.includes('PAUSE');
    // 曲再生時の下段表示確認（#what=曲名, #artist=歌手, #cap=...で再生中）
    dom5.doc.body.classList.add('on');
    env5.api.setPlaying(true);
    env5.api.setProg([{ c: 'MUSIC', type: 'music', song: ['LOVE LOVE LOVE', 'DREAMS COME TRUE', 'h', 'c', 7, ''], sea: '夏', cn: '07' }]);
    env5.api.start(0);
    const musicUiOk = dom5.nodes.get('what').textContent === 'LOVE LOVE LOVE' &&
      dom5.nodes.get('artist').textContent === 'DREAMS COME TRUE' &&
      !dom5.nodes.get('artist').hidden &&
      dom5.nodes.get('cap').textContent.includes('で再生中');
    addRow(6, '画面構造・CSS（pmk/CORNER削除・#lcdcn位置・00演出・vn/reel・曲表示）',
      `noPmk=${noPmk} / noCORNER=${noLcdlbl} / lcdInTuner=${lcdInTuner} / 00静か=${noZeroBlurNoise} / noVset=${noVset} / reelPause=${reelPauseOk} / 曲UI=${musicUiOk}`,
      'すべて true', noPmk && noLcdlbl && lcdInTuner && noZeroBlurNoise && noVset && reelPauseOk && musicUiOk);

    // ---- 条件 8：一時停止で Spotify が眠らないようにする ----
    const SIL_ID = 'silTrack00000000000001';
    const SIL_DUR = 600000; // 10分 = 600,000ms → 50秒手前 = 550,000ms
    const SONG_ID = 'songTrack0000000000001';
    async function flushMicro() {
      for (let i = 0; i < 30; i++) await Promise.resolve();
    }
    function makeSpTestEnv(extraStore = {}) {
      let nowMs = 1700000000000;
      let nextTid = 1;
      const timers = new Map();
      const FakeDate = function (...a) { return a.length ? new Date(...a) : new Date(nowMs); };
      FakeDate.now = () => nowMs;
      FakeDate.parse = Date.parse;
      FakeDate.UTC = Date.UTC;
      FakeDate.prototype = Date.prototype;
      const setTimeoutF = (fn, ms = 0) => {
        const id = nextTid++;
        timers.set(id, { id, fn, at: nowMs + Math.max(0, ms | 0), interval: null });
        return id;
      };
      const clearTimeoutF = (id) => timers.delete(id);
      const setIntervalF = (fn, ms = 0) => {
        const id = nextTid++;
        const iv = Math.max(1, ms | 0);
        timers.set(id, { id, fn, at: nowMs + iv, interval: iv });
        return id;
      };
      const clearIntervalF = (id) => timers.delete(id);
      async function advance(ms) {
        const target = nowMs + ms;
        while (true) {
          let next = null;
          for (const t of timers.values()) {
            if (t.at <= target && (!next || t.at < next.at || (t.at === next.at && t.id < next.id))) next = t;
          }
          if (!next) break;
          nowMs = next.at;
          if (next.interval != null) next.at = nowMs + next.interval;
          else timers.delete(next.id);
          try { next.fn(); } catch (_) {}
          await flushMicro();
        }
        nowMs = target;
        await flushMicro();
      }

      const dom = makeFakeDom();
      const visListeners = [];
      dom.doc.hidden = false;
      dom.doc.addEventListener = (ev, fn) => { if (ev === 'visibilitychange') visListeners.push(fn); };
      const triggerVisibility = async (hidden) => {
        dom.doc.hidden = hidden;
        for (const fn of visListeners) fn();
        await flushMicro();
      };

      const wlLog = [];
      let curWl = null;
      const navigator = {
        wakeLock: {
          async request(kind) {
            const s = {
              kind,
              released: false,
              _ls: [],
              addEventListener(ev, fn) { if (ev === 'release') this._ls.push(fn); },
              release() {
                if (this.released) return Promise.resolve();
                this.released = true;
                wlLog.push({ t: nowMs, ev: 'release' });
                for (const fn of this._ls) fn();
                return Promise.resolve();
              },
            };
            curWl = s;
            wlLog.push({ t: nowMs, ev: 'request' });
            return s;
          },
        },
      };

      const calls = [];
      const spState = {
        is_playing: false,
        trackId: null,
        posMs: 0,
        startedAt: nowMs,
        durMs: 240000,
        repeat: 'off',
      };
      const fakeFetch = async (url, init = {}) => {
        const method = (init.method || 'GET').toUpperCase();
        const body = init.body ? JSON.parse(init.body) : null;
        const u = String(url);
        if (!u.startsWith('https://api.spotify.com/v1')) {
          return { ok: false, status: 404, headers: { get: () => null }, json: async () => ({}) };
        }
        const p = u.slice('https://api.spotify.com/v1'.length);
        calls.push({ t: nowMs, method, path: p, body });
        if (method === 'GET' && p.startsWith('/me/player/devices')) {
          return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ devices: [{ id: 'dev1', name: 'iPhone', type: 'Smartphone', is_active: true, is_restricted: false }] }) };
        }
        if (method === 'GET' && p.startsWith('/tracks/' + SIL_ID)) {
          return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ id: SIL_ID, duration_ms: SIL_DUR }) };
        }
        if (method === 'GET' && p.startsWith('/me/player')) {
          const curPos = spState.is_playing ? spState.posMs + (nowMs - spState.startedAt) : spState.posMs;
          return {
            ok: true, status: 200, headers: { get: () => null },
            json: async () => ({
              is_playing: spState.is_playing,
              progress_ms: curPos,
              item: spState.trackId ? { id: spState.trackId, name: spState.trackId === SIL_ID ? 'Silence' : 'Song', duration_ms: spState.trackId === SIL_ID ? SIL_DUR : spState.durMs } : null,
            }),
          };
        }
        if (method === 'PUT' && p.startsWith('/me/player/play')) {
          const uri = body && body.uris && body.uris[0] || '';
          spState.trackId = uri.replace('spotify:track:', '');
          spState.posMs = (body && typeof body.position_ms === 'number') ? body.position_ms : 0;
          spState.startedAt = nowMs;
          spState.is_playing = true;
          return { ok: true, status: 204, headers: { get: () => null }, json: async () => ({}) };
        }
        if (method === 'PUT' && p.startsWith('/me/player/repeat')) {
          const m = p.match(/state=([^&]+)/);
          if (m) spState.repeat = m[1];
          return { ok: true, status: 204, headers: { get: () => null }, json: async () => ({}) };
        }
        if (method === 'PUT' && p.startsWith('/me/player/pause')) {
          if (spState.is_playing) spState.posMs += (nowMs - spState.startedAt);
          spState.is_playing = false;
          return { ok: true, status: 204, headers: { get: () => null }, json: async () => ({}) };
        }
        return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({}) };
      };

      const initStore = Object.assign({
        twr: JSON.stringify({ svc: 'spotify', short: '0' }),
        twrsptok: JSON.stringify({ a: 'tok', r: 'ref', x: nowMs + 3600000 }),
        twrspsilv: '17',
        twrspsil: SIL_ID,
        twrspsilname: 'Silence（10分）',
      }, extraStore);

      const env = makeEnv(repo, {
        html: htmlNow,
        document: dom.doc,
        navigator,
        fetch: fakeFetch,
        Date: FakeDate,
        setTimeout: setTimeoutF,
        clearTimeout: clearTimeoutF,
        setInterval: setIntervalF,
        clearInterval: clearIntervalF,
        initStore,
      });
      env.api.setSpDev('dev1');
      const d1995 = JSON.parse(JSON.stringify(dNow[1995]));
      d1995.ids = Object.assign({}, d1995.ids, { 'テスト曲': { spotify: SONG_ID } });
      env.api.setData(d1995);
      return { env, dom, calls, spState, advance, triggerVisibility, getNow: () => nowMs, getWl: () => curWl, wlLog };
    }

    // 8a + 8e: 曲の間に ❚❚ → 無音を repeat=off・50秒手前(550000ms)から再生、45秒まで /pause なし＆WakeLock維持、45秒で /pause ＆ WakeLock解除
    const t8a = makeSpTestEnv();
    const musicPart = { c: 'MUSIC', type: 'music', song: ['テスト曲', 'テスト歌手', 'h', 'c', 7, ''], sea: '夏', cn: '07' };
    t8a.env.api.setProg([musicPart]);
    t8a.env.api.setPlaying(true);
    await t8a.env.api.wakeOn();
    t8a.env.api.start(0);
    await flushMicro();
    await t8a.advance(30000); // 30秒再生（spWatch が位置を取得）
    const callsBeforePauseA = t8a.calls.length;
    const tPauseA = t8a.getNow();
    t8a.env.api.pause();
    await flushMicro();
    await t8a.env.api.getSpQ();
    const afterPauseA = t8a.calls.slice(callsBeforePauseA);
    const silPlayA = afterPauseA.find(c => c.method === 'PUT' && c.path.startsWith('/me/player/play') && c.body && c.body.uris[0] === 'spotify:track:' + SIL_ID);
    const silDurFetchA = afterPauseA.some(c => c.method === 'GET' && c.path === '/tracks/' + SIL_ID);
    const repOffA = afterPauseA.some(c => c.method === 'PUT' && c.path.includes('/me/player/repeat?state=off'));
    await t8a.advance(44000); // 44秒時点
    const pauseBefore45 = t8a.calls.slice(callsBeforePauseA).some(c => c.method === 'PUT' && c.path.startsWith('/me/player/pause'));
    const wlAliveAt44 = !!(t8a.getWl() && !t8a.getWl().released);
    await t8a.advance(1500); // 45.5秒時点
    const pauseAt45 = t8a.calls.slice(callsBeforePauseA).find(c => c.method === 'PUT' && c.path.startsWith('/me/player/pause'));
    const wlReleasedAt45 = !!(t8a.getWl() && t8a.getWl().released);
    const offAtSetA = t8a.env.api.getSpOffAt() >= tPauseA + 45000;
    const ok8a = !!(silPlayA && silPlayA.body.position_ms === SIL_DUR - 50000 && silDurFetchA && repOffA && !pauseBefore45 && pauseAt45 && (pauseAt45.t - tPauseA) >= 45000);
    const ok8e = wlAliveAt44 && wlReleasedAt45 && offAtSetA;

    // 8b: 曲の間に ❚❚ して 20秒後に ▶ → 止めた曲番号と止めた位置（±3秒）で再開＆45秒超えても /pause なし
    const t8b = makeSpTestEnv();
    t8b.env.api.setProg([musicPart]);
    t8b.env.api.setPlaying(true);
    await t8b.env.api.wakeOn();
    t8b.env.api.start(0);
    await flushMicro();
    await t8b.advance(42000); // 42秒時点で一時停止
    const expectedPosB = t8b.spState.posMs + (t8b.getNow() - t8b.spState.startedAt);
    t8b.env.api.pause();
    await flushMicro();
    await t8b.env.api.getSpQ();
    await t8b.advance(20000); // 20秒後に ▶
    const callsBeforeResumeB = t8b.calls.length;
    t8b.env.api.play();
    await flushMicro();
    await t8b.env.api.getSpQ();
    const resumePlayB = t8b.calls.slice(callsBeforeResumeB).find(c => c.method === 'PUT' && c.path.startsWith('/me/player/play') && c.body && c.body.uris[0] === 'spotify:track:' + SONG_ID);
    const posDiffB = resumePlayB ? Math.abs(resumePlayB.body.position_ms - expectedPosB) : 999999;
    await t8b.advance(30000); // 一時停止から計50秒経過しても /pause されないこと
    const strayPauseB = t8b.calls.some(c => c.method === 'PUT' && c.path.startsWith('/me/player/pause'));
    const ok8b = !!(resumePlayB && posDiffB <= 3000 && !strayPauseB);

    // 8c: トーク中に ❚❚ → 無音の曲（repeat=off・50秒手前）に切りかわり、45秒で止まる
    const t8c = makeSpTestEnv();
    const talkPart = { c: 'オープニング', type: 'talk', text: 'テストのトークです。', sea: '冬', cn: '09' };
    t8c.env.api.setProg([talkPart]);
    t8c.env.api.setPlaying(true);
    await t8c.env.api.wakeOn();
    t8c.env.api.start(0);
    await flushMicro();
    await t8c.env.api.getSpQ();
    await t8c.advance(5000);
    const callsBeforePauseC = t8c.calls.length;
    t8c.env.api.pause();
    await flushMicro();
    await t8c.env.api.getSpQ();
    const afterPauseC = t8c.calls.slice(callsBeforePauseC);
    const silPlayC = afterPauseC.find(c => c.method === 'PUT' && c.path.startsWith('/me/player/play') && c.body && c.body.uris[0] === 'spotify:track:' + SIL_ID);
    const repOffC = afterPauseC.some(c => c.method === 'PUT' && c.path.includes('/me/player/repeat?state=off'));
    await t8c.advance(44000);
    const noPauseBefore45C = !t8c.calls.slice(callsBeforePauseC).some(c => c.method === 'PUT' && c.path.startsWith('/me/player/pause'));
    await t8c.advance(1500);
    const pauseAt45C = t8c.calls.slice(callsBeforePauseC).some(c => c.method === 'PUT' && c.path.startsWith('/me/player/pause'));
    const ok8c = !!(silPlayC && silPlayC.body.position_ms === SIL_DUR - 50000 && repOffC && noPauseBefore45C && pauseAt45C);

    // 8d: ❚❚ のあと 10秒で画面が裏に回る → その時点で /me/player/pause が届く
    const t8d = makeSpTestEnv();
    t8d.env.api.setProg([musicPart]);
    t8d.env.api.setPlaying(true);
    await t8d.env.api.wakeOn();
    t8d.env.api.start(0);
    await flushMicro();
    await t8d.advance(15000);
    const callsBeforePauseD = t8d.calls.length;
    const tPauseD = t8d.getNow();
    t8d.env.api.pause();
    await flushMicro();
    await t8d.env.api.getSpQ();
    await t8d.advance(10000); // 10秒時点で画面非表示
    const noPauseBeforeHideD = !t8d.calls.slice(callsBeforePauseD).some(c => c.method === 'PUT' && c.path.startsWith('/me/player/pause'));
    await t8d.triggerVisibility(true);
    await t8d.env.api.getSpQ();
    const pauseOnHideD = t8d.calls.slice(callsBeforePauseD).find(c => c.method === 'PUT' && c.path.startsWith('/me/player/pause'));
    const ok8d = !!(noPauseBeforeHideD && pauseOnHideD && (pauseOnHideD.t - tPauseD) === 10000);

    // 8f: トーク中に ❚❚ して 20秒後に ▶ → 無音が repeat=track・position_ms=0 に戻る（途中で切れない）
    const t8f = makeSpTestEnv();
    const longTalkPart = { c: 'オープニング', type: 'talk', text: Array(15).fill('テストの長いトークです。').join(''), sea: '冬', cn: '09' };
    t8f.env.api.setProg([longTalkPart]);
    t8f.env.api.setPlaying(true);
    await t8f.env.api.wakeOn();
    t8f.env.api.start(0);
    await flushMicro();
    await t8f.env.api.getSpQ();
    await t8f.advance(4000);
    t8f.env.api.pause();
    await flushMicro();
    await t8f.env.api.getSpQ();
    await t8f.advance(20000);
    const callsBeforeTalkResume = t8f.calls.length;
    t8f.env.api.play();
    await flushMicro();
    await t8f.env.api.getSpQ();
    const talkResCalls = t8f.calls.slice(callsBeforeTalkResume);
    const talkResPlay0 = talkResCalls.some(c => c.method === 'PUT' && c.path.startsWith('/me/player/play') && c.body && c.body.uris[0] === 'spotify:track:' + SIL_ID && c.body.position_ms === 0);
    const talkResRepTrack = talkResCalls.some(c => c.method === 'PUT' && c.path.includes('/me/player/repeat?state=track'));
    await t8f.advance(30000);
    const noStrayPauseF = !t8f.calls.some(c => c.method === 'PUT' && c.path.startsWith('/me/player/pause'));
    const ok8f = talkResPlay0 && talkResRepTrack && noStrayPauseF;

    addRow(8, '一時停止でSpotifyが眠らない（無音50秒前・repeat=off・45秒停止・20秒再開・裏回り停止・WakeLock）',
      `曲❚❚(pos=${silPlayA ? silPlayA.body.position_ms : 'none'},45s停止)=${ok8a} / 20s再開(差${posDiffB}ms)=${ok8b} / トーク❚❚=${ok8c} / トーク20s再開=${ok8f} / 10s裏回り停止=${ok8d} / WakeLock(44s維持→45s解除)=${ok8e}`,
      'すべて true（位置差<=3000ms）', ok8a && ok8b && ok8c && ok8d && ok8e && ok8f);

    console.log('=== TIME WAVE RADIO v1.83 再生画面の見直しテスト結果 ===');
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
