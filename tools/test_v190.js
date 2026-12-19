/* TIME WAVE RADIO v1.90 テスト（1996年の台本・選曲・B-1/B-2/B-5/B-6・版1.90）
   使い方：リポジトリの一番上で node tools/test_v190.js */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
let htmlMain = null;
try { htmlMain = cp.execSync('git show main:index.html', { cwd: repo, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }); } catch (e) {}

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
const plain = t => t.replace(/^(ニュースフラッシュ|カルチャー)。/, '');

function detectPat(prog) {
  const lbls = new Set(prog.map(p => p.lbl).filter(Boolean));
  if (lbls.has('ベスト3') || lbls.has('ヒット特集')) return 'ranking';
  if (lbls.has('カルチャー')) return 'culture';
  return 'season';
}

function makeFreshEnv(html, seed, year, data, ageAtYear) {
  const env = makeEnv(repo, { html });
  env.ctx.Math.random = mulberry32(seed);
  const d = JSON.parse(JSON.stringify(data));
  d.voice = null; d.oc = {};
  env.api.setData(d);
  env.api.st.len = '30';
  env.api.st.mood = 'classic';
  env.api.st.pick = 'hits';
  env.api.st.pat = 'auto';
  env.api.st.age = ageAtYear == null ? '' : String(ageAtYear + (CY - year));
  return env;
}

const rows = [];
const rec = (n, name, val, crit, ok) => rows.push({ n, name, val, crit, ok });

/* =========================================================================
   共通メイン走行：1996年 6通り（年齢なし・5・9・14・17・30歳）× 各120本 ＝ 720本
   ========================================================================= */
const ages6 = [null, 5, 9, 14, 17, 30];
const N_PER_AGE = 120;
const TOTAL_MAIN = ages6.length * N_PER_AGE; // 720

const heavyNews = d96.news.filter(x => x.m === 's');
const heavyHit = new Map(heavyNews.map(x => [x.t, 0]));
let buildErr = 0;
let heavyTotal = 0, heavyBright = 0;

const nlkStrong = Object.entries(d96.nlinks || {}).filter(([, v]) => v[2]);
const sLetters = (d96.letters || []).filter(L => L.s);
const reqList = d96.req || [];
const reqHit = new Map(reqList.map(r => [r.name, 0]));
let nlkCheck = 0, nlkMiss = 0;
let sLetCheck = 0, sLetMiss = 0;
let akLockCheck = 0, akLockMiss = 0;
let reqShowCnt = 0, reqCheck = 0, reqMiss = 0;

const themedSongs = new Map(d96.songs.filter(s => s[5]).map(s => [s[0], s[5]]));
const B6_SONGS = new Set(['DEPARTURES', 'チェリー']);
let thSeaBad = 0, thNonSeaBad = 0;
let rankShows = 0, rankDep = 0, rankCherry = 0;

const NG_ART_RE = /安室奈美恵|SMAP/i;
const NG_TITLE_RE = /Don't wanna cry|Chase the Chance|You're my sunshine|a walk in the park|青いイナズマ|(?<![A-Za-z])SHAKE(?![A-Za-z])|SWEET 19 BLUES|Body Feels EXIT|胸さわぎを頼むよ|はだかの王様/i;
const allJsonSongs = [...(d96.songs || []), ...((d96.age && d96.age.songs) || []), ...(d96.lsongs || []), ...((d96.mt || []).map(x => x.s))];
let ngInJson = allJsonSongs.filter(s => NG_ART_RE.test(s[1]) || NG_TITLE_RE.test(s[0])).length + (NG_TITLE_RE.test(JSON.stringify(d96)) ? 1 : 0);
let ngInProg = 0;

let dupSongShows = 0, dupArtShows = 0;
let patOrderBad = 0, cultNoTieBad = 0;
let gameShows = 0, gameBad = 0, gameTalkDup = 0;
const gameSeen = new Set(), gameTracksSeen = new Set();
let cineShows = 0, cineBad = 0;
const cineSeen = new Set();

const ageSongSet = new Set((d96.age && d96.age.songs || []).map(s => s[0]));
let kidsShows = 0, kidsAnimeShows = 0;
let age14Shows = 0, age14AkShows = 0;

