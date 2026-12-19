# 1996年の曲えらび（2026-12-19、Claude）

- `index.html`：マサヤさんがクリックで選ぶ確認ページ（同じものを claude.ai の Artifact にも置いた）。
- `candidates.json`：候補の全データ。`sec`（normal＝年間ランキング／anime／cinema／game）、`n` 順位、`id` Spotify の番号、`sp` Spotify で見えた曲名と歌手、`play` 再生できたか、`rel` 発売年月、`ok`（1＝資料で確認、0＝目安）、`kind`（その年／年またぎ／ロングヒット／対象外、v1.89 の決まり）、`season` 季節の印の案、`on` はじめからチェックを入れたか、`note` メモ。
- 元の資料は `docs/1996/1996_hits.md`。発売日は英語・日本語のウィキペディア（曲・歌手のページ）と Spotify の発売日で確かめた。
- Spotify は埋め込みページのデータ（`isPlayable`・`playabilityReason`）で確かめた。調べた場所は日本でない可能性があるので、「再生できない」と出た曲（あなたに逢いたくて・走れマキバオー・オラはにんきもの）は iPhone で確かめる。
- `selected.json`：2026-12-19 にマサヤさんが選んだ結果（ランキング58・アニメ12・映画6・ゲーム1）。
- マサヤさんの選んだ結果を受け取ったら、`data/songmeta/1996.json`（rank・tie・pat・rel）、`data/music_ids.py`、`data/months.py` の `THEME` に入れる。
