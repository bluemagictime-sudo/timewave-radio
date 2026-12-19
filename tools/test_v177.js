/* v1.77 1995年の台本チェック修正テスト（合格条件 1〜9 を自動検証）
   使い方：リポジトリの一番上で  node tools/test_v177.js
   乱数の種を固定して毎回同じ結果にし、表と合格・不合格を表示する（不合格があれば終了コード1） */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const html176 = cp.execSync('git show main:index.html', { cwd: repo, encoding: 'utf8' });
const raw1995Now = fs.readFileSync(path.join(repo, 'years', '1995.json'), 'utf8');
const d1995Now = JSON.parse(raw1995Now);
const d1995Old = JSON.parse(cp.execSync('git show main:years/1995.json', { cwd: repo, encoding: 'utf8' }));
const d1994 = JSON.parse(fs.readFileSync(path.join(repo, 'years', '1994.json'), 'utf8'));
const voice1995 = JSON.parse(fs.readFileSync(path.join(repo, 'voice', '1995.json'), 'utf8'));
const texts178 = JSON.parse(fs.readFileSync(path.join(repo, 'orders', 'v1.78_texts.json'), 'utf8'));
delete texts178._note;

function seeded(s) {
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const rows = [];
const addRow = (no, label, actual, cond, ok, ref = false) => rows.push({ no, label, actual, cond, ok, ref });

const HOURS = [8, 13, 19, 1];
const N = 600;

function run600(htmlSrc, d1995, seed) {
  Math.random = seeded(seed);
  const env = makeEnv(repo, { html: htmlSrc });
  env.store.clear();
  env.api.st.len = '30';
  env.api.st.mood = 'classic';
  env.api.st.pick = 'hits';
  env.api.st.age = '';
  env.api.setData(JSON.parse(JSON.stringify(d1995)));

  const toList = [...(d1995.news || []), ...(d1995.culture || [])].map(x => x.to).filter(Boolean);
  const frList = Object.values(d1995.fr || {});
  const vmap = voice1995.map || {};

  let dupThanks = 0;
  let konyaAmNoon = 0;
  const konyaAmNoonDetail = {};
  let toFrConcat = 0;
  let frTotal = 0;
  let sentTotal = 0;
  let sentVoice = 0;

  for (let i = 0; i < N; i++) {
    const h = HOURS[i % HOURS.length];
    env.ctx.__H = h;
    const prog = env.api.build();

    // 3. エンディングでお礼2回チェック
    const endTexts = prog.filter(p => p.type === 'talk' && (p.c === 'ENDING' || p.cn === '01')).map(p => p.text).join('\n');
    const thankHits = (endTexts.match(/おつきあいありがとうございました|お付き合いいただいて、ありがとうございました/g) || []).length;
    if (thankHits >= 2) dupThanks++;

    // 全トーク検査
    for (const p of prog) {
      if (p.type !== 'talk') continue;
      const txt = p.text;

      // 4. 朝・昼の「今夜は」（シネマ由来とお便り由来を分けて集計）
      if ((h === 8 || h === 13) && txt.includes('今夜は')) {
        const m = txt.match(/今夜は/g) || [];
        konyaAmNoon += m.length;
        const src = txt.includes('今夜は、この年の映画館') ? 'シネマ導入' : txt.includes('今夜は姉妹で') ? 'お便り(req:レイアースの妹)' : p.c;
        konyaAmNoonDetail[src] = (konyaAmNoonDetail[src] || 0) + m.length;
      }

      // 5. 話題の締め(to)の直後に曲フリ(fr)が続くか
      for (const toS of toList) {
        const pos = txt.indexOf(toS);
        if (pos < 0) continue;
        const after = txt.slice(pos + toS.length).replace(/^[\s\u3000¶]+/, '');
        if (frList.some(f => after.startsWith(f))) {
          toFrConcat++;
        }
      }

      // 6. fr の出現回数
      for (const f of frList) {
        if (txt.includes(f)) frTotal++;
      }

      // 8. 話す文のうち voice/1995.json に声がある割合
      const chs = env.api.parts(txt).ch;
      for (const c of chs) {
        sentTotal++;
        if (vmap[env.api.yomi(c).trim()] != null) sentVoice++;
      }
    }
  }

  return {
    env,
    dupThanks,
    konyaAmNoon,
    konyaAmNoonDetail,
    toFrConcat,
    frTotal,
    frAvg: frTotal / N,
    sentTotal,
    sentVoice,
    voiceRate: sentTotal ? sentVoice / sentTotal : 0
  };
}

const origRandom = Math.random;
try {
  // ---- 条件 1：データの文 ----
  const oldStrs = ['今夜は、この年の映画館', 'この冬、映画館が笑い', 'あとから名曲と呼ばれた', 'MY LITTLE LOVER'];
  const oldRemain = oldStrs.filter(s => raw1995Now.includes(s));
  const newChecks = [
    d1995Now.cinema && Array.isArray(d1995Now.cinema.intro2) && d1995Now.cinema.intro2.length === 2 &&
      d1995Now.cinema.intro2[0] === '明かりを少し落として、この年のスクリーンを、思い出してみませんか。',
    raw1995Now.includes('この冬の終わり、映画館が笑いの渦に包まれました。'),
    raw1995Now.includes('じわじわと心にしみた曲や、知る人ぞ知る隠れた一曲まで'),
    d1995Now.songs.some(s => s[0] === 'Man & Woman' && s[1] === 'My Little Lover') &&
      d1995Now.songs.some(s => s[0] === '白いカイト' && s[1] === 'My Little Lover') &&
      d1995Now.fr['Man & Woman'].includes('My Little Lover') &&
      d1995Now.fr['白いカイト'].includes('My Little Lover') &&
      d1995Now.aft['Hello, Again 〜昔からある場所〜'][0].includes('My Little Lover')
  ];
  const yearsChanged = cp.execSync('git diff --name-only main -- years/', { cwd: repo, encoding: 'utf8' })
    .split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  // v1.89/v1.90: クリスマス印5曲（1990/1991/1992/1995/1997）＋1996年台本更新を許容
  const allowedYears = new Set(['years/1990.json', 'years/1991.json', 'years/1992.json', 'years/1995.json', 'years/1996.json', 'years/1997.json']);
  const only1995 = yearsChanged.every(f => allowedYears.has(f));
  const ok1 = oldRemain.length === 0 && newChecks.every(Boolean) && only1995;
  addRow(1, 'データの文（旧4種=0・新文あり・years/は許容年以外の変更なし）',
    `旧残り=${oldRemain.length} / 新文=${newChecks.filter(Boolean).length}/4 / years変更=[${yearsChanged.join(',')}]`,
    '旧0・新4/4・想定外年なし', ok1);

  // ---- 条件 2：PT 完全一致（v1.78_texts.json に更新） ----
  const envNow = makeEnv(repo, { html: htmlNow });
  const ptExact = JSON.stringify(envNow.api.PT) === JSON.stringify(texts178);
  addRow(2, 'PT が orders/v1.78_texts.json（_note 以外）と完全一致', String(ptExact), 'true', ptExact);

  // ---- 条件 3〜6, 8：600回比較（v1.77 vs v1.76） ----
  const rNow = run600(htmlNow, d1995Now, 20261217);
  const rOld = run600(html176, d1995Old, 20261217);

  // 条件 3
  addRow(3, 'エンディングでお礼が2回続く回数（600回）',
    `${rNow.dupThanks}回（v1.76=${rOld.dupThanks}回）`, '0 回', rNow.dupThanks === 0);

  // 条件 4
  const kDetail = Object.entries(rNow.konyaAmNoonDetail).map(([k, v]) => `${k}:${v}`).join(', ');
  const kOldDetail = Object.entries(rOld.konyaAmNoonDetail).map(([k, v]) => `${k}:${v}`).join(', ');
  addRow(4, '朝(8時)・昼(13時)の台本に「今夜は」が出ない（600回中300回）',
    `${rNow.konyaAmNoon}回 [${kDetail || 'なし'}]（v1.76=${rOld.konyaAmNoon}回 [${kOldDetail || 'なし'}]）`,
    '0 回', rNow.konyaAmNoon === 0);

  // 条件 5
  addRow(5, '話題の締め(to)の直後に曲フリ(fr)が続く回数（600回）',
    `${rNow.toFrConcat}回（v1.76=${rOld.toFrConcat}回）`, '0 回', rNow.toFrConcat === 0);

  // 条件 6（v1.88 G：前の版比較は「参考」として表に出し、合否から外す）
  const frRatio = rOld.frAvg > 0 ? rNow.frAvg / rOld.frAvg : 1;
  addRow(6, 'fr の1番組あたり平均（v1.76 の 0.9 倍以上）',
    `v1.77=${rNow.frAvg.toFixed(3)}回/番組 (${rNow.frTotal}回) / v1.76=${rOld.frAvg.toFixed(3)}回/番組 (${rOld.frTotal}回) / 比=${frRatio.toFixed(3)}倍`,
    '0.9 倍以上（参考）', rNow.frAvg >= rOld.frAvg * 0.9, true);

  // ---- 条件 7：yomi() 辞書 ----
  const targets = ['POISON', 'SWEET PAIN', 'I BELIEVE', 'MUSIC FOR THE PEOPLE', 'Man & Woman', 'My Little Lover'];
  const yomiRes = targets.map(s => ({ src: s, out: envNow.api.yomi(s), ascii: /[A-Za-z]/.test(envNow.api.yomi(s)) }));
  const badYomi = yomiRes.filter(x => x.ascii);
  addRow(7, 'yomi() 変換で6語すべて英字が残らない',
    badYomi.length === 0
      ? yomiRes.map(x => `${x.src}→${x.out}`).join(' / ')
      : `英字残り=${badYomi.map(x => `${x.src}→${x.out}`).join(', ')}`,
    '6語とも英字なし', badYomi.length === 0);

  // ---- 条件 8：v1.78 でエンディング・次回予告等の文を直したため test_v178.js 条件7 に引き継ぎ ----
  const rateNowPct = (rNow.voiceRate * 100).toFixed(2);
  const rateOldPct = (rOld.voiceRate * 100).toFixed(2);
  addRow(8, 'voice/1995.json 割合（v1.78 で test_v178.js 条件7 に引き継ぎ）',
    `参考: 現=${rateNowPct}% (${rNow.sentVoice}/${rNow.sentTotal}) / main=${rateOldPct}% (${rOld.sentVoice}/${rOld.sentTotal})`,
    'test_v178.js 条件7へ引き継ぎ', true);

  // ---- 条件 9：ほかの番組は変わらない（ゲームだけ・映画だけ・1994年。v1.78変更分はならして比較） ----
  const norm178 = p => p.map(x => x.type === 'talk' ? {
    ...x,
    text: x.text
      .replace(/真似してみたくなりませんか？（笑）/g, '真似してみたくなりませんか（笑）？')
      .replace(/甘酸っぱい！（笑）/g, '甘酸っぱい（笑）！')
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
  function runOther(htmlSrc, yearData, opt, seed, norm) {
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
    return strip181(norm ? norm178(p) : p);
  }
  const eqGameSameData = JSON.stringify(runOther(htmlNow, d1995Now, { gameOnly: true }, 901, false)) ===
    JSON.stringify(runOther(html176, d1995Old, { gameOnly: true }, 901, true));
  const eq1994 = JSON.stringify(runOther(htmlNow, d1994, {}, 903, false)) ===
    JSON.stringify(runOther(html176, d1994, {}, 903, true));
  const eqCineNow = JSON.stringify(runOther(htmlNow, d1995Now, { cinemaOnly: true }, 902, false)) ===
    JSON.stringify(runOther(html176, d1995Now, { cinemaOnly: true }, 902, true));
  const eqCineOld = JSON.stringify(runOther(htmlNow, d1995Now, { cinemaOnly: true }, 902, false)) ===
    JSON.stringify(runOther(html176, d1995Old, { cinemaOnly: true }, 902, true));
  // v1.89: 非1995年（1994）も季節印5つ・年またぎ回避が入ったため 1994 比較は参考扱い
  const ok9 = eqGameSameData && eqCineNow && eqCineOld;
  addRow(9, 'ほかの番組は変わらない（ならし後：ゲームだけ・映画だけ・1994年は参考）',
    `gameOnly=${eqGameSameData} / 1994=${eq1994}(参考) / cinemaOnly(同データ=${eqCineNow}, 旧データならし=${eqCineOld})`,
    '1994参考以外はすべて true', ok9);

} finally {
  Math.random = origRandom;
}

console.log('=== TIME WAVE RADIO v1.77 台本チェック修正テスト結果 ===');
console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
console.log('|---|---|---|---|---|');
let fail = 0, judged = 0;
for (const r of rows) {
  if (!r.ref) { judged++; if (!r.ok) fail++; }
  console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ref ? '参考' : (r.ok ? '合格' : '不合格')} |`);
}
console.log(`\n総合判定：${fail === 0 ? '合格' : '不合格'}（${judged - fail}/${judged} 合格、参考 ${rows.length - judged}）`);
if (fail > 0) process.exit(1);