const GKW = /クロノ・トリガー|聖剣伝説|ロマンシング|バーチャファイター|テイルズ|ドラゴンクエスト|スーパーマリオ|ヨッシー|バーチャルボーイ|プレイステーション|セガサターン|ゲームボーイポケット|ゲームボーイ|おもちゃ売り場|ナイツ|ポポロクロイス|ペルソナ|サクラ大戦|ワイルドアームズ|ポケットモンスター|NINTENDO64|バイオハザード/g;
const gmByName = new Map((d96.game && d96.game.games || []).map(g => [g.g, g]));
const filmNames = new Set((d96.cinema && d96.cinema.films || []).map(f => f.f));
const akAllFlat = Object.values((d96.age && d96.age.anokoro) || {}).flat();

const hrs = [7, 12, 19, 1];
for (let ai = 0; ai < ages6.length; ai++) {
  const ag = ages6[ai];
  const env = makeFreshEnv(htmlNow, 199600 + ai * 97, 1996, d96, ag);
  const expOrder = ['season', 'ranking', 'culture'];
  for (let i = 0; i < N_PER_AGE; i++) {
    env.ctx.__H = hrs[i % 4];
    let prog;
    try { prog = env.api.build(); } catch (e) { buildErr++; continue; }
    const pat = detectPat(prog);
    if (pat !== expOrder[i % 3]) patOrderBad++;
    if (pat === 'ranking') rankShows++;

    // NGチェック（曲：歌手・曲名、トーク：曲名）
    for (const p of prog) {
      if (p.type === 'music' && (NG_ART_RE.test(p.song[1]) || NG_TITLE_RE.test(p.song[0]))) ngInProg++;
      if (p.type === 'talk' && NG_TITLE_RE.test(p.text)) ngInProg++;
    }

    // 同じ曲（映画・ゲーム含む全曲）・同じアーティスト（通常曲＋映画の原曲アーティスト）
    const allMus = prog.filter(p => p.type === 'music');
    const regMus = allMus.filter(p => !p.song.gm && !p.song.cm);
    const nonGameMus = allMus.filter(p => !p.song.gm);
    const allTitles = allMus.map(p => p.song[0]);
    if (new Set(allTitles).size !== allTitles.length) dupSongShows++;
    const artKey = s => s.cm ? s[1].replace(/（[^）]*）$/, '') : s[1];
    const arts = nonGameMus.map(p => artKey(p.song));
    if (new Set(arts).size !== arts.length) dupArtShows++;

    // 季節の印＆B-6＆カルチャータイアップ
    for (const p of regMus) {
      const t = p.song[0], th = themedSongs.get(t);
      if (th) {
        if (pat === 'season') {
          const ok = SEA_TH[p.sea] && SEA_TH[p.sea].includes(th);
          if (!ok) thSeaBad++;
        } else if (pat === 'ranking') {
          if (!B6_SONGS.has(t)) thNonSeaBad++;
        } else {
          thNonSeaBad++;
        }
      }
      if (pat === 'ranking') {
        if (t === 'DEPARTURES') rankDep++;
        if (t === 'チェリー') rankCherry++;
      }
      if (pat === 'culture' && d96.meta[t]) {
        const pats = d96.meta[t].pat || [];
        if (!pats.includes('culture')) cultNoTieBad++;
      }
    }

    // 重い話題のあと・nlinks・sお便り・reqお便り・anokoro lock
    let hadReqInShow = false;
    for (let j = 0; j < prog.length; j++) {
      const p = prog[j];
      if (p.type !== 'talk') continue;
      // 次の曲を探す（同じコーナー直後）
      let nextM = null;
      for (let k = j + 1; k < prog.length; k++) {
        if (prog[k].type === 'music') { nextM = prog[k]; break; }
        if (prog[k].type === 'jingle') break;
      }
      if (!nextM) continue;

      // 重いニュース
      for (const hn of heavyNews) {
        if (p.text.includes(plain(hn.t))) {
          heavyHit.set(hn.t, (heavyHit.get(hn.t) || 0) + 1);
          heavyTotal++;
          if (nextM.song[3] !== 'c') heavyBright++;
        }
      }
      // 強い nlinks
      for (const [kTxt, v] of nlkStrong) {
        const pk = plain(kTxt);
        // オープニング口上は先頭年文が省かれることがあるため後半でも照合
        const hit = p.text.includes(pk) || (d96.open.includes(kTxt) && pk.split(/(?<=[。！])/).slice(1).join('').length > 8 && p.text.includes(pk.split(/(?<=[。！])/).slice(1).join('')));
        if (hit) {
          nlkCheck++;
          const cands = [].concat(v[0]);
          if (!cands.includes(nextM.song[0])) nlkMiss++;
        }
      }
      // 曲を決めたお便り（letters の s）
      if (p.lt) {
        for (const L of sLetters) {
          if (p.text.includes('ラジオネーム、' + L.name + 'さんから')) {
            sLetCheck++;
            if (nextM.song[0] !== L.s) sLetMiss++;
          }
        }
        // リクエストのお便り（req）
        for (const R of reqList) {
          if (p.text.includes('ラジオネーム、' + R.name + 'さんから')) {
            reqCheck++;
            hadReqInShow = true;
            reqHit.set(R.name, (reqHit.get(R.name) || 0) + 1);
            if (nextM.song[0] !== R.s) reqMiss++;
          }
        }
      }
      // あの頃のあなた lock
      if (p.ak && ag != null) {
        for (const o of akAllFlat) {
          if (!o.lock) continue;
          const body = o.t.split('{age}').join(String(ag));
          if (p.text.includes(body)) {
            akLockCheck++;
            const cands = o.s.map(e => e[0]);
            if (!cands.includes(nextM.song[0])) akLockMiss++;
          }
        }
      }
    }
    if (hadReqInShow) reqShowCnt++;

    // ゲームコーナー
    const gmMus = allMus.filter(p => p.song.gm);
    if (gmMus.length) {
      gameShows++;
      const gNames = gmMus.map(p => p.song[1]);
      if (gmMus.length !== 3 || new Set(gNames).size !== 3 || !gNames.every(n => gmByName.has(n))) gameBad++;
      gNames.forEach(n => gameSeen.add(n));
      gmMus.forEach(p => gameTracksSeen.add(p.song[0]));
      // B-2 GKW ダブりチェック（「その前に、もうひとつ。」の話題と選ばれた3ゲーム）
      const gmFirstTalk = prog.find(p => p.gm && p.type === 'talk');
      if (gmFirstTalk && gmFirstTalk.text.includes('その前に、もうひとつ。')) {
        const m = gmFirstTalk.text.match(/その前に、もうひとつ。([\s\S]*?)\n/);
        if (m) {
          const gt = m[1];
          const selKw = new Set(gNames.flatMap(n => ((gmByName.get(n).t + n).match(GKW) || [])));
          const gtKw = gt.match(GKW) || [];
          if (gtKw.some(w => selKw.has(w))) gameTalkDup++;
        }
      }
    }

    // シネマ・セレクト
    const cmMus = allMus.filter(p => p.song.cm);
    if (cmMus.length) {
      cineShows++;
      const f = cmMus[0].song.cm.f;
      if (cmMus.length !== 1 || !filmNames.has(f)) cineBad++;
      cineSeen.add(f);
    }

    // 年齢（5歳・9歳のアニメ曲、14歳のあの頃のあなた）
    if (ag === 5 || ag === 9) {
      kidsShows++;
      if (regMus.some(p => ageSongSet.has(p.song[0]))) kidsAnimeShows++;
    }
    if (ag === 14) {
      age14Shows++;
      if (prog.some(p => p.ak)) age14AkShows++;
    }
  }
}

