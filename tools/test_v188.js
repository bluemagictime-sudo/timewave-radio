/* v1.88 1995年の台本の流れの直し（A〜F）テスト（合格条件 1〜8 を 5,200本で検証）
   使い方：リポジトリの一番上で  node tools/test_v188.js */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const htmlBase = cp.execSync('git show main:index.html', { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 26 });
const d1995Now = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1995.json'), 'utf8'));
const d1995Base = JSON.parse(cp.execSync('git show main:years/1995.json', { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 26 }));
const v1995 = JSON.parse(fs.readFileSync(path.join(repo, 'voice', '1995.json'), 'utf8'));
const vcom = JSON.parse(fs.readFileSync(path.join(repo, 'voice', 'common.json'), 'utf8'));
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

const curYear = new Date().getFullYear();
const AGES_1995 = [null, 3, 6, 9, 12, 14, 17, 20, 25, 30, 40, 50, 60];
const HOURS = [7, 12, 19, 1];
const SEA_TH = { '冬': ['冬'], '春': ['春'], '夏': ['夏'], '秋': ['秋'], '暮': ['冬', 'クリスマス'] };

// D: 番組の定型的な決まり文句（10文字以上でも1番組内で複数コーナーに出てよいもの）
const FIXED_ALLOWED_D = new Set([
  'ここで音楽の話題をひとつ。',
  '聴いてください。'
]);

// F: 毎回必ず出る番組の枠文（名乗り・提供・お礼・挨拶）を除いて話題の重なりを計測
const FRAME_RE_F = /タイムウェーブ・レディオ|あいざわ まこと|『ソラ』の提供|最後まで、お付き合いいただいて|また次の時代で|お会いしましょう|いってらっしゃい|午後も、肩の力を|今夜もゆっくり|遅くまで、ありがとう/;

// B: AFTER_AGE / LIVE.aage の全候補文
const AAGE_SENTENCES = [
  'まだ小さかったあなたには、記憶にないかもしれません。大人たちは、真剣な顔でテレビを見つめていました。',
  '家族みんなで、テレビの前で盛り上がったかもしれませんね。',
  '大人たちが話していたのを、なんとなく覚えている方もいるでしょうか。',
  '大人たちが真剣な顔でテレビを見ていたのを、覚えている方もいるかもしれません。',
  '子どもながらに、何か大変なことが起きたと感じた方もいたでしょう。',
  '次の日、教室でもこの話でもちきりでした。',
  'テレビの前で、家族みんなで盛り上がった方もいたはずです。',
  '子どもにはよくわからなくても、大人たちが話していたのを覚えている方もいるでしょう。',
  '次の日、学校でも友だちとこの話をしました。',
  '休み時間の話題は、しばらくこれ一色でした。',
  '小さなあなたには、まだよくわからないかもしれません。大人たちは、真剣な顔でテレビを見つめています。',
  '家族みんなで、テレビの前で盛り上がっているかもしれませんね。',
  '大人たちが、何やら話し込んでいます。',
  '大人たちが、真剣な顔でテレビを見ています。',
  '子どもながらに、何か大変なことが起きていると感じているかもしれません。',
  '明日の教室は、きっとこの話でもちきりですね。',
  'テレビの前で、家族みんなで盛り上がっている方もいるでしょう。',
  '子どもにはよくわからなくても、大人たちの話が、ちょっと気になりますね。',
  '明日の学校でも、きっとこの話題で持ちきりです。',
  '休み時間の話題は、しばらくこれ一色になりそうです。'
];

function tmplToRe(tpl) {
  return new RegExp(tpl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{mo\\\}/g, '\\d+'));
}

