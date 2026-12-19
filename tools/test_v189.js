/* v1.89 選曲の決まり（前の年の曲・季節の印5つ・年またぎ回避・番組の形設定）テスト（合格条件 1〜5）
   使い方：リポジトリの一番上で  node tools/test_v189.js */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const htmlOld = cp.execSync('git show main:index.html', { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 26 });
const versionJson = JSON.parse(fs.readFileSync(path.join(repo, 'version.json'), 'utf8'));
const v1995 = JSON.parse(fs.readFileSync(path.join(repo, 'voice', '1995.json'), 'utf8'));
const vcom = JSON.parse(fs.readFileSync(path.join(repo, 'voice', 'common.json'), 'utf8'));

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

const loadYear = y => JSON.parse(fs.readFileSync(path.join(repo, 'years', `${y}.json`), 'utf8'));
const loadYearOld = y => JSON.parse(cp.execSync(`git show main:years/${y}.json`, { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 26 }));

const d1995 = loadYear(1995);
const d1994 = loadYear(1994);
const d1995Old = loadYearOld(1995);
const d1994Old = loadYearOld(1994);

const SEA_TH5 = { '冬': ['冬'], '春': ['春'], '夏': ['夏'], '秋': ['秋'], '暮': ['冬', 'クリスマス'] };
const CAT2_SONGS = new Set([
  'Tomorrow never knows', 'MOTEL', 'シングルベッド', '春よ、来い',
  'ゆずれない願い', '祭りのあと', 'あなたを感じていたい'
]);
const KOISHISA = '恋しさと せつなさと 心強さと';
const CAT1_SONGS = d1995.songs.filter(s => d1995.meta[s[0]] && !d1995.meta[s[0]].rel).map(s => s[0]);
const HEAVY95 = new Set([...d1995.news, ...(d1995.age ? d1995.age.news : [])].filter(x => x.m === 's').map(x => x.t));

const rows = [];
const addRow = (no, label, actual, cond, ok) => rows.push({ no, label, actual, cond, ok });

const origRand = Math.random;

function getPat(prog) {
  if (prog.some(p => p.lbl === 'ヒット特集')) return 'ranking';
  if (prog.some(p => p.lbl === 'カルチャー')) return 'culture';
  return 'season';
}

function regMusic(prog) {
  return prog.filter(p => p.type === 'music' && !p.song.gm && !p.song.cm);
}

