/* v1.87 字幕・台本の表示は漢字・英字で（読み上げ用の書き方は見せない）テスト（合格条件 1〜3）
   使い方：リポジトリの一番上で  node tools/test_v187.js */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const htmlMain = cp.execSync('git show main:index.html', { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 26 });
const versionJson = JSON.parse(fs.readFileSync(path.join(repo, 'version.json'), 'utf8'));

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeFakeDom() {
  const nodes = new Map();
  function makeClassList() {
    const s = new Set();
    return {
      add: (...xs) => xs.forEach(x => s.add(x)),
      remove: (...xs) => xs.forEach(x => s.delete(x)),
      toggle: (x, f) => (f === undefined ? (s.has(x) ? (s.delete(x), false) : (s.add(x), true)) : (f ? (s.add(x), true) : (s.delete(x), false))),
      contains: x => s.has(x)
    };
  }
  function makeNode(tag, id = '') {
    const n = {
      tagName: String(tag || 'DIV').toUpperCase(),
      id,
      _text: '',
      _html: '',
      children: [],
      hidden: false,
      disabled: false,
      value: '1995',
      style: { setProperty() {} },
      dataset: {},
      classList: makeClassList(),
      offsetWidth: 100,
      get textContent() {
        return this._text + this.children.map(c => c.textContent).join('');
      },
      set textContent(v) {
        this._text = String(v);
        this.children = [];
      },
      get innerHTML() { return this._html; },
      set innerHTML(v) { this._html = String(v); },
      appendChild(ch) { this.children.push(ch); return ch; },
      append(...chs) { chs.forEach(c => this.children.push(c)); },
      replaceChildren(...chs) { this.children = chs.slice(); },
      setAttribute() {},
      addEventListener() {},
      removeEventListener() {},
      play: () => Promise.resolve(),
      pause() {},
      load() {},
      closest() { return null; },
      scrollIntoView() {}
    };
    return n;
  }
  const getNode = id => {
    if (!nodes.has(id)) nodes.set(id, makeNode('div', id));
    return nodes.get(id);
  };
  const body = makeNode('body', 'body');
  const doc = {
    body,
    head: makeNode('head', 'head'),
    hidden: false,
    getElementById: id => getNode(id),
    createElement: tag => makeNode(tag),
    querySelector: () => makeNode('div'),
    querySelectorAll: () => [],
    addEventListener() {}
  };
  return { doc, nodes, getNode };
}

function loadYearWithVoice(year) {
  const d = JSON.parse(fs.readFileSync(path.join(repo, 'years', `${year}.json`), 'utf8'));
  const vPath = path.join(repo, 'voice', `${year}.json`);
  const cPath = path.join(repo, 'voice', 'common.json');
  const yv = fs.existsSync(vPath) ? JSON.parse(fs.readFileSync(vPath, 'utf8')) : null;
  const cv = fs.existsSync(cPath) ? JSON.parse(fs.readFileSync(cPath, 'utf8')) : null;
  return { d, yv, cv };
}

function attachVoice(api, raw) {
  const d = JSON.parse(JSON.stringify(raw.d));
  d.voice = raw.yv && raw.yv.map ? raw.yv : null;
  d.vset = api.makeVset(d.voice, raw.cv && raw.cv.map ? raw.cv : null);
  return d;
}

const EXPECTED_DISP = [
  ['タイムウェーブ・レディオ、DJの、あいざわ まことです。', 'TIME WAVE RADIO、DJの、藍沢 真琴です。'],
  ['タイムウェーブ・レディオ、DJの、あいざわ まことです！', 'TIME WAVE RADIO、DJの、藍沢 真琴です！'],
  ['タイムウェーブ・レディオ、あいざわ まことです。', 'TIME WAVE RADIO、藍沢 真琴です。'],
  ['お相手は、あいざわ まことでした。', 'お相手は、藍沢 真琴でした。'],
  ['あいざわ まことでした！', '藍沢 真琴でした！'],
  ['時を旅するラジオ、タイムウェーブ・レディオでした。', '時を旅するラジオ、TIME WAVE RADIOでした。'],
  ['この時間は、タイムウェーブ・レディオを、お送りしました。', 'この時間は、TIME WAVE RADIOを、お送りしました。'],
  ['この番組は、『ソラ』の提供でお送りします。', 'この番組は、『SORA』の提供でお送りします。'],
  ['この番組は、『ソラ』の提供でお送りしました。', 'この番組は、『SORA』の提供でお送りしました。']
];

