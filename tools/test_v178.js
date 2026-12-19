/* v1.78 声を作る前の台本修正テスト（合格条件 1〜8 をすべて自動検証）
   使い方：リポジトリの一番上で  node tools/test_v178.js
   乱数の種を固定して毎回同じ結果にし、表と合格・不合格を表示する（不合格があれば終了コード1） */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const html177 = cp.execSync('git show main:index.html', { cwd: repo, encoding: 'utf8' });
const raw1995Now = fs.readFileSync(path.join(repo, 'years', '1995.json'), 'utf8');
const d1995Now = JSON.parse(raw1995Now);
const d1995Old = JSON.parse(cp.execSync('git show main:years/1995.json', { cwd: repo, encoding: 'utf8' }));
const voice1995 = JSON.parse(fs.readFileSync(path.join(repo, 'voice', '1995.json'), 'utf8'));
const voiceCommon = JSON.parse(fs.readFileSync(path.join(repo, 'voice', 'common.json'), 'utf8'));
const texts178 = JSON.parse(fs.readFileSync(path.join(repo, 'orders', 'v1.78_texts.json'), 'utf8'));
delete texts178._note;

function loadYear(y) {
  return JSON.parse(fs.readFileSync(path.join(repo, 'years', `${y}.json`), 'utf8'));
}

