# 台本の元データ（data/）

番組の年データ `years/年.json` の元。ここが正（2026-12-13 に資料置き場から1か所にまとめた）。
データを直したら、リポジトリの一番上で `python3 data/build.py` を実行して `years/*.json` を作り直す。

## ファイル
| ファイル | 中身 |
|---|---|
| y1990_94.py / y1995_2000.py / y2001_05.py | 年ごとの曲・ニュース・カルチャー・トーク・オープニング |
| extra.py | 足した曲とニュース |
| months.py / moods.py | 出来事・曲の月、ニュースの重さ・曲の明るさ |
| letters.py | 架空のお便り |
| fm1995.py | FMらしい台本（締め・つなぎ・曲フリ・音楽の話題・生放送の年） |
| age.py | 年齢に合わせた番組・あの頃のあなた・話題につながる曲 |
| request.py | リクエストのお便り |
| games.py | ゲームミュージック・セレクト |
| cinema.py | シネマ・セレクト（映画ごとの余韻の3文 a を含む） |
| music_ids.py, ids/ | 曲のサービス別番号 |
| build.py | 上の全部から years/年.json を作る |
| make_voice_list.js | 声を作る文の一覧（`global.JSTYLE="theme"` を先に入れて動かす） |
| split_voice.py | 声の wav を1文ずつの m4a に切り分ける |

## まとめたときの元
- 資料置き場 dup-check-v153/data（v1.55 時点の一式）
- cinema-v155/data/cinema.py ＋ build_patch.md の足し方（build.py に add_cinema）
- 映画ごとの余韻の3文（v1.62）は years/1995.json から cinema.py に戻した
- 確認：この data から作り直した years/*.json は、まとめた時点（v1.64）の公開中の年データと全16年で中身が同じ

## 話題と曲の結びつき（v1.65）
- links.py：話題（ニュース・カルチャー・トーク・口上）やお便りで曲・主題歌に触れたら、その曲を直後に流すための表（build.py の add_tlinks）
- 新しい話題・お便りで曲やドラマ・アニメ・映画の歌に触れるときは、ここに足す。流せない曲（Spotifyにない・その年の曲一覧にない）なら lsongs に足すか、話題の書き方を変える
