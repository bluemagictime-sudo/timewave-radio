/* v1.84 重い話題のあとの曲を落ち着いた曲にするテスト（合格条件 1〜6＋追加安全網・汎用性検証）
   使い方：リポジトリの一番上で  node tools/test_v184.js
   乱数の種を固定して毎回同じ結果にし、合格条件 1〜6 の表と判定を表示する（不合格があれば終了コード1） */
const fs = require('fs');
const path = require('path');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const d1995 = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1995.json'), 'utf8'));
const songs95 = d1995.songs.filter(s => d1995.meta && d1995.meta[s[0]]);
const byTitle95 = Object.fromEntries(d1995.songs.map(s => [s[0], s]));
const SEA_TH = { 冬: ['冬'], 春: ['春'], 夏: ['夏'], 秋: ['秋'], 暮: ['冬', 'クリスマス'] };

function seeded(s) {
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const HEAVY_KW = ['阪神・淡路大震災です', '地下鉄サリン事件です'];
const isHeavyTalk = text => HEAVY_KW.some(k => text.includes(k));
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
Math.random = seeded(20261219);

try {
  const CY = new Date().getFullYear();

  // ---- 条件 1・2・3・4：1995年 600本（年齢なし） ----
  const { ctx, store, api } = makeEnv(repo);
  const SP = ctx.window.TWR_SONGPLAN;
  store.clear();
  api.st.len = '30';
  api.st.age = '';
  ctx.__H = 19;
  api.setData(JSON.parse(JSON.stringify(d1995)));

  const N600 = 600;
  let heavyTotal = 0;
  let heavyBright = 0;
  let heavyManpee = 0;
  let manpeeTotal = 0;
  let koishisaTotal = 0;
  const manpeeByPatSea = {};

  let seasonProgs = 0;
  let quakeProgs = 0;
  let sarinProgs = 0;

  let rcProgs = 0;
  let open0Total = 0, open0Bright = 0;
  let open6Total = 0, open6Bright = 0;
  const open0Key = '年の初めに深い悲しみがあり';
  const open6Key = '大きな痛みを乗り越えようと';

  for (let i = 0; i < N600; i++) {
    const pat = SP.planNext(1995);
    const prog = api.build();

    if (pat === 'season') {
      seasonProgs++;
      const hasQuake = prog.some(p => p.type === 'talk' && p.text.includes('阪神・淡路大震災です'));
      const hasSarin = prog.some(p => p.type === 'talk' && p.text.includes('地下鉄サリン事件です'));
      if (hasQuake) quakeProgs++;
      if (hasSarin) sarinProgs++;
    } else {
      rcProgs++;
      const opIdx = prog.findIndex(p => p.type === 'talk' && p.c === 'OPENING');
      const opTalk = opIdx >= 0 ? prog[opIdx] : null;
      const firstMus = opIdx >= 0 ? nextMusicAfter(prog, opIdx) : null;
      if (opTalk && firstMus) {
        if (opTalk.text.includes(open0Key)) {
          open0Total++;
          if (firstMus.song[3] !== 'c') open0Bright++;
        }
        if (opTalk.text.includes(open6Key)) {
          open6Total++;
          if (firstMus.song[3] !== 'c') open6Bright++;
        }
      }
    }

    for (let j = 0; j < prog.length; j++) {
      const p = prog[j];
      if (p.type === 'music' && !p.song.gm && !p.song.cm) {
        if (p.song[0] === 'マンピーのG★SPOT') {
          manpeeTotal++;
          const k = `${pat}:${p.sea}:${p.cn}`;
          manpeeByPatSea[k] = (manpeeByPatSea[k] || 0) + 1;
        }
        if (p.song[0] === '恋しさと せつなさと 心強さと') koishisaTotal++;
      }
      if (p.type === 'talk' && isHeavyTalk(p.text)) {
        heavyTotal++;
        const nm = nextMusicAfter(prog, j);
        if (!nm || nm.song[3] !== 'c') heavyBright++;
        if (nm && nm.song[0] === 'マンピーのG★SPOT') heavyManpee++;
      }
    }
  }

  // 年齢リスナー（子ども=9歳・中高生=14歳・大人=28歳、1995年時点）各200本
  const ageGroups = [
    { name: '子ども', age95: 9 },
    { name: '中高生', age95: 14 },
    { name: '大人', age95: 28 },
  ];
  const ageRes = [];
  let ageBrightSum = 0;
  for (const ag of ageGroups) {
    const env = makeEnv(repo);
    env.store.clear();
    env.api.st.len = '30';
    env.api.st.age = String(ag.age95 + (CY - 1995));
    env.ctx.__H = 19;
    env.api.setData(JSON.parse(JSON.stringify(d1995)));
    let ht = 0, hb = 0;
    for (let i = 0; i < 200; i++) {
      const prog = env.api.build();
      for (let j = 0; j < prog.length; j++) {
        if (prog[j].type === 'talk' && isHeavyTalk(prog[j].text)) {
          ht++;
          const nm = nextMusicAfter(prog, j);
          if (!nm || nm.song[3] !== 'c') hb++;
        }
      }
    }
    ageBrightSum += hb;
    ageRes.push(`${ag.name}:${hb}/${ht}`);
  }

  // 条件 1
  const ok1 = heavyTotal > 0 && heavyBright === 0 && ageBrightSum === 0;
  addRow(1, '重いニュースのあとの明るい曲（600本＋年齢3区分×200本）',
    `通常=${heavyBright}/${heavyTotal}回 / 年齢(${ageRes.join(', ')})`,
    'すべて 0 回', ok1);

  // 条件 2
  const ok2 = heavyManpee === 0 && manpeeTotal > 0;
  addRow(2, 'マンピーのG★SPOT（重いニュース直後0・600本中に出現）',
    `重い直後=${heavyManpee}回 / 600本中=${manpeeTotal}回 (恋しさと=${koishisaTotal}回)`,
    '重い直後=0 かつ 出現>=1', ok2);

  // 条件 3
  const quakePct = seasonProgs ? (quakeProgs / seasonProgs * 100) : 0;
  const sarinPct = seasonProgs ? (sarinProgs / seasonProgs * 100) : 0;
  const ok3 = seasonProgs === 200 && quakeProgs === seasonProgs && sarinPct >= 20;
  addRow(3, '重いニュースが残っている（春夏秋冬200本）',
    `震災=${quakeProgs}/${seasonProgs} (${quakePct.toFixed(1)}%) / サリン=${sarinProgs}/${seasonProgs} (${sarinPct.toFixed(1)}%)`,
    '震災=100% かつ サリン>=20%', ok3);

  // 条件 4
  const openSadMarkOk = Array.isArray(d1995.openSad) && JSON.stringify(d1995.openSad) === '[0,6]';
  const ok4 = rcProgs === 400 && open0Bright === 0 && open6Bright === 0 && open0Total > 0 && open6Total > 0 && openSadMarkOk;
  addRow(4, '悲しみの口上のあとの1曲目（ランキング・カルチャー400本）',
    `open[0]:明=${open0Bright}/${open0Total} / open[6]:明=${open6Bright}/${open6Total} / openSad=${JSON.stringify(d1995.openSad)}`,
    '明るい曲=0 かつ 両方1回以上 かつ 印[0,6]', ok4);

  // ---- 条件 5：保存ずみの枠（冬=恋しさと、春=マンピー）で春夏秋冬100本 ----
  const env5 = makeEnv(repo);
  env5.api.st.len = '30';
  env5.api.st.age = '';
  env5.ctx.__H = 19;
  env5.api.setData(JSON.parse(JSON.stringify(d1995)));

  const savedSet = {
    season: [
      '恋しさと せつなさと 心強さと',
      'マンピーのG★SPOT',
      'LOVE LOVE LOVE',
      'GOING GOING HOME',
      '白いカイト',
      'I BELIEVE',
      'ガッツだぜ!!',
      'SWEET PAIN',
    ],
    ranking: [
      'WOW WAR TONIGHT 〜時には起こせよムーヴメント〜',
      'HELLO',
      'Tomorrow never knows',
      'シーソーゲーム 〜勇敢な恋の歌〜',
      'Hello, Again 〜昔からある場所〜',
      '奇跡の地球',
      'TOMORROW',
      'ロビンソン',
      '【es】〜Theme of es〜',
    ],
    culture: [
      'LOVE PHANTOM',
      'CRAZY GONNA CRAZY',
      'ねがい',
      'LOVE ME, I LOVE YOU',
      'KNOCKIN\' ON YOUR DOOR',
      'ら・ら・ら',
      'サンキュ.',
    ],
  };

  let s5HeavyTotal = 0;
  let s5HeavyBright = 0;
  let s5KoishisaPlayed = 0;
  let s5ManpeeAfterHeavy = 0;
  let s5DupSong = 0;
  let s5DupArt = 0;
  let s5ThemeBad = 0;

  for (let i = 0; i < 100; i++) {
    env5.store.set('twrplan', JSON.stringify({
      '1995': { set: savedSet, used: [], prev: [], plays: {}, setGames: [], setFilms: [] }
    }));
    const pat = env5.ctx.window.TWR_SONGPLAN.planNext(1995);
    if (pat !== 'season') throw new Error('expected season');
    const prog = env5.api.build();
    const reg = prog.filter(p => p.type === 'music' && !p.song.gm && !p.song.cm);
    const seenT = new Set(), seenA = new Set();
    for (const p of reg) {
      if (p.song[0] === '恋しさと せつなさと 心強さと') s5KoishisaPlayed++;
      if (seenT.has(p.song[0])) s5DupSong++;
      seenT.add(p.song[0]);
      if (seenA.has(p.song[1])) s5DupArt++;
      seenA.add(p.song[1]);
      if (p.song[5] && (!SEA_TH[p.sea] || !SEA_TH[p.sea].includes(p.song[5]))) s5ThemeBad++;
    }
    for (let j = 0; j < prog.length; j++) {
      if (prog[j].type === 'talk' && isHeavyTalk(prog[j].text)) {
        s5HeavyTotal++;
        const nm = nextMusicAfter(prog, j);
        if (!nm || nm.song[3] !== 'c') s5HeavyBright++;
        if (nm && nm.song[0] === 'マンピーのG★SPOT') s5ManpeeAfterHeavy++;
      }
    }
  }

  // 安全網の追加検証：春の非重ニュースをすべて除いた状態で、春の枠がマンピーでも落ち着いた曲に差し替わる
  let s5SpringFallbackBright = 0;
  {
    const dOnlySarin = JSON.parse(JSON.stringify(d1995));
    dOnlySarin.news = dOnlySarin.news.filter(x => !(x.mo >= 3 && x.mo <= 5 && x.m !== 's'));
    env5.api.setData(dOnlySarin);
    for (let i = 0; i < 20; i++) {
      env5.store.set('twrplan', JSON.stringify({
        '1995': { set: savedSet, used: [], prev: [], plays: {}, setGames: [], setFilms: [] }
      }));
      const prog = env5.api.build();
      for (let j = 0; j < prog.length; j++) {
        if (prog[j].type === 'talk' && isHeavyTalk(prog[j].text)) {
          const nm = nextMusicAfter(prog, j);
          if (!nm || nm.song[3] !== 'c') s5SpringFallbackBright++;
        }
      }
    }
  }

  const ok5 = s5HeavyTotal >= 100 && s5HeavyBright === 0 && s5KoishisaPlayed === 0 && s5ManpeeAfterHeavy === 0 && s5DupSong === 0 && s5DupArt === 0 && s5ThemeBad === 0 && s5SpringFallbackBright === 0;
  addRow(5, '保存ずみの枠（冬=恋しさと・春=マンピー）で春夏秋冬100本',
    `重い直後明=${s5HeavyBright}/${s5HeavyTotal} / 恋しさと再生=${s5KoishisaPlayed} / 曲重複=${s5DupSong} / 歌手重複=${s5DupArt} / 季節違反=${s5ThemeBad} / 春単体退避明=${s5SpringFallbackBright}`,
    'すべて 0', ok5);

  // ---- 条件 6：枠の決まり（planSet 300組＋他年/age.news汎用性） ----
  const env6 = makeEnv(repo);
  env6.api.setData(d1995);
  const SP6 = env6.ctx.window.TWR_SONGPLAN;
  let p6LenBad = 0, p6DupSet = 0, p6DupArt = 0, p6ThemeBad = 0, p6HeavyBright = 0;
  let prev6 = [];
  const plays6 = {};
  for (let i = 0; i < 300; i++) {
    const r = SP6.planSet(songs95, env6.api.SP_SLOTS, { prev: prev6, plays: plays6 });
    if (r.season.length !== 8 || r.ranking.length !== 9 || r.culture.length !== 7) p6LenBad++;
    const all = new Set();
    for (const p of ['culture', 'ranking', 'season']) {
      const arts = new Set();
      r[p].forEach((t, j) => {
        if (all.has(t)) p6DupSet++;
        all.add(t);
        plays6[t] = (plays6[t] || 0) + 1;
        const s = byTitle95[t];
        if (arts.has(s[1])) p6DupArt++;
        arts.add(s[1]);
        const sl = env6.api.SP_SLOTS[p][j];
        if (s[5] && (!sl.sea || !SEA_TH[sl.sea] || !SEA_TH[sl.sea].includes(s[5]))) p6ThemeBad++;
        if (p === 'season' && (sl.sea === '冬' || sl.sea === '春') && s[3] !== 'c') p6HeavyBright++;
      });
    }
    prev6 = [...all];
  }

  // 汎用性チェック：仮データ（age.news に夏の重いニュースがある・冬/春は重いニュースなし）
  const fakeData = JSON.parse(JSON.stringify(d1995));
  fakeData.news = fakeData.news.map(x => ({ ...x, m: 'b' }));
  fakeData.age = { ...(fakeData.age || {}), news: [{ t: '仮の夏の重いニュース', m: 's', mo: 7, a: 'k' }] };
  env6.api.setData(fakeData);
  let ageHeavyBad = 0;
  for (let i = 0; i < 30; i++) {
    const r = SP6.planSet(songs95, env6.api.SP_SLOTS, { prev: [], plays: {} });
    r.season.forEach((t, j) => {
      if (env6.api.SP_SLOTS.season[j].sea === '夏' && byTitle95[t][3] !== 'c') ageHeavyBad++;
    });
  }

  const ok6 = p6LenBad === 0 && p6DupSet === 0 && p6DupArt === 0 && p6ThemeBad === 0 && p6HeavyBright === 0 && ageHeavyBad === 0;
  addRow(6, '枠の決まり（planSet 300組: 8・9・7＝24曲・歌手・季節・冬春c・age.news汎用）',
    `枠数違反=${p6LenBad} / 組重複=${p6DupSet} / 歌手重複=${p6DupArt} / 季節違反=${p6ThemeBad} / 冬春明=${p6HeavyBright} / age.news夏明=${ageHeavyBad}`,
    'すべて 0', ok6);

  console.log('=== TIME WAVE RADIO v1.84 重い話題のあとの曲テスト結果 ===');
  console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
  console.log('|---|---|---|---|---|');
  let fail = 0;
  for (const r of rows) {
    if (!r.ok) fail++;
    console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ok ? '合格' : '不合格'} |`);
  }
  console.log('\nマンピーのG★SPOT 出現内訳（600本）:', JSON.stringify(manpeeByPatSea));
  console.log(`\n総合判定：${fail === 0 ? '合格' : '不合格'}（${rows.length - fail}/${rows.length} 合格）`);
  if (fail > 0) process.exit(1);
} finally {
  Math.random = origRandom;
}
