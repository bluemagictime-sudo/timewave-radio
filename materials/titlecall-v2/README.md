# タイトルコールの声と響きの聴き比べ（2026-12-17）
- 聴き比べページ：https://claude.ai/artifact/8gxtUneFUSzM3JVckGGTwp（page/index.html）
- 声の候補（ElevenLabs ボイスライブラリ、eleven_v4、language_code en、すべて notice_period 730日）：Parker Springfield Dnd9VXpAjEGXiRGBf1O6／Adam - Radio Announcer wBXNqKUATyqu0RtYt25i／Christina BuaKXS4Sv1Mccaw3flfU／Kristen dfeOmy6Uay63tNhyO99j
- 文：TIME WAVE RADIO!／Listener's Voice!／Memory Lane...／Soundtrack Memories!／Cinema Memories...（raw/）。計136クレジット
- 加工：make_tc_v152.py と同じFM風（300Hz〜4.5kHz、1.8kHz +3dB、コンプ）→ 響きだけコーナー別（/tmp で使った fxtc.py の ECHO 表：局のID 190ms間隔4回＋少し強め／お便り 90・180ms 弱め／あの頃 230ms間隔5回＋拡散／ゲーム 70・140ms／シネマ 密な反射9本＋4kHz以下）→ 最初1.2秒の大きさをそろえる。fx/*_corner.mp3（コーナー別）と *_same.mp3（全部いまの響き）。凛音エルの今のコールも同じ加工で rinne_*
- まだジングルの曲には重ねていない。声と響きが決まったら、ジングル5本（station_id・mid_id・専用3本＋シネマ）に重ねた試聴を作る

## 決定と試聴（2026-12-17 20:48〜）
- ディレクターの選択：声は **Parker（Dnd9VXpAjEGXiRGBf1O6）**。響きはコーナー別で、あの頃のあなたは「エコーききすぎ」→ 200ms間隔3回・弱めに浅くした
- ジングル6本に重ねた試聴：jingle/（station_id・mid_id・letter・anokoro・game・cinema）。作り方 make_jingles_parker.py（曲の切り方・声の位置・大きさは make_tc_v152.py／make_cinema_jingle.py／make_anokoro_v162.py と同じ）。メインテーマの元は uploads/hearth/279ebb73…（今の mid_id と照合して一致）
- 試聴ページ：https://claude.ai/artifact/ASanTfSvm5j26PgBwXUV7M（page2/）
- まだアプリには入れていない（_s・_l の大きさ違いと、iPhone 用の station_open_*（ジングル＋オープニングのBGMを1本にしたもの）も作り直しが要る）
- 12-17 21:06 の感想で直した：途中のID（mid_id）は声を3.0秒からに（1秒遅く）。お便り・あの頃は「もう少しゆっくり（お便りはしっとり）」→ voice_settings の speed は eleven_v4 では長さが変わらなかったので、指示つきの文「[softly, slowly] Listener's... Voice.」「[slowly, wistful] Memory... Lane.」で作り直し（raw/*_tag.mp3、話す長さ 1.2→2.2秒、1.1→2.3秒。Scribe の文字起こしで指示の言葉は読まれていないことを確認）。始まりのID・ゲーム・シネマはそのまま
- 12-17 21:14：お便り以外の5本は決定（jingle/ の station_id・mid_id・anokoro・game・cinema）。お便りは「ゆっくりだけ、しっとりはいらない（ささやきみたいになっている）」→ A案「[slowly] Listener's... Voice!」（jingle_letter_slow2/）、B案「[slowly, warm] Listener's Voice.」（jingle_letter_slow3/）を作った。ページ https://claude.ai/artifact/B4z1hFHZz9yxrWiMgfr5Ng
- 12-17 21:16：お便りは B案（[slowly, warm] Listener's Voice.）に決定。jingle/ の6本が決まった版（make_jingles_parker.py の SRCX も B案に）
- 12-17 21:25：アプリに入れた（PR #74 を main にマージ。版は上げず）。あの頃は大きさをほかに合わせて +1.5dB（jingle/anokoro_jingle.mp3 も補正版に置きかえ）。_s・_l と station_open_* 9本も作り直し。長さは全部今までと同じ
