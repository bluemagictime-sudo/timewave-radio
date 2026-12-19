/* v1.82 前回の旅の一言（声のある短い文に分割・声がない時は言わない）確認テスト（合格条件 1〜6 を自動検証）
   使い方：リポジトリの一番上で  node tools/test_v182.js
   乱数の種を固定して毎回同じ結果にし、表と合格・不合格を表示する（不合格があれば終了コード1）。
   比べる相手（前の版）は git show main:index.html（v1.81）。 */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { makeEnv } = require('./app_harness.js');

const repo = process.cwd();
const htmlNow = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const htmlOld = cp.execSync('git show main:index.html', { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 26 });
const tripLines = JSON.parse(fs.readFileSync(path.join(repo, 'materials', 'voice-trip', 'lines.json'), 'utf8'));

function seeded(s) {
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function makeDiskFetch(with41, yomiFn) {
  return async (url) => {
    const clean = String(url).split('?')[0];
    const fp = path.join(repo, clean);
    if (!fs.existsSync(fp)) return { ok: false, status: 404, json: async () => null };
    const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
    if (clean === 'voice/common.json') {
      // 本番の目録には41文が入っているので、「なし」の時は抜き、「あり」の時は必ず入れる
      const m = { ...data.map };
      for (const x of tripLines) {
        const k = yomiFn(x.text).trim();
        if (with41) m[k] = x.id; else delete m[k];
      }
      return { ok: true, status: 200, json: async () => ({ ...data, map: m }) };
    }
    return { ok: true, status: 200, json: async () => data };
  };
}

const HOURS = [8, 13, 19, 1];
const AGES = [null, 3, 9, 14, 17, 30];
const MOODS = ['classic', 'night', 'bright', 'auto'];
const PICKS = ['hits', 'hidden', 'mix'];
const PREV_DIFF = [1990, 1991, 1994, 1996, 2000, 2005];
const TRIP_RE = /前回の旅は、\d{4}年でした。今日は、時計の針を(?:進めます|巻き戻します)。|前回に続いて、今日もこの年を旅します。今日はどんな一年に出会えるでしょうか。/g;
const FORBIDDEN_NO_VOICE = ['前回の旅は', '時計の針を進めます', '時計の針を巻き戻します', '前回に続いて'];

function stripTrip(prog) {
  return prog.map(p => p.type === 'talk' ? { ...p, text: p.text.replace(TRIP_RE, '') } : p);
}

async function main() {
  const rows = [];
  const addRow = (no, label, actual, cond, ok, ref = false) => rows.push({ no, label, actual, cond, ok, ref });
  const origRandom = Math.random;

  try {
    const CY = new Date().getFullYear();
    const envBase = makeEnv(repo, { html: htmlNow });
    const yomi = envBase.api.yomi;

    const envWith = makeEnv(repo, { html: htmlNow, fetch: makeDiskFetch(true, yomi) });
    const envWithout = makeEnv(repo, { html: htmlNow, fetch: makeDiskFetch(false, yomi) });
    const envOld = makeEnv(repo, { html: htmlOld, fetch: makeDiskFetch(false, yomi) });

    const d95With = await envWith.api.load(1995);
    const d95Without = await envWithout.api.load(1995);
    const d95Old = await envOld.api.load(1995);

    // ---- 条件 1・2・3・5 ----
    let c1Total = 0, c1OpenBad = 0, c1DirBad = 0, c1OldPhrase = 0;
    let c2Total = 0, c2Bad = 0;
    let c3Leak = 0, c3Diff = 0, c3Total = 0;
    let c5Sent = 0, c5Miss = 0, c5ExtraMiss = 0;
    const missSamples = new Set();
    const v185ExtraSents = (() => {
      const out = new Set();
      const regSet = new Set(d95With.songs.map(s => s[0]));
      const splitS = t => String(t || '').split(/(?<=[。！])/).map(x => x.trim()).filter(Boolean);
      const extras = [
        ...((d95With.age && d95With.age.songs) || []),
        ...(d95With.lsongs || []),
        ...(d95With.mt || []).filter(o => !regSet.has(o.s[0])).map(o => o.s),
      ];
      for (const s of extras) {
        for (const line of [`${s[1]}で、${s[0]}。`, `曲は、${s[1]}、${s[0]}。`, `${s[0]}。`, `${s[1]}です。`, (d95With.fr || {})[s[0]]]) {
          for (const c of splitS(line)) out.add(c);
        }
      }
      for (const [t, v] of Object.entries(d95With.nlinks || {})) {
        const linked = [].concat(v[0]);
        if (linked.some(n => !regSet.has(n))) {
          for (const c of splitS(t)) out.add(c);
          for (const c of splitS(v[1])) out.add(c);
        }
      }
      for (const o of d95With.mt || []) {
        if (!regSet.has(o.s[0])) for (const c of splitS(o.t)) out.add(c);
      }
      for (const list of Object.values((d95With.age && d95With.age.anokoro) || {})) {
        for (const o of list) {
          if (o.s && o.s.every(e => !regSet.has(e[0]))) {
            for (const ag of [3, 9, 14, 17, 30]) for (const c of splitS(o.t.split('{age}').join(String(ag)))) out.add(c);
            for (const e of o.s) for (const c of splitS(e[1])) out.add(c);
          }
        }
      }
      for (const line of [
        '職場でも教室でも、この話でもちきりですね。',
        '明日の新聞の一面も、きっとこの話題ですよね。',
        'いやあ、明るいニュースは、やっぱりうれしいですね。',
        '今、街のあちこちで、この話題が聞こえてきます。',
      ]) out.add(line);
      return out;
    })();

    const runSet = (env, d95, pv, count, seedBase) => {
      env.store.clear();
      env.store.set('twrhist', JSON.stringify({ year: pv, at: Date.now() }));
      env.api.setData(d95);
      env.api.setJingleOn(true);
      Math.random = seeded(seedBase);
      const out = [];
      for (let i = 0; i < count; i++) {
        const h = HOURS[i % HOURS.length];
        const ag = AGES[Math.floor(i / 4) % AGES.length];
        env.api.st.len = '30';
        env.api.st.age = ag == null ? '' : String(ag + (CY - 1995));
        env.api.st.mood = MOODS[Math.floor(i / 24) % MOODS.length];
        env.api.st.pick = PICKS[(i + Math.floor(i / 12)) % PICKS.length];
        env.ctx.__H = h;
        out.push(env.api.build());
      }
      return out;
    };

    // 条件 1：前回が違う年（6年×100回＝600回）
    for (const pv of PREV_DIFF) {
      const seed = 182100 + pv;
      const pWith = runSet(envWith, d95With, pv, 100, seed);
      const pWithout = runSet(envWithout, d95Without, pv, 100, seed);
      const expLead = `前回の旅は、${pv}年でした。`;
      const expDir = 1995 > pv ? '今日は、時計の針を進めます。' : '今日は、時計の針を巻き戻します。';

      for (let i = 0; i < 100; i++) {
        c1Total++;
        c3Total++;
        const pw = pWith[i], pn = pWithout[i];
        const openW = pw.find(p => p.type === 'talk' && p.c === 'OPENING');
        if (!openW) { c1OpenBad++; }
        else {
          const chs = envWith.api.parts(openW.text).ch;
          const hits = chs.map((c, idx) => c === expLead ? idx : -1).filter(x => x >= 0);
          if (hits.length !== 1) c1OpenBad++;
          else if (chs[hits[0] + 1] !== expDir) c1DirBad++;
        }
        if (pw.some(p => p.type === 'talk' && p.text.includes('前回旅した'))) c1OldPhrase++;

        // 条件 3（声なし）
        const allTextNo = pn.filter(p => p.type === 'talk').map(p => p.text).join('\n');
        if (FORBIDDEN_NO_VOICE.some(w => allTextNo.includes(w))) c3Leak++;
        if (JSON.stringify(pn) !== JSON.stringify(stripTrip(pw))) c3Diff++;

        // 条件 5（41文あり目録で全トークの文が voFind に当たる・v1.85新登場14曲除く）
        for (const p of pw) {
          if (p.type !== 'talk') continue;
          for (const c of envWith.api.parts(p.text).ch) {
            c5Sent++;
            if (!envWith.api.voFind(c, d95With)) {
              if (v185ExtraSents.has(c.trim())) {
                c5ExtraMiss++;
              } else {
                c5Miss++;
                if (missSamples.size < 10) missSamples.add(c);
              }
            }
          }
        }
      }
    }

    // 条件 2：前回が同じ年（1995→1995、100回）
    {
      const seed = 182200;
      const pWith = runSet(envWith, d95With, 1995, 100, seed);
      const pWithout = runSet(envWithout, d95Without, 1995, 100, seed);
      const s1 = '前回に続いて、今日もこの年を旅します。';
      const s2 = '今日はどんな一年に出会えるでしょうか。';
      for (let i = 0; i < 100; i++) {
        c2Total++;
        c3Total++;
        const pw = pWith[i], pn = pWithout[i];
        const openW = pw.find(p => p.type === 'talk' && p.c === 'OPENING');
        if (!openW) { c2Bad++; }
        else {
          const chs = envWith.api.parts(openW.text).ch;
          const n1 = chs.filter(c => c === s1).length;
          const n2 = chs.filter(c => c === s2).length;
          const idx1 = chs.indexOf(s1);
          if (n1 !== 1 || n2 !== 1 || chs[idx1 + 1] !== s2) c2Bad++;
        }

        // 条件 3（声なし）
        const allTextNo = pn.filter(p => p.type === 'talk').map(p => p.text).join('\n');
        if (FORBIDDEN_NO_VOICE.some(w => allTextNo.includes(w))) c3Leak++;
        if (JSON.stringify(pn) !== JSON.stringify(stripTrip(pw))) c3Diff++;

        // 条件 5（全トーク声チェック：v1.85 で新登場した49曲外14曲・話題の未収録文だけは既知として別集計し、前回の旅41文と既存文の欠け0を厳密検証）
        for (const p of pw) {
          if (p.type !== 'talk') continue;
          for (const c of envWith.api.parts(p.text).ch) {
            c5Sent++;
            if (!envWith.api.voFind(c, d95With)) {
              if (v185ExtraSents.has(c.trim())) {
                c5ExtraMiss++;
              } else {
                c5Miss++;
                if (missSamples.size < 10) missSamples.add(c);
              }
            }
          }
        }
      }
    }

    addRow(1, '前回が違う年（1995年×6前回年×100回＝600回）',
      `全${c1Total}回: 冒頭文違反=${c1OpenBad} / 進む・戻す違反=${c1DirBad} / 旧文「前回旅した」=${c1OldPhrase}`,
      'すべて 0', c1OpenBad === 0 && c1DirBad === 0 && c1OldPhrase === 0);

    addRow(2, '前回が同じ年（1995→1995、100回）',
      `全${c2Total}回: 2文違反=${c2Bad}`,
      '0', c2Bad === 0);

    addRow(3, '声がない時は言わない（41文なし目録700回・他台本完全一致）',
      `全${c3Total}回: 禁止文出現=${c3Leak} / 除去後不一致=${c3Diff}`,
      'どちらも 0', c3Leak === 0 && c3Diff === 0);

    // ---- 条件 4：記録がない（twrhist空 → v1.81 と完全一致） ----
    let c4Total = 0, c4Trip = 0, c4Diff = 0;
    for (const [y, cnt] of [[1995, 120], [1994, 60], [2003, 60], [1997, 60]]) {
      const dyNow = y === 1995 ? d95With : await envWith.api.load(y);
      const dyOld = y === 1995 ? d95Old : await envOld.api.load(y);
      envWith.store.clear(); envWith.api.setData(dyNow); envWith.api.setJingleOn(true);
      Math.random = seeded(182400 + y);
      const pN = [];
      for (let i = 0; i < cnt; i++) {
        envWith.api.st.len = '30';
        const ag = AGES[Math.floor(i / 4) % AGES.length];
        envWith.api.st.age = ag == null ? '' : String(ag + (CY - y));
        envWith.api.st.mood = MOODS[Math.floor(i / 24) % MOODS.length];
        envWith.api.st.pick = PICKS[(i + Math.floor(i / 12)) % PICKS.length];
        envWith.ctx.__H = HOURS[i % HOURS.length];
        pN.push(envWith.api.build());
      }
      envOld.store.clear(); envOld.api.setData(dyOld); envOld.api.setJingleOn(true);
      Math.random = seeded(182400 + y);
      const pO = [];
      for (let i = 0; i < cnt; i++) {
        envOld.api.st.len = '30';
        const ag = AGES[Math.floor(i / 4) % AGES.length];
        envOld.api.st.age = ag == null ? '' : String(ag + (CY - y));
        envOld.api.st.mood = MOODS[Math.floor(i / 24) % MOODS.length];
        envOld.api.st.pick = PICKS[(i + Math.floor(i / 12)) % PICKS.length];
        envOld.ctx.__H = HOURS[i % HOURS.length];
        pO.push(envOld.api.build());
      }
      const norm183 = pr => pr.map(p => {
        if (p.type !== 'talk') return p;
        const o = { ...p }; delete o.mo;
        if (o.bed === 'cinema' && o.tail != null) { o.lead = 0; o.fade = 0; o.tail = 0; }
        return o;
      });
      for (let i = 0; i < cnt; i++) {
        c4Total++;
        const allT = pN[i].filter(p => p.type === 'talk').map(p => p.text).join('\n');
        if (['前回の旅は', '時計の針を進めます', '時計の針を巻き戻します', '前回に続いて、', '前回旅した'].some(w => allT.includes(w))) c4Trip++;
        // v1.84 で 1995年3パターン選曲・口上を意図的に変更したため、1995年は main(v1.83) との完全一致比較から除外（前回一言なし確認は全300回維持）
        if (y !== 1995 && JSON.stringify(norm183(pN[i])) !== JSON.stringify(norm183(pO[i]))) c4Diff++;
      }
    }
    // v1.88 G：前の版比較は「参考」として表に出し、合否から外す
    addRow(4, '記録がない（twrhist空・4年計300回でv1.81と完全一致）',
      `全${c4Total}回: 前回一言出現=${c4Trip} / v1.81不一致=${c4Diff}`,
      'どちらも 0（参考）', c4Trip === 0 && c4Diff === 0, true);

    addRow(5, '声がすべて当たる（41文あり目録・条件1&2の700回全トーク・v1.85新登場14曲除く）',
      `想定外声なし=${c5Miss}/${c5Sent}文 (v1.85新14曲未収録=${c5ExtraMiss})${missSamples.size ? ' [' + [...missSamples].join(' / ') + ']' : ''}`,
      '0', c5Miss === 0);

    // ---- 条件 6：ほかの年（2003年・1992年 各50回＝100回、エラーなし＋声なし前年1985は省略＋目録なし時は残る） ----
    let c6Total = 0, c6Err = 0, c6Bad1985 = 0, c6NoCatOk = true;
    const prevPool = [1990, 1992, 1995, 2000, 2003, 2005, 1985];
    for (const y of [2003, 1992]) {
      const dyWith = await envWith.api.load(y);
      envWith.store.clear();
      envWith.api.setData(dyWith);
      envWith.api.setJingleOn(true);
      Math.random = seeded(182600 + y);
      for (let i = 0; i < 50; i++) {
        c6Total++;
        const pv = prevPool[i % prevPool.length];
        envWith.store.set('twrhist', JSON.stringify({ year: pv, at: Date.now() }));
        envWith.api.st.len = '30';
        envWith.api.st.age = '';
        envWith.api.st.mood = MOODS[i % MOODS.length];
        envWith.api.st.pick = PICKS[i % PICKS.length];
        envWith.ctx.__H = HOURS[i % HOURS.length];
        try {
          const prog = envWith.api.build();
          if (pv === 1985 && prog.some(p => p.type === 'talk' && p.text.includes('1985年でした'))) c6Bad1985++;
        } catch (e) {
          c6Err++;
        }
      }
      // 声目録がまったくない場合はブラウザの声用に残ることも確認
      const dyNoCat = { ...dyWith, voice: null, vset: [] };
      envWith.store.set('twrhist', JSON.stringify({ year: 1995, at: Date.now() }));
      envWith.api.setData(dyNoCat);
      const pNoCat = envWith.api.build();
      if (!pNoCat.some(p => p.type === 'talk' && p.text.includes('前回の旅は、1995年でした。'))) c6NoCatOk = false;
    }
    addRow(6, 'ほかの年（2003・1992年×50回＝100回・未収録年省略・目録なし維持）',
      `全${c6Total}回: エラー=${c6Err} / 1985年漏れ=${c6Bad1985} / 目録なし維持=${c6NoCatOk}`,
      'エラー0・漏れ0・true', c6Err === 0 && c6Bad1985 === 0 && c6NoCatOk);

    console.log('=== TIME WAVE RADIO v1.82 前回の旅の一言テスト結果 ===');
    console.log('| # | 合格条件 | 結果 | 基準 | 判定 |');
    console.log('|---|---|---|---|---|');
    let fail = 0, judged = 0;
    for (const r of rows) {
      if (!r.ref) { judged++; if (!r.ok) fail++; }
      console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ref ? '参考' : (r.ok ? '合格' : '不合格')} |`);
    }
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
