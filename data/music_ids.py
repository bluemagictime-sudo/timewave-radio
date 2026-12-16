# 曲ごとの、音楽サービス別の番号（再生に使うID）
# 形: IDS = {年: {"曲名（years/年.json と同じ表記）": {"youtube": "動画ID", "spotify": "", "apple": ""}}}
# YouTube の番号は、曲さがしツール（web/idfinder.html）が保存した ids_年.json を data/ids/ に置くと読み込まれる
# 番号がない曲は、YouTube を選んでいてもモック音源で流れる
import json,glob,os
IDS={}
for f in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)),'ids','ids_*.json'))):
    d=json.load(open(f,encoding='utf8'))
    IDS[int(d['year'])]={t:{"youtube":v["youtube"]} for t,v in d['ids'].items() if v.get("youtube")}
# Spotify の番号：ディレクターが Spotify で聴いて選んだ録音（台本と曲の対応表から、2026-12-16）。
# アプリはこの番号を、曲さがし（index.html の spFind・SP_FIX）より先に使う。
SP={1995:{"WE GOTTA POWER":"5lD87jxL8lB1pKp0G89J97","リンダリンダ":"61wJ6fNH0xRxNBihkDzDkT"}}
for _y,_m in SP.items():
    for _t,_id in _m.items(): IDS.setdefault(_y,{}).setdefault(_t,{})["spotify"]=_id
