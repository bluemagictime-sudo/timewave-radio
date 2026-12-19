# 1996年の SORA の CM の声（Yoshio）

- せりふ（2026-12-19 決定、`docs/sora_setting.md` の v4 の表）：公衆電話に、並ばなくていい。家族に、取り次いでもらわなくていい。伝えたいときに、伝えたい声を。あの人に、すぐ届く。SORA。
- `list.json`：同じ文を3通り（cm96_a・b・c）。読み上げは社名を「ソラ」と書いた `send`。声は Yoshio（ElevenLabs の `zmvAhNKVzy4NbAeUb6HA`、「Yoshio - Calm, Reassuring & Clear」）。**2026-12-19 に ElevenLabs の作業の履歴で確かめた**：いまの2000年代の CM（cm5_yoshio、「あの日、世界の声を聴きたくて…」）を作った声がこの番号。1990〜95年の CM（cm4）を試した4つの声の中にもこの番号がある。
- 量：3文・180字、見込み約72クレジット。**作る前にマサヤさんの OK をもらう**。

## 作り方（PC で Antigravity が動かす）
```
node tools/make_voice_api.js materials/cm/voice/1996/list.json materials/cm/voice/1996/out --max-credits 150
```
できた `out/cm96_a.mp3`〜`cm96_c.mp3` と `out/map.json` を `claude/` か `gemini/` のブランチで push する。キーは PC の環境変数 `ELEVENLABS_API_KEY`（どこにも書かない）。
そのあと Claude が文字起こしで読みを確かめ、いちばんよい1本を曲（`materials/cm/music/cm_music_1996.mp3`、約110 BPM）とロゴにまとめて、試聴ページでマサヤさんに選んでもらう。
