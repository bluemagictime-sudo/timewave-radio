# materials/：アプリにまだつないでいない材料の置き場

2026-12-17 に、claude.ai の「TIME WAVE RADIO」プロジェクトのファイル置き場（資料置き場）から写した。Claude Duet など、資料置き場が見えない Claude でも読めるようにするため。

- **アプリ（index.html）はこのフォルダを読まない。** 声をアプリにつなぐときは、`voice/` の形に合わせて写すか、共通の目録を引く直しを入れる（下の「つなぐときの宿題」）。
- リポジトリは公開設定。ElevenLabs の API キーなどの秘密は、ここにも README にも書かない。
- 各 README の中の `https://claude.ai/artifact/...` は確認ページ。プロジェクトの外の Claude からは開けないことがある。中身の結果は README に書いてある。
- 「/mnt/project-files/…」と書かれた所は、資料置き場の元の場所。ここでは `materials/` の同じ名前のフォルダにあたる。

| フォルダ | 中身 |
| --- | --- |
| `voice-generic/` | 汎用せりふ①②③ 625文の声（Miki・ElevenLabs API・eleven_v4）。`README.md` に作り方と確認の経緯。`v1/` `v2/` `v3/` に mp3 と `map.json`（番号 → 台本の文 `text`・声に渡した文 `send`・クレジット `cost`）。`b1〜b3_sentences.json` は作った文の一覧 |
| `voice-generic/el_dict.json` | **番組の基本辞書**。声に渡す前に、台本の文（index.html の `yomi()` を通したあと）の [書き方] を [渡す読み] に置きかえる。長い言葉から、1か所につき1回だけ当てる |
| `generic-lines/` | 1995年の番組で DJ が話す文を全部（1,479文）、①〜⑦に分けた一覧（`汎用せりふ一覧.md`）と CSV（`1995年の文_全部.csv`、作る順・分け方・出る割合・字数つき） |
| `titlecall-v2/README.md` | タイトルコール（局の声 Parker）を決めた経緯。音はもう `jingles/theme/` に入っている（PR #74）。作り方は `tools/make_jingles_parker.py` |
| `voice-candidates-v178/` | 藍沢真琴の声を Miki に決めた聴き比べ（6人×4文、`lines.json`）と、ElevenCreative（MCP）と API の値段・発音辞書の検証 |

## 声の作り方（いま決まっている形）

- `POST https://api.elevenlabs.io/v1/text-to-speech/DpPUi15aFdxHd3pJG2EF?output_format=mp3_44100_128`
- 本文 `{"text": 渡す文, "model_id": "eleven_v4", "language_code": "ja"}`、ヘッダー `xi-api-key`（キーは環境変数 `ELEVENLABS_API_KEY` などで持つ。リポジトリに書かない）
- 1文ずつ作る。使ったクレジットは応答ヘッダー `character-cost` に出る（1文 平均およそ19）
- 渡す文 = 台本の文 → `yomi()` → 基本辞書（`el_dict.json`）。数字は文の中で読み方をつけてひらがなにする（`voice-generic/README.md` の③）

## つなぐときの宿題

- いまのアプリは年ごとの目録 `voice/1995.json`（`map` が {文: 番号}、音は `voice/1995/番号.m4a`）だけを引く。汎用の声をどの年でも使うには、共通の目録（例 `voice/common.json` と `voice/common/`）を先に引く形にする直しが要る。
- 1995年の今の声（凛音エル）と混ざらないよう、つなぐ順番（汎用だけ先に入れるか、1995年だけの文⑤〜⑦がそろってから入れるか）を決めてから。