// 7. planSet 300組の整合（8・9・7＝24曲重複なし）
let planSetBad = 0;
{
  const env = makeFreshEnv(htmlNow, 7777, 1996, d96, null);
  const songs = d96.songs.filter(s => d96.meta[s[0]]);
  const mem = { prev: [], plays: {}, rnd: mulberry32(8888), year: 1996, data: d96 };
  for (let i = 0; i < 300; i++) {
    const res = env.ctx.window.TWR_SONGPLAN.planSet(songs, env.api.SP_SLOTS, mem);
    const all = [...res.season, ...res.ranking, ...res.culture];
    if (res.season.length !== 8 || res.ranking.length !== 9 || res.culture.length !== 7 || new Set(all).size !== 24) planSetBad++;
    mem.prev = all;
    for (const t of all) mem.plays[t] = (mem.plays[t] || 0) + 1;
  }
}

// B-1 UI文言・AGE_Y/PAT_Y・版1.90確認
const verJson = JSON.parse(fs.readFileSync(path.join(repo, 'version.json'), 'utf8')).v;
const appvM = htmlNow.match(/id="appv">([^<]+)</);
const appVM = htmlNow.match(/const APP_V="([^"]+)"/);
const verOK = appvM && appVM && appvM[1] === appVM[1] && appvM[1] === verJson && parseFloat(verJson) >= 1.90;
const noOnly1995 = !htmlNow.includes('いまは1995年だけ');
const ageYOK = /const AGE_Y=\[[^\]]*1996/.test(htmlNow) && /const PAT_Y=\[[^\]]*1996/.test(htmlNow);

