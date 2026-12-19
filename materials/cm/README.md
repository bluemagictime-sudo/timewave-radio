# 番組内 CM「ソラ」の材料（2026-12-18、Claude）

案の確定版はプロジェクトの作業場所 `twr/cm_plan/sora_cm_final.md`（社名の変遷、5時代のせりふとキャッチコピー、配置）。

- `music/cm_music_*.mp3`：CM の曲5本（ディレクターが Gemini の音楽生成で作ったもの。1950-60・1970・1980・1990-95・2000-2020）
- `music/cm_music_1996.mp3`：1996年の CM の曲（2026-12-19、ディレクターが Gemini で作った。頼み文は `gemini_prompts_1996-2002.md` の1996年。約175秒、テンポは約110）
- `voice/cm4_yoshio.mp3`・`cm5_yoshio.mp3`：CM のせりふ（ナレーター Yoshio、ElevenLabs の MCP、eleven_v4）。Yoshio の声の番号は `zmvAhNKVzy4NbAeUb6HA`（2026-12-19 に ElevenLabs の履歴で確かめた）。④は1990〜95年、⑤は2000年代
- `voice/credit_mae_miki.mp3`・`credit_ato_miki.mp3`：提供クレジット（DJ＝Miki）。アプリ用の m4a は `voice/common/g5_001.m4a`・`g5_002.m4a`
- `logo/logo_1995_32.flac`：1990〜95年のサウンドロゴ（32番：吹き上がる風＋90年代のシンセブラス、`tools/render_logo.py --wind 0.7 --len 3.1`）
- `logo/logo_2000_56.flac`：2000年代のサウンドロゴ（56番：グランドピアノ、ラを A の和音で、`tools/render_grand.py --kind 56`）
- `tools/make_cm.py`：曲を約15〜21秒に切り、曲だけ約1秒 → せりふ（声の間は曲を8dB下げる）→ ロゴ → フェードアウトを1本にまとめる
- `tools/tier.py`：ジングルと同じ3段の大きさ（無印 -16、_s -22.4、_l -13.3 LUFS）の mp3 にする

アプリの音（`jingles/theme/`）の作り方：
```
python3 make_cm.py music/cm_music_1990-95.mp3 voice/cm4_yoshio.mp3 out.m4a --logo logo32.wav --bpm 122 --intro 0.98 --tail 0.4 --duck 8
python3 make_cm.py music/cm_music_2000-2020.mp3 voice/cm5_yoshio.mp3 out.m4a --logo g56.wav --start 5.5 --bpm 99.4 --intro 1.2 --tail 0.4 --duck 8
python3 tier.py /tmp/_cm.wav jingles/theme/cm_1995   （make_cm.py が途中で書く /tmp/_cm.wav から）
```
