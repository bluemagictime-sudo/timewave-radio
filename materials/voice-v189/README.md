# voice-v189/：年またぎの曲の前の DJ の一言（2026-12-19）

v1.89（`orders/v1.89_song_rules.md`）で、前の年に発売した曲を流すときに DJ が足す一言。共通の目録 `voice/common.json` に入れた（アプリは v1.89 から、声があるときだけ話す）。

- `lines.json`：3文（`g8_001`〜`g8_003`、to=common）。「年」は声に渡す文 `send` で「とし」にした（ねん と読ませないため）
- 読みの確認：pyopenjtalk で3文とも「トシ」「イッキョク」で読めることを確かめた（ずれた言葉なし、確認ページは作らず）
- `v1/`：Claude が `tools/make_voice_api.js` で作った（35クレジット）。文字起こし（ElevenLabs Scribe）で3文とも台本と同じ
- `node tools/add_voice_lines.js materials/voice-v189/lines.json materials/voice-v189/v1` で目録に足した（-16 LUFS・m4a）
