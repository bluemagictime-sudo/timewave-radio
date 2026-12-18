/* v1.83 再生画面の見直し（案A「表示パネルにまとめる」）確認テスト（合格条件 1〜6 を自動検証）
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
  const addRow = (no, label, actual, cond, ok) => rows.push({ no, label, actual, cond, ok });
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
        c1Total++;
        if (JSON.stringify(stripV183Allowed(pN[i])) !== JSON.stringify(stripV183Allowed(pO[i]))) dCnt++;
        for (const p of pN[i]) {
          if (p.type === 'talk' && p.bed === 'cinema' && p.tail != null) {
            cineChecked++;
            if (p.lead !== 1000 || p.fade !== 1.5 || p.tail !== 1000) cineBad++;
          }
        }
      }
      c1Diff += dCnt;
      c1Details.push(`${cs.name}:${dCnt}/${cs.n}`);
    }
    addRow(1, '番組の中身が変わらない（計550回・映画余韻1000/1.5/1000確認）',
      `不一致=${c1Diff}/${c1Total} (${c1Details.join(' ')}) / 映画余韻違反=${cineBad}/${cineChecked}`,
      'すべて 0', c1Diff === 0 && cineBad === 0 && cineChecked > 0);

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

    console.log('=== TIME WAVE RADIO v1.83 再生画面の見直しテスト結果 ===');
    console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
    console.log('|---|---|---|---|---|');
    let fail = 0;
    for (const r of rows) {
      if (!r.ok) fail++;
      console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ok ? '合格' : '不合格'} |`);
    }
    console.log(`\n総合判定：${fail === 0 ? '合格' : '不合格'}（${rows.length - fail}/${rows.length} 合格）`);
    if (fail > 0) process.exit(1);
  } finally {
    Math.random = origRandom;
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