const rows = [];
const addRow = (id, name, actual, expect, ok) => rows.push({ id, name, actual, expect, ok });

const YEARS_PLAN = [
  { year: 1995, count: 360 },
  { year: 1990, count: 60 },
  { year: 2000, count: 60 },
  { year: 2005, count: 60 }
];
const HOURS = [8, 13, 19, 23];

const rawByYear = {};
for (const { year } of YEARS_PLAN) rawByYear[year] = loadYearWithVoice(year);

// ---- 条件 1 & 2：表示が変わる ＆ 読み上げは変わらない ----
const domNow = makeFakeDom();
const domMain = makeFakeDom();
const envNow = makeEnv(repo, { html: htmlNow, document: domNow.doc });
const envMain = makeEnv(repo, { html: htmlMain, document: domMain.doc });

let totalShows = 0;
let totalChunks = 0;
let ngAizawa = 0, ngTimewave = 0, ngSora = 0;
let okAizawa = 0, okTimewave = 0, okSora = 0;
let scriptNg = 0, scriptOkAizawa = 0, scriptOkTimewave = 0, scriptOkSora = 0;

let voHitNow = 0, voHitMain = 0, voDiff = 0, yomiDiff = 0, partsDiff = 0;
let nonTableChecked = 0, nonTableChanged = 0;

const tableKeys = new Set(EXPECTED_DISP.map(([k]) => k));
const origMathRandom = Math.random;

for (const { year, count } of YEARS_PLAN) {
  const dNow = attachVoice(envNow.api, rawByYear[year]);
  const dMain = attachVoice(envMain.api, rawByYear[year]);
  envNow.api.setData(dNow);
  envMain.api.setData(dMain);
  envNow.api.st.age = '';
  envMain.api.st.age = '';

  for (let i = 0; i < count; i++) {
    const h = HOURS[i % HOURS.length];
    envNow.ctx.__H = h;
    envMain.ctx.__H = h;
    const seed = (20261219 + year * 1000 + i) >>> 0;

    Math.random = mulberry32(seed);
    const pNow = envNow.api.build();
    Math.random = mulberry32(seed);
    const pMain = envMain.api.build();
    totalShows++;

    // 台本表示 script() の検証（各年先頭20本で確認）
    if (i < 20) {
      envNow.api.setProg(pNow);
      envNow.api.script();
      const scHtml = domNow.getNode('sc').innerHTML;
      if (scHtml.includes('あいざわ') || scHtml.includes('タイムウェーブ') || scHtml.includes('ソラ』')) scriptNg++;
      if (scHtml.includes('藍沢 真琴')) scriptOkAizawa++;
      if (scHtml.includes('TIME WAVE RADIO')) scriptOkTimewave++;
      if (scHtml.includes('『SORA』')) scriptOkSora++;
    }

    const tNow = pNow.filter(s => s.type === 'talk');
    const tMain = pMain.filter(s => s.type === 'talk');
    if (tNow.length !== tMain.length) partsDiff++;

    const len = Math.min(tNow.length, tMain.length);
    for (let k = 0; k < len; k++) {
      const chNow = envNow.api.parts(tNow[k].text);
      const chMain = envMain.api.parts(tMain[k].text);
      if (chNow.ch.length !== chMain.ch.length || chNow.br.size !== chMain.br.size) partsDiff++;

      const clen = Math.min(chNow.ch.length, chMain.ch.length);
      for (let c = 0; c < clen; c++) {
        const raw = chNow.ch[c];
        const rawMain = chMain.ch[c];
        if (raw !== rawMain) partsDiff++;
        totalChunks++;

        // 条件 1：画面に出る文（disp() を通した chunks）
        const shown = envNow.api.disp(raw);
        if (shown.includes('あいざわ')) ngAizawa++;
        if (shown.includes('タイムウェーブ')) ngTimewave++;
        if (shown.includes('ソラ』')) ngSora++;
        if (shown.includes('藍沢 真琴')) okAizawa++;
        if (shown.includes('TIME WAVE RADIO')) okTimewave++;
        if (shown.includes('『SORA』')) okSora++;

        // 条件 2：voFind() と yomi() が main と完全一致
        const yn = envNow.api.yomi(raw);
        const ym = envMain.api.yomi(rawMain);
        if (yn !== ym) yomiDiff++;

        const vn = envNow.api.voFind(raw, dNow);
        const vm = envMain.api.voFind(rawMain, dMain);
        if (vn) voHitNow++;
        if (vm) voHitMain++;
        const idN = vn ? `${vn.V.dir || ''}:${JSON.stringify(vn.id)}` : null;
        const idM = vm ? `${vm.V.dir || ''}:${JSON.stringify(vm.id)}` : null;
        if (idN !== idM) voDiff++;

        // 条件 3（1995年）：表にない文は1文字も変わらない
        if (year === 1995) {
          const sents = raw.split(/(?<=[。！？])/);
          const hasTableSent = tableKeys.has(raw) || sents.some(s => tableKeys.has(s));
          if (!hasTableSent) {
            nonTableChecked++;
            if (shown !== raw) nonTableChanged++;
          }
        }
      }
    }
  }
}
Math.random = origMathRandom;

