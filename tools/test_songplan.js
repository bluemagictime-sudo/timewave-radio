/* v1.73 3パターン選曲（index.html の window.TWR_SONGPLAN）の自動テスト
   使い方：リポジトリの一番上で  node tools/test_songplan.js
   乱数の種を固定して毎回同じ結果にし、全9項目の表と合格・不合格を表示する（不合格があれば終了コード1） */
const fs = require('fs');
const path = require('path');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const { ctx, store, api } = makeEnv(repo);
const SP = ctx.window.TWR_SONGPLAN;
if (!SP || typeof SP.planSet !== 'function' || typeof SP.planGet !== 'function' || typeof SP.planUse !== 'function') {
  console.error('window.TWR_SONGPLAN（planSet / planGet / planUse）が取得できません');
  process.exit(1);
}

function seeded(s) {
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const SEA_MO = { 冬: [1, 2], 春: [3, 4, 5], 夏: [6, 7, 8], 秋: [9, 10, 11], 暮: [11, 12] };
const ORDER = ['culture', 'ranking', 'season'];
const SLOTS_8 = [
  { sea: '冬', end: false }, { sea: '春', end: false }, { sea: '夏', end: false }, { sea: '夏', end: false },
  { sea: '秋', end: false }, { sea: '秋', end: false }, { sea: '暮', end: false }, { sea: '暮', end: true }
];
const SLOTS = { culture: SLOTS_8, ranking: SLOTS_8, season: SLOTS_8 };

const workOf = m => {
  const t = (m && m.tie) || '';
  if (!/ドラマ|アニメ|映画/.test(t)) return '';
  const x = t.match(/『([^』]+)』/);
  return x ? x[1].trim() : '';
};

const d1995 = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1995.json'), 'utf8'));
const d1996 = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1996.json'), 'utf8'));
const songs1995 = d1995.songs.filter(s => d1995.meta && d1995.meta[s[0]]);
const byTitle = Object.fromEntries(songs1995.map(s => [s[0], s]));

// 乱数の種を固定（Math.random を差し替えて planSet / planGet / planUse すべて再現性を持たせる）
const origRandom = Math.random;
Math.random = seeded(20261217);

const rows = [];
const addRow = (no, label, actual, cond, ok) => rows.push({ no, label, actual, cond, ok });

try {
  // ---- テスト 1〜6：1995年の49曲・仮の8枠で 3,000 組を連続生成 ----
  api.setData(d1995);
  store.clear();
  const N = 3000;
  let prev = [];
  const plays = {};
  const inSet = {};
  let exSets = 0;
  let dupAW = 0;
  let badCulture = 0;
  let badRanking = 0;
  let seaExact = 0;
  let seaTotal = 0;
  let carryTotal = 0;

  for (let i = 0; i < N; i++) {
    const res = SP.planSet(songs1995, SLOTS, { prev, plays });
    const all = new Set();
    let slotCount = 0;
    for (const p of ORDER) {
      const A = new Set();
      const W = new Set();
      res[p].forEach((t, j) => {
        slotCount++;
        all.add(t);
        plays[t] = (plays[t] || 0) + 1;
        const s = byTitle[t];
        const m = d1995.meta[t];
        if (A.has(s[1])) dupAW++;
        A.add(s[1]);
        const wk = workOf(m);
        if (wk) {
          if (W.has(wk)) dupAW++;
          W.add(wk);
        }
        if (p === 'culture' && !m.pat.includes('culture')) badCulture++;
        if (p === 'ranking' && !m.pat.includes('ranking')) badRanking++;
        if (p === 'season') {
          seaTotal++;
          const mo = s[4];
          if (mo === 0 || SEA_MO[SLOTS[p][j].sea].includes(mo)) seaExact++;
        }
      });
    }
    if (all.size < slotCount) exSets++;
    const prevSet = new Set(prev);
    for (const t of all) {
      if (prevSet.has(t)) carryTotal++;
      inSet[t] = (inSet[t] || 0) + 1;
    }
    prev = [...all];
  }

  const pureOk = store.size === 0;
  const seaExactPct = seaExact / seaTotal * 100;
  const carryAvg = carryTotal / N;
  const shares = songs1995.map(s => [s[0], (inSet[s[0]] || 0) / N * 100]).sort((a, b) => b[1] - a[1]);
  const zeroSongs = shares.filter(x => x[1] === 0).length;
  const maxSong = shares[0];
  const minSong = shares[shares.length - 1];

  addRow(1, '曲切れ（1組に同じ曲が2回）が出た組', `${exSets} 組 / ${N} 組`, '0 組', exSets === 0 && pureOk);
  addRow(2, '1パターン内の同じアーティスト・同じ作品の重なり', `${dupAW} 件`, '0 件', dupAW === 0);
  addRow(3, 'カルチャー／ランキングの pat 一致漏れ', `culture ${badCulture} / ranking ${badRanking}`, 'どちらも 0', badCulture === 0 && badRanking === 0);
  addRow(4, '季節パターンの月ぴったり割合', `${seaExactPct.toFixed(1)}% (${seaExact}/${seaTotal})`, '80.0% 以上', seaExactPct >= 80);
  addRow(5, '前の組と同じ曲（平均）', `${carryAvg.toFixed(2)} 曲`, '6.00 曲以下', carryAvg <= 6);
  addRow(6, '全49曲の出現と最大出現割合', `0回=${zeroSongs}曲 / 最大=${maxSong[1].toFixed(1)}% (${maxSong[0]}) / 最小=${minSong[1].toFixed(1)}%`, '0回=0曲 かつ 最大85%以下', zeroSongs === 0 && maxSong[1] <= 85);

  // ---- テスト 7：24曲だけの仮の一覧で止まらずに組が作れ、段5が使われる ----
  const songs24 = songs1995.slice(0, 24);
  let stage5Total = 0;
  let sets24Ok = true;
  let prev24 = [];
  const plays24 = {};
  for (let i = 0; i < 30; i++) {
    const r24 = SP.planSet(songs24, SLOTS, { prev: prev24, plays: plays24 });
    const all24 = new Set();
    for (const p of ORDER) {
      if (!Array.isArray(r24[p]) || r24[p].length !== 8) sets24Ok = false;
      stage5Total += (r24.stage[p][4] || 0);
      r24[p].forEach(t => { all24.add(t); plays24[t] = (plays24[t] || 0) + 1; });
    }
    prev24 = [...all24];
  }
  addRow(7, '24曲だけの仮の一覧（30組）で段5が使われる', `完了=${sets24Ok ? 'OK' : 'NG'} / 段5=${stage5Total}枠`, '止まらず生成 かつ 段5>0', sets24Ok && stage5Total > 0);

  // ---- テスト 8：meta のない年（1996年）では planGet が null ----
  store.clear();
  api.setData(d1996);
  const g1996 = SP.planGet(1996);
  addRow(8, 'meta のない年（1996年）の planGet', String(g1996), 'null', g1996 === null);

  // ---- テスト 9：planUse を3パターン分呼ぶと次の planGet で新しい組＋prev に前の組の曲 ----
  store.clear();
  api.setData(d1995);
  const firstSet = SP.planGet(1995);
  const firstSongs = [...new Set(ORDER.flatMap(p => firstSet[p]))].sort();
  SP.planUse(1995, 'culture');
  const midSet = SP.planGet(1995);
  const sameMid = JSON.stringify(midSet) === JSON.stringify(firstSet);
  SP.planUse(1995, 'ranking');
  SP.planUse(1995, 'season');
  const nextSet = SP.planGet(1995);
  const saved = JSON.parse(store.get('twrplan') || '{}')['1995'] || {};
  const prevSorted = (saved.prev || []).slice().sort();
  const prevMatches = JSON.stringify(prevSorted) === JSON.stringify(firstSongs);
  const isNewSet = JSON.stringify(nextSet) !== JSON.stringify(firstSet);
  const usedReset = Array.isArray(saved.used) && saved.used.length === 0;
  const playsSum = Object.values(saved.plays || {}).reduce((a, b) => a + b, 0);
  const ok9 = !!firstSet && sameMid && isNewSet && prevMatches && usedReset && playsSum === 24;
  addRow(9, 'planUse×3後の planGet 更新と prev 保存', `新しい組=${isNewSet} / prev一致=${prevMatches} (${prevSorted.length}曲) / plays計=${playsSum}`, '新しい組 かつ prev一致 かつ plays=24', ok9);
} finally {
  Math.random = origRandom;
}

// ---- 結果の表を表示 ----
console.log('=== TIME WAVE RADIO v1.73 TWR_SONGPLAN テスト結果 ===');
console.log('| # | 確認項目 | 結果 | 合格条件 | 判定 |');
console.log('|---|---|---|---|---|');
let fail = 0;
for (const r of rows) {
  if (!r.ok) fail++;
  console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ok ? '合格' : '不合格'} |`);
}
console.log(`\n総合判定：${fail === 0 ? '合格' : '不合格'}（${rows.length - fail}/${rows.length} 合格）`);
if (fail > 0) process.exit(1);