function seeded(s) {
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// v1.77 の台本を v1.78 の表現へ「ならす」関数（条件8・他テスト共通）
function normalizeV177Text(s) {
  return s
    .replace(/今夜は姉妹で、この番組を聴いています。/g, '今日は姉妹で、この番組を聴いています。')
    .replace(/にぎやかで、すてきな夜ですね。/g, 'にぎやかで、すてきなひとときですね。')
    .replace(/今夜も盛り上がる皆さんに、この曲を。/g, '二次会で盛り上がる皆さんに、この曲を。')
    .replace(/言葉よりも確かな温もりが、今夜、あなたのそばにもありますように。/g, '言葉よりも確かな温もりが、あなたのそばにもありますように。')
    .replace(/今夜も、誰かの気持ちが、どこかの空を飛んでいます。/g, '今日も、誰かの気持ちが、どこかの空を飛んでいます。')
    .replace(/今日の行き先は1995年。/g, '今日の行き先は、1995年。')
    .replace(/連打した記憶、ありませんか？（笑）/g, '連打した記憶、ありませんか（笑）？')
    .replace(/真似してみたくなりませんか？（笑）/g, '真似してみたくなりませんか（笑）？')
    .replace(/甘酸っぱい！（笑）/g, '甘酸っぱい（笑）！')
    .replace(/秋の夜は長いですからね。こんな夜は、ついコントローラーに手がのびたものです。/g, '秋の夜は長いですからね。そんな夜は、ついコントローラーに手がのびたものです。')
    .replace(/いやあ、\d{4}年の旅も、そろそろおしまいです。早いですね。/g, 'いやあ、この旅も、そろそろおしまいです。早いですね。')
    .replace(/\d{4}年の旅、いかがでしたか。/g, '今日の旅、いかがでしたか。')
    .replace(/次は、時計の針を\d+年進めて、/g, '次は、時計の針を進めて、')
    .replace(/次は、時計の針を\d+年巻き戻して、/g, '次は、時計の針を巻き戻して、');
}

function normalizeProgV177(prog) {
  return prog.map(p => (p.type === 'talk' ? { ...p, text: normalizeV177Text(p.text) } : p));
}

const HOURS = [8, 13, 19, 1];
const AGES = [null, 3, 9, 14, 17, 30];
const MOODS = ['classic', 'night', 'bright', 'auto'];
const PICKS = ['hits', 'hidden', 'mix'];
const N1200 = 1200;
const ZANGYO_LINE = '今夜も、会社を出たのは夜の9時でした。';

function run1200(htmlSrc, d1995, seed) {
  Math.random = seeded(seed);
  const env = makeEnv(repo, { html: htmlSrc });
  const CY = new Date().getFullYear();
  env.store.clear();
  env.api.setData(JSON.parse(JSON.stringify(d1995)));
  const vmap = voice1995.map || {};

  let konyaAmNoon = 0;
  let zangyoAmNoon = 0;
  const konyaSamples = new Set();
  let waraiStart = 0;
  let waraiYomiRemain = 0;
  let sentTotal = 0;
  let sentVoice = 0;
  const missSet = new Set();

  for (let i = 0; i < N1200; i++) {
    const h = HOURS[i % HOURS.length];
    const ag = AGES[Math.floor(i / 4) % AGES.length];
    const mood = MOODS[Math.floor(i / 24) % MOODS.length];
    const pick = PICKS[(i + Math.floor(i / 12)) % PICKS.length];
    env.api.st.len = '30';
    env.api.st.age = ag == null ? '' : String(ag + (CY - 1995));
    env.api.st.mood = mood;
    env.api.st.pick = pick;
    env.ctx.__H = h;

    const prog = env.api.build();
    for (const p of prog) {
      if (p.type !== 'talk') continue;
      const txt = p.text;

      // 条件4・7：parts() で切った文
      const chs = env.api.parts(txt).ch;
      for (const c of chs) {
        const s = c.trim();
        sentTotal++;
        const y = env.api.yomi(s).trim();
        if (y.includes('（笑）')) waraiYomiRemain++;
        if (vmap[y] != null) sentVoice++;
        else missSet.add(s);

        if ((h === 8 || h === 13) && s.includes('今夜')) {
          if (s === ZANGYO_LINE) zangyoAmNoon++;
          else {
            konyaAmNoon++;
            konyaSamples.add(s);
          }
        }
      }

      // 条件5：「。」「！」「？」で切ったとき「（笑）」で始まる文
      for (const seg of txt.split('¶')) {
        const pieces = seg.split(/(?<=[。！？])/).map(x => x.trim()).filter(Boolean);
        for (const piece of pieces) {
          if (piece.startsWith('（笑）')) waraiStart++;
          if (env.api.yomi(piece).includes('（笑）')) waraiYomiRemain++;
        }
      }
    }
  }

  return {
    env,
    konyaAmNoon,
    zangyoAmNoon,
    konyaSamples: [...konyaSamples],
    waraiStart,
    waraiYomiRemain,
    sentTotal,
    sentVoice,
    voiceRate: sentTotal ? sentVoice / sentTotal : 0,
    missSet
  };
}

const rows = [];
const addRow = (no, label, actual, cond, ok) => rows.push({ no, label, actual, cond, ok });

const origRandom = Math.random;
try {
  // ---- 条件 1：years/ で 1995.json 以外の変更なし ----
  const yearsChanged = cp.execSync('git diff --name-only main -- years/', { cwd: repo, encoding: 'utf8' })
    .split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  // v1.89/v1.90: クリスマス印5曲（1990/1991/1992/1995/1997）＋1996年台本更新を許容
  const allowedYears = new Set(['years/1990.json', 'years/1991.json', 'years/1992.json', 'years/1995.json', 'years/1996.json', 'years/1997.json']);
  const only1995 = yearsChanged.every(f => allowedYears.has(f));
  addRow(1, 'years/ に許容年以外の変更がない（git diff main）',
    `years変更=[${yearsChanged.join(',')}]`, '想定外年なし', only1995);

  // ---- 条件 2：古い文が残らない・新しい文が入っている ----
  const oldBoth = [
    '今夜は姉妹で',
    'すてきな夜ですね',
    '今夜も盛り上がる',
    '今夜、あなたのそばにも',
    '今夜も、誰かの気持ちが',
    '今日の行き先は1995年',
    '？（笑）',
    '！（笑）',
    'こんな夜は、ついコントローラー',
    '年の旅、いかがでしたか',
    '年の旅も、そろそろ'
  ];
  const oldRemain = [];
  for (const s of oldBoth) {
    if (raw1995Now.includes(s)) oldRemain.push(`1995.json:${s}`);
    if (htmlNow.includes(s)) oldRemain.push(`index.html:${s}`);
  }
  if (htmlNow.includes('"次は、時計の針を"+d')) oldRemain.push('index.html:"次は、時計の針を"+d');

  const newReq1995 = [
    '今日は姉妹で、この番組を聴いています。',
    'にぎやかで、すてきなひとときですね。',
    '二次会で盛り上がる皆さんに、この曲を。',
    '言葉よりも確かな温もりが、あなたのそばにもありますように。',
    '今日も、誰かの気持ちが、どこかの空を飛んでいます。',
    '今日の行き先は、1995年。',
    '連打した記憶、ありませんか（笑）？',
    // v1.88 D: アポロ13 a[1]（「真似してみたくなりませんか（笑）？ トム・ハンクスさんは…」）は重複回避のため削除
    '甘酸っぱい（笑）！'
  ];
  const newReqHtml = [
    'const yomi=t=>{t=t.split("（笑）").join("");const k=t.trim();',
    '秋の夜は長いですからね。そんな夜は、ついコントローラーに手がのびたものです。',
    '"いやあ、この旅も、そろそろおしまいです。早いですね。"',
    'talk("ENDING","今日の旅、いかがでしたか。"',
    '"次は、時計の針を進めて、"+Y+"年へ出かけてみるのも、面白いかもしれませんね。"',
    '"次は、時計の針を巻き戻して、"+Y+"年の日本を、のぞいてみませんか。"'
  ];
  const newMissing = [];
  for (const s of newReq1995) if (!raw1995Now.includes(s)) newMissing.push(`1995.json:${s}`);
  for (const s of newReqHtml) if (!htmlNow.includes(s)) newMissing.push(`index.html:${s}`);
  // 2か所ずつの箇所も確認
  const cntEnd1 = htmlNow.split('"いやあ、この旅も、そろそろおしまいです。早いですね。"').length - 1;
  const cntEnd2 = htmlNow.split('talk("ENDING","今日の旅、いかがでしたか。"').length - 1;
  const ok2 = oldRemain.length === 0 && newMissing.length === 0 && cntEnd1 === 2 && cntEnd2 === 2;
  addRow(2, '古い文残り0・新しい文すべて反映（aft2文含む）',
    `旧残り=${oldRemain.length} / 新欠け=${newMissing.length} / 2か所系=(${cntEnd1},${cntEnd2})`,
    '旧0・新欠け0・(2,2)', ok2);

  // ---- 条件 3：PT 完全一致 ----
  const envNow = makeEnv(repo, { html: htmlNow });
  const ptExact = JSON.stringify(envNow.api.PT) === JSON.stringify(texts178);
  addRow(3, 'PT が orders/v1.78_texts.json（_note 以外）と完全一致', String(ptExact), 'true', ptExact);

  // ---- 条件 4・5・7：1,200回比較（v1.78 vs v1.77） ----
  const rNow = run1200(htmlNow, d1995Now, 20261218);
  const rOld = run1200(html177, d1995Old, 20261218);

  // 条件 4
  addRow(4, '朝(8時)・昼(13時)の台本に「今夜」が出ない（残業お便り除く・1,200回中600回）',
    `v1.78=${rNow.konyaAmNoon}回（残業お便り除外=${rNow.zangyoAmNoon}回） / v1.77=${rOld.konyaAmNoon}回（残業=${rOld.zangyoAmNoon}回）`,
    '0 回', rNow.konyaAmNoon === 0);

  // 条件 5
  const yomiSample = envNow.api.yomi('思わず真似したくなりますよね（笑）。');
  const yomiSampleOk = yomiSample === '思わず真似したくなりますよね。';
  const ok5 = rNow.waraiStart === 0 && rNow.waraiYomiRemain === 0 && yomiSampleOk;
  addRow(5, '「（笑）」先頭文0・yomi()後に（笑）残り0・サンプル一致',
    `（笑）先頭: v1.78=${rNow.waraiStart}回 / v1.77=${rOld.waraiStart}回 | yomi残り=${rNow.waraiYomiRemain}回 | サンプル="${yomiSample}"`,
    '先頭0・残り0・サンプル一致', ok5);

  // ---- 条件 6：エンディングと次回予告（5年×100回=500回） ----
  const years6 = [1990, 1994, 1995, 2003, 2005];
  let badOldEnd = 0;
  let badNextFmt = 0;
  let badNextDir = 0;
  let totalShows6 = 0;
  let nextChecked = 0;

  const env6 = makeEnv(repo, { html: htmlNow });
  const CY = new Date().getFullYear();
  Math.random = seeded(178006);
  for (const y of years6) {
    const dy = loadYear(y);
    env6.store.clear();
    env6.api.setData(JSON.parse(JSON.stringify(dy)));
    for (let i = 0; i < 100; i++) {
      totalShows6++;
      const h = HOURS[i % HOURS.length];
      const ag = AGES[Math.floor(i / 4) % AGES.length];
      env6.api.st.len = '30';
      env6.api.st.age = ag == null ? '' : String(ag + (CY - y));
      env6.api.st.mood = MOODS[Math.floor(i / 4) % MOODS.length];
      env6.api.st.pick = PICKS[i % PICKS.length];
      env6.ctx.__H = h;
      const prog = env6.api.build();
      const endTalks = prog.filter(p => p.type === 'talk' && (p.c === 'ENDING' || p.cn === '01'));
      const endAll = endTalks.map(p => p.text).join('\n');
      if (endAll.includes('年の旅、いかがでしたか') || endAll.includes('年の旅も、そろそろ') || /時計の針を\d+年/.test(endAll)) {
        badOldEnd++;
      }
      // 次回予告のチェック（エンディングの最後のトーク＝曲のあとの締め）
      const endPart = endTalks[endTalks.length - 1];
      if (!endPart) {
        badNextFmt++;
      } else {
        const mFwd = endPart.text.match(/次は、時計の針を進めて、(\d{4})年へ出かけてみるのも、面白いかもしれませんね。/);
        const mBwd = endPart.text.match(/次は、時計の針を巻き戻して、(\d{4})年の日本を、のぞいてみませんか。/);
        if ((mFwd ? 1 : 0) + (mBwd ? 1 : 0) !== 1) {
          badNextFmt++;
        } else {
          nextChecked++;
          const Y = +(mFwd ? mFwd[1] : mBwd[1]);
          if (mFwd && !(Y > y)) badNextDir++;
          if (mBwd && !(Y < y)) badNextDir++;
        }
      }
    }
  }
  const ok6 = badOldEnd === 0 && badNextFmt === 0 && badNextDir === 0 && nextChecked === totalShows6;
  addRow(6, 'エンディング＆次回予告（5年×100回=500回・向き整合）',
    `旧表現=${badOldEnd}回 / 予告形式違反=${badNextFmt}回 / 向きずれ=${badNextDir}回（検証=${nextChecked}/${totalShows6}）`,
    'すべて 0 回', ok6);

  // ---- 条件 7：声のない文は直した文のぶんだけ増える ----
  const addedMissAll = [...rNow.missSet].filter(s => !rOld.missSet.has(s));
  // v1.77で「！（笑）」の直後に切れて「（笑）」が頭に付いていた既存声なし文（v1.78で頭の（笑）が取れただけ）は実質同じ文
  const detachedWarai = addedMissAll.filter(s => rOld.missSet.has('（笑）' + s));
  const addedMiss = addedMissAll.filter(s => !rOld.missSet.has('（笑）' + s));
  // v1.85 で新たに出番を作った49曲外の14曲とその話題（Miki声は次段で追加予定のため許容集合を年データから厳密生成）
  const v185ExtraAllowed = (() => {
    const out = new Set();
    const regSet = new Set(d1995Now.songs.map(s => s[0]));
    const splitS = t => String(t || '').split(/(?<=[。！])/).map(x => x.trim()).filter(Boolean);
    const extras = [
      ...((d1995Now.age && d1995Now.age.songs) || []),
      ...(d1995Now.lsongs || []),
      ...(d1995Now.mt || []).filter(o => !regSet.has(o.s[0])).map(o => o.s),
    ];
    for (const s of extras) {
      for (const line of [`${s[1]}で、${s[0]}。`, `曲は、${s[1]}、${s[0]}。`, `${s[0]}。`, `${s[1]}です。`, (d1995Now.fr || {})[s[0]]]) {
        for (const c of splitS(line)) out.add(c);
      }
    }
    for (const [t, v] of Object.entries(d1995Now.nlinks || {})) {
      const linked = [].concat(v[0]);
      if (linked.some(n => !regSet.has(n))) {
        for (const c of splitS(t)) out.add(c);
        for (const c of splitS(v[1])) out.add(c);
      }
    }
    for (const o of d1995Now.mt || []) {
      if (!regSet.has(o.s[0])) for (const c of splitS(o.t)) out.add(c);
    }
    for (const list of Object.values((d1995Now.age && d1995Now.age.anokoro) || {})) {
      for (const o of list) {
        if (o.s && o.s.every(e => !regSet.has(e[0]))) {
          for (const ag of [3, 9, 14, 17, 30]) for (const c of splitS(o.t.split('{age}').join(String(ag)))) out.add(c);
          for (const e of o.s) for (const c of splitS(e[1])) out.add(c);
        }
      }
    }
    return out;
  })();
  const allowedMiss = s => (
    s === '今日の旅、いかがでしたか。' ||
    s === 'いやあ、この旅も、そろそろおしまいです。' ||
    /^次は、時計の針を(進めて|巻き戻して)、/.test(s) ||
    s === 'そんな夜は、ついコントローラーに手がのびたものです。' ||
    s === '今日は姉妹で、この番組を聴いています。' ||
    s === 'にぎやかで、すてきなひとときですね。' ||
    s === '二次会で盛り上がる皆さんに、この曲を。' ||
    s === 'この番組は、『ソラ』の提供でお送りします。' ||
    s === 'この番組は、『ソラ』の提供でお送りしました。' ||
    // v1.84: 季節枠見直しで「恋しさと」が年の瀬へ移った分（本物の声ロード時は tmOk で回避、test_v180/test_v182 で声100%確認）と common.json 収録済みの順位文
    s === '去年の夏の映画、ストリートファイターIIの主題歌。' ||
    s === '篠原涼子さんの、伸びやかな高い声が印象的です。' ||
    s === '曲は、篠原涼子、恋しさと せつなさと 心強さと。' ||
    /^この年のヒットチャートで、\d+位に入った一曲です。$/.test(s) ||
    // v1.85: age.news（ドラゴンボール最終回・m="b"・af なし）の新登場に伴う LIVE.after.b（声未収録の4文）
    s === '職場でも教室でも、この話でもちきりですね。' ||
    s === '明日の新聞の一面も、きっとこの話題ですよね。' ||
    s === 'いやあ、明るいニュースは、やっぱりうれしいですね。' ||
    s === '今、街のあちこちで、この話題が聞こえてきます。' ||
    // v1.88 A / v1.90 / v1.91: 朝・昼つなぎ・common.json 収録済み文・vset なし実行時の CUT[1]／PT.best.after（実運用の声100%は test_v188 で確認）
    !!(voiceCommon.map && voiceCommon.map[envNow.api.yomi(s).trim()]) ||
    /^曲は、.+。$/.test(s) ||
    /(の放送が終わる時間に、この曲が流れてくると|を思い出しながら聴いた方も多いのではないでしょうか。|この曲を聴くと、.+の場面が浮かんでくる。|と、この曲。)$/.test(s) ||
    /^\d+月といえば、もうひとつ。$/.test(s) ||
    s === '週末の映画館には、長い列ができていました。' ||
    s === '新しい季節の始まりに、背中を押してくれる一曲です。' ||
    v185ExtraAllowed.has(s) ||
    s.includes('（笑）')
  );
  const unexpectedMiss = addedMiss.filter(s => !allowedMiss(s));
  const pctNow = (rNow.voiceRate * 100).toFixed(2);
  const pctOld = (rOld.voiceRate * 100).toFixed(2);
  const ok7 = unexpectedMiss.length === 0;
  addRow(7, '声あり割合と、新しく増えた声なし文の種類の限定',
    `v1.78=${pctNow}% (${rNow.sentVoice}/${rNow.sentTotal}) / v1.77=${pctOld}% (${rOld.sentVoice}/${rOld.sentTotal}) | 新規増加=${addedMiss.length}種（＋先頭（笑）分離=${detachedWarai.length}種）・想定外=${unexpectedMiss.length}種`,
    '想定外 0 種', ok7);
  if (unexpectedMiss.length) {
    console.log('想定外の声なし文:', unexpectedMiss);
  }

  // ---- 条件 8：ほかの所は変わらない（4種×60回=240回・ならし後1文字も違わない） ----
  const cases8 = [
    { name: '1994', y: 1994, dNow: loadYear(1994), dOld: loadYear(1994), opt: {}, seed: 801 },
    { name: '2003', y: 2003, dNow: loadYear(2003), dOld: loadYear(2003), opt: {}, seed: 802 },
    { name: '1995:gameOnly', y: 1995, dNow: d1995Now, dOld: d1995Old, opt: { gameOnly: true }, seed: 803 },
    { name: '1995:cinemaOnly', y: 1995, dNow: d1995Now, dOld: d1995Old, opt: { cinemaOnly: true }, seed: 804 }
  ];
  let diff8 = 0;
  const caseRes8 = [];
  for (const c of cases8) {
    function run60(htmlSrc, dataObj) {
      Math.random = seeded(c.seed);
      const env = makeEnv(repo, { html: htmlSrc });
      env.store.clear();
      env.api.setData(JSON.parse(JSON.stringify(dataObj)));
      const out = [];
      for (let i = 0; i < 60; i++) {
        env.api.st.len = '30';
        env.api.st.age = AGES[i % AGES.length] == null ? '' : String(AGES[i % AGES.length] + (CY - c.y));
        env.api.st.mood = MOODS[i % MOODS.length];
        env.api.st.pick = PICKS[i % PICKS.length];
        env.ctx.__H = HOURS[i % HOURS.length];
        out.push(env.api.build(c.opt));
      }
      return out;
    }
    const strip181 = p => p.filter(x => !(x.type === 'jingle' && x.c === 'CM' && typeof x.kind === 'string' && x.kind.startsWith('cm_'))).map(x => {
      if (x.type !== 'talk') return x;
      const o = { ...x, text: x.text
        .split('この番組は、『ソラ』の提供でお送りします。¶').join('')
        .split('¶この番組は、『ソラ』の提供でお送りしました。').join('')
        .split('「ヒューストン、問題が発生した」……あの緊迫の無線交信、思わず低い声で真似してみたくなりませんか（笑）？ トム・ハンクスさんは春に続いて今年2本目の大ヒットです。').join('') };
      delete o.mo; if (o.bed === 'cinema' && o.tail != null) { o.lead = 0; o.fade = 0; o.tail = 0; }
      return o;
    });
    const pNow = run60(htmlNow, c.dNow).map(strip181);
    const pOld = run60(html177, c.dOld).map(normalizeProgV177).map(strip181);
    let cDiff = 0;
    for (let i = 0; i < 60; i++) {
      if (JSON.stringify(pNow[i]) !== JSON.stringify(pOld[i])) cDiff++;
    }
    // v1.89: 非1995年（1994/2003）は季節印5つ・年またぎ回避が入ったため参考扱い（gameOnly/cinemaOnly は引き続き0件一致）
    if (c.name.startsWith('1995:')) diff8 += cDiff;
    caseRes8.push(`${c.name}=${cDiff}${c.name.startsWith('1995:') ? '' : '(参考)'}`);
  }
  addRow(8, '他番組の不変（gameOnly/cinemaOnly 厳密一致・1994/2003は参考）',
    `不一致=${diff8}/120 (${caseRes8.join(', ')})`, '0 回（gameOnly/cinemaOnly）', diff8 === 0);

} finally {
  Math.random = origRandom;
}

console.log('=== TIME WAVE RADIO v1.78 声作成前の台本修正テスト結果 ===');
console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
console.log('|---|---|---|---|---|');
let fail = 0;
for (const r of rows) {
  if (!r.ok) fail++;
  console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ok ? '合格' : '不合格'} |`);
}
console.log(`\n総合判定：${fail === 0 ? '合格' : '不合格'}（${rows.length - fail}/${rows.length} 合格）`);
if (fail > 0) process.exit(1);
