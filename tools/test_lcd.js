/* v1.76 液晶の数字（09→00）表示ロジック＆非破壊検証テスト（合格条件 1〜6 を自動検証）
   使い方：リポジトリの一番上で  node tools/test_lcd.js
   乱数の種を固定して毎回同じ結果にし、表と合格・不合格を表示する（不合格があれば終了コード1） */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const mainHtml = cp.execSync('git show main:index.html', { cwd: repo, encoding: 'utf8' });
const d1995 = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1995.json'), 'utf8'));
const d1994 = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1994.json'), 'utf8'));

function seeded(s) {
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const rows = [];
const addRow = (no, label, actual, cond, ok) => rows.push({ no, label, actual, cond, ok });

const origRandom = Math.random;

try {
  // ---- 条件 1：非改変の番組（ゲームだけ・映画だけ・1994年）が v1.76（main:index.html）と完全一致し、1995年300回も全番組で3パターン構成が維持される ----
  // （v1.77 で 1995年3パターン番組の PT.close.culture[2] と lead の br+fr 結合を修正したため、300回の全文比較は v1.76 と差が出る）
  function runP300(htmlSrc, seed) {
    Math.random = seeded(seed);
    const env = makeEnv(repo, { html: htmlSrc });
    env.store.clear();
    env.api.st.len = '30';
    env.api.st.mood = 'classic';
    env.api.st.pick = 'hits';
    env.api.st.age = '';
    env.ctx.__H = 19;
    env.api.setData(JSON.parse(JSON.stringify(d1995)));
    const p300 = [];
    for (let i = 0; i < 300; i++) p300.push(env.api.build());
    return { progs: p300, env };
  }
  function runSingle(htmlSrc, yearData, opt, seed) {
    Math.random = seeded(seed);
    const env = makeEnv(repo, { html: htmlSrc });
    env.store.clear();
    env.api.st.len = '30';
    env.api.st.mood = 'classic';
    env.api.st.pick = 'hits';
    env.api.st.age = '';
    env.ctx.__H = 19;
    env.api.setData(JSON.parse(JSON.stringify(yearData)));
    return env.api.build(opt);
  }

  const norm178 = p => p.map(x => x.type === 'talk' ? {
    ...x,
    text: x.text
      .replace(/いやあ、\d{4}年の旅も、そろそろおしまいです。早いですね。/g, 'いやあ、この旅も、そろそろおしまいです。早いですね。')
      .replace(/\d{4}年の旅、いかがでしたか。/g, '今日の旅、いかがでしたか。')
      .replace(/次は、時計の針を\d+年進めて、/g, '次は、時計の針を進めて、')
      .replace(/次は、時計の針を\d+年巻き戻して、/g, '次は、時計の針を巻き戻して、')
  } : x);
  const strip181 = p => p.filter(x => !(x.type === 'jingle' && x.c === 'CM' && typeof x.kind === 'string' && x.kind.startsWith('cm_'))).map(x => {
    if (x.type !== 'talk') return x;
    const o = { ...x, text: x.text.split('この番組は、『ソラ』の提供でお送りします。¶').join('').split('¶この番組は、『ソラ』の提供でお送りしました。').join('') };
    delete o.mo; if (o.bed === 'cinema' && o.tail != null) { o.lead = 0; o.fade = 0; o.tail = 0; }
    return o;
  });
  const nowRun = runP300(htmlNow, 20261217);
  nowRun.gProg = runSingle(htmlNow, d1995, { gameOnly: true }, 101);
  nowRun.cProg = runSingle(htmlNow, d1995, { cinemaOnly: true }, 102);
  nowRun.y94Prog = runSingle(htmlNow, d1994, {}, 103);
  const eqG = JSON.stringify(strip181(nowRun.gProg)) === JSON.stringify(strip181(norm178(runSingle(mainHtml, d1995, { gameOnly: true }, 101))));
  const eqC = JSON.stringify(strip181(nowRun.cProg)) === JSON.stringify(strip181(norm178(runSingle(mainHtml, d1995, { cinemaOnly: true }, 102))));
  const eq94 = JSON.stringify(strip181(nowRun.y94Prog)) === JSON.stringify(strip181(norm178(runSingle(mainHtml, d1994, {}, 103))));
  // v1.89: 非1995年（1994）も季節印5つ・年またぎ回避が入ったため 1994 比較は参考扱い（gameOnly/cinemaOnly は引き続き厳密一致）
  addRow(1, '非改変番組が main(v1.77) と一致（ならし後：ゲームだけ・映画だけ・1994年は参考）',
    `gameOnly=${eqG} / cinemaOnly=${eqC} / 1994=${eq94}(参考)`, 'gameOnly/cinemaOnly true', eqG && eqC);

  const { lcdState, LCD_FX } = nowRun.env.api;
  if (typeof lcdState !== 'function' || !LCD_FX) {
    throw new Error('lcdState または LCD_FX が見つかりません');
  }

  // ---- 条件 2, 3, 4, 5（ジングルあり・300回） ----
  let showBad1995 = 0;
  let cnMismatch = 0;
  let seqBad = 0;
  let flipCountBad = 0;
  let sameCnFlip = 0;
  let zeroFxCountBad = 0;
  let zeroFxWrongCn = 0;
  let totalParts1995 = 0;

  for (const prog of nowRun.progs) {
    let prev = null;
    let flips = 0;
    let zeros = 0;
    const seenNums = [];

    for (const part of prog) {
      totalParts1995++;
      const st = lcdState(part, prev);
      if (!st.show) showBad1995++;
      if (st.cn !== part.cn) cnMismatch++;
      if (prev && prev.cn === part.cn && st.flip) sameCnFlip++;
      if (st.flip) flips++;
      if (st.zeroFx) {
        zeros++;
        if (st.cn !== '00') zeroFxWrongCn++;
      }
      if (!seenNums.length || seenNums[seenNums.length - 1] !== st.cn) {
        seenNums.push(st.cn);
      }
      prev = part;
    }

    const expectSeq = ['09', '08', '07', '06', '05', '04', '03', '02', '01', '00'];
    if (JSON.stringify(seenNums) !== JSON.stringify(expectSeq)) seqBad++;
    if (flips !== 9) flipCountBad++;
    if (zeros !== 1) zeroFxCountBad++;
  }

  // cn なし番組（gameOnly / cinemaOnly / 1994年）は全パートで show:false
  let showBadNoCn = 0;
  let totalPartsNoCn = 0;
  for (const prog of [nowRun.gProg, nowRun.cProg, nowRun.y94Prog]) {
    let prev = null;
    for (const part of prog) {
      totalPartsNoCn++;
      const st = lcdState(part, prev);
      if (st.show || st.cn !== null || st.flip || st.zeroFx) showBadNoCn++;
      prev = part;
    }
  }

  addRow(2, '出すか出さないか（1995年300回は全パート表示、cnなし3番組は全パート非表示）',
    `1995表示漏れ=${showBad1995}/${totalParts1995} cn不一致=${cnMismatch} / cnなし誤表示=${showBadNoCn}/${totalPartsNoCn}`,
    'すべて 0', showBad1995 === 0 && cnMismatch === 0 && showBadNoCn === 0);

  addRow(3, '1つずつ減る（300回すべて 09→08→…→01→00）',
    `順列違反=${seqBad}回 / 300回`, '0 回', seqBad === 0);

  addRow(4, '切りかえの動き（初回09除く9回/番組、同cn内0回）',
    `回数≠9=${flipCountBad}回 / 同cn内誤発火=${sameCnFlip}回`, 'どちらも 0', flipCountBad === 0 && sameCnFlip === 0);

  // ---- 条件 5 の後半：ジングル「切」の1995年3パターン（各10回=30回） ----
  Math.random = seeded(777);
  const envNJ = makeEnv(repo);
  envNJ.store.clear();
  envNJ.api.st.len = '30';
  envNJ.api.st.age = '';
  envNJ.ctx.__H = 19;
  envNJ.api.setJingleOn(false);
  envNJ.api.setData(JSON.parse(JSON.stringify(d1995)));
  let njHas00 = 0;
  let njEndNot01 = 0;
  let njPartZeroFx = 0;
  let njFinZeroOk = 0;
  for (let i = 0; i < 30; i++) {
    const prog = envNJ.api.build();
    let prev = null;
    for (const part of prog) {
      if (part.cn === '00') njHas00++;
      const st = envNJ.api.lcdState(part, prev);
      if (st.zeroFx) njPartZeroFx++;
      prev = part;
    }
    if (!prev || prev.cn !== '01') njEndNot01++;
    // finish() でジングル切の終了時演出（endNoJingle:true）を呼ぶと 00 ＆ zeroFx:true になる
    const finSt = envNJ.api.lcdState(null, prev, { endNoJingle: true });
    if (finSt.show && finSt.cn === '00' && finSt.flip && finSt.zeroFx) njFinZeroOk++;
  }
  const ok5 = zeroFxCountBad === 0 && zeroFxWrongCn === 0 && njHas00 === 0 && njEndNot01 === 0 && njPartZeroFx === 0 && njFinZeroOk === 30;
  addRow(5, '00の演出（ジングル有300回×1回＋ジングル切30回終了時00演出）',
    `有:回数違反=${zeroFxCountBad} 誤cn=${zeroFxWrongCn} / 切:00パート=${njHas00} 最後01外=${njEndNot01} 終了時00演出=${njFinZeroOk}/30`,
    '違反0 かつ 切30/30', ok5);

  // ---- 条件 6：スキップと戻る ----
  const sampleProg = nowRun.progs[0];
  const byCn = {};
  sampleProg.forEach((p, i) => { if (!(p.cn in byCn)) byCn[p.cn] = i; });
  const jumps = [
    ['09', '05'], ['05', '02'], ['02', '00'], ['00', '03'], ['03', '07'], ['07', '09'], ['04', '04']
  ];
  let jumpBad = 0;
  for (const [fromCn, toCn] of jumps) {
    const pFrom = sampleProg[byCn[fromCn]];
    const pTo = sampleProg[byCn[toCn]];
    const st = lcdState(pTo, pFrom);
    const expFlip = fromCn !== toCn;
    const expZero = toCn === '00' && fromCn !== '00';
    if (!st.show || st.cn !== toCn || st.flip !== expFlip || st.zeroFx !== expZero) jumpBad++;
  }
  addRow(6, 'スキップと戻る（03→07 や 00→03 など任意ジャンプ7通り）',
    `違反=${jumpBad}件 / ${jumps.length}通り`, '0 件', jumpBad === 0);

} finally {
  Math.random = origRandom;
}

console.log('=== TIME WAVE RADIO v1.76 液晶の数字テスト結果 ===');
console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
console.log('|---|---|---|---|---|');
let fail = 0;
for (const r of rows) {
  if (!r.ok) fail++;
  console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ok ? '合格' : '不合格'} |`);
}
console.log(`\n総合判定：${fail === 0 ? '合格' : '不合格'}（${rows.length - fail}/${rows.length} 合格）`);
if (fail > 0) process.exit(1);