/* =========================================================================
   条件11：B-5（必ず流す曲が続けて流れない）— 1996年（年齢なし・9歳・30歳×各200本）＋1995年
   ========================================================================= */
function measureB5(html, data, year, ages, nEach, seedBase) {
  const nlkS = Object.entries(data.nlinks || {}).filter(([, v]) => v[2]);
  const sLets = (data.letters || []).filter(L => L.s);
  const akFlat = Object.values((data.age && data.age.anokoro) || {}).flat();
  let forcedRep = 0, forcedTotal = 0;
  let lalala30 = 0, lalala30Total = 0;
  let lonbakeOpen = 0, lonbakeCult = 0, lonbakeLet = 0;
  let heavyB = 0, nlkM = 0, sLetM = 0;
  const hNews = (data.news || []).filter(x => x.m === 's');

  for (let ai = 0; ai < ages.length; ai++) {
    const ag = ages[ai];
    const env = makeFreshEnv(html, seedBase + ai * 131, year, data, ag);
    let prevSet = new Set();
    for (let i = 0; i < nEach; i++) {
      env.ctx.__H = hrs[i % 4];
      const prog = env.api.build();
      const regMus = prog.filter(p => p.type === 'music' && !p.song.gm && !p.song.cm);
      const curSet = new Set(regMus.map(p => p.song[0]));
      if (ag === 30) {
        lalala30Total++;
        if (curSet.has('LA・LA・LA LOVE SONG')) lalala30++;
      }
      for (let j = 0; j < prog.length; j++) {
        const p = prog[j];
        if (p.type !== 'talk') continue;
        if (p.text.includes('月曜の夜9時、ドラマ『ロングバケーション』')) lonbakeOpen++;
        if (p.text.includes('月曜の夜9時が、待ち遠しくてたまらないんです')) lonbakeCult++;
        if (p.lt && p.text.includes('ラジオネーム、ロンバケ症候群さんから')) lonbakeLet++;
        let nextM = null;
        for (let k = j + 1; k < prog.length; k++) {
          if (prog[k].type === 'music') { nextM = prog[k]; break; }
          if (prog[k].type === 'jingle') break;
        }
        if (!nextM || nextM.song.gm || nextM.song.cm) continue;

        for (const hn of hNews) {
          if (p.text.includes(plain(hn.t)) && nextM.song[3] !== 'c') heavyB++;
        }

        // B-5 の4種に該当するか
        let isForced = false;
        for (const [kTxt, v] of nlkS) {
          const pk = plain(kTxt);
          const hit = p.text.includes(pk) || ((data.open || []).includes(kTxt) && pk.split(/(?<=[。！])/).slice(1).join('').length > 8 && p.text.includes(pk.split(/(?<=[。！])/).slice(1).join('')));
          if (hit) {
            isForced = true;
            if (![].concat(v[0]).includes(nextM.song[0])) nlkM++;
          }
        }
        if (p.lt) {
          for (const L of sLets) {
            if (p.text.includes('ラジオネーム、' + L.name + 'さんから')) {
              isForced = true;
              if (nextM.song[0] !== L.s) sLetM++;
            }
          }
        }
        if (p.ak && ag != null) {
          for (const o of akFlat) {
            if (!o.lock) continue;
            if (p.text.includes(o.t.split('{age}').join(String(ag)))) isForced = true;
          }
        }
        if (isForced) {
          forcedTotal++;
          if (prevSet.has(nextM.song[0])) forcedRep++;
        }
      }
      prevSet = curSet;
    }
  }
  return { forcedRep, forcedTotal, lalala30Pct: lalala30Total ? +(lalala30 / lalala30Total * 100).toFixed(1) : 0, lonbakeOpen, lonbakeCult, lonbakeLet, heavyB, nlkM, sLetM };
}