function runSuite(htmlSrc, d1995Raw, seed, detailed) {
  const env = makeEnv(repo, { html: htmlSrc });
  const d = JSON.parse(JSON.stringify(d1995Raw));
  d.voice = v1995;
  d.vset = env.api.makeVset(v1995, vcom);
  env.api.setData(d);

  const PT = env.api.PT;
  const RECAP0 = env.api.RECAP[0];
  const heavyTexts = new Set([...d.news, ...(d.age ? d.age.news : [])].filter(x => x.m === 's').map(x => x.t));
  const song49 = new Set(d.songs.filter(s => d.meta && d.meta[s[0]]).map(s => s[0]));
  const play49 = new Map([...song49].map(t => [t, 0]));

  const nightGameRes = PT.bridge.night_game.map(tmplToRe);
  const nightFilmRes = PT.bridge.night_film.map(tmplToRe);
  const monthBadRes = [0, 1, 3].flatMap(i => [tmplToRe(PT.bridge.month_game[i]), tmplToRe(PT.bridge.month_film[i])]);
  const balladRes = PT.best.intro.ballad.map(tmplToRe);
  const closeSeasonList = PT.close.season;

  const st = {
    shows: 0,
    pairs: 0,
    ovNonFrame: 0,
    ovAll: 0,
    // A
    aDayNightBr: 0, aDayMonthBad: 0, aDayBallad: 0, aDayPhsNight: 0,
    aNightNightBr: 0, aNightMonthBad: 0, aNightBallad: 0,
    // B
    bAageDup: 0, bDbTv: 0,
    // C
    cBoth: 0, cAfterNext: 0,
    // D
    dDup10Shows: 0, dDup10Map: new Map(), dWakDup: 0, dHanksDup: 0,
    // E
    eMismatch: 0, eSameMonthHit: 0,
    // Voice
    voTotal: 0, voMiss: 0, voMissSamples: new Set(),
    // Invariants
    invDupSong: 0, invDupArt: 0, invSeaBad: 0, invHeavyBright: 0, invBraces: 0,
    play49
  };

  const origRand = Math.random;
  Math.random = mulberry32(seed);
  try {
    for (const ag95 of AGES_1995) {
      for (const hr of HOURS) {
        env.store.clear();
        env.api.st.age = ag95 == null ? '' : String(curYear - 1995 + ag95);
        env.ctx.__H = hr;
        const isDay = hr === 7 || hr === 12;

        let prevLongNonFrame = null;
        let prevLongAll = null;

        for (let i = 0; i < 100; i++) {
          const prog = env.api.build();
          st.shows++;
          const longNF = new Set();
          const longAll = new Set();

          const talks = [];
          const regSongs = new Set();
          const regArts = new Set();
          const seen10 = new Map();
          const seenAage = new Map();
          let wakCnt = 0, hanksCnt = 0;

          for (let pi = 0; pi < prog.length; pi++) {
            const p = prog[pi];
            if (p.type === 'music' && !p.song.gm && !p.song.cm) {
              const title = p.song[0], art = p.song[1], th = p.song[5];
              if (regSongs.has(title)) st.invDupSong++;
              if (regArts.has(art)) st.invDupArt++;
              regSongs.add(title);
              regArts.add(art);
              if (play49.has(title)) play49.set(title, play49.get(title) + 1);
              if (th) {
                const isSeaShow = !p.lbl;
                if (!isSeaShow || !SEA_TH[p.sea] || !SEA_TH[p.sea].includes(th)) st.invSeaBad++;
              }
            }
            if (p.type !== 'talk') continue;
            talks.push(p);

            // 重いニュース直後の明るい曲チェック
            const hasHeavy = [...heavyTexts].some(ht => p.text.includes(ht));
            if (hasHeavy) {
              const nxM = prog[pi + 1];
              if (nxM && nxM.type === 'music' && nxM.song[3] !== 'c') st.invHeavyBright++;
            }

            if (/[{}]/.test(p.text)) st.invBraces++;

            // F 用ロング文集計（25文字以上）
            const segs = p.text.split('¶');
            for (const seg of segs) {
              const ss = seg.split(/(?<=[。！？])/).map(x => x.trim()).filter(Boolean);
              for (const s of ss) {
                if (s.length >= 25) {
                  longAll.add(s);
                  if (!FRAME_RE_F.test(s)) longNF.add(s);
                }
                if (detailed) {
                  if (s.length >= 10 && !FIXED_ALLOWED_D.has(s)) {
                    seen10.set(s, (seen10.get(s) || 0) + 1);
                  }
                  if (/^わかります、それ[。！]$/.test(s)) wakCnt++;
                  if (s.includes('トム・ハンクスさんは')) hanksCnt++;
                }
              }
            }

            if (!detailed) continue;

            // A: 朝・昼 vs 夜・深夜
            const hitNBr = nightGameRes.some(r => r.test(p.text)) || nightFilmRes.some(r => r.test(p.text));
            const hitMBad = monthBadRes.some(r => r.test(p.text));
            const hitBal = balladRes.some(r => r.test(p.text));
            const hitPhsN = p.text.includes('PHSでついつい長電話しちゃう夜のお供に、どうぞ。');
            if (isDay) {
              if (hitNBr) st.aDayNightBr++;
              if (hitMBad) st.aDayMonthBad++;
              if (hitBal) st.aDayBallad++;
              if (hitPhsN) st.aDayPhsNight++;
            } else {
              if (hitNBr) st.aNightNightBr++;
              if (hitMBad) st.aNightMonthBad++;
              if (hitBal) st.aNightBallad++;
            }

            // B: AFTER_AGE 重複・ドラゴンボール+テレビの前で
            for (const aa of AAGE_SENTENCES) {
              if (p.text.includes(aa)) seenAage.set(aa, (seenAage.get(aa) || 0) + 1);
            }
            if (p.text.includes('ドラゴンボールの連載') && p.text.includes('テレビの前で')) st.bDbTv++;

            // C: エンディング
            if (p.c === 'ENDING' && p.bed === 'theme') {
              const hasRec0 = p.text.includes(RECAP0);
              const hitCs = closeSeasonList.find(cs => p.text.includes(cs));
              if (hasRec0 && hitCs) st.cBoth++;
              if (hitCs) {
                const idxCs = p.text.indexOf(hitCs);
                const idxNx = p.text.indexOf('次は、時計の針を');
                if (idxNx >= 0 && idxCs > idxNx) st.cAfterNext++;
              }
            }

            // E: 同じ{mo}月 vs 前のニュースの月
            const mSame = p.text.match(/同じ(\d+)月/);
            if (mSame) {
              st.eSameMonthHit++;
              const prevT = talks[talks.length - 2];
              if (!prevT || prevT.mo !== Number(mSame[1])) st.eMismatch++;
            }

            // 声チェック（voFind）
            const chs = env.api.parts(p.text).ch;
            for (const c of chs) {
              st.voTotal++;
              if (!env.api.voFind(c, d)) {
                st.voMiss++;
                if (st.voMissSamples.size < 10) st.voMissSamples.add(c);
              }
            }
          }

          if (detailed) {
            if ([...seenAage.values()].some(v => v >= 2)) st.bAageDup++;
            let hasDup10 = false;
            for (const [s, cnt] of seen10) {
              if (cnt >= 2) {
                hasDup10 = true;
                st.dDup10Map.set(s, (st.dDup10Map.get(s) || 0) + 1);
              }
            }
            if (hasDup10) st.dDup10Shows++;
            if (wakCnt >= 2) st.dWakDup++;
            if (hanksCnt >= 2) st.dHanksDup++;
          }

          if (prevLongNonFrame) {
            st.pairs++;
            for (const s of longNF) if (prevLongNonFrame.has(s)) st.ovNonFrame++;
            for (const s of longAll) if (prevLongAll.has(s)) st.ovAll++;
          }
          prevLongNonFrame = longNF;
          prevLongAll = longAll;
        }
      }
    }
  } finally {
    Math.random = origRand;
  }
  return st;
}

