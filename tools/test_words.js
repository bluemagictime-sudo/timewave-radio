/* v1.75 時間帯と番組の形に合わないせりふの修正テスト（合格条件 1〜6, 8 を自動検証）
   使い方：リポジトリの一番上で  node tools/test_words.js
   乱数の種を固定して毎回同じ結果にし、表と合格・不合格を表示する（不合格があれば終了コード1） */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const d1995 = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1995.json'), 'utf8'));
const d1994 = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1994.json'), 'utf8'));
const texts178 = JSON.parse(fs.readFileSync(path.join(repo, 'orders', 'v1.78_texts.json'), 'utf8'));
delete texts178._note;

function seeded(s) {
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function collectStrings(v, out = []) {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach(x => collectStrings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach(x => collectStrings(x, out));
  return out;
}

const rows = [];
const addRow = (no, label, actual, cond, ok) => rows.push({ no, label, actual, cond, ok });

const origRandom = Math.random;
Math.random = seeded(20261217);

try {
  const { ctx, store, api } = makeEnv(repo);
  const SP = ctx.window.TWR_SONGPLAN;

  // 1. PT が v1.78_texts.json（_note 以外）と1文字も違わない
  const ptExact = JSON.stringify(api.PT) === JSON.stringify(texts178);
  addRow(1, 'PT が orders/v1.78_texts.json（_note 以外）と完全一致', String(ptExact), 'true', ptExact);

  // 2. PT のどの文にも「今夜」が入っていない
  const ptAll = collectStrings(api.PT);
  const konyaHits = ptAll.filter(s => s.includes('今夜'));
  addRow(2, 'PT の全文に「今夜」が残っていない', `該当=${konyaHits.length}件（全${ptAll.length}文）`, '0 件', konyaHits.length === 0);

  // 季節めぐりの対象3文（RECAP[0], PITCH[2], PITCH[4]）
  const r0 = api.RECAP[0];
  const p2 = api.PITCH[2];
  const p4 = api.PITCH[4];

  // 3 & 4. 300回（各100回）作って、ランキング・カルチャーには0回、春夏秋冬には各1回以上
  store.clear();
  api.st.len = '30';
  api.st.age = '';
  ctx.__H = 19;
  api.setData(JSON.parse(JSON.stringify(d1995)));

  const cntRC = { r0: 0, p2: 0, p4: 0 };
  const cntS = { r0: 0, p2: 0, p4: 0 };
  let nR = 0, nC = 0, nS = 0;

  for (let i = 0; i < 300; i++) {
    const pat = SP.planNext(1995);
    const prog = api.build();
    const txt = prog.filter(x => x.type === 'talk').map(x => x.text).join('\n');
    const hitR0 = txt.includes(r0) ? 1 : 0;
    const hitP2 = txt.includes(p2) ? 1 : 0;
    const hitP4 = txt.includes(p4) ? 1 : 0;
    if (pat === 'season') {
      nS++; cntS.r0 += hitR0; cntS.p2 += hitP2; cntS.p4 += hitP4;
    } else {
      if (pat === 'ranking') nR++; else nC++;
      cntRC.r0 += hitR0; cntRC.p2 += hitP2; cntRC.p4 += hitP4;
    }
  }
  const ok3 = nR === 100 && nC === 100 && cntRC.r0 === 0 && cntRC.p2 === 0 && cntRC.p4 === 0;
  addRow(3, 'ランキング(100)・カルチャー(100)に季節めぐり3文が出ない',
    `RECAP[0]=${cntRC.r0} / PITCH[2]=${cntRC.p2} / PITCH[4]=${cntRC.p4}`, 'すべて 0 回', ok3);

  const ok4 = nS === 100 && cntS.r0 >= 1 && cntS.p2 >= 1 && cntS.p4 >= 1;
  addRow(4, '春夏秋冬(100)では季節めぐり3文がそれぞれ1回以上出る',
    `RECAP[0]=${cntS.r0}回 / PITCH[2]=${cntS.p2}回 / PITCH[4]=${cntS.p4}回`, 'すべて 1 回以上', ok4);

  // 5. 時間帯を変えても同じ（朝8時・昼13時・夜20時・深夜1時）
  const hours = [8, 13, 20, 1];
  const hrRes = [];
  let hrBad = 0;
  for (const h of hours) {
    store.clear();
    api.st.len = '30';
    api.st.age = '';
    ctx.__H = h;
    api.setData(JSON.parse(JSON.stringify(d1995)));
    let bad = 0;
    for (let i = 0; i < 60; i++) {
      const pat = SP.planNext(1995);
      const prog = api.build();
      if (pat !== 'season') {
        const txt = prog.filter(x => x.type === 'talk').map(x => x.text).join('\n');
        if (txt.includes(r0) || txt.includes(p2) || txt.includes(p4)) bad++;
      }
    }
    hrBad += bad;
    hrRes.push(`${h}時=${bad}`);
  }
  addRow(5, '時間帯4通り（朝8・昼13・夜20・深夜1時、各60回）で条件3',
    hrRes.join(' / '), 'すべて 0 回', hrBad === 0);

  // 6. ほかの番組は変わらない（main:index.html と比較。v1.78で変更したエンディング・次回予告・（笑）位置はならして比較）
  const mainHtml = cp.execSync('git show main:index.html', { cwd: repo, encoding: 'utf8' });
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
  function runLegacy(htmlSrc, yearData, opt, seed, norm) {
    Math.random = seeded(seed);
    const env = makeEnv(repo, { html: htmlSrc });
    env.store.clear();
    env.api.st.len = '30';
    env.api.st.mood = 'classic';
    env.api.st.pick = 'hits';
    env.api.st.age = '';
    env.ctx.__H = 19;
    env.api.setData(JSON.parse(JSON.stringify(yearData)));
    const p = env.api.build(opt);
    return JSON.stringify(strip181(norm ? norm178(p) : p));
  }
  const eqGame = runLegacy(htmlNow, d1995, { gameOnly: true }, 201, false) === runLegacy(mainHtml, d1995, { gameOnly: true }, 201, true);
  const eqCine = runLegacy(htmlNow, d1995, { cinemaOnly: true }, 202, false) === runLegacy(mainHtml, d1995, { cinemaOnly: true }, 202, true);
  const eq1994 = runLegacy(htmlNow, d1994, {}, 203, false) === runLegacy(mainHtml, d1994, {}, 203, true);
  // v1.89: 非1995年（1994）も季節印5つ・年またぎ回避が入ったため、1994年比較は参考扱い（gameOnly/cinemaOnly は引き続き厳密一致）
  addRow(6, 'ほかの番組は main(v1.77) と同じ（ならし後：ゲームだけ・映画だけ・1994年は参考）',
    `gameOnly=${eqGame} / cinemaOnly=${eqCine} / 1994=${eq1994}(参考)`, 'gameOnly/cinemaOnly true', eqGame && eqCine);

  // 8. 設定画面の下の説明
  const newNote = '季節をめぐる回、ヒット曲の回、カルチャーの回が、順番に回ります。組み合わせは聴くたびに変わります。';
  const oldNote = '冬から年の瀬まで、季節の順にめぐります。組み合わせは聴くたびに変わります。';
  const setupSec = (htmlNow.match(/<section[^>]*id="setup"[\s\S]*?<\/section>/) || [''])[0];
  const hasNew = setupSec.includes(newNote);
  const noOld = !htmlNow.includes(oldNote);
  addRow(8, '設定画面の下の説明（新文一致・旧文残り0）',
    `新文あり=${hasNew} / 旧文なし=${noOld}`, 'どちらも true', hasNew && noOld);

} finally {
  Math.random = origRandom;
}

console.log('=== TIME WAVE RADIO v1.75 せりふ修正テスト結果 ===');
console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
console.log('|---|---|---|---|---|');
let fail = 0;
for (const r of rows) {
  if (!r.ok) fail++;
  console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ok ? '合格' : '不合格'} |`);
}
console.log(`\n総合判定：${fail === 0 ? '合格' : '不合格'}（${rows.length - fail}/${rows.length} 合格）`);
if (fail > 0) process.exit(1);
