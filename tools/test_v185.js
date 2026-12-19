/* v1.85 1995年の曲に必ず出番をつくるテスト（合格条件 1〜5＋曲ごとの割合表）
   使い方：リポジトリの一番上で  node tools/test_v185.js
   乱数の種を固定して毎回同じ結果にし、合格条件 1〜5 の表・曲ごとの割合表・判定を表示する（不合格があれば終了コード1） */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const htmlOld = cp.execSync('git show main:index.html', { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 26 });
const d1995 = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1995.json'), 'utf8'));
const d1995Old = JSON.parse(cp.execSync('git show main:years/1995.json', { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 26 }));
const SEA_TH = { 冬: ['冬'], 春: ['春'], 夏: ['夏'], 秋: ['秋'], 暮: ['冬', 'クリスマス'] };
const HEAVY_KW = ['阪神・淡路大震災です', '地下鉄サリン事件です'];

function seeded(s) {
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const nextMusicAfter = (prog, talkIdx) => {
  for (let i = talkIdx + 1; i < prog.length; i++) {
    if (prog[i].type === 'music') return prog[i];
    if (prog[i].type === 'talk') return null;
  }
  return null;
};

const rows = [];
const addRow = (no, label, actual, cond, ok) => rows.push({ no, label, actual, cond, ok });

const origRandom = Math.random;

try {
  const CY = new Date().getFullYear();

  // 全ロック済み「あの頃のあなた」話題のマップ（{age} 置換前のテンプレから、年齢置換後の先頭/特徴文で照合できるよう保持）
  const lockedByStage = {};
  for (const [sg, list] of Object.entries(d1995.age.anokoro)) {
    lockedByStage[sg] = list
      .filter(o => o.lock)
      .map(o => ({ t: o.t, songs: new Set(o.s.map(e => e[0])) }));
  }

  // 共通の番組チェックカウンタ（条件 3・4・5 をすべてのシミュレーション横断で集計）
  let heavyTotalAll = 0, heavyBrightAll = 0;
  let dupArtistAll = 0, dupSongAll = 0, themeBadAll = 0, countBadAll = 0;

  function inspectProg(prog, pat) {
    const reg = prog.filter(p => p.type === 'music' && !p.song.gm && !p.song.cm);
    const expN = pat === 'season' ? 8 : pat === 'ranking' ? 9 : 7;
    if (reg.length !== expN) countBadAll++;
    const seenT = new Set(), seenA = new Set();
    for (const p of reg) {
      if (seenT.has(p.song[0])) dupSongAll++;
      seenT.add(p.song[0]);
      if (seenA.has(p.song[1])) dupArtistAll++;
      seenA.add(p.song[1]);
      if (p.song[5]) {
        if (pat !== 'season' || !SEA_TH[p.sea] || !SEA_TH[p.sea].includes(p.song[5])) themeBadAll++;
      }
    }
    for (let j = 0; j < prog.length; j++) {
      const p = prog[j];
      if (p.type === 'talk' && HEAVY_KW.some(k => p.text.includes(k))) {
        heavyTotalAll++;
        const nm = nextMusicAfter(prog, j);
        if (!nm || nm.song[3] !== 'c') heavyBrightAll++;
      }
    }
    return reg;
  }

  function runSeries(age95, count, seed, opts = {}) {
    Math.random = seeded(seed);
    const env = makeEnv(repo, { html: opts.html || htmlNow });
    env.store.clear();
    env.api.st.len = '30';
    env.api.st.age = age95 == null ? '' : String(age95 + (CY - 1995));
    env.ctx.__H = 19;
    env.api.setData(JSON.parse(JSON.stringify(opts.data || d1995)));
    const SP = env.ctx.window.TWR_SONGPLAN;

    const songCnt = {};
    let prevSet = new Set(), samePrevSum = 0;
    let evaTalks = 0, evaBad = 0;
    let dbTalks = 0, dbBad = 0;
    let lockChecked = 0, lockBad = 0;

    const sg = age95 == null ? null : age95 < 0 ? 'pre' : age95 <= 6 ? 'small' : age95 <= 12 ? 'kid' : age95 <= 15 ? 'jhs' : age95 <= 18 ? 'teen' : 'adult';
    const locks = sg ? (lockedByStage[sg] || []).map(x => ({
      text: x.t.split('{age}').join(String(age95)),
      songs: x.songs,
    })) : [];

    for (let i = 0; i < count; i++) {
      const pat = SP.planNext(1995);
      const prog = env.api.build();
      const reg = opts.skipInspect
        ? prog.filter(p => p.type === 'music' && !p.song.gm && !p.song.cm)
        : inspectProg(prog, pat);
      const curSet = new Set(reg.map(p => p.song[0]));
      if (i > 0) for (const t of curSet) if (prevSet.has(t)) samePrevSum++;
      prevSet = curSet;
      for (const p of reg) songCnt[p.song[0]] = (songCnt[p.song[0]] || 0) + 1;

      for (let j = 0; j < prog.length; j++) {
        const p = prog[j];
        if (p.type !== 'talk') continue;
        if (p.text.includes('『新世紀エヴァンゲリオン』')) {
          evaTalks++;
          const nm = nextMusicAfter(prog, j);
          if (!nm || nm.song[0] !== '残酷な天使のテーゼ') evaBad++;
        }
        if (p.text.includes('ドラゴンボールの連載が、最終回を迎えました')) {
          dbTalks++;
          const nm = nextMusicAfter(prog, j);
          if (!nm || nm.song[0] !== 'WE GOTTA POWER') dbBad++;
        }
        if (p.c === 'あの頃のあなた' && locks.length) {
          for (const lk of locks) {
            if (p.text.includes(lk.text)) {
              lockChecked++;
              const nm = nextMusicAfter(prog, j);
              if (!nm || !lk.songs.has(nm.song[0])) lockBad++;
            }
          }
        }
      }
    }
    return {
      songCnt,
      samePrevAvg: count > 1 ? samePrevSum / (count - 1) : 0,
      evaTalks, evaBad,
      dbTalks, dbBad,
      lockChecked, lockBad,
    };
  }

  // ---- 条件 1：年齢なし 900本（＋前版 v1.84 の「前の番組と同じ曲（平均）」比較） ----
  const rNoAge900 = runSeries(null, 900, 185001);
  const rOldNoAge900 = runSeries(null, 900, 185001, { html: htmlOld, data: d1995Old, skipInspect: true });

  // v1.89: ③（前年9月以前で30位より下：1995年は「恋しさと せつなさと 心強さと」）は選曲対象外
  const eligible49 = d1995.songs.filter(s => s[0] !== '恋しさと せつなさと 心強さと');
  const shares49 = eligible49
    .map(s => ({ title: s[0], count: rNoAge900.songCnt[s[0]] || 0, pct: (rNoAge900.songCnt[s[0]] || 0) / 900 * 100 }))
    .sort((a, b) => a.pct - b.pct);
  const min49 = shares49[0];
  const max49 = shares49[shares49.length - 1];
  const manpeeShare = shares49.find(x => x.title === 'マンピーのG★SPOT');
  const koishisaCnt = rNoAge900.songCnt['恋しさと せつなさと 心強さと'] || 0;
  const under10 = shares49.filter(x => x.pct < 10).length;
  const over35 = shares49.filter(x => x.pct > 35).length;

  const ok1 = under10 === 0 && over35 === 0 && manpeeShare.pct >= 10;
  addRow(1, `ふつうの対象${eligible49.length}曲（年齢なし900本：全曲10%以上・最大35%以下・v1.89 ③30位外を除く）`,
    `最小=${min49.pct.toFixed(1)}%(${min49.title}) / 最大=${max49.pct.toFixed(1)}%(${max49.title}) / マンピー=${manpeeShare.pct.toFixed(1)}% / 恋しさと(③除外)=${koishisaCnt}回 / <10%=${under10}曲 / >35%=${over35}曲`,
    `対象${eligible49.length}曲が10%〜35%`, ok1);

  // ---- 条件 2：49曲の外の14曲 ----
  const r30_900 = runSeries(30, 900, 185002);
  const r3_600 = runSeries(3, 600, 185003);
  const r9_600 = runSeries(9, 600, 185004);
  const r14_600 = runSeries(14, 600, 185005);

  const extraChecks = [
    { title: '残酷な天使のテーゼ', group: '年齢なし900(エヴァ)', count: rNoAge900.songCnt['残酷な天使のテーゼ'] || 0, evaTalks: rNoAge900.evaTalks },
    { title: '空を見なよ', group: '年齢なし900', count: rNoAge900.songCnt['空を見なよ'] || 0 },
    { title: 'リンダリンダ', group: '年齢なし900', count: rNoAge900.songCnt['リンダリンダ'] || 0 },
    { title: 'パラダイス銀河', group: '年齢なし900', count: rNoAge900.songCnt['パラダイス銀河'] || 0 },
    { title: '青春の輝き', group: '30歳900', count: r30_900.songCnt['青春の輝き'] || 0 },
    { title: 'アンパンマンのマーチ', group: '3歳600', count: r3_600.songCnt['アンパンマンのマーチ'] || 0 },
    { title: 'ドラえもんのうた', group: '3歳600', count: r3_600.songCnt['ドラえもんのうた'] || 0 },
    { title: 'うれしい予感', group: '3歳600', count: r3_600.songCnt['うれしい予感'] || 0 },
    { title: 'ムーンライト伝説', group: '3歳600', count: r3_600.songCnt['ムーンライト伝説'] || 0 },
    { title: 'オーレ! オーレンジャー', group: '3歳600', count: r3_600.songCnt['オーレ! オーレンジャー'] || 0 },
    { title: '針切じいさんのロケン・ロール', group: '9歳600', count: r9_600.songCnt['針切じいさんのロケン・ロール'] || 0 },
    { title: 'ぜったいに 誰も', group: '9+14歳各600', count: (r9_600.songCnt['ぜったいに 誰も'] || 0) + (r14_600.songCnt['ぜったいに 誰も'] || 0) },
    { title: 'WE GOTTA POWER', group: '9+14歳各600', count: (r9_600.songCnt['WE GOTTA POWER'] || 0) + (r14_600.songCnt['WE GOTTA POWER'] || 0) },
    { title: 'JUST COMMUNICATION', group: '9+14歳各600', count: (r9_600.songCnt['JUST COMMUNICATION'] || 0) + (r14_600.songCnt['JUST COMMUNICATION'] || 0) },
  ];
  const zeroExtras = extraChecks.filter(x => x.count === 0);
  const ok2 = zeroExtras.length === 0 && rNoAge900.evaTalks > 0 && rNoAge900.evaBad === 0;
  addRow(2, '49曲の外の14曲がすべて1回以上流れる',
    `出現=${14 - zeroExtras.length}/14曲 / 0回=${zeroExtras.length}曲 / エヴァカルチャー=${rNoAge900.evaTalks}回(不一致${rNoAge900.evaBad})`,
    '14/14曲 すべて1回以上', ok2);

  // ---- 条件 3：作品の名前を出した話題（6年齢区分×各300本） ----
  const ages3 = [null, 3, 9, 14, 17, 30];
  let c3LockChecked = 0, c3LockBad = 0;
  let c3EvaTalks = 0, c3EvaBad = 0;
  let c3DbTalks = 0, c3DbBad = 0;
  for (let k = 0; k < ages3.length; k++) {
    const r = runSeries(ages3[k], 300, 185100 + k);
    c3LockChecked += r.lockChecked;
    c3LockBad += r.lockBad;
    c3EvaTalks += r.evaTalks;
    c3EvaBad += r.evaBad;
    c3DbTalks += r.dbTalks;
    c3DbBad += r.dbBad;
  }
  const ok3 = c3LockChecked > 0 && c3LockBad === 0 && c3EvaTalks > 0 && c3EvaBad === 0 && c3DbTalks > 0 && c3DbBad === 0;
  addRow(3, '作品名を出した話題の直後は必ずその曲（6区分×300本＝1,800本）',
    `あの頃印つき不一致=${c3LockBad}/${c3LockChecked} / エヴァ不一致=${c3EvaBad}/${c3EvaTalks} / DB最終回不一致=${c3DbBad}/${c3DbTalks}`,
    'すべて 0 回（各話題1回以上出現）', ok3);

  // ---- 条件 4：v1.84 の決まり（上の全5,400本で重いニュース直後は全部落ち着いた曲） ----
  const ok4 = heavyTotalAll > 0 && heavyBrightAll === 0;
  addRow(4, 'v1.84 の決まり（全5,400本で重いニュース直後の明るい曲0）',
    `重いニュース直後の明るい曲=${heavyBrightAll}/${heavyTotalAll}回`,
    '0 回', ok4);

  // ---- 条件 5：ほかの決まり（歌手1回・季節限定曲・曲数・前の番組と同じ曲平均・出番待ち優先確認） ----
  // 出番待ち優先の単体検証：plays が大きく遅れた曲（0回、他はすべて5回）が次の planSet で必ず選ばれる
  const envDue = makeEnv(repo);
  envDue.api.setData(d1995);
  const songs95 = d1995.songs.filter(s => d1995.meta[s[0]]);
  const lagPlays = Object.fromEntries(songs95.map(s => [s[0], 5]));
  const lagTarget = 'マンピーのG★SPOT';
  lagPlays[lagTarget] = 0;
  const lagRes = envDue.ctx.window.TWR_SONGPLAN.planSet(songs95, envDue.api.SP_SLOTS, { prev: [], plays: lagPlays });
  const lagPicked = [...lagRes.culture, ...lagRes.ranking, ...lagRes.season].includes(lagTarget);

  const sameNow = rNoAge900.samePrevAvg;
  const sameOld = rOldNoAge900.samePrevAvg;
  const ok5 = dupArtistAll === 0 && dupSongAll === 0 && themeBadAll === 0 && countBadAll === 0 && sameNow <= sameOld + 0.5 && lagPicked;
  addRow(5, 'ほかの決まり（全5,400本：歌手1回・季節限定・曲数・前番組重複平均・出番待ち）',
    `歌手重複=${dupArtistAll} / 曲重複=${dupSongAll} / 季節違反=${themeBadAll} / 曲数違反=${countBadAll} / 前番組と同じ曲=${sameOld.toFixed(3)}→${sameNow.toFixed(3)} / 出番待ち回復=${lagPicked}`,
    '違反すべて0・大幅増加なし・出番待ちtrue', ok5);

  console.log('=== TIME WAVE RADIO v1.85 曲カバレッジ・49曲外・話題結びつきテスト結果 ===');
  console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
  console.log('|---|---|---|---|---|');
  let fail = 0;
  for (const r of rows) {
    if (!r.ok) fail++;
    console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ok ? '合格' : '不合格'} |`);
  }

  console.log('\n--- 49曲ごとの出現割合（年齢なし900本・昇順） ---');
  console.log('| # | 曲名 | 回数 | 割合 |');
  console.log('|---|---|---|---|');
  shares49.forEach((x, idx) => {
    console.log(`| ${idx + 1} | ${x.title} | ${x.count}/900 | ${x.pct.toFixed(1)}% |`);
  });

  console.log('\n--- 49曲の外の14曲の出現回数 ---');
  console.log('| # | 曲名 | 計測条件 | 回数 |');
  console.log('|---|---|---|---|');
  extraChecks.forEach((x, idx) => {
    console.log(`| ${idx + 1} | ${x.title} | ${x.group} | ${x.count}回 |`);
  });

  console.log(`\n総合判定：${fail === 0 ? '合格' : '不合格'}（${rows.length - fail}/${rows.length} 合格）`);
  if (fail > 0) process.exit(1);
} finally {
  Math.random = origRandom;
}
