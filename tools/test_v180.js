/* v1.80 1995年の声を Miki にした確認テスト（合格条件 1〜6 を自動で確かめる）
   使い方：リポジトリの一番上で  node tools/test_v180.js
   乱数の種を固定して毎回同じ結果にし、表と合格・不合格を表示する（不合格があれば終了コード1）。
   比べる相手（前の版）は git の main にある voice/1995.json（凛音エル）。 */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { makeEnv } = require('./app_harness.js');
const repo = process.cwd();
const rd = p => JSON.parse(fs.readFileSync(path.join(repo, p), 'utf8'));
const v95 = rd('voice/1995.json'), vcom = rd('voice/common.json');
let old95 = null;
try { old95 = JSON.parse(cp.execSync('git show main:voice/1995.json', { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 26 })); } catch (e) {}
function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function diskFetch() { return async (url) => { const fp = path.join(repo, String(url).split('?')[0]); if (!fs.existsSync(fp)) return { ok: false, status: 404, json: async () => null }; const txt = fs.readFileSync(fp, 'utf8'); return { ok: true, status: 200, json: async () => JSON.parse(txt) }; }; }
const HOURS = [8, 13, 19, 1], AGES = [null, 3, 9, 14, 17, 30, 45, 60, 70], MOODS = ['classic', 'night', 'bright', 'auto'], PICKS = ['hits', 'hidden', 'mix'];
async function main() {
  const rows = [], add = (no, label, actual, cond, ok) => rows.push({ no, label, actual, cond, ok });
  const orig = Math.random;
  try {
    const env = makeEnv(repo, { fetch: diskFetch() });
    const { m4aDur } = env.api;
    // 1：目録と音のファイルがそろっている・長さが読める
    const chk = (cat, dir) => { const ids = new Set(Object.values(cat.map).map(String)); const files = new Set(fs.readdirSync(path.join(repo, 'voice', dir)).filter(f => f.endsWith('.m4a')).map(f => f.replace(/\.m4a$/, ''))); let miss = 0, extra = 0, bad = 0; for (const id of ids) { if (!files.has(id)) { miss++; continue; } const b = fs.readFileSync(path.join(repo, 'voice', dir, id + '.m4a')); if (!(m4aDur(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) > 0)) bad++; } for (const f of files) if (!ids.has(f)) extra++; return { n: ids.size, miss, extra, bad }; };
    const c95 = chk(v95, '1995'), cc = chk(vcom, 'common');
    add(1, '目録と音のファイル（1995・共通）', `1995: ${c95.n}文 欠け${c95.miss} 余り${c95.extra} 長さ読めず${c95.bad} / 共通: ${cc.n}文 欠け${cc.miss} 余り${cc.extra} 長さ読めず${cc.bad} / 1995の声="${v95.voice}"`, 'すべて0・Miki', !c95.miss && !c95.extra && !c95.bad && !cc.miss && !cc.extra && !cc.bad && v95.voice === 'Miki' && vcom.voice === 'Miki');
    // 2〜5：1995年を 1,200 回組み立てる
    const d95 = await env.api.load(1995); env.api.setData(d95);
    const CY = new Date().getFullYear(); env.store.clear(); Math.random = seeded(20261218);
    let sent = 0, hit = 0, oldHit = 0, lost = 0, notMiki = 0, cold = 0, jrock = 0, jrockVo = 0; const lostEx = {};
    for (let i = 0; i < 1200; i++) {
      env.api.st.len = '30'; const ag = AGES[Math.floor(i / 4) % AGES.length];
      env.api.st.age = ag == null ? '' : String(ag + (CY - 1995)); env.api.st.mood = MOODS[Math.floor(i / 24) % MOODS.length];
      env.api.st.pick = PICKS[(i + Math.floor(i / 12)) % PICKS.length]; env.ctx.__H = HOURS[i % HOURS.length];
      const prog = env.api.build(); let first = true;
      for (const p of prog) {
        if (p.type !== 'talk') continue;
        if (first) { first = false; if (/あの頃の空気を|あの頃の街へ|もう一度、あの季節へ/.test(p.text)) cold++; }
        for (const c of env.api.parts(p.text).ch) {
          sent++; const k = env.api.yomi(c).trim(); const m = env.api.voFind(c, d95);
          if (m) { hit++; if (m.V.voice !== 'Miki') notMiki++; }
          const was = old95 && old95.map[k] != null; if (was) oldHit++;
          if (was && !m) { lost++; lostEx[c] = (lostEx[c] || 0) + 1; }
          if (/ジェイロック|J-ROCK/.test(c)) { jrock++; if (m) jrockVo++; }
        }
      }
    }
    const pct = (a, b) => (b ? a / b * 100 : 0).toFixed(1) + '%';
    add(2, '1995年：声のある文の割合（前の版より下がらない）', `いま ${pct(hit, sent)}（${hit}/${sent}）/ 前の版 ${pct(oldHit, sent)}`, 'いま ≧ 前の版', hit >= oldHit);
    add(3, '1995年：前の版で声があって、いま声がない文', `${lost}回 / ${Object.keys(lostEx).length}種類`, '0', lost === 0);
    add(4, '1995年：話す人が1人（Miki だけ）', `Miki 以外 ${notMiki}回 / クレジット "${env.api.voCredit(d95)}"`, '0回・Miki', notMiki === 0 && /Miki/.test(env.api.voCredit(d95)));
    add(5, '1995年：冒頭の呼びかけが出る', `${cold}/1200 回`, '1回以上', cold > 0);
    const tieJ = (d95.meta && Object.values(d95.meta).map(m => m.tie || '').find(t => /J-ROCK/.test(t))) || '';
    const sJ = tieJ + 'として、テレビからも毎日のように流れていました。', mJ = env.api.voFind(sJ, d95);
    add(6, 'J-ROCK の文：「の」が入り、声がある', `タイアップ "${tieJ}" → 声 ${mJ ? mJ.id : 'なし'}（組み立てで出た ${jrock}回・声あり ${jrockVo}回）`, '「』の」・声あり', /』のエンディング/.test(tieJ) && !!mJ && jrock === jrockVo);
    console.log('=== TIME WAVE RADIO v1.80 1995年の声（Miki）テスト結果 ===');
    console.log('| # | 合格条件 | 結果 | 基準 | 判定 |'); console.log('|---|---|---|---|---|');
    let fail = 0; for (const r of rows) { if (!r.ok) fail++; console.log(`| ${r.no} | ${r.label} | ${r.actual} | ${r.cond} | ${r.ok ? '合格' : '不合格'} |`); }
    const ex = Object.entries(lostEx).sort((a, b) => b[1] - a[1]).slice(0, 15); if (ex.length) { console.log('\n--- 声がなくなった文（多い順）---'); ex.forEach(([t, n]) => console.log(n + '回 ' + t)); }
    console.log(fail ? `\n不合格 ${fail}件` : '\nすべて合格'); process.exitCode = fail ? 1 : 0;
  } finally { Math.random = orig; }
}
main().catch(e => { console.error(e); process.exit(1); });
