# orders/：Antigravity への指示書置き場

TIME WAVE RADIO の直しは、この流れで進める（2026-12-15 から）。

1. **Claude** が指示書を書いて、このフォルダに置く（main に入れる）。ファイル名は `v版_内容.md`（例：`v1.67_settings_ui.md`）。
2. **ユーザー**は Antigravity に一言だけ打つ（ファイルのダウンロードや貼り付けは要らない）。例：
   ```
   git checkout main と git pull をしてから、orders/v1.67_settings_ui.md を読んで、その指示どおりに作業して
   ```
3. **Antigravity** は main を最新にしてから、指示書に書かれた自分のブランチ（`gemini/v版-内容`）で作業し、コミットして push する。main には push しない。報告の4項目はコミットメッセージにも書く。
4. **ユーザー**は Claude に「終わった」と伝える（報告を貼らなくてよい）。
5. **Claude** が GitHub でそのブランチを直接見て確認し、問題なければ公開へ進める。

決まりごと：
- **指示書を orders/ に置いたら、書いた Claude は必ず、ユーザーが Antigravity に打つ一言をチャットの中でコードブロックに入れて出す**（ワンタップでコピーできるように。ユーザーの希望、2026-12-15）。
- PC のフォルダ（`C:\dev\timewave-radio`）を触るのは Antigravity だけ。PC の Claude Code を同時に動かさない。
- 指示書は「変える前 → 変えた後」を1文字も違えずに書く。Antigravity は書かれたことだけをする。
- このフォルダの指示書は、Antigravity は読むだけで変えない。
- リポジトリは公開設定なので、ここに置いた指示書は誰でも見られる。秘密の情報は書かない。