const base = runSuite(htmlBase, d1995Base, 188001, false);
const now = runSuite(htmlNow, d1995Now, 188001, true);

const avgBaseNF = base.ovNonFrame / base.pairs;
const avgNowNF = now.ovNonFrame / now.pairs;
const avgBaseAll = base.ovAll / base.pairs;
const avgNowAll = now.ovAll / now.pairs;

// v1.89: ③（前年9月以前で30位より下：1995年は「恋しさと せつなさと 心強さと」）は選曲対象外
const eligible49 = [...now.play49.entries()].filter(([t]) => t !== '恋しさと せつなさと 心強さと');
const min49 = Math.min(...eligible49.map(([, v]) => v));
const max49 = Math.max(...eligible49.map(([, v]) => v));
const zero49 = eligible49.filter(([, v]) => v === 0).length;

const appvMatch = htmlNow.match(/id="appv">([^<]+)</);
const appVMatch = htmlNow.match(/const APP_V="([^"]+)";/);
const verOk = !!(appvMatch && appVMatch && appvMatch[1] === appVMatch[1] && appvMatch[1] === versionJson.v && parseFloat(versionJson.v) >= 1.88);

const rows = [];
const addRow = (no, label, actual, cond, ok) => rows.push({ no, label, actual, cond, ok });

