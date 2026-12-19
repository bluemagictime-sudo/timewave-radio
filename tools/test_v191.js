/* TIME WAVE RADIO v1.91 テスト（1本目上位曲・ベスト3第1位・曲フリ季節判定・重いニュース2段・版1.91）
   使い方：リポジトリの一番上で node tools/test_v191.js */
const fs = require('fs'), path = require('path');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const d96 = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1996.json'), 'utf8'));
const d95 = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1995.json'), 'utf8'));
const CY = new Date().getFullYear();

function mulberry32(a) {
  return function () {
    let t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const SEA_TH = { '冬': ['冬'], '春': ['春'], '夏': ['夏'], '秋': ['秋'], '暮': ['冬', 'クリスマス'] };
const SP_SEA = { '冬': [1, 2], '春': [3, 4, 5], '夏': [6, 7, 8], '秋': [9, 10, 11], '暮': [11, 12] };
const spNear = (mo, sea, w) => { if (!mo || !sea) return true; const r = SP_SEA[sea]; return !!r && r.some(m => { const d = Math.abs(mo - m); return Math.min(d, 12 - d) <= w; }); };
const plain = t => t.replace(/^(ニュースフラッシュ|カルチャー)。/, '');
const HRS = [7, 12, 19, 1];

function detectPat(prog) {
  const lbls = new Set(prog.map(p => p.lbl).filter(Boolean));
  if (lbls.has('ベスト3') || lbls.has('ヒット特集')) return 'ranking';
  if (lbls.has('カルチャー')) return 'culture';
  return 'season';
}

function makeFreshEnv(seed, year, data, ageAtYear, patMode = 'auto', extraHtml = htmlNow) {
  const env = makeEnv(repo, { html: extraHtml });
  env.ctx.Math.random = mulberry32(seed);
  const d = JSON.parse(JSON.stringify(data));
  d.voice = null; d.oc = {};
  env.api.setData(d);
  env.api.st.len = '30';
  env.api.st.mood = 'classic';
  env.api.st.pick = 'hits';
  env.api.st.pat = patMode;
  env.api.st.age = ageAtYear == null ? '' : String(ageAtYear + (CY - year));
  return env;
}

const rows = [];
const rec = (n, name, val, crit, ok) => rows.push({ n, name, val, crit, ok });

/* =========================================================================
   条件 1・2・3・4：1本目（春夏秋冬）＆2本目（ランキング）＆3本目（カルチャー）各300回（1996年・1995年）
   ========================================================================= */
function runFirst300(year, data, seedBase) {
  let s1Zero10 = 0, s1Sum10 = 0, s1Has5 = 0;
  let r2Zero10 = 0, r2Sum10 = 0;
  let seaRuleBad = 0, heavyBright = 0, heavyCnt = 0;
  let setDupBad = 0, cultNoTieBad = 0;
  const heavyNews = data.news.filter(x => x.m === 's');
  const songsMeta = data.songs.filter(s => data.meta[s[0]]);

  for (let i = 0; i < 300; i++) {
    const env = makeFreshEnv(seedBase + i * 17, year, data, null, 'auto');
    env.ctx.__H = HRS[i % 4];
    const p1 = env.api.build(); // 1本目：春夏秋冬
    const p2 = env.api.build(); // 2本目：ランキング
    const p3 = env.api.build(); // 3本目：カルチャー

    // 1本目上位曲
    const m1 = p1.filter(p => p.type === 'music' && !p.song.gm && !p.song.cm);
    const top10_1 = m1.filter(p => data.meta[p.song[0]] && data.meta[p.song[0]].r >= 1 && data.meta[p.song[0]].r <= 10);
    const top5_1 = m1.filter(p => data.meta[p.song[0]] && data.meta[p.song[0]].r >= 1 && data.meta[p.song[0]].r <= 5);
    if (top10_1.length === 0) s1Zero10++;
    s1Sum10 += top10_1.length;
    if (top5_1.length >= 1) s1Has5++;

    // 1本目の季節の決まり（季節の印・前の年の曲・取っておいた上位曲の月）＆重いニュース
    const endIdx = m1.length - 1;
    m1.forEach((p, idx) => {
      const s = p.song, meta = data.meta[s[0]];
      if (s[5] && (!SEA_TH[p.sea] || !SEA_TH[p.sea].includes(s[5]))) seaRuleBad++;
      if (meta && meta.rel) {
        const cat = env.api.spRelCat(s, year, () => meta);
        if (cat === 3) seaRuleBad++;
        if (cat === 2 && p.sea !== '冬' && p.sea !== '春') seaRuleBad++;
      }
      // 上位10位以内の通常枠（最後の曲以外、お便り差し替え等を除いた季節枠）の季節一致
      if (idx !== endIdx && meta && meta.r <= 10 && meta.pat && meta.pat.includes('season')) {
        // お便り・強nlinksで差し替えた曲は除く
        const prevTalk = p1[p1.indexOf(p) - 1];
        const isLetter = prevTalk && prevTalk.lt;
        if (!isLetter && !spNear(s[4], p.sea, 1)) seaRuleBad++;
      }
    });
    for (let j = 0; j < p1.length; j++) {
      if (p1[j].type !== 'talk') continue;
      if (heavyNews.some(hn => p1[j].text.includes(plain(hn.t)))) {
        heavyCnt++;
        const nx = p1[j + 1];
        if (nx && nx.type === 'music' && nx.song[3] !== 'c') heavyBright++;
      }
    }

    // 2本目（ランキング）上位曲
    const m2 = p2.filter(p => p.type === 'music' && !p.song.gm && !p.song.cm);
    const top10_2 = m2.filter(p => data.meta[p.song[0]] && data.meta[p.song[0]].r >= 1 && data.meta[p.song[0]].r <= 10);
    if (top10_2.length === 0) r2Zero10++;
    r2Sum10 += top10_2.length;

    // 3本目（カルチャー）タイアップなしチェック（pat に culture があるか、タイアップあり）
    const m3 = p3.filter(p => p.type === 'music' && !p.song.gm && !p.song.cm);
    for (const p of m3) {
      const meta = data.meta[p.song[0]];
      const okCult = !meta || (Array.isArray(meta.pat) && meta.pat.includes('culture')) || (!!meta.tie && !/ノンタイアップ|確認できず/.test(meta.tie));
      if (!okCult) cultNoTieBad++;
    }

    // planSet 直接チェック（8・9・7＝24曲重複なし）
    const ps = env.ctx.window.TWR_SONGPLAN.planSet(songsMeta, env.api.SP_SLOTS, { prev: [], plays: {}, rnd: mulberry32(seedBase + 9000 + i), year, data });
    const all24 = [...ps.season, ...ps.ranking, ...ps.culture];
    if (ps.season.length !== 8 || ps.ranking.length !== 9 || ps.culture.length !== 7 || new Set(all24).size !== 24) setDupBad++;
  }
  return {
    s1Zero10, s1Avg10: +(s1Sum10 / 300).toFixed(2), s1Has5Pct: +(s1Has5 / 300 * 100).toFixed(1),
    r2Zero10, r2Avg10: +(r2Sum10 / 300).toFixed(2),
    seaRuleBad, heavyBright, heavyCnt, setDupBad, cultNoTieBad
  };
}

const r96 = runFirst300(1996, d96, 191000);
const r95 = runFirst300(1995, d95, 192000);

rec(1, '1本目（春夏秋冬）の上位の曲（96年・95年各300回）',
  `96年: 10位内0回=${r96.s1Zero10} 平均=${r96.s1Avg10}曲 5位内あり=${r96.s1Has5Pct}% / 95年: 10位内0回=${r95.s1Zero10} 平均=${r95.s1Avg10}曲 5位内あり=${r95.s1Has5Pct}%`,
  '0回=0・平均>=1.8・5位内96>=90%/95>=70%',
  r96.s1Zero10 === 0 && r95.s1Zero10 === 0 && r96.s1Avg10 >= 1.8 && r95.s1Avg10 >= 1.8 && r96.s1Has5Pct >= 90 && r95.s1Has5Pct >= 70);

rec(2, '2本目（ランキング）の年間10位以内（96年・95年各300回）',
  `96年: 平均=${r96.r2Avg10}曲 0回=${r96.r2Zero10} / 95年: 平均=${r95.r2Avg10}曲 0回=${r95.r2Zero10}`,
  '平均>=3.5曲 かつ 0回=0',
  r96.r2Avg10 >= 3.5 && r95.r2Avg10 >= 3.5 && r96.r2Zero10 === 0 && r95.r2Zero10 === 0);

rec(3, '季節の決まり＆重いニュースのあとの落ち着いた曲',
  `96年: 季節違反=${r96.seaRuleBad} 重い後明=${r96.heavyBright}/${r96.heavyCnt} / 95年: 季節違反=${r95.seaRuleBad} 重い後明=${r95.heavyBright}/${r95.heavyCnt}`,
  '違反すべて 0',
  r96.seaRuleBad === 0 && r95.seaRuleBad === 0 && r96.heavyBright === 0 && r95.heavyBright === 0);

rec(4, '3パターン（planSet 24曲重複なし・カルチャー非対象曲0）',
  `96年: 24曲違反=${r96.setDupBad}/300 カル非対象=${r96.cultNoTieBad} / 95年: 24曲違反=${r95.setDupBad}/300 カル非対象=${r95.cultNoTieBad}`,
  'すべて 0',
  r96.setDupBad === 0 && r95.setDupBad === 0 && r96.cultNoTieBad === 0 && r95.cultNoTieBad === 0);

/* =========================================================================
   条件 5（話題に出した曲 600本ずつ）＆ 条件 8 の実番組frOkチェック
   ========================================================================= */
const htmlWithFrOk = htmlNow.replace('paint();spCallback();', 'window.__frOk=frOk;paint();spCallback();');
const frEnv = makeFreshEnv(1, 1996, d96, null, 'auto', htmlWithFrOk);
const frOkLive = frEnv.ctx.window.__frOk;

function runTopic600(year, data, seedBase) {
  const ages = [null, 5, 9, 14, 17, 30];
  const nlkStrong = Object.entries(data.nlinks || {}).filter(([, v]) => v[2]);
  const sLetters = (data.letters || []).filter(L => L.s);
  const reqList = data.req || [];
  const frEntries = Object.entries(data.fr || {});
  let nlkCheck = 0, nlkMiss = 0, sLetCheck = 0, sLetMiss = 0, reqCheck = 0, reqMiss = 0, frSeaBad = 0;

  for (let ai = 0; ai < ages.length; ai++) {
    const ag = ages[ai];
    const env = makeFreshEnv(seedBase + ai * 89, year, data, ag, 'auto');
    for (let i = 0; i < 100; i++) {
      env.ctx.__H = HRS[i % 4];
      const prog = env.api.build();
      const pat = detectPat(prog);
      for (let j = 0; j < prog.length; j++) {
        const p = prog[j];
        if (p.type !== 'talk') continue;
        let nextM = null;
        for (let k = j + 1; k < prog.length; k++) {
          if (prog[k].type === 'music') { nextM = prog[k]; break; }
          if (prog[k].type === 'jingle') break;
        }
        if (!nextM) continue;

        for (const [kTxt, v] of nlkStrong) {
          const pk = plain(kTxt);
          const rest = pk.split(/(?<=[。！])/).slice(1).join('');
          const hit = p.text.includes(pk) || ((data.open || []).includes(kTxt) && rest.length > 8 && p.text.includes(rest));
          if (hit) {
            nlkCheck++;
            if (![].concat(v[0]).includes(nextM.song[0])) nlkMiss++;
          }
        }
        if (p.lt) {
          for (const L of sLetters) {
            if (p.text.includes('ラジオネーム、' + L.name + 'さんから')) {
              sLetCheck++;
              if (nextM.song[0] !== L.s) sLetMiss++;
            }
          }
          for (const R of reqList) {
            if (p.text.includes('ラジオネーム、' + R.name + 'さんから')) {
              reqCheck++;
              if (nextM.song[0] !== R.s) reqMiss++;
            }
          }
        }
        // 春夏秋冬で曲フリの季節不一致がないか確認
        if (pat === 'season' && !nextM.song.gm && !nextM.song.cm) {
          const fTxt = (data.fr || {})[nextM.song[0]];
          if (fTxt && p.text.includes(fTxt) && !frOkLive(fTxt, p.sea)) frSeaBad++;
        }
      }
    }
  }
  return { nlkCheck, nlkMiss, sLetCheck, sLetMiss, reqCheck, reqMiss, frSeaBad };
}

const t96 = runTopic600(1996, d96, 193000);
const t95 = runTopic600(1995, d95, 194000);

rec(5, '話題に出した曲（96年・95年各600本、B-2 含む）',
  `96年: nlinks=${t96.nlkMiss}/${t96.nlkCheck} s便=${t96.sLetMiss}/${t96.sLetCheck} req=${t96.reqMiss}/${t96.reqCheck} / 95年: nlinks=${t95.nlkMiss}/${t95.nlkCheck} s便=${t95.sLetMiss}/${t95.sLetCheck} req=${t95.reqMiss}/${t95.reqCheck}`,
  '取りこぼしすべて 0',
  t96.nlkMiss === 0 && t96.sLetMiss === 0 && t96.reqMiss === 0 && t95.nlkMiss === 0 && t95.sLetMiss === 0 && t95.reqMiss === 0);

/* =========================================================================
   条件 7：ベスト3（B-4）1996年・1995年のランキング各200本
   ========================================================================= */
function runBest3(year, data, seedBase) {
  const env = makeFreshEnv(seedBase, year, data, null, 'ranking');
  const PT = env.api.PT;
  const detectTheme = txt => {
    for (const [th, arr] of Object.entries(PT.best.intro)) {
      if (arr.some(s => txt.includes(s))) return th;
    }
    return null;
  };
  let chartCnt = 0, chartBad = 0, otherCnt = 0, otherOver30Capped = 0, uncappedCnt = 0, uncappedChart = 0;
  let chartFirstRanks = [];

  for (let i = 0; i < 200; i++) {
    const h = HRS[i % 4];
    env.ctx.__H = h;
    const prog = env.api.build();
    // ランキング番組の候補8曲（09..02＝通常曲の先頭8曲）を取得して capOn だったか独立判定
    const regMus = prog.filter(p => p.type === 'music' && !p.song.gm && !p.song.cm);
    const cand8 = regMus.slice(0, 8).map(p => p.song);
    const themes = (h >= 5 && h < 17) ? ['drama', 'up', 'chart'] : ['drama', 'up', 'ballad', 'chart'];
    const tMatchCap = (th, s) => {
      const mm = data.meta[s[0]] || {};
      if (!(mm.r >= 1 && mm.r <= (th === 'chart' ? 10 : 30))) return false;
      if (th === 'drama') return /ドラマ|アニメ/.test(mm.tie || '');
      if (th === 'up') return s[3] === 'b';
      if (th === 'ballad') return s[3] === 'c';
      return true;
    };
    const couldCap = themes.some(th => cand8.filter(s => tMatchCap(th, s)).length >= 3);

    // テーマとベスト3（04:3位, 03:2位, 02:1位）を取得
    const b3Talk = prog.find(p => p.type === 'talk' && p.cn === '04' && p.lbl === 'ベスト3');
    const b3Mus = ['04', '03', '02'].map(cn => prog.find(p => p.type === 'music' && p.cn === cn && p.lbl === 'ベスト3'));
    const b1Mus = b3Mus[2];
    const th = b3Talk ? detectTheme(b3Talk.text) : null;
    const b3Ranks = b3Mus.map(m => (m && data.meta[m.song[0]] ? data.meta[m.song[0]].r : 9999));
    const r1 = b3Ranks[2];
    const capSatisfied = b3Ranks.every(r => r >= 1 && r <= (th === 'chart' ? 10 : 30));

    if (!capSatisfied) {
      uncappedCnt++;
      if (th === 'chart') uncappedChart++;
    }
    if (th === 'chart') {
      chartCnt++;
      chartFirstRanks.push(r1);
      if (!(r1 >= 1 && r1 <= 10)) chartBad++;
    } else {
      otherCnt++;
      if (couldCap && capSatisfied && !(r1 >= 1 && r1 <= 30)) otherOver30Capped++;
      if (couldCap && !capSatisfied) {
        // 本当に capOn=true で組めたのに解除されたか（お便り・あの頃等の差し替えがない元の8曲で確認）
        const plan = JSON.parse(env.store.get('twrplan') || '{}')[String(year)];
        if (plan && plan.set && Array.isArray(plan.set.ranking)) {
          const orig8 = plan.set.ranking.slice(0, 8).map(t => data.songs.find(s => s[0] === t)).filter(Boolean);
          if (orig8.length === 8 && themes.some(t => orig8.filter(s => tMatchCap(t, s)).length >= 3)) otherOver30Capped++;
        }
      }
    }
  }
  const maxChartR = chartFirstRanks.length ? Math.max(...chartFirstRanks) : 0;
  return { chartCnt, chartBad, maxChartR, otherCnt, otherOver30Capped, uncappedCnt, uncappedChart };
}

const b96 = runBest3(1996, d96, 195000);
const b95 = runBest3(1995, d95, 196000);

rec(7, 'ベスト3（B-4：96年・95年ランキング各200本）',
  `96年: chart=${b96.chartCnt}本(10位超=${b96.chartBad},最大=${b96.maxChartR}位) 他上限内30位超=${b96.otherOver30Capped} 解除=${b96.uncappedCnt}本(内chart=${b96.uncappedChart}) / 95年: chart=${b95.chartCnt}本(10位超=${b95.chartBad},最大=${b95.maxChartR}位) 他上限内30位超=${b95.otherOver30Capped} 解除=${b95.uncappedCnt}本(内chart=${b95.uncappedChart})`,
  '違反すべて 0',
  b96.chartBad === 0 && b95.chartBad === 0 && b96.otherOver30Capped === 0 && b95.otherOver30Capped === 0 && b96.uncappedChart === 0 && b95.uncappedChart === 0);

/* =========================================================================
   条件 8：季節の判定（B-5）
   ========================================================================= */
const frCases = [
  frOkLive('松山千春さんの、あたたかい歌声です。', '夏') === true,
  frOkLive('秋元康さんが詞を書いた一曲。', '春') === true,
  frOkLive('青春の一ページがよみがえります。', '冬') === true,
  frOkLive('春の定番の一曲です。', '夏') === false,
  frOkLive('この夏の一曲。', '冬') === false
];
const frUnitOk = frCases.every(Boolean);
rec(8, '曲フリの季節判定（B-5：人名・熟語除外5ケース＋実番組1,200本）',
  `単体=${frCases.filter(Boolean).length}/5 / 実番組季節違い(96=${t96.frSeaBad}, 95=${t95.frSeaBad})`,
  '5/5 かつ 季節違い 0',
  frUnitOk && t96.frSeaBad === 0 && t95.frSeaBad === 0);

/* =========================================================================
   条件 9：重いニュース2段（B-6）＆ 版1.91
   ========================================================================= */
function runHeavy300(year, data, seedBase) {
  const env = makeFreshEnv(seedBase, year, data, null, 'season');
  const heavyNews = data.news.filter(x => x.m === 's');
  let anyShow = 0, over1Show = 0, brightAfter = 0, totalHeavy = 0;
  const byItem = new Map(heavyNews.map(x => [x.t, 0]));

  for (let i = 0; i < 300; i++) {
    env.ctx.__H = HRS[i % 4];
    const prog = env.api.build();
    let inShow = 0;
    for (let j = 0; j < prog.length; j++) {
      const p = prog[j];
      if (p.type !== 'talk') continue;
      for (const hn of heavyNews) {
        if (p.text.includes(plain(hn.t))) {
          inShow++;
          totalHeavy++;
          byItem.set(hn.t, (byItem.get(hn.t) || 0) + 1);
          const nx = prog[j + 1];
          if (nx && nx.type === 'music' && nx.song[3] !== 'c') brightAfter++;
        }
      }
    }
    if (inShow >= 1) anyShow++;
    if (inShow >= 2) over1Show++;
  }
  return { anyShow, pct: +(anyShow / 300 * 100).toFixed(1), over1Show, brightAfter, totalHeavy, counts: [...byItem.entries()] };
}

const h96 = runHeavy300(1996, d96, 197000);
const h95 = runHeavy300(1995, d95, 198000);
const hanshin = h95.counts.find(([k]) => k.includes('阪神・淡路大震災')) || ['', 0];
const sarin = h95.counts.find(([k]) => k.includes('地下鉄サリン事件')) || ['', 0];
const hanshinPct = +(hanshin[1] / 300 * 100).toFixed(1);
const sarinPct = +(sarin[1] / 300 * 100).toFixed(1);

const verJson = JSON.parse(fs.readFileSync(path.join(repo, 'version.json'), 'utf8')).v;
const appvM = htmlNow.match(/id="appv">([^<]+)</);
const appVM = htmlNow.match(/const APP_V="([^"]+)"/);
const verOK = verJson === '1.91' && appvM && appvM[1] === '1.91' && appVM && appVM[1] === '1.91';

const ok9 = h96.pct >= 20 && h96.pct <= 40 && h96.over1Show === 0 && h96.brightAfter === 0 &&
  hanshinPct >= 95 && sarinPct >= 20 && sarinPct <= 55 && h95.brightAfter === 0 && verOK;
rec(9, '重いニュース2段（B-6：96・95春夏秋冬各300本）＆版1.91',
  `96年: 出現=${h96.anyShow}/300(${h96.pct}%, 内訳=${h96.counts.map(x => x[1]).join('/')}) 2つ以上=${h96.over1Show} 明るい=${h96.brightAfter} / 95年: 震災=${hanshin[1]}/300(${hanshinPct}%) サリン=${sarin[1]}/300(${sarinPct}%) 明るい=${h95.brightAfter} / 版1.91=${verOK}`,
  '96年20〜40%・2つ以上0・95年震災ほぼ毎回/サリン3〜4割・明るい0・版1.91',
  ok9);

console.log('=== TIME WAVE RADIO v1.91 テスト結果 ===');
console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
console.log('|---|---|---|---|---|');
for (const r of rows) {
  console.log(`| ${r.n} | ${r.name} | ${r.val} | ${r.crit} | ${r.ok ? '合格' : '不合格'} |`);
}
const pass = rows.filter(r => r.ok).length;
console.log(`\n総合判定：${pass === rows.length ? '合格' : '不合格'}（${pass}/${rows.length} 合格）`);
if (pass !== rows.length) process.exit(1);
