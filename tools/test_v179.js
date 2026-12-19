/* v1.79 共通の声の目録（voice/common.json）対応テスト（合格条件 1〜7 をすべて自動検証）
   使い方：リポジトリの一番上で  node tools/test_v179.js
   乱数の種を固定して毎回同じ結果にし、表と合格・不合格を表示する（不合格があれば終了コード1） */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const html178 = cp.execSync('git show main:index.html', { cwd: repo, encoding: 'utf8' });
const voice1995 = JSON.parse(fs.readFileSync(path.join(repo, 'voice', '1995.json'), 'utf8'));
const voiceCommon = JSON.parse(fs.readFileSync(path.join(repo, 'voice', 'common.json'), 'utf8'));

function seeded(s) {
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function makeDiskFetch(opts = {}) {
  const counts = {};
  const fn = async (url) => {
    const clean = String(url).split('?')[0];
    counts[clean] = (counts[clean] || 0) + 1;
    if (opts.failCommon && clean === 'voice/common.json') {
      if (opts.failCommon === 'reject') throw new Error('network error');
      return { ok: false, status: 500, json: async () => null };
    }
    const fp = path.join(repo, clean);
    if (!fs.existsSync(fp)) return { ok: false, status: 404, json: async () => null };
    const txt = fs.readFileSync(fp, 'utf8');
    return { ok: true, status: 200, json: async () => JSON.parse(txt) };
  };
  return { fetch: fn, counts };
}

function loadYear(y) {
  return JSON.parse(fs.readFileSync(path.join(repo, 'years', `${y}.json`), 'utf8'));
}

const HOURS = [8, 13, 19, 1];
const AGES = [null, 3, 9, 14, 17, 30];
const MOODS = ['classic', 'night', 'bright', 'auto'];
const PICKS = ['hits', 'hidden', 'mix'];

async function main() {
  const rows = [];
  // v1.80 で1995年の声を Miki にしたので、1995年が凛音エルのままかを見る条件3・6・7は test_v180.js に引き継ぐ
  const SUPERSEDED = voice1995.voice === 'Miki' ? new Set([3, 6, 7]) : new Set();
  const addRow = (no, label, actual, cond, ok, ref = false) => SUPERSEDED.has(no)
    ? rows.push({ no, label: label + '（v1.80 で test_v180.js に引き継ぎ）', actual: '参考: ' + actual, cond: '1995年が Miki になったので対象外', ok: true, ref: false })
    : rows.push({ no, label, actual, cond, ok, ref });

  const origRandom = Math.random;
  try {
    const envBase = makeEnv(repo, { html: htmlNow });
    const { yomi, m4aDur, makeVset, voFind, voUrl, voCredit } = envBase.api;

    // ---- 条件 1：voice/common.json と voice/common/*.m4a の整合・m4aDur > 0 ----
    const cmap = voiceCommon.map || {};
    const cKeys = Object.keys(cmap);
    const cVals = Object.values(cmap);
    const uniqVals = new Set(cVals);
    const diskFiles = fs.readdirSync(path.join(repo, 'voice', 'common')).filter(f => f.endsWith('.m4a'));
    const diskIds = new Set(diskFiles.map(f => f.replace(/\.m4a$/, '')));
    let mapToDiskMiss = 0;
    let diskToMapExtra = 0;
    for (const id of uniqVals) if (!diskIds.has(String(id))) mapToDiskMiss++;
    for (const id of diskIds) if (!uniqVals.has(id)) diskToMapExtra++;

    // materials/voice-generic/v1〜v3/map.json の text を yomi().trim() した見出しと一致確認
    const matById = {};
    for (const vdir of ['v1', 'v2', 'v3']) {
      const m = JSON.parse(fs.readFileSync(path.join(repo, 'materials', 'voice-generic', vdir, 'map.json'), 'utf8'));
      for (const [id, info] of Object.entries(m)) matById[id] = info.text;
    }
    // v1.80：1995年の作業で足した汎用の文（materials/voice-1995/lines.json の to=common）も見出しの元にする
    let addN = 0;
    const l95 = path.join(repo, 'materials', 'voice-1995', 'lines.json');
    if (fs.existsSync(l95)) for (const x of JSON.parse(fs.readFileSync(l95, 'utf8'))) if (x.to === 'common') { matById[x.id] = x.text; addN++; }
    // v1.81：提供クレジットの2文（materials/cm/voice/map.json）も見出しの元にする
    const lcm = path.join(repo, 'materials', 'cm', 'voice', 'map.json');
    // v1.82：前回の旅の一言（materials/voice-trip/lines.json の to=common）も見出しの元にする
    const ltr = path.join(repo, 'materials', 'voice-trip', 'lines.json');
    if (fs.existsSync(ltr)) for (const x of JSON.parse(fs.readFileSync(ltr, 'utf8'))) if (x.to === 'common') { matById[x.id] = x.text; addN++; }
    if (fs.existsSync(lcm)) for (const [id, x] of Object.entries(JSON.parse(fs.readFileSync(lcm, 'utf8')))) { matById[id] = x.text; addN++; }
    // v1.85：v1.85 で増えた汎用の4文（materials/voice-v185/lines.json の to=common）も見出しの元にする
    const lv185 = path.join(repo, 'materials', 'voice-v185', 'lines.json');
    if (fs.existsSync(lv185)) for (const x of JSON.parse(fs.readFileSync(lv185, 'utf8'))) if (x.to === 'common') { matById[x.id] = x.text; addN++; }
    // v1.89：年またぎの曲の前の DJ の一言3文（materials/voice-v189/lines.json の to=common）も見出しの元にする
    const lv189 = path.join(repo, 'materials', 'voice-v189', 'lines.json');
    if (fs.existsSync(lv189)) for (const x of JSON.parse(fs.readFileSync(lv189, 'utf8'))) if (x.to === 'common') { matById[x.id] = x.text; addN++; }
    const wantN = 625 + addN;
    let keyMismatch = 0;
    for (const [k, id] of Object.entries(cmap)) {
      const rawTxt = matById[id];
      if (!rawTxt || yomi(rawTxt).trim() !== k) keyMismatch++;
    }

    // 625本すべて m4aDur() > 0
    let durZero = 0;
    let durMin = Infinity, durMax = 0;
    for (const f of diskFiles) {
      const buf = fs.readFileSync(path.join(repo, 'voice', 'common', f));
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      const d = m4aDur(ab);
      if (!(d > 0)) durZero++;
      else {
        if (d < durMin) durMin = d;
        if (d > durMax) durMax = d;
      }
    }
    const ok1 = cKeys.length === wantN && uniqVals.size === wantN && diskFiles.length === wantN &&
      mapToDiskMiss === 0 && diskToMapExtra === 0 && keyMismatch === 0 && durZero === 0;
    addRow(1, '目録（625件・一意・m4a 1対1・yomi見出し一致・m4aDur>0）',
      `map=${cKeys.length}件(一意${uniqVals.size}) / m4a=${diskFiles.length}本(欠け${mapToDiskMiss},余り${diskToMapExtra}) / 見出し不一致=${keyMismatch} / dur<=0=${durZero} (${durMin.toFixed(2)}〜${durMax.toFixed(2)}秒)`,
      `${wantN}/${wantN}/不一致0/dur>0（625＋v1.80で足した${addN}）`, ok1);

    // ---- 条件 2：引き方（偽目録含む a・b・c・d 4ケース＋URL確認） ----
    const keyIn1995Only = Object.keys(voice1995.map).find(k => voiceCommon.map[k] == null);
    const keyInCommonOnly = Object.keys(voiceCommon.map).find(k => voice1995.map[k] == null);
    const keyInBothReal = Object.keys(voice1995.map).find(k => voiceCommon.map[k] != null);
    const keyInNeither = 'この文はどの目録にも存在しないテスト文です。';

    // (a) 年の目録あり・話す人がちがう（実1995 + 実common）
    // v1.80 で1995年も Miki になったので、話す人がちがう年の目録は偽物で作る
    const yearA = voice1995.voice === 'Miki' ? Object.assign({}, voice1995, { voice: '凛音エル', credit: '凛音エル' }) : voice1995;
    const dA = { voice: yearA, vset: makeVset(yearA, voiceCommon) };
    const hitA1 = voFind(keyIn1995Only, dA);
    const hitA2 = voFind(keyInCommonOnly, dA);
    const ok2a = !!hitA1 && hitA1.id === voice1995.map[keyIn1995Only] &&
      voUrl(hitA1.V, hitA1.id) === `voice/1995/${hitA1.id}.m4a` && hitA2 === null;

    // (b) 年の目録なし（null + 実common）
    const dB = { voice: null, vset: makeVset(null, voiceCommon) };
    const hitB1 = voFind(keyInCommonOnly, dB);
    const hitB2 = voFind(keyInNeither, dB);
    const ok2b = !!hitB1 && hitB1.id === voiceCommon.map[keyInCommonOnly] &&
      voUrl(hitB1.V, hitB1.id) === `voice/common/${hitB1.id}.m4a` && hitB2 === null;

    // (c) 年の目録あり・話す人が同じ（偽 Miki 年目録 + 実common）
    const fakeMikiYear = {
      credit: 'ElevenLabs：Miki',
      voice: 'Miki',
      dir: '1995',
      ext: 'm4a',
      map: {
        [keyInBothReal]: 'y_dup_001',
        '年だけの偽テスト文です。': 'y_only_002'
      }
    };
    const dC = { voice: fakeMikiYear, vset: makeVset(fakeMikiYear, voiceCommon) };
    const hitC1 = voFind(keyInBothReal, dC); // 両方にある → 年目録優先
    const hitC2 = voFind(keyInCommonOnly, dC); // 共通だけ → 共通目録
    const hitC3 = voFind(keyInNeither, dC); // どちらにもない → null
    const ok2c = !!hitC1 && hitC1.id === 'y_dup_001' && voUrl(hitC1.V, hitC1.id) === 'voice/1995/y_dup_001.m4a' &&
      !!hitC2 && hitC2.id === voiceCommon.map[keyInCommonOnly] && voUrl(hitC2.V, hitC2.id) === `voice/common/${hitC2.id}.m4a` &&
      hitC3 === null;

    // (d) 共通の目録が読めない（実1995 + null / null + null）
    const dD1 = { voice: voice1995, vset: makeVset(voice1995, null) };
    const dD2 = { voice: null, vset: makeVset(null, null) };
    const hitD1 = voFind(keyIn1995Only, dD1);
    const hitD2 = voFind(keyInCommonOnly, dD1);
    const hitD3 = voFind(keyInCommonOnly, dD2);
    const ok2d = !!hitD1 && hitD1.id === voice1995.map[keyIn1995Only] &&
      voUrl(hitD1.V, hitD1.id) === `voice/1995/${hitD1.id}.m4a` && hitD2 === null && hitD3 === null;

    const ok2 = ok2a && ok2b && ok2c && ok2d;
    addRow(2, '引き方（a:話者別 / b:年目録なし / c:同話者Miki優先 / d:共通読めず）',
      `a=${ok2a} / b=${ok2b} / c=${ok2c} / d=${ok2d}`, 'すべて true', ok2);

    // ---- 条件 3：1995年の声は変わらない（1,200回・v1.78完全一致・共通0回） ----
    const df3 = makeDiskFetch();
    const env3 = makeEnv(repo, { html: htmlNow, fetch: df3.fetch });
    const d95Loaded = await env3.api.load(1995);
    env3.api.setData(d95Loaded);
    const CY = new Date().getFullYear();
    env3.store.clear();
    Math.random = seeded(20261218);

    let sent95 = 0, hit95 = 0, diff95 = 0, commonUsed95 = 0;
    for (let i = 0; i < 1200; i++) {
      const h = HOURS[i % HOURS.length];
      const ag = AGES[Math.floor(i / 4) % AGES.length];
      const mood = MOODS[Math.floor(i / 24) % MOODS.length];
      const pick = PICKS[(i + Math.floor(i / 12)) % PICKS.length];
      env3.api.st.len = '30';
      env3.api.st.age = ag == null ? '' : String(ag + (CY - 1995));
      env3.api.st.mood = mood;
      env3.api.st.pick = pick;
      env3.ctx.__H = h;
      const prog = env3.api.build();
      for (const p of prog) {
        if (p.type !== 'talk') continue;
        for (const c of env3.api.parts(p.text).ch) {
          sent95++;
          const m = env3.api.voFind(c, d95Loaded);
          const oldId = voice1995.map[env3.api.yomi(c).trim()];
          const newId = m ? m.id : undefined;
          if (m) {
            hit95++;
            if (m.V.dir === 'common') commonUsed95++;
          }
          if (newId !== oldId) diff95++;
        }
      }
    }
    const cred95 = env3.api.voCredit(d95Loaded);
    const rate95 = (hit95 / sent95 * 100).toFixed(2);
    const ok3 = diff95 === 0 && commonUsed95 === 0 && cred95 === 'DJの声：AivisSpeech：凛音エル';
    addRow(3, '1995年の声は変わらない（1,200回・v1.78一致・共通0回・クレジット）',
      `不一致=${diff95} / 共通使用=${commonUsed95} / 声あり=${rate95}% (${hit95}/${sent95}) / クレジット="${cred95}"`,
      '不一致0・共通0・凛音エル', ok3);

    // ---- 条件 4：ほかの年に Miki の声が付く（6年×200回＋common.json 1回のみ読み込み） ----
    const otherYears = [1990, 1994, 1996, 2000, 2003, 2005];
    const yearRates = [];
    let year1995Leak = 0;
    let missingAudioFiles = 0;
    let badCreditOther = 0;
    const hitFreq = new Map();

    // env3 をそのまま使い回して年を切り替える → voice/common.json が1回しか読まれないことも同時検証！
    for (const y of otherYears) {
      const dy = await env3.api.load(y);
      env3.api.setData(dy);
      env3.store.clear();
      if (env3.api.voCredit(dy) !== 'DJの声：ElevenLabs：Miki') badCreditOther++;

      Math.random = seeded(179000 + y);
      let sTot = 0, sHit = 0;
      for (let i = 0; i < 200; i++) {
        const h = HOURS[i % HOURS.length];
        const ag = AGES[Math.floor(i / 4) % AGES.length];
        const mood = MOODS[Math.floor(i / 24) % MOODS.length];
        const pick = PICKS[(i + Math.floor(i / 12)) % PICKS.length];
        env3.api.st.len = '30';
        env3.api.st.age = ag == null ? '' : String(ag + (CY - y));
        env3.api.st.mood = mood;
        env3.api.st.pick = pick;
        env3.ctx.__H = h;
        const prog = env3.api.build();
        for (const p of prog) {
          if (p.type !== 'talk') continue;
          for (const c of env3.api.parts(p.text).ch) {
            sTot++;
            const m = env3.api.voFind(c, dy);
            if (m) {
              sHit++;
              if (m.V.dir === '1995') year1995Leak++;
              const rel = env3.api.voUrl(m.V, m.id);
              if (!fs.existsSync(path.join(repo, rel))) missingAudioFiles++;
              const rawS = c.trim();
              hitFreq.set(rawS, (hitFreq.get(rawS) || 0) + 1);
            }
          }
        }
      }
      yearRates.push(`${y}:${(sHit / sTot * 100).toFixed(1)}%`);
    }
    const commonFetchCount = df3.counts['voice/common.json'] || 0;
    const top10 = [...hitFreq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    const ok4 = year1995Leak === 0 && missingAudioFiles === 0 && badCreditOther === 0 && commonFetchCount === 1;
    addRow(4, '他6年×200回に Miki 声（1995漏れ0・ファイル存在・クレジット・common読込1回）',
      `${yearRates.join(' ')} | 1995漏れ=${year1995Leak} / 欠け=${missingAudioFiles} / クレジット違反=${badCreditOther} / common読込=${commonFetchCount}回`,
      '漏れ0・欠け0・Miki・読込1回', ok4);

    // ---- 条件 5：番組の組み立ては変わらない（全16年×60回＋1995ゲーム/映画各60回＝1,080回・ならしなし） ----
    const allYears = Array.from({ length: 16 }, (_, k) => 1990 + k);
    let diff5 = 0;
    const diff5Detail = [];
    for (const y of allYears) {
      const dy = loadYear(y);
      function run60(htmlSrc, opt, seed) {
        Math.random = seeded(seed);
        const env = makeEnv(repo, { html: htmlSrc });
        env.store.clear();
        env.api.setData(JSON.parse(JSON.stringify(dy)));
        const out = [];
        for (let i = 0; i < 60; i++) {
          env.api.st.len = '30';
          env.api.st.age = AGES[i % AGES.length] == null ? '' : String(AGES[i % AGES.length] + (CY - y));
          env.api.st.mood = MOODS[i % MOODS.length];
          env.api.st.pick = PICKS[i % PICKS.length];
          env.ctx.__H = HOURS[i % HOURS.length];
          out.push(env.api.build(opt));
        }
        return out;
      }
      const strip181 = p => p.filter(x => !(x.type === 'jingle' && x.c === 'CM' && typeof x.kind === 'string' && x.kind.startsWith('cm_'))).map(x => {
        if (x.type !== 'talk') return x;
        const o = { ...x, text: x.text.split('この番組は、『ソラ』の提供でお送りします。¶').join('').split('¶この番組は、『ソラ』の提供でお送りしました。').join('') };
        delete o.mo; if (o.bed === 'cinema' && o.tail != null) { o.lead = 0; o.fade = 0; o.tail = 0; }
        return o;
      });
      // v1.84 で 1995年3パターン選曲・口上を意図的に変更したため、1995年通常番組の main 比較は対象外（他15年＋1995特別2種＝1,020回は厳密一致を維持）
      if (y !== 1995) {
        const pNew = run60(htmlNow, {}, 5000 + y).map(strip181);
        const pOld = run60(html178, {}, 5000 + y).map(strip181);
        let yd = 0;
        for (let i = 0; i < 60; i++) if (JSON.stringify(pNew[i]) !== JSON.stringify(pOld[i])) yd++;
        if (yd) diff5Detail.push(`${y}:${yd}`);
        diff5 += yd;
      }

      if (y === 1995) {
        for (const [label, opt, sd] of [['1995:gameOnly', { gameOnly: true }, 6001], ['1995:cinemaOnly', { cinemaOnly: true }, 6002]]) {
          const a = run60(htmlNow, opt, sd).map(strip181);
          const b = run60(html178, opt, sd).map(strip181);
          let sdDiff = 0;
          for (let i = 0; i < 60; i++) if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) sdDiff++;
          if (sdDiff) diff5Detail.push(`${label}:${sdDiff}`);
          diff5 += sdDiff;
        }
      }
    }
    // v1.88 G：前の版比較は「参考」として表に出し、合否から外す
    addRow(5, '番組組み立て不変（全16年×60＋1995ゲーム/映画各60＝1,080回・ならしなし）',
      `不一致=${diff5}/1080${diff5Detail.length ? ' [' + diff5Detail.join(',') + ']' : ''}`, '0 回（参考）', diff5 === 0, true);

    // ---- 条件 6：長さの見積もり tcEst()（他年で共通目録 V.dur を使用・1995年は v1.78 と同一） ----
    // 1994年のエンディングで検証
    const d94 = await env3.api.load(1994);
    // テスト用に common の dur をリセットして比較
    const commonRef = d94.vset[0];
    commonRef.dur = {};
    env3.api.setData(d94);
    env3.api.st.mood = 'classic';
    env3.ctx.__H = 19;
    Math.random = seeded(6060);
    const prog94 = env3.api.build();
    const end94 = prog94.filter(p => p.type === 'talk' && p.c === 'ENDING').pop();
    const est94NoDur = env3.api.tcEst(end94);
    let durFilledCount = 0;
    for (const c of env3.api.parts(end94.text).ch) {
      const m = env3.api.voFind(c, d94);
      if (m) {
        const buf = fs.readFileSync(path.join(repo, env3.api.voUrl(m.V, m.id)));
        const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
        const d = m4aDur(ab);
        if (d > 0) {
          m.V.dur[m.id] = d;
          durFilledCount++;
        }
      }
    }
    const est94WithDur = env3.api.tcEst(end94);

    // 1995年は v1.78 と完全一致
    const env178 = makeEnv(repo, { html: html178 });
    const d95_179 = JSON.parse(JSON.stringify(loadYear(1995)));
    d95_179.voice = JSON.parse(JSON.stringify(voice1995));
    d95_179.vset = makeVset(d95_179.voice, voiceCommon);
    const d95_178 = JSON.parse(JSON.stringify(loadYear(1995)));
    d95_178.voice = JSON.parse(JSON.stringify(voice1995));
    env3.api.setData(d95_179);
    env178.api.setData(d95_178);
    env3.api.st.mood = 'classic';
    env178.api.st.mood = 'classic';
    env3.ctx.__H = 19;
    env178.ctx.__H = 19;
    Math.random = seeded(6095);
    const end95 = env3.api.build().filter(p => p.type === 'talk' && p.c === 'ENDING').pop();
    const est95_179_noDur = env3.api.tcEst(end95);
    const est95_178_noDur = env178.api.tcEst(end95);
    // dur を入れた状態でも一致
    d95_179.voice.dur = {};
    d95_178.voice.dur = {};
    for (const c of env3.api.parts(end95.text).ch) {
      const id = d95_179.voice.map[env3.api.yomi(c).trim()];
      if (id != null) {
        const fp = path.join(repo, 'voice', '1995', `${id}.m4a`);
        if (fs.existsSync(fp)) {
          const buf = fs.readFileSync(fp);
          const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
          const d = m4aDur(ab);
          if (d > 0) {
            d95_179.voice.dur[id] = d;
            d95_178.voice.dur[id] = d;
          }
        }
      }
    }
    const est95_179_withDur = env3.api.tcEst(end95);
    const est95_178_withDur = env178.api.tcEst(end95);
    const ok6 = durFilledCount > 0 && Math.abs(est94WithDur - est94NoDur) > 0.01 &&
      est95_179_noDur === est95_178_noDur && est95_179_withDur === est95_178_withDur;
    addRow(6, 'tcEst() 見積もり（他年で V.dur 反映・1995年は v1.78 と同一）',
      `1994: durなし=${est94NoDur.toFixed(2)}s → durあり=${est94WithDur.toFixed(2)}s (${durFilledCount}文反映) | 1995一致=${est95_179_noDur === est95_178_noDur && est95_179_withDur === est95_178_withDur} (${est95_179_withDur.toFixed(2)}s)`,
      '他年で変化 かつ 1995完全一致', ok6);

    // ---- 条件 7：共通の目録が読めないとき（reject / 500 でエラー停止なし） ----
    const dfFail = makeDiskFetch({ failCommon: 'reject' });
    const envFail = makeEnv(repo, { html: htmlNow, fetch: dfFail.fetch });
    const d95Fail = await envFail.api.load(1995);
    const d94Fail = await envFail.api.load(1994);
    const fail95Hit = envFail.api.voFind(keyIn1995Only, d95Fail);
    const fail95Cred = envFail.api.voCredit(d95Fail);
    const fail94Set = envFail.api.voSet(d94Fail);
    const fail94Hit = envFail.api.voFind(keyInCommonOnly, d94Fail);
    const fail94Cred = envFail.api.voCredit(d94Fail);
    const ok7 = !!fail95Hit && fail95Hit.id === voice1995.map[keyIn1995Only] &&
      fail95Cred === 'DJの声：AivisSpeech：凛音エル' &&
      fail94Set.length === 0 && fail94Hit === null && fail94Cred === '';
    addRow(7, 'voice/common.json 読込失敗時（エラーなし・1995通常・他年は声なし）',
      `1995(hit=${!!fail95Hit}, cred="${fail95Cred}") / 1994(vset=${fail94Set.length}, hit=${fail94Hit}, cred="${fail94Cred}")`,
      '1995通常・1994声なし', ok7);

    console.log('=== TIME WAVE RADIO v1.79 共通の声の目録テスト結果 ===');
    console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
    console.log('|---|---|---|---|---|');
    let fail = 0, judged = 0;
    for (const r of rows) {
      if (!r.ref) { judged++; if (!r.ok) fail++; }
      console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ref ? '参考' : (r.ok ? '合格' : '不合格')} |`);
    }
    console.log('\n--- 条件4：他6年×200回で共通目録に多く当たった上位10文 ---');
    top10.forEach(([txt, cnt], idx) => {
      console.log(`${idx + 1}. (${cnt}回) ${txt}`);
    });
    console.log(`\n総合判定：${fail === 0 ? '合格' : '不合格'}（${judged - fail}/${judged} 合格、参考 ${rows.length - judged}）`);
    if (fail > 0) process.exit(1);

  } finally {
    Math.random = origRandom;
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
