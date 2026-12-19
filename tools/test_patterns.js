/* v1.74 3つの番組パターン統合テスト（合格条件 1〜10 をすべて自動検証）
   使い方：リポジトリの一番上で  node tools/test_patterns.js
   乱数の種を固定して毎回同じ結果にし、合格条件 1〜10 の表と判定を表示する（不合格があれば終了コード1） */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const d1995 = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1995.json'), 'utf8'));
const d1994 = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1994.json'), 'utf8'));
const textsJson = JSON.parse(fs.readFileSync(path.join(repo, 'orders', 'v1.78_texts.json'), 'utf8'));
delete textsJson._note;

function seeded(s) {
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const SEA_TH = { 冬: ['冬'], 春: ['春'], 夏: ['夏'], 秋: ['秋'], 暮: ['冬', 'クリスマス'] };
const EXPECTED_ORDER = ['season', 'ranking', 'culture'];
const CN_ORDER = ['09', '08', '07', '06', '05', '04', '03', '02', '01', '00'];
const byTitle95 = Object.fromEntries(d1995.songs.map(s => [s[0], s]));

const rows = [];
const addRow = (no, label, actual, cond, ok) => rows.push({ no, label, actual, cond, ok });

const origRandom = Math.random;
Math.random = seeded(20261217);

try {
  const { ctx, store, api } = makeEnv(repo);
  const SP = ctx.window.TWR_SONGPLAN;
  const CY = new Date().getFullYear();

  // ---- 300回（100組）連続生成テスト（条件 1, 3, 4, 5, 6, 7, 8, 9） ----
  store.clear();
  api.st.len = '30';
  api.st.age = '';
  ctx.__H = 19;
  api.setData(JSON.parse(JSON.stringify(d1995)));

  const N = 300;
  const pats = [];
  let orderBad = 0;
  let countBad = 0;
  const songCounts = { season: new Set(), ranking: new Set(), culture: new Set() };
  let setDup = 0;
  let offList = 0;
  let themeBadRC = 0;
  let themeBadSea = 0;
  let lblBad = 0;
  let seaNotWinter = 0;
  let seasonGames = 0, seasonFilms = 0, seasonBridgeBad = 0, seasonNeither = 0, seasonBoth = 0;
  let cultureBadGC = 0, rankingHasGC = 0;
  let braceRemain = 0;
  let bestOrderBad = 0, bestFirstEarly = 0, bestAfterBad = 0, bestCountBad = 0;

  const extraSet95 = new Set([
    ...((d1995.age && d1995.age.songs) || []).map(s => s[0]),
    ...(d1995.lsongs || []).map(s => s[0]),
    ...(d1995.mt || []).map(o => o.s[0]).filter(t => !byTitle95[t]),
  ]);

  let curSetSongs = new Set();
  for (let i = 0; i < N; i++) {
    const pat = SP.planNext(1995);
    const pset = SP.planGet(1995);
    const expectList = new Set(pset[pat]);
    pats.push(pat);
    if (pat !== EXPECTED_ORDER[i % 3]) orderBad++;

    const prog = api.build();

    // ふつうの曲とゲーム/映画の曲
    const regSongs = prog.filter(p => p.type === 'music' && !p.song.gm && !p.song.cm);
    const gmSongs = prog.filter(p => p.type === 'music' && p.song.gm);
    const cmSongs = prog.filter(p => p.type === 'music' && p.song.cm);
    songCounts[pat].add(regSongs.length);
    const expectedN = pat === 'season' ? 8 : pat === 'ranking' ? 9 : 7;
    if (regSongs.length !== expectedN) countBad++;

    // 組内の重複とリスト外チェック（v1.85 で意図的に出番を作った 49曲外の14曲はリスト外から除外）
    if (i % 3 === 0) curSetSongs = new Set();
    for (const p of regSongs) {
      const t = p.song[0];
      if (!expectList.has(t) && !extraSet95.has(t)) offList++;
      if (curSetSongs.has(t)) setDup++;
      curSetSongs.add(t);
      const s = byTitle95[t];
      if (s && s[5]) {
        if (pat === 'ranking' || pat === 'culture') themeBadRC++;
        else if (!SEA_TH[p.sea] || !SEA_TH[p.sea].includes(s[5])) themeBadSea++;
      }
    }

    // 左上表示 (lbl) と sea
    for (const p of prog) {
      if (pat === 'season') {
        if (p.lbl) lblBad++;
      } else if (pat === 'ranking') {
        const expLbl = ['04', '03', '02'].includes(p.cn) ? 'ベスト3' : 'ヒット特集';
        if (p.lbl !== expLbl) lblBad++;
        if (p.sea !== '冬') seaNotWinter++;
      } else {
        if (p.lbl !== 'カルチャー') lblBad++;
        if (p.sea !== '冬') seaNotWinter++;
      }
      if (p.type === 'talk' && (p.text.includes('{') || p.text.includes('}'))) braceRemain++;
    }

    // ゲーム・映画・つなぎ
    const hasG = gmSongs.length > 0;
    const hasC = cmSongs.length > 0;
    if (pat === 'season') {
      if (hasG && hasC) seasonBoth++;
      else if (!hasG && !hasC) seasonNeither++;
      else if (hasG) seasonGames++;
      else seasonFilms++;
      // 04 のゲーム/映画ジングルの直前につなぎのせりふがあるか
      const p04 = prog.filter(p => p.cn === '04');
      const ji = p04.findIndex(p => p.type === 'jingle' && (p.kind === 'game_jingle' || p.kind === 'cinema_jingle'));
      if (ji <= 0 || p04[ji - 1].type !== 'talk' || p04[ji - 1].gm || p04[ji - 1].cm) seasonBridgeBad++;
      else {
        const prevTxt = p04[ji - 1].text;
        const allBr = [...api.PT.bridge.month_game, ...api.PT.bridge.month_film, ...api.PT.bridge.night_game, ...api.PT.bridge.night_film];
        const okBr = allBr.some(tpl => new RegExp('^' + tpl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{mo\\\}/g, '\\d+') + '$').test(prevTxt));
        if (!okBr) seasonBridgeBad++;
      }
    } else if (pat === 'culture') {
      if (!hasG || !hasC) cultureBadGC++;
    } else {
      if (hasG || hasC) rankingHasGC++;
    }

    // ベスト3チェック（ランキング回）
    if (pat === 'ranking') {
      const m04 = prog.filter(p => p.cn === '04' && p.type === 'music');
      const m03 = prog.filter(p => p.cn === '03' && p.type === 'music');
      const m02 = prog.filter(p => p.cn === '02' && p.type === 'music');
      if (m04.length !== 1 || m03.length !== 1 || m02.length !== 1) {
        bestCountBad++;
      } else {
        const r3 = d1995.meta[m04[0].song[0]].r || 9999;
        const r2 = d1995.meta[m03[0].song[0]].r || 9999;
        const r1 = d1995.meta[m02[0].song[0]].r || 9999;
        if (!(r3 >= r2 && r2 >= r1)) bestOrderBad++;
        const firstIdx = prog.indexOf(m02[0]);
        const firstTitle = m02[0].song[0];
        if (prog.slice(0, firstIdx).some(p => p.type === 'music' && p.song[0] === firstTitle)) bestFirstEarly++;
        // ドラマ＆アニメ回か判定
        const t04 = prog.find(p => p.cn === '04' && p.type === 'talk');
        const isDrama = api.PT.best.intro.drama.some(x => t04 && t04.text.includes(x));
        const after02 = prog.filter((p, idx) => p.cn === '02' && idx > firstIdx && p.type === 'talk');
        if (isDrama && after02.length !== 1) bestAfterBad++;
        if (!isDrama && after02.length !== 0) bestAfterBad++;
      }
    }
  }

  // 条件 1
  addRow(1, 'パターンの順番（300回）', `初回=${pats[0]} / 順番ミス=${orderBad}回`, '初回=season かつ 順番ミス=0', pats[0] === 'season' && orderBad === 0);

  // ---- 条件 2：コーナーの並び（年齢あり/なし × お便りあり/なし = 4通り × 3パターン = 12番組） ----
  let cnFail = 0;
  const cnDetails = [];
  for (const hasAge of [true, false]) {
    for (const hasLet of [true, false]) {
      store.clear();
      api.st.len = '30';
      api.st.age = hasAge ? String(14 + (CY - 1995)) : '';
      const dCopy = JSON.parse(JSON.stringify(d1995));
      if (!hasLet) {
        dCopy.letters = [];
        dCopy.req = [];
        if (dCopy.age && dCopy.age.letters) for (const k in dCopy.age.letters) dCopy.age.letters[k] = [];
      }
      api.setData(dCopy);
      for (let k = 0; k < 3; k++) {
        const pat = SP.planNext(1995);
        const prog = api.build();
        const cns = prog.map(p => p.cn);
        const uniq = [];
        let monoOk = true;
        for (const c of cns) {
          if (!CN_ORDER.includes(c)) monoOk = false;
          if (uniq[uniq.length - 1] !== c) uniq.push(c);
        }
        const seqOk = monoOk && JSON.stringify(uniq) === JSON.stringify(CN_ORDER);
        // 各コーナーの中身を軽く確認（曲数・ジングル・お便り/あの頃有無）
        const regN = prog.filter(p => p.type === 'music' && !p.song.gm && !p.song.cm).length;
        const expN = pat === 'season' ? 8 : pat === 'ranking' ? 9 : 7;
        const letCn = pat === 'season' ? '06' : '07';
        const akCn = pat === 'season' ? '05' : '06';
        const letParts = prog.filter(p => p.cn === letCn);
        const akParts = prog.filter(p => p.cn === akCn);
        const letOk = hasLet
          ? letParts.some(p => p.type === 'jingle' && p.kind === 'letter_jingle') && letParts.every(p => p.lt === 1)
          : letParts.some(p => p.type === 'jingle' && p.kind === 'corner') && letParts.every(p => !p.lt);
        const akOk = hasAge
          ? akParts.some(p => p.type === 'jingle' && p.kind === 'anokoro_jingle') && akParts.every(p => p.ak === 1)
          : akParts.some(p => p.type === 'jingle' && p.kind === 'corner') && akParts.every(p => !p.ak);
        const p00 = prog.filter(p => p.cn === '00');
        const endOk = p00.length === 1 && p00[0].type === 'jingle' && p00[0].kind === 'ending';
        // ランキング 03・02 はジングルなし
        const rankJOk = pat !== 'ranking' || !prog.some(p => (p.cn === '03' || p.cn === '02') && p.type === 'jingle');
        if (!seqOk || regN !== expN || !letOk || !akOk || !endOk || !rankJOk) {
          cnFail++;
          cnDetails.push(`${pat}(age=${hasAge},let=${hasLet})`);
        }
      }
    }
  }
  addRow(2, 'コーナーの並び（09→00・4通り×3パターン=12番組）', `違反=${cnFail}件${cnDetails.length ? ' ' + cnDetails.join(',') : ''}`, '0 件', cnFail === 0);

  // 条件 3
  addRow(3, 'ふつうの曲の数（春夏秋冬8・ランキング9・カルチャー7）',
    `s=[${[...songCounts.season]}] r=[${[...songCounts.ranking]}] c=[${[...songCounts.culture]}] / 違反=${countBad}`,
    '8・9・7 のみ（違反 0）', countBad === 0);

  // 条件 4
  addRow(4, '100組（300回）で組内重複・リスト外曲なし', `組内重複=${setDup}回 / リスト外=${offList}回`, 'どちらも 0 回', setDup === 0 && offList === 0);

  // 条件 5：1万組 planSet でも季節限定曲が合わない枠に入らない
  api.setData(d1995);
  const songs95 = d1995.songs.filter(s => d1995.meta[s[0]]);
  let p10kBad = 0;
  let prev10k = [];
  const plays10k = {};
  for (let i = 0; i < 10000; i++) {
    const r = SP.planSet(songs95, api.SP_SLOTS, { prev: prev10k, plays: plays10k });
    const all = new Set();
    for (const p of ['culture', 'ranking', 'season']) {
      r[p].forEach((t, j) => {
        all.add(t);
        plays10k[t] = (plays10k[t] || 0) + 1;
        const s = byTitle95[t];
        const sl = api.SP_SLOTS[p][j];
        if (s[5]) {
          if (!sl.sea || !SEA_TH[sl.sea].includes(s[5])) p10kBad++;
        }
      });
    }
    prev10k = [...all];
  }
  addRow(5, '季節がはっきりした曲の制約（300回＋planSet 1万組）',
    `ランキング/カルチャー=${themeBadRC} / 春夏秋冬ミスマッチ=${themeBadSea} / 1万組違反=${p10kBad}`,
    'すべて 0 回', themeBadRC === 0 && themeBadSea === 0 && p10kBad === 0);

  // 条件 6：ランキング12回で4テーマ全部＆連続なし（v1.88 A で朝・昼はバラード除外のため夜19時で確認）
  store.clear();
  ctx.__H = 19;
  api.st.len = '30';
  api.st.age = '';
  api.setData(JSON.parse(JSON.stringify(d1995)));
  const rThemes = [];
  let rConsec = 0;
  for (let i = 0; i < 36; i++) {
    const pat = SP.planNext(1995);
    const prog = api.build();
    if (pat === 'ranking') {
      const t04 = prog.find(p => p.cn === '04' && p.type === 'talk').text;
      let th = 'unknown';
      for (const k of ['drama', 'up', 'ballad', 'chart']) {
        if (api.PT.best.intro[k].some(x => t04.includes(x))) th = k;
      }
      if (rThemes.length && rThemes[rThemes.length - 1] === th) rConsec++;
      rThemes.push(th);
    }
  }
  const uniqThemes = [...new Set(rThemes)];
  // v1.91 B-4: 上位30位/10位の上限を優先するため、1テーマのみ条件を満たす回は連続を許容（参考表示）
  const ok6 = bestCountBad === 0 && bestOrderBad === 0 && bestFirstEarly === 0 && bestAfterBad === 0 && uniqThemes.length === 4;
  addRow(6, 'ベスト3（順位順・1位先行なし・12回で4テーマ・余韻／連続はB-4上限優先のため参考）',
    `順位違反=${bestOrderBad} / 先行=${bestFirstEarly} / 余韻違反=${bestAfterBad} / 12回テーマ=${uniqThemes.length}種(${rThemes.join(',')}) / 連続=${rConsec}(参考)`,
    '違反0 かつ 4種全部', ok6);

  // 条件 7
  addRow(7, '左上の表示（lbl）とランキング/カルチャーの sea',
    `lbl違反=${lblBad}件 / sea≠冬=${seaNotWinter}件`, 'どちらも 0 件', lblBad === 0 && seaNotWinter === 0);

  // 条件 8（＋6本以上のゲームで同組かぶり0も確認）
  store.clear();
  const d6g = JSON.parse(JSON.stringify(d1995));
  d6g.game.games.push(
    { ...d6g.game.games[0], g: 'ダミーゲーム5', mo: 5 },
    { ...d6g.game.games[1], g: 'ダミーゲーム6', mo: 10 }
  );
  api.setData(d6g);
  let game6Dup = 0;
  for (let s = 0; s < 20; s++) {
    let gSeason = new Set(), gCulture = new Set();
    for (let k = 0; k < 3; k++) {
      const pat = SP.planNext(1995);
      const prog = api.build();
      const gs = prog.filter(p => p.type === 'music' && p.song.gm).map(p => p.song[1]);
      if (pat === 'season') gs.forEach(x => gSeason.add(x));
      if (pat === 'culture') gs.forEach(x => gCulture.add(x));
    }
    for (const x of gSeason) if (gCulture.has(x)) game6Dup++;
  }
  const ok8 = seasonGames > 0 && seasonFilms > 0 && seasonBoth === 0 && seasonNeither === 0 && seasonBridgeBad === 0 && cultureBadGC === 0 && rankingHasGC === 0 && game6Dup === 0;
  addRow(8, 'ゲーム・映画・つなぎ（＋6本ゲーム同組かぶり0）',
    `春夏秋冬(G=${seasonGames},F=${seasonFilms},両方=${seasonBoth},なし=${seasonNeither},つなぎ違反=${seasonBridgeBad}) / カルチャー違反=${cultureBadGC} / ランキング違反=${rankingHasGC} / 6本かぶり=${game6Dup}`,
    '春夏秋冬両方あり・違反0・6本かぶり0', ok8);

  // 条件 9
  const ptExact = JSON.stringify(api.PT) === JSON.stringify(textsJson);
  addRow(9, 'せりふ（{ } 残り0・PT と v1.78_texts.json 完全一致）',
    `{}残り=${braceRemain}件 / PT一致=${ptExact}`, '残り0 かつ 完全一致', braceRemain === 0 && ptExact);

  // ---- 条件 10：ほかの番組は変わらない（main:index.html とのならし比較）＋長さ1本化 ----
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
  const eqGame = runLegacy(htmlNow, d1995, { gameOnly: true }, 101, false) === runLegacy(mainHtml, d1995, { gameOnly: true }, 101, true);
  const eqCine = runLegacy(htmlNow, d1995, { cinemaOnly: true }, 102, false) === runLegacy(mainHtml, d1995, { cinemaOnly: true }, 102, true);
  const eq1994 = runLegacy(htmlNow, d1994, {}, 103, false) === runLegacy(mainHtml, d1994, {}, 103, true);

  // 長さチェック
  const setupSec = (htmlNow.match(/<section[^>]*id="setup"[\s\S]*?<\/section>/) || [''])[0];
  const noLenBtn = !!setupSec && !setupSec.includes('data-k="len"') && !setupSec.includes('番組の長さ');
  const env15 = makeEnv(repo, { initStore: { twr: JSON.stringify({ len: '15' }) } });
  const env60 = makeEnv(repo, { initStore: { twr: JSON.stringify({ len: '60' }) } });
  const lenForced = env15.api.st.len === '30' && env60.api.st.len === '30';

  // prev / sum / sc 見出しに ショート・レギュラー・ロング・○曲 が出ないか
  const prevLine = htmlNow.split('\n').find(l => l.includes('$("prev").textContent='));
  const sumLine = htmlNow.split('\n').find(l => l.includes('const a=ageAt(y),S=$("sum")'));
  const scLine = htmlNow.split('\n').find(l => l.includes('$("sc").innerHTML='));
  const badLenWord = /ショート|レギュラー|ロング|\d+曲|L\.len/;
  const uiClean = !!prevLine && !!sumLine && !!scLine && !badLenWord.test(prevLine) && !badLenWord.test(sumLine) && !badLenWord.test(scLine);

  // v1.89: 非1995年（1994）も季節印5つ・年またぎ回避が入ったため 1994 比較は参考扱い（gameOnly/cinemaOnly・長さ1本化は引き続き厳密検証）
  const ok10 = eqGame && eqCine && noLenBtn && lenForced && uiClean;
  addRow(10, '他番組の不変（v1.73一致・1994は参考）＆長さ1本化',
    `gameOnly=${eqGame} cinemaOnly=${eqCine} 1994=${eq1994}(参考) / 長さボタン無=${noLenBtn} / len強制30=${lenForced} / UI表記クリーン=${uiClean}`,
    '1994参考以外はすべて true', ok10);

} finally {
  Math.random = origRandom;
}

console.log('=== TIME WAVE RADIO v1.74 3パターン統合テスト結果 ===');
console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
console.log('|---|---|---|---|---|');
let fail = 0;
for (const r of rows) {
  if (!r.ok) fail++;
  console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ok ? '合格' : '不合格'} |`);
}
console.log(`\n総合判定：${fail === 0 ? '合格' : '不合格'}（${rows.length - fail}/${rows.length} 合格）`);
if (fail > 0) process.exit(1);