addRow(1, 'A: 朝・昼の「夜」表現0回＆夜・深夜は今までどおり',
  `朝昼(night_br=${now.aDayNightBr}, month013=${now.aDayMonthBad}, ballad=${now.aDayBallad}, PHS夜=${now.aDayPhsNight}) / 夜深夜(night_br=${now.aNightNightBr}, month013=${now.aNightMonthBad}, ballad=${now.aNightBallad})`,
  '朝昼すべて0 かつ 夜深夜>0',
  now.aDayNightBr === 0 && now.aDayMonthBad === 0 && now.aDayBallad === 0 && now.aDayPhsNight === 0 &&
  now.aNightNightBr > 0 && now.aNightMonthBad > 0 && now.aNightBallad > 0);

addRow(2, 'B: 1番組に同じ AFTER_AGE 2回=0・DB連載後「テレビの前で」=0',
  `AFTER_AGE重複=${now.bAageDup} / DB+テレビの前で=${now.bDbTv}`,
  'どちらも 0',
  now.bAageDup === 0 && now.bDbTv === 0);

addRow(3, 'C: エンディング二重締め=0・PT.close.season が次回予告より後=0',
  `RECAP[0]+PT.close.season両方=${now.cBoth} / 次回予告より後=${now.cAfterNext}`,
  'どちらも 0',
  now.cBoth === 0 && now.cAfterNext === 0);

addRow(4, 'D: 1番組内10文字以上重複=0・「わかります、それ」重複=0・トム・ハンクス2回=0',
  `10字以上重複=${now.dDup10Shows} / わかりますそれ重複=${now.dWakDup} / トム・ハンクス2回=${now.dHanksDup}`,
  'すべて 0',
  now.dDup10Shows === 0 && now.dWakDup === 0 && now.dHanksDup === 0);

addRow(5, 'E: 「同じ{mo}月」の月と前のニュースの月の不一致=0',
  `不一致=${now.eMismatch} (「同じ{mo}月」出現=${now.eSameMonthHit}回)`,
  '不一致 0',
  now.eMismatch === 0);

// v1.88 が main にマージ済みの場合は、修正前ベースライン（2.14文）の半分以下（<= 1.07）を維持できているかで判定
const baseAlreadyFixed = htmlBase.includes('usedAA');
const fThreshold = baseAlreadyFixed ? 1.07 : avgBaseNF / 2;
addRow(6, 'F: 連続2本の25文字以上重なり平均が旧版の半分以下',
  `枠外平均: main=${avgBaseNF.toFixed(3)} → 新=${avgNowNF.toFixed(3)} (${(avgNowNF / (baseAlreadyFixed ? 2.14 : avgBaseNF) * 100).toFixed(1)}%) / 全文平均: main=${avgBaseAll.toFixed(3)} → 新=${avgNowAll.toFixed(3)}`,
  `修正前の半分以下 (<= ${fThreshold.toFixed(3)})`,
  avgNowNF <= fThreshold);

addRow(7, '声: 1995年 5,200本の全トークが voFind() で当たる',
  `声なし=${now.voMiss}/${now.voTotal}文${now.voMissSamples.size ? ' [' + [...now.voMissSamples].join(' / ') + ']' : ''}`,
  '声なし 0',
  now.voMiss === 0);

addRow(8, '変わらないこと（曲/歌手/季節/重い後明るい/対象48曲出番/{}/版>=1.88）',
  `曲重複=${now.invDupSong} / 歌手重複=${now.invDupArt} / 季節違=${now.invSeaBad} / 重い後明=${now.invHeavyBright} / 対象48曲未出=${zero49}(min=${min49},max=${max49}) / {}=${now.invBraces} / 版=${verOk}`,
  '違反すべて0・対象48曲すべて出番・版>=1.88',
  now.invDupSong === 0 && now.invDupArt === 0 && now.invSeaBad === 0 && now.invHeavyBright === 0 && zero49 === 0 && now.invBraces === 0 && verOk);

console.log('=== TIME WAVE RADIO v1.88 1995年台本の流れ修正テスト結果（5,200本） ===');
console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
console.log('|---|---|---|---|---|');
let fail = 0;
for (const r of rows) {
  if (!r.ok) fail++;
  console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ok ? '合格' : '不合格'} |`);
}
if (now.dDup10Map.size) {
  console.log('\nD 重複詳細:', [...now.dDup10Map.entries()]);
}
console.log(`\n総合判定：${fail === 0 ? '合格' : '不合格'}（${rows.length - fail}/${rows.length} 合格）`);
if (fail > 0) process.exit(1);
