# 1996年の曲の番号（data/ids/ids_1996.json）と曲の情報（data/songmeta/1996.json）を、
# マサヤさんが選んだ曲 docs/1996/song_select/selected.json から作る（v1.90）。
# 使い方：リポジトリのいちばん上で  python3 tools/make_1996_meta.py  → そのあと python3 data/build.py
import json, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sel = json.load(open(os.path.join(R, 'docs', '1996', 'song_select', 'selected.json'), encoding='utf-8'))['songs']
ids = {x['t']: {"spotify": x['id'], "title": x['sp']} for x in sel if x['sec'] in ('normal', 'anime')}
json.dump({"year": 1996, "ids": ids}, open(os.path.join(R, 'data', 'ids', 'ids_1996.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
ms = {}
for x in sel:
    if x['sec'] != 'normal': continue
    tie = x['tie']; hastie = not any(w in tie for w in ('ノンタイアップ', '確認できず'))
    if x.get('season') and x['n'] <= 10: pat = ['season', 'ranking']  # v1.90 B-6 季節の印でも年間10位以内（DEPARTURES・チェリー）はランキングの番組にも
    elif x.get('season'): pat = ['season']            # 季節の印の曲は春夏秋冬の番組だけ
    elif x.get('kind') == 'ロングヒット': pat = ['ranking']  # 空も飛べるはず（1994年発売・年間6位）
    else: pat = ['season', 'ranking'] + (['culture'] if hastie else [])
    d = {"rank": x['n'], "tie": tie, "pat": pat}
    if not x.get('rel', '1996').startswith('1996'): d['rel'] = x['rel']
    ms[x['t']] = d
json.dump({"year": 1996, "note": "1996年のランキングの58曲（docs/1996/song_select/selected.json から tools/make_1996_meta.py で作った）。pat：季節の印の曲は season だけ、空も飛べるはずは ranking だけ、タイアップのない曲は culture なし。", "songs": ms},
          open(os.path.join(R, 'data', 'songmeta', '1996.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('ids', len(ids), 'meta', len(ms))