const b5Ages = [null, 9, 30];
const b5NowPat = measureB5(htmlNow, d96, 1996, b5Ages, 200, 50001);
const b5OldPat = htmlMain ? measureB5(htmlMain, d96, 1996, b5Ages, 200, 50001) : null;
// 通常組み立て build() 側（meta なし）でも前後比較
const d96NoMeta = JSON.parse(JSON.stringify(d96)); delete d96NoMeta.meta;
const b5NowBuild = measureB5(htmlNow, d96NoMeta, 1996, b5Ages, 200, 60001);
const b5OldBuild = htmlMain ? measureB5(htmlMain, d96NoMeta, 1996, b5Ages, 200, 60001) : null;
// 1995年でも同じ数え方で確認
const b5Now95 = measureB5(htmlNow, d95, 1995, b5Ages, 200, 70001);

/* =========================================================================
   判定まとめ
   ========================================================================= */
const heavyAllSeen = [...heavyHit.values()].every(v => v > 0);
rec(1, '組み立て（1996年 6年齢区分×120本＝720本）', `エラー=${buildErr}/${TOTAL_MAIN}`, '0', buildErr === 0);
rec(2, '重い話題のあと（薬害エイズ・O157・ペルー公邸）', `重い計=${heavyTotal}回(3種=${[...heavyHit.values()].join('/')}) / 明るい=${heavyBright}`, '明るい=0 かつ 出現>0', heavyBright === 0 && heavyTotal > 0 && heavyAllSeen);
rec(3, '話題に出した曲（強nlinks・sお便り・anokoro lock）', `nlinks=${nlkMiss}/${nlkCheck} / sお便り=${sLetMiss}/${sLetCheck} / akLock=${akLockMiss}/${akLockCheck}`, '取りこぼしすべて 0', nlkMiss === 0 && sLetMiss === 0 && akLockMiss === 0 && nlkCheck > 0 && sLetCheck > 0);
rec(4, '季節の印（春夏秋冬の枠外0・ランキング/カルチャーB-6以外0）', `季節枠外=${thSeaBad} / 他パターン枠外=${thNonSeaBad}`, 'どちらも 0', thSeaBad === 0 && thNonSeaBad === 0);
rec(5, '流せない曲が出ない（安室奈美恵・SMAP など）', `json=${ngInJson} / 720本=${ngInProg}`, 'どちらも 0', ngInJson === 0 && ngInProg === 0);
rec(6, '同じ曲・同じアーティスト（映画の同曲含む）', `曲重複番組=${dupSongShows}/${TOTAL_MAIN} / 歌手重複番組=${dupArtShows}/${TOTAL_MAIN}`, 'どちらも 0', dupSongShows === 0 && dupArtShows === 0);
rec(7, '3パターン（順番・planSet300組24曲・カルチャータイアップ）', `順違反=${patOrderBad} / planSet違反=${planSetBad}/300 / カルチャー非対象=${cultNoTieBad}`, 'すべて 0', patOrderBad === 0 && planSetBad === 0 && cultNoTieBad === 0);
rec(8, 'ゲームとシネマ（5作品・6本・B-2 GKW重複なし）', `ゲーム=${gameShows}回(違反=${gameBad},作品=${gameSeen.size}/5,曲=${gameTracksSeen.size}/10,GKW重複=${gameTalkDup}) / シネマ=${cineShows}回(違反=${cineBad},映画=${cineSeen.size}/6)`, '違反・GKW重複 0', gameShows > 0 && gameBad === 0 && gameTalkDup === 0 && gameSeen.size === 5 && cineShows > 0 && cineBad === 0 && cineSeen.size === 6);
const kidsPct = +(kidsAnimeShows / kidsShows * 100).toFixed(1);
rec(9, '年齢・UI・版（5・9歳アニメ>=30%、14歳あの頃、B-1、版1.90）', `5・9歳アニメ=${kidsAnimeShows}/${kidsShows}(${kidsPct}%) / 14歳あの頃=${age14AkShows}/${age14Shows} / AGE_Y=${ageYOK} / 1995年だけ残0=${noOnly1995} / 版1.90=${verOK}`, '>=30%・あの頃>0・UI/版 true', kidsPct >= 30 && age14AkShows > 0 && ageYOK && noOnly1995 && verOK);
const patHalfOK = !b5OldPat || (b5OldPat.forcedRep === 0 ? b5NowPat.forcedRep === 0 : b5NowPat.forcedRep <= b5OldPat.forcedRep / 2);
const bldHalfOK = !b5OldBuild || (b5OldBuild.forcedRep === 0 ? b5NowBuild.forcedRep === 0 : b5NowBuild.forcedRep <= b5OldBuild.forcedRep / 2);
const lonbakeOK = b5NowPat.lonbakeOpen > 0 && b5NowPat.lonbakeCult > 0 && b5NowPat.lonbakeLet > 0;
const b5OK = patHalfOK && bldHalfOK && b5NowPat.lalala30Pct <= 45 && lonbakeOK && b5NowPat.heavyB === 0 && b5NowPat.nlkM === 0 && b5NowPat.sLetM === 0 && b5Now95.heavyB === 0 && b5Now95.nlkM === 0 && b5Now95.sLetM === 0;
rec(11, 'B-5 必ず流す曲が続けて流れない（96年600本前後比較＋95年600本）',
  `3pat連続重複: 旧=${b5OldPat ? b5OldPat.forcedRep : 'N/A'}→新=${b5NowPat.forcedRep} / build()連続重複: 旧=${b5OldBuild ? b5OldBuild.forcedRep : 'N/A'}→新=${b5NowBuild.forcedRep} / 30歳LALALA=${b5NowPat.lalala30Pct}% / ロンバケ(口上=${b5NowPat.lonbakeOpen},カル=${b5NowPat.lonbakeCult},便=${b5NowPat.lonbakeLet}) / 95年連続重複=${b5Now95.forcedRep}`,
  '前後半分以下・30歳<=45%・ロンバケ各>0・違反0', b5OK);
