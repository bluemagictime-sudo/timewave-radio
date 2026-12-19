# TIME WAVE RADIO 指示書（v1.85 で増えた85文の声を ElevenLabs API で作る）

Antigravity へ。この指示書（リポジトリの `orders/voice_v185_make.md`）のとおりに作業してください。

今回は**「当てる形」**です。コードは書きません。Claude が用意したスクリプト `tools/make_voice_api.js` を動かして、できた音をブランチに上げるだけです。アプリ（`index.html`）、`version.json`、文の一覧 `materials/voice-v185/lines.json`、スクリプトは変えないでください。

## 秘密について（必ず守る）

- ElevenLabs の API キーは、PC の環境変数 `ELEVENLABS_API_KEY` に入っています。スクリプトはそこから読むだけです。
- **キーを画面に出さないでください**（`echo`、`$env:ELEVENLABS_API_KEY` をそのまま表示、`Get-ChildItem Env:` などはしない）。キーをファイル・コミット・報告・チャットに書かないでください。ユーザーにキーを聞かないでください。
- リポジトリは公開です。`.env` などのファイルも作らないでください。

## 最初に必ず守ること

1. PC のフォルダ `C:\dev\timewave-radio` を触るのは、Antigravity だけです。PC の Claude Code を同時に動かさないでください。
2. いちばん新しい main にそろえます。
   ```
   git status
   git checkout main
   git pull
   ```
   `git status` で、まだコミットしていない変更があると出たら、何も消さずにここで止めて報告してください。`git pull` のあとで、この指示書をもう一度開き直して、その内容で作業してください。
3. 版の番号（`version.json`）は確かめなくてよいです（声の材料を作るだけなので）。
4. `node --version` が v18 以上であることを確かめてください。古ければ止めて報告してください。
5. キーがあるかだけを、中身を出さずに確かめます。
   ```
   if ($env:ELEVENLABS_API_KEY) { "キーあり" } else { "キーなし" }
   ```
   「キーなし」と出たら、ここで止めて報告してください。
6. main から新しいブランチを作ります。
   ```
   git checkout -b gemini/voice-v185
   ```
   同じ名前のブランチがもうあると出たら、ここで止めて報告してください。main には push しません。

## 作る（85文・約700クレジット・10分ほど）

1. 全部作ります。
   ```
   node tools/make_voice_api.js materials/voice-v185/lines.json materials/voice-v185/v1 --max-credits 900
   ```
   - 途中で止まったら、表示された「止めました：…」の文をそのまま報告に写してください。
   - 「止めました」が出ずに「作れなかった文」だけが出たときは、同じコマンドを**1回だけ**もう一度動かしてください。それでも残ったら、その番号を報告してください。
   - ElevenLabs が 401 や 403 を返したとき（キーやクレジットの問題）は、くり返さずに止めて報告してください。
2. `materials/voice-v185/v1/` に `y5_830.mp3`〜`y5_910.mp3`・`g7_001.mp3`〜`g7_004.mp3`（85個）と `map.json` ができたことを確かめます。
3. コミットして push します（途中で止まった場合も、できた分を push してください）。
   ```
   git add materials/voice-v185/v1
   git commit -m "v1.85 の85文の声：API で作った"
   git push -u origin gemini/voice-v185
   ```

## 報告（コミットメッセージにも書く）

1. 「できた文」「使ったクレジット」「まだ作っていない文」の数と、止まったときの「止めました：…」の文
2. 作れなかった文の番号（あれば）
3. 指示書と違うことをした所（なければ「なし」）

目録（`voice/1995.json`・`voice/common.json`）へのつなぎ込みと、文字起こしでの点検は Claude がやります。