// 字幕 UI（capSet・capFx・ゲーム一文字ずつ表示・speak の画面vs読み上げ分離）の実動作検証
let uiSlideOk = false, uiGameOk = false, uiSpeakOk = false;
{
  const timers = [];
  const spoken = [];
  const domUI = makeFakeDom();
  const fakeSynth = {
    speaking: false,
    pending: false,
    cancel() {},
    getVoices: () => [],
    speak(u) { spoken.push(u.text); }
  };
  const envUI = makeEnv(repo, {
    html: htmlNow,
    document: domUI.doc,
    speechSynthesis: fakeSynth,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: () => {}
  });
  // (a) 通常スライド（capFx）
  domUI.doc.body.classList.remove('game', 'cinema', 'letter', 'anokoro');
  envUI.api.capSet('タイムウェーブ・レディオ、DJの、あいざわ まことです！今日も元気にいきましょう！');
  envUI.api.capFx('タイムウェーブ・レディオ、DJの、あいざわ まことです！今日も元気にいきましょう！');
  const slideText = domUI.getNode('cap').textContent;
  uiSlideOk = slideText === 'TIME WAVE RADIO、DJの、藍沢 真琴です！今日も元気にいきましょう！';

  // (b) ゲームコーナーの一文字ずつ表示（capSet）
  domUI.doc.body.classList.add('game');
  timers.length = 0;
  const gSrc = 'この番組は、『ソラ』の提供でお送りします。';
  const gExp = 'この番組は、『SORA』の提供でお送りします。';
  envUI.api.capSet(gSrc);
  for (let guard = 0; guard < 100 && timers.length; guard++) {
    const t = timers.shift();
    t.fn();
  }
  const gameText = domUI.getNode('cap').textContent;
  uiGameOk = gameText === gExp + '▼';
  domUI.doc.body.classList.remove('game');

  // (c) speak() 実行時：字幕は表示用、読み上げ（SpeechSynthesisUtterance）は yomi(元の文) のまま
  const dNoVoice = JSON.parse(JSON.stringify(rawByYear[1995].d));
  dNoVoice.voice = null;
  dNoVoice.vset = [];
  envUI.api.setData(dNoVoice);
  envUI.api.setBedOn(false);
  envUI.api.setPlaying(true);
  envUI.api.setProg([{ c: 'OPENING', type: 'talk', text: 'タイムウェーブ・レディオ、DJの、あいざわ まことです。', noBed: true }]);
  spoken.length = 0;
  envUI.api.start(0);
  const capShown = domUI.getNode('cap').textContent;
  const ttsSent = spoken[0] || '';
  uiSpeakOk = capShown === 'TIME WAVE RADIO、DJの、藍沢 真琴です。' && ttsSent === 'タイムウェーブ・レディオ、DJの、あいざわ まことです。';
}
const uiCapOk = uiSlideOk && uiGameOk && uiSpeakOk;

addRow(
  1,
  '表示が変わる（1995年360本＋90/00/05年各60本、計540本＋字幕UI/台本表示）',
  `NG(あいざわ=${ngAizawa},タイムウェーブ=${ngTimewave},ソラ』=${ngSora}) / OK(藍沢真琴=${okAizawa},TWR=${okTimewave},SORA=${okSora}) / 台本(NG=${scriptNg},藍沢=${scriptOkAizawa},TWR=${scriptOkTimewave},SORA=${scriptOkSora}) / 字幕UI(slide=${uiSlideOk},game=${uiGameOk},speak=${uiSpeakOk})`,
  'NGすべて0・OKすべて>0・字幕UIすべてtrue',
  ngAizawa === 0 && ngTimewave === 0 && ngSora === 0 &&
  okAizawa > 0 && okTimewave > 0 && okSora > 0 &&
  scriptNg === 0 && scriptOkAizawa > 0 && scriptOkTimewave > 0 && scriptOkSora > 0 && uiCapOk
);

