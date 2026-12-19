# TIME WAVE RADIO 指示書（B'z の残り4文（ビィズ））

Antigravity へ。この指示書（リポジトリの `orders/voice_fix1995_bz_make3.md`）のとおりに作業してください。

今回は**「当てる形」**です。コードは書きません。`tools/make_voice_api.js` を動かして、できた音をブランチに上げるだけです。アプリ（`index.html`）、`version.json`、一覧 `materials/voice-fix1995/bz_make3.json`、スクリプトは変えないでください。

## 秘密について（必ず守る）

- ElevenLabs の API キーは、PC の環境変数 `ELEVENLABS_API_KEY` に入っています。スクリプトはそこから読むだけです。
- **キーを画面に出さないでください**。キーをファイル・コミット・報告・チャットに書かないでください。ユーザーにキーを聞かないでください。`.env` などのファイルも作らないでください。

## 最初に必ず守ること

1. PC のフォルダ `C:\dev\timewave-radio` を触るのは、Antigravity だけです。
2. いちばん新しい main にそろえます。
   ```
   git status
   git checkout main
   git pull
   ```
   まだコミットしていない変更があると出たら、何も消さずに止めて報告してください。`git pull` のあとで、この指示書を開き直してください。
3. 版の番号は確かめなくてよいです。`node --version` が v18 以上か確かめてください。
4. キーがあるかだけを、中身を出さずに確かめます。
   ```
   if ($env:ELEVENLABS_API_KEY) { "キーあり" } else { "キーなし" }
   ```
   「キーなし」なら止めて報告してください。
5. main から新しいブランチを作ります（同じ名前があれば止めて報告）。
   ```
   git checkout -b gemini/voice-bz-make3
   ```

## 作る（4文・約35クレジット・数分）

1. ```
   node tools/make_voice_api.js materials/voice-fix1995/bz_make3.json materials/voice-fix1995/bz3 --max-credits 80
   ```
   - 「止めました：…」が出たら、その文を報告に写してください。401 や 403 のときはくり返さずに止めて報告してください。
2. `materials/voice-fix1995/bz3/` に4個の mp3（`y5_031`・`y5_254`・`y5_770`・`y5_799`）と `map.json` ができたことを確かめます。
3. コミットして push します。
   ```
   git add materials/voice-fix1995/bz3
   git commit -m "B'z の残り4文"
   git push -u origin gemini/voice-bz-make3
   ```

## 報告（コミットメッセージにも書く）

1. 「できた文」「使ったクレジット」「まだ作っていない文」の数
2. 作れなかった文の番号（あれば）
3. 指示書と違うことをした所（なければ「なし」）
