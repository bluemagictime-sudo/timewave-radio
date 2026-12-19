#!/usr/bin/env node
// ElevenLabs API で、文の一覧から声（mp3）を1文ずつ作る。
//
// 使い方（PC で Antigravity が動かす。Node 18 以上）:
//   node tools/make_voice_api.js 一覧.json 出力フォルダ [--only 番号,番号] [--max-credits 数]
//
// - 一覧.json は [{id, text, send, ...}, ...]。send（声に渡す文。読みは Claude が当て済み）をそのまま送る。
//   voice_settings（例 {"stability":0.35}）がある文は、それも送る（2026-12-19 から。ない文は今までどおり）。
//   voice（声の番号）がある文は、その声で作る（CM のナレーター Yoshio など。ない文は Miki）。
// - 出力フォルダに 番号.mp3 と map.json（番号 → {text, send, cost}）を作る。
//   すでに mp3 と map.json の記録がある文は飛ばすので、止まっても同じコマンドで続きから作れる。
// - API キーは環境変数 ELEVENLABS_API_KEY から読むだけ。画面にもファイルにも書かない。
// - 使ったクレジット（応答ヘッダー character-cost）の合計が --max-credits を超えたら、新しい文は作らずに止まる。
'use strict';
const fs = require('fs');
const path = require('path');

const VOICE = 'DpPUi15aFdxHd3pJG2EF'; // Miki
const MODEL = 'eleven_v4';
const BASE = process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io'; // テスト用に差しかえられる
const PARALLEL = 2;

function die(msg) { console.error('止めました：' + msg); process.exit(1); }

const args = process.argv.slice(2);
const pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
if (pos.length < 2) die('使い方：node tools/make_voice_api.js 一覧.json 出力フォルダ [--only 番号,番号] [--max-credits 数]');
const [listPath, outDir] = pos;
const only = opt('--only') ? new Set(opt('--only').split(',').map((s) => s.trim()).filter(Boolean)) : null;
const maxCredits = Number(opt('--max-credits') || 11000);

const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) die('環境変数 ELEVENLABS_API_KEY がありません。キーをどこかに書いたり聞いたりせず、ここで報告してください。');

const list = JSON.parse(fs.readFileSync(listPath, 'utf8'));
if (only) { for (const id of only) if (!list.some((x) => x.id === id)) die('一覧にない番号：' + id); }
fs.mkdirSync(outDir, { recursive: true });
const mapPath = path.join(outDir, 'map.json');
const map = fs.existsSync(mapPath) ? JSON.parse(fs.readFileSync(mapPath, 'utf8')) : {};
const saveMap = () => {
  const sorted = {};
  for (const x of list) if (map[x.id]) sorted[x.id] = map[x.id];
  fs.writeFileSync(mapPath, JSON.stringify(sorted, null, 1) + '\n');
};

const todo = list.filter((x) => (!only || only.has(x.id)) && !(map[x.id] && fs.existsSync(path.join(outDir, x.id + '.mp3'))));
const chars = todo.reduce((n, x) => n + x.send.length, 0);
console.log(`作る文：${todo.length}文（${chars}字、見込み約${Math.round(chars * 0.401)}クレジット）。上限 ${maxCredits} クレジット。`);

let used = 0, done = 0, stop = '';
const failed = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function makeOne(x) {
  const url = `${BASE}/v1/text-to-speech/${x.voice || VOICE}?output_format=mp3_44100_128`;
  for (let attempt = 1; attempt <= 5; attempt++) {
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
        body: JSON.stringify(Object.assign({ text: x.send, model_id: MODEL, language_code: 'ja' }, x.voice_settings ? { voice_settings: x.voice_settings } : {})),
      });
    } catch (e) {
      await sleep(2000 * attempt);
      continue;
    }
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1000) throw new Error('音が短すぎます（' + buf.length + 'バイト）');
      fs.writeFileSync(path.join(outDir, x.id + '.mp3'), buf);
      const cost = Number(res.headers.get('character-cost')) || x.send.length;
      map[x.id] = { text: x.text, send: x.send, cost };
      used += cost; done++;
      return;
    }
    const body = (await res.text()).slice(0, 300).replace(/\s+/g, ' ');
    if (res.status === 429 || res.status >= 500) { await sleep(2000 * 2 ** attempt); continue; }
    // 401・403（キー・クレジット切れ）や 400 などは、くり返しても直らないので全体を止める
    stop = `ElevenLabs が ${res.status} を返しました：${body}`;
    return;
  }
  failed.push(x.id);
}

(async () => {
  let i = 0;
  async function worker() {
    while (!stop && i < todo.length) {
      if (used >= maxCredits) { stop = `使ったクレジットが上限 ${maxCredits} に届きました`; break; }
      const x = todo[i++];
      try { await makeOne(x); } catch (e) { failed.push(x.id); }
      if (done && done % 25 === 0) { saveMap(); console.log(`…${done}文できました（${used}クレジット）`); }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  saveMap();
  console.log(`できた文：${done}文、使ったクレジット：${used}`);
  if (failed.length) console.log(`作れなかった文（${failed.length}）：${failed.join(',')}`);
  const left = list.filter((x) => (!only || only.has(x.id)) && !map[x.id]).length;
  console.log(`まだ作っていない文：${left}文`);
  if (stop) die(stop);
  if (failed.length) process.exit(2);
})();