addRow(
  2,
  '読み上げは変わらない（main 比較：voFind・yomi・parts）',
  `全${totalChunks}チャンク / voFind一致(now=${voHitNow},main=${voHitMain},差=${voDiff}) / yomi差=${yomiDiff} / parts差=${partsDiff}`,
  'voFind差=0・yomi差=0・parts差=0',
  voHitNow === voHitMain && voDiff === 0 && yomiDiff === 0 && partsDiff === 0
);

// ---- 条件 3：余計な置き換えがない ＆ 表の9行が台本に実在する ----
// (a) DISP テーブル定義の完全一致
const dispObj = envNow.api.DISP || {};
const dispKeys = Object.keys(dispObj);
const tableDefOk = dispKeys.length === EXPECTED_DISP.length &&
  EXPECTED_DISP.every(([k, v]) => dispObj[k] === v);

// (b) 単体エッジケース（普通の「ソラ」・連結文・「？」区切り・引用符・空文字・toString）
const edgeCases = [
  ['', ''],
  ['青いソラを見上げた。', '青いソラを見上げた。'],
  ['『ソラ』という言葉だけ。', '『ソラ』という言葉だけ。'],
  ['toString', 'toString'],
  ['タイムウェーブ・レディオ、DJの、あいざわ まことです！今日も元気にいきましょう！', 'TIME WAVE RADIO、DJの、藍沢 真琴です！今日も元気にいきましょう！'],
  ['今日の旅はどうでしたか？お相手は、あいざわ まことでした。', '今日の旅はどうでしたか？お相手は、藍沢 真琴でした。'],
  ['タイムウェーブ・レディオ、あいざわ まことです。今夜もゆっくり、お付き合いください。', 'TIME WAVE RADIO、藍沢 真琴です。今夜もゆっくり、お付き合いください。']
];
let edgeBad = 0;
for (const [inp, exp] of edgeCases) {
  if (envNow.api.disp(inp) !== exp) edgeBad++;
}

// (c) 表の9行の読み上げ用の文が、実際の台本（index.html の DISP 定義以外と years/*.json）に実在するか確認
const htmlWithoutDisp = htmlNow.replace(/const DISP=\{[\s\S]*?\};/, '');
const yearsDir = path.join(repo, 'years');
const yearFilesText = fs.readdirSync(yearsDir)
  .filter(f => /^\d{4}\.json$/.test(f))
  .map(f => fs.readFileSync(path.join(yearsDir, f), 'utf8'))
  .join('\n');
const missingInScript = EXPECTED_DISP
  .map(([k]) => k)
  .filter(k => !htmlWithoutDisp.includes(k) && !yearFilesText.includes(k));

addRow(
  3,
  '余計な置き換えがない＆表の9行が台本に実在する',
  `1995年表外${nonTableChecked}文の変更=${nonTableChanged} / 表定義9行=${tableDefOk} / 境界ケースNG=${edgeBad} / 台本未存在=${missingInScript.length}`,
  '変更0・表9行true・境界NG0・未存在0',
  nonTableChecked > 0 && nonTableChanged === 0 && tableDefOk && edgeBad === 0 && missingInScript.length === 0
);

// ---- 版番号3か所の一致確認 ----
const appvMatch = htmlNow.match(/id="appv">([^<]+)</);
const appVMatch = htmlNow.match(/const APP_V="([^"]+)";/);
const verOk = appvMatch && appvMatch[1] === '1.87' && appVMatch && appVMatch[1] === '1.87' && versionJson.v === '1.87';
addRow(
  4,
  '版番号3か所（id=appv / APP_V / version.json）が 1.87',
  `appv=${appvMatch ? appvMatch[1] : '?'} / APP_V=${appVMatch ? appVMatch[1] : '?'} / version.json=${versionJson.v}`,
  'すべて 1.87',
  verOk
);

let pass = 0;
for (const r of rows) {
  if (r.ok) pass++;
  console.log(`[${r.ok ? 'PASS' : 'FAIL'}] 条件${r.id}: ${r.name}`);
  console.log(`       実測: ${r.actual}`);
  console.log(`       期待: ${r.expect}`);
}
if (missingInScript.length) {
  console.log('台本に存在しない行:', missingInScript);
}
console.log(`\n結果: ${pass}/${rows.length} 合格`);
process.exit(pass === rows.length ? 0 : 1);