const reqAllSeen = [...reqHit.values()].every(v => v > 0);
const reqPct = +(reqShowCnt / TOTAL_MAIN * 100).toFixed(1);
rec(12, 'リクエストのお便り（req 11通・取りこぼし0・2割以上）', `取りこぼし=${reqMiss}/${reqCheck} / 出た通数=${[...reqHit.values()].filter(v => v > 0).length}/11 / 番組=${reqShowCnt}/${TOTAL_MAIN}(${reqPct}%)`, '取りこぼし0・11/11・>=20%', reqMiss === 0 && reqAllSeen && reqPct >= 20);
rec(13, 'B-6（ランキング番組でDEPARTURES・チェリー各1回以上）', `ランキング=${rankShows}本 / DEPARTURES=${rankDep}回 / チェリー=${rankCherry}回`, 'どちらも >=1', rankDep >= 1 && rankCherry >= 1);

console.log('=== TIME WAVE RADIO v1.90 1996年台本・選曲テスト結果 ===');
console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
console.log('|---|---|---|---|---|');
for (const r of rows) {
  console.log(`| ${r.n} | ${r.name} | ${r.val} | ${r.crit} | ${r.ok ? '合格' : '不合格'} |`);
}
const pass = rows.filter(r => r.ok).length;
console.log(`\n総合判定：${pass === rows.length ? '合格' : '不合格'}（${pass}/${rows.length} 合格）`);
if (pass !== rows.length) process.exit(1);