try {
  // =========================================================================
  // 条件 1 & 5：前の年の曲（1995年 おまかせ 900本）＋ DJ の一言（声なし／仮声あり）
  // =========================================================================
  const env1 = makeEnv(repo, { html: htmlNow });
  const d95NoPrevVo = JSON.parse(JSON.stringify(d1995));
  d95NoPrevVo.voice = v1995;
  // 声なしの形：DJ の一言3文（g8_001〜003、2026-12-19 に共通の目録へ入った）を目録の写しから外す
  const vcomNo = JSON.parse(JSON.stringify(vcom));
  for (const l of [...env1.api.PREV_Y2, ...env1.api.PREV_Y3]) delete vcomNo.map[env1.api.yomi(l).trim()];
  d95NoPrevVo.vset = env1.api.makeVset(v1995, vcomNo);
  env1.store.clear();
  env1.api.st.pat = 'auto';
  env1.api.st.age = '';
  env1.ctx.__H = 19;
  env1.api.setData(d95NoPrevVo);

  let c1CultCat2 = 0, c1BadSeaCat2 = 0, c1Over2Cat2 = 0, c1Koishisa = 0;
  let c1NoVoLine = 0;
  const cat2Counts = new Map([...CAT2_SONGS].map(t => [t, 0]));
  const cat1Counts = new Map(CAT1_SONGS.map(t => [t, 0]));
  let c5DupArt = 0, c5DupSong = 0, c5CountBad = 0, c5HeavyBright = 0, c5Braces = 0, c5VoiceMiss = 0;
  let c1OrderBad = 0;
  const EXP_ORDER = ['season', 'ranking', 'culture'];

  Math.random = mulberry32(189001);
  for (let i = 0; i < 900; i++) {
    const prog = env1.api.build();
    const pat = getPat(prog);
    if (pat !== EXP_ORDER[i % 3]) c1OrderBad++;
    const ms = regMusic(prog);
    const expLen = pat === 'season' ? 8 : pat === 'ranking' ? 9 : 7;
    if (ms.length !== expLen) c5CountBad++;

    const seenT = new Set(), seenA = new Set();
    let c2InShow = 0;
    for (const m of ms) {
      const t = m.song[0], a = m.song[1];
      if (seenT.has(t)) c5DupSong++;
      if (seenA.has(a)) c5DupArt++;
      seenT.add(t); seenA.add(a);

      if (t === KOISHISA) c1Koishisa++;
      if (CAT2_SONGS.has(t)) {
        c2InShow++;
        cat2Counts.set(t, cat2Counts.get(t) + 1);
        if (pat === 'culture') c1CultCat2++;
        if (pat === 'season' && m.sea !== '冬' && m.sea !== '春') c1BadSeaCat2++;
      }
      if (cat1Counts.has(t)) cat1Counts.set(t, cat1Counts.get(t) + 1);
    }
    if (c2InShow >= 3) c1Over2Cat2++;

    for (let pi = 0; pi < prog.length; pi++) {
      const p = prog[pi];
      if (p.type !== 'talk') continue;
      if (/[{}]/.test(p.text)) c5Braces++;
      for (const l of [...env1.api.PREV_Y2, ...env1.api.PREV_Y3]) {
        if (p.text.includes(l)) c1NoVoLine++;
      }
      if ([...HEAVY95].some(ht => p.text.includes(ht))) {
        const nx = prog[pi + 1];
        if (nx && nx.type === 'music' && nx.song[3] !== 'c') c5HeavyBright++;
      }
      for (const ch of env1.api.parts(p.text).ch) {
        if (!env1.api.voFind(ch, d95NoPrevVo)) c5VoiceMiss++;
      }
    }
  }
  const cat2Min = Math.min(...cat2Counts.values());

  // DJ の一言：仮の声を common 目録に足した形（② と仮想 ③ r<=30 の両方を検証）
  const vcomFake = JSON.parse(JSON.stringify(vcom));
  for (const l of env1.api.PREV_Y2) vcomFake.map[env1.api.yomi(l).trim()] = 'g_fake_y2';
  for (const l of env1.api.PREV_Y3) vcomFake.map[env1.api.yomi(l).trim()] = 'g_fake_y3';

  const env1Vo = makeEnv(repo, { html: htmlNow });
  const d95WithVo = JSON.parse(JSON.stringify(d1995));
  // 仮想 ③（r=20, 1994-06）をテスト用に1曲追加し、③のランキング上限1曲＆一言も検証
  d95WithVo.songs.push(['テスト前年曲3', 'テスト歌手3', 'h', 'b', 6, '']);
  d95WithVo.meta['テスト前年曲3'] = { r: 20, tie: 'テスト', pat: ['season', 'ranking', 'culture'], rel: '1994-06' };
  d95WithVo.voice = v1995;
  d95WithVo.vset = env1Vo.api.makeVset(v1995, vcomFake);
  env1Vo.store.clear();
  env1Vo.api.st.pat = 'auto';
  env1Vo.api.st.age = '';
  env1Vo.ctx.__H = 19;
  env1Vo.api.setData(d95WithVo);

  let c1VoMissLine = 0, c1VoDupShow = 0, c1VoChecked2 = 0, c1VoChecked3 = 0, c1Cat3BadPlace = 0, c1Cat3Over1 = 0;
  Math.random = mulberry32(189002);
  for (let i = 0; i < 300; i++) {
    const prog = env1Vo.api.build();
    const pat = getPat(prog);
    const usedL = new Map();
    let c3InShow = 0;
    for (let pi = 0; pi < prog.length; pi++) {
      const p = prog[pi];
      if (p.type === 'talk') {
        for (const l of [...env1Vo.api.PREV_Y2, ...env1Vo.api.PREV_Y3]) {
          if (p.text.includes(l)) usedL.set(l, (usedL.get(l) || 0) + 1);
        }
      }
      if (p.type === 'music' && !p.song.gm && !p.song.cm) {
        const t = p.song[0];
        const prevT = prog[pi - 1];
        if (CAT2_SONGS.has(t)) {
          c1VoChecked2++;
          if (!prevT || prevT.type !== 'talk' || !env1Vo.api.PREV_Y2.some(l => prevT.text.includes(l))) c1VoMissLine++;
        }
        if (t === 'テスト前年曲3') {
          c1VoChecked3++;
          c3InShow++;
          if (pat !== 'ranking') c1Cat3BadPlace++;
          if (!prevT || prevT.type !== 'talk' || !env1Vo.api.PREV_Y3.some(l => prevT.text.includes(l))) c1VoMissLine++;
        }
      }
    }
    if (c3InShow >= 2) c1Cat3Over1++;
    if ([...usedL.values()].some(v => v >= 2)) c1VoDupShow++;
  }

  const ok1 = c1CultCat2 === 0 && c1BadSeaCat2 === 0 && c1Over2Cat2 === 0 && c1Koishisa === 0 &&
    cat2Min >= 1 && c1NoVoLine === 0 && c1VoMissLine === 0 && c1VoDupShow === 0 &&
    c1VoChecked2 > 0 && c1VoChecked3 > 0 && c1Cat3BadPlace === 0 && c1Cat3Over1 === 0;
  addRow(1, '前の年の曲（1995年おまかせ900本＋声あり/なし一言＋③検証300本）',
    `②カルチャー=${c1CultCat2} / ②夏秋暮=${c1BadSeaCat2} / ②3曲以上=${c1Over2Cat2} / 恋しさと=${c1Koishisa} / ②7曲最小=${cat2Min}回 / 声なし一言=${c1NoVoLine} / 仮声一言漏れ=${c1VoMissLine}(②=${c1VoChecked2},③=${c1VoChecked3}) / 同文2回=${c1VoDupShow} / ③枠外=${c1Cat3BadPlace}`,
    '違反すべて0・②7曲すべて>=1・仮声漏れ0', ok1);

  // =========================================================================
  // 条件 2：季節の印5つ（全16年×各200本＝3,200本＋仮想「秋」印チェック）
  // =========================================================================
  let c2XmasBad = 0, c2XmasOk = 0, c2OtherBad = 0, c2AutumnBad = 0, c2AutumnOk = 0;
  Math.random = mulberry32(189003);
  for (let y = 1990; y <= 2005; y++) {
    const envY = makeEnv(repo, { html: htmlNow });
    envY.store.clear();
    envY.api.st.pat = 'auto';
    envY.api.st.age = '';
    envY.ctx.__H = 19;
    const dy = loadYear(y);
    envY.api.setData(dy);
    for (let i = 0; i < 200; i++) {
      const prog = envY.api.build();
      const isPatYear = !!dy.meta;
      const pat = isPatYear ? getPat(prog) : 'season';
      for (const m of regMusic(prog)) {
        const th = m.song[5];
        if (!th) continue;
        if (th === 'クリスマス') {
          if (pat !== 'season' || m.sea !== '暮') c2XmasBad++;
          else c2XmasOk++;
        } else {
          // v1.90 B-6: 年間10位以内かつ pat に ranking を含む季節の曲はランキング番組でも可
          const mm = dy.meta && dy.meta[m.song[0]];
          const isB6 = pat === 'ranking' && !!mm && mm.r >= 1 && mm.r <= 10 && Array.isArray(mm.pat) && mm.pat.includes('ranking');
          if (!isB6 && (pat !== 'season' || !SEA_TH5[m.sea] || !SEA_TH5[m.sea].includes(th))) c2OtherBad++;
        }
      }
    }
  }
  // 仮想の「秋」印の曲を1995年と1994年に入れて秋の枠以外で0回を確認
  for (const y of [1995, 1994]) {
    const envA = makeEnv(repo, { html: htmlNow });
    const dy = loadYear(y);
    dy.songs.push(['テスト秋ソング', 'テスト秋歌手', 'g', 'c', 10, '秋']);
    if (dy.meta) dy.meta['テスト秋ソング'] = { r: 55, tie: '', pat: ['season'] };
    envA.store.clear();
    envA.api.st.pat = 'auto';
    envA.api.st.age = '';
    envA.ctx.__H = 19;
    envA.api.setData(dy);
    for (let i = 0; i < 120; i++) {
      const prog = envA.api.build();
      const pat = y === 1995 ? getPat(prog) : 'season';
      for (const m of regMusic(prog)) {
        if (m.song[0] === 'テスト秋ソング') {
          if (pat !== 'season' || m.sea !== '秋') c2AutumnBad++;
          else c2AutumnOk++;
        }
      }
    }
  }
  addRow(2, '季節の印5つ（全16年×200本＝3,200本＋仮想「秋」印）',
    `クリスマス枠外=${c2XmasBad}(年の瀬=${c2XmasOk}回) / 冬春夏秋枠外=${c2OtherBad} / 仮想秋枠外=${c2AutumnBad}(秋=${c2AutumnOk}回)`,
    '枠外すべて0 かつ クリスマス・秋出現>0',
    c2XmasBad === 0 && c2OtherBad === 0 && c2AutumnBad === 0 && c2XmasOk > 0 && c2AutumnOk > 0);

  // =========================================================================
  // 条件 3：年をまたいで同じ曲を避ける（94↔95 交互200本ずつ vs main、1995単独300本 vs main）
  // =========================================================================
  function runAlt(htmlSrc, d94, d95, seed) {
    const env = makeEnv(repo, { html: htmlSrc });
    env.store.clear();
    env.api.st.pat = 'auto';
    env.api.st.age = '';
    env.ctx.__H = 19;
    let prev = null, overlap = 0, pairs = 0;
    Math.random = mulberry32(seed);
    for (let i = 0; i < 400; i++) {
      const y = i % 2 === 0 ? 1994 : 1995;
      env.api.setData(JSON.parse(JSON.stringify(y === 1994 ? d94 : d95)));
      const prog = env.api.build();
      const cur = new Set(regMusic(prog).map(m => m.song[0]));
      if (prev) {
        pairs++;
        for (const t of cur) if (prev.has(t)) overlap++;
      }
      prev = cur;
    }
    return { overlap, pairs, avg: overlap / pairs };
  }
  function runConsec95(htmlSrc, d95, seed, patMode = 'auto', n = 300) {
    const env = makeEnv(repo, { html: htmlSrc });
    env.store.clear();
    env.api.st.pat = patMode;
    env.api.st.age = '';
    env.ctx.__H = 19;
    env.api.setData(JSON.parse(JSON.stringify(d95)));
    let prev = null, overlap = 0, pairs = 0, badPat = 0;
    const EXP = ['season', 'ranking', 'culture'];
    let orderBad = 0;
    Math.random = mulberry32(seed);
    for (let i = 0; i < n; i++) {
      const prog = env.api.build();
      const pat = getPat(prog);
      if (patMode === 'auto') {
        if (pat !== EXP[i % 3]) orderBad++;
      } else if (pat !== patMode) {
        badPat++;
      }
      const cur = new Set(regMusic(prog).map(m => m.song[0]));
      if (prev) {
        pairs++;
        for (const t of cur) if (prev.has(t)) overlap++;
      }
      prev = cur;
    }
    return { overlap, pairs, avg: overlap / pairs, badPat, orderBad };
  }

  const altOld = runAlt(htmlOld, d1994Old, d1995Old, 189004);
  const altNow = runAlt(htmlNow, d1994, d1995, 189004);
  const c95Old = runConsec95(htmlOld, d1995Old, 189005, 'auto', 300);
  const c95Now = runConsec95(htmlNow, d1995, 189005, 'auto', 300);

  addRow(3, '年をまたいで同じ曲を避ける（94↔95交互400本＋1995単独300本）',
    `94↔95重複: 旧=${altOld.overlap}回(${altOld.avg.toFixed(3)}/組) → 新=${altNow.overlap}回(${altNow.avg.toFixed(3)}/組) / 1995単独平均: 旧=${c95Old.avg.toFixed(3)} → 新=${c95Now.avg.toFixed(3)}`,
    '94↔95が旧より減り、1995単独が増えない',
    altNow.overlap < altOld.overlap && c95Now.avg <= c95Old.avg + 0.005);

  // =========================================================================
  // 条件 4：番組の形の設定（固定3種×300本＋おまかせ順番＋設定UI/永続化）
  // =========================================================================
  const fSea = runConsec95(htmlNow, d1995, 189006, 'season', 300);
  const fRnk = runConsec95(htmlNow, d1995, 189007, 'ranking', 300);
  const fCul = runConsec95(htmlNow, d1995, 189008, 'culture', 300);

  // UI & localStorage 確認
  const hasSetupUi = htmlNow.includes('<h2>番組の形</h2>') &&
    htmlNow.includes('data-k="pat"') &&
    htmlNow.includes('data-v="auto">おまかせ') &&
    htmlNow.includes('data-v="season">春夏秋冬') &&
    htmlNow.includes('data-v="ranking">ランキング') &&
    htmlNow.includes('data-v="culture">カルチャー');
  const envDef = makeEnv(repo, { html: htmlNow });
  const defAuto = envDef.api.st.pat === 'auto';
  const envSaved = makeEnv(repo, { html: htmlNow, initStore: { twr: JSON.stringify({ pat: 'ranking' }) } });
  const savedLoaded = envSaved.api.st.pat === 'ranking';

  const ok4 = fSea.badPat === 0 && fRnk.badPat === 0 && fCul.badPat === 0 &&
    c95Now.orderBad === 0 && c1OrderBad === 0 &&
    fSea.avg <= 0.5 && fRnk.avg <= 0.5 && fCul.avg <= 0.5 &&
    hasSetupUi && defAuto && savedLoaded;
  addRow(4, '番組の形の設定（各300本固定・おまかせ順・連続重複・UI/保存）',
    `違反(季=${fSea.badPat},ラ=${fRnk.badPat},カ=${fCul.badPat},順=${c95Now.orderBad}) / 連続重複平均(おまかせ=${c95Now.avg.toFixed(3)},季=${fSea.avg.toFixed(3)},ラ=${fRnk.avg.toFixed(3)},カ=${fCul.avg.toFixed(3)}) / UI=${hasSetupUi} 初期auto=${defAuto} 保存=${savedLoaded}`,
    '違反0・重複平均小・UI/保存true', ok4);

  // =========================================================================
  // 条件 5：ほかの決まり（①41曲すべて10%以上・歌手/曲重複0・曲数0・重い後明るい0・声0・版1.89）
  // =========================================================================
  const cat1Shares = [...cat1Counts.entries()].map(([t, c]) => ({ t, c, pct: c / 900 * 100 })).sort((a, b) => a.pct - b.pct);
  const under10 = cat1Shares.filter(x => x.pct < 10);
  const appvM = htmlNow.match(/id="appv">([^<]+)</);
  const appVM = htmlNow.match(/const APP_V="([^"]+)";/);
  const verOk = !!(appvM && appVM && appvM[1] === appVM[1] && appvM[1] === versionJson.v && parseFloat(versionJson.v) >= 1.89);

  const ok5 = c5DupArt === 0 && c5DupSong === 0 && c5CountBad === 0 && c5HeavyBright === 0 &&
    c5Braces === 0 && c5VoiceMiss === 0 && under10.length === 0 && verOk;
  addRow(5, 'ほかの決まり（歌手/曲重複0・曲数・重い後明・①41曲>=10%・声0・版1.89）',
    `歌手重複=${c5DupArt} / 曲重複=${c5DupSong} / 曲数違反=${c5CountBad} / 重い後明=${c5HeavyBright} / ①最小=${cat1Shares[0].pct.toFixed(1)}%(${cat1Shares[0].t}) <10%=${under10.length}曲 / 声なし=${c5VoiceMiss} / {}=${c5Braces} / 版=${verOk}`,
    '違反すべて0・①41曲すべて>=10%・版1.89', ok5);

  console.log('=== TIME WAVE RADIO v1.89 選曲の決まりテスト結果 ===');
  console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
  console.log('|---|---|---|---|---|');
  let fail = 0;
  for (const r of rows) {
    if (!r.ok) fail++;
    console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ok ? '合格' : '不合格'} |`);
  }
  console.log('\n--- ② 7曲の900本中出現回数 ---');
  for (const [t, c] of cat2Counts) console.log(`  ${t}: ${c}回 (${(c / 9).toFixed(1)}%)`);
  console.log(`\n総合判定：${fail === 0 ? '合格' : '不合格'}（${rows.length - fail}/${rows.length} 合格）`);
  if (fail > 0) process.exit(1);
} finally {
  Math.random = origRand;
}
