# 年の台本データ years/年.json を、ほかの AI（NotebookLM など）に読ませる文書にする（2026-12-19 Claude）。使い方: python3 tools/make_script_md.py 1996 docs/for_ai/notebooklm/03_script_1996.md
import json,sys
y=int(sys.argv[1]);d=json.load(open(f'years/{y}.json'))
L=[];w=L.append
w(f"# TIME WAVE RADIO　{y}年（{d['era']}）の台本データ\n")
w(f"アプリ v1.91 の `years/{y}.json` を読める形にしたもの（2026-12-19）。DJ は藍沢 真琴。曲名は Spotify で流す曲。歌詞は入れていない。\n")
w("## オープニングの口上（open）\n");[w(f"- {t}") for t in d['open']]
w("\n## ニュース（news）\nm：b=明るい、c=しっとり、s=重い話題（報道の口調。あとは落ち着いた曲）。af=締めの一言、to=曲へのつなぎ。\n")
for x in d['news']:w(f"- [{x['mo']}月・{x['m']}] {x['t']}" + (f"\n  - 締め：{x['af']}" if x.get('af') else '') + (f"\n  - つなぎ：{x['to']}" if x.get('to') else ''))
w("\n## カルチャー（culture）\n")
for x in d['culture']:w(f"- [{x['mo'] or '月なし'}月] {x['t']}" + (f"\n  - 締め：{x['af']}" if x.get('af') else '') + (f"\n  - つなぎ：{x['to']}" if x.get('to') else ''))
w("\n## トーク（talk）\n");[w(f"- {t}") for t in d['talk']]
w("\n## 話題と曲のつながり（nlinks）：この話題のすぐあとに必ず流す曲\n")
for k,v in d['nlinks'].items():w(f"- 「{k[:40]}…」→ {v[0] if isinstance(v[0],str) else '・'.join(v[0])}（{'必ず流す' if len(v)>2 and v[2] else '流せたら'}）")
w("\n## 曲の一覧（songs）\n[曲名, アーティスト, 区分 h/g/x, ムード b/c, 月, 季節の印]。meta は年間順位とタイアップ。\n")
for s in d['songs']:
  m=d.get('meta',{}).get(s[0],{});w(f"- {s[0]}／{s[1]}（{s[4]}月・{'明るい' if s[3]=='b' else 'しっとり'}{'・季節の印='+s[5] if s[5] else ''}{'・年間'+str(m['r'])+'位' if m.get('r') else ''}{'・'+m['tie'] if m.get('tie') else ''}）")
w("\n## 曲フリ（fr）：曲の前の一言\n");[w(f"- **{k}**：{v}") for k,v in d['fr'].items()]
w("\n## 曲のあとの感想（aft）\n");[w(f"- **{k}**：" + " ".join(v)) for k,v in d['aft'].items()]
w("\n## 音楽の話題（mt）\n");[w(f"- [{x['mo']}月] {x['t']}（→ {x['s'][0]}）") for x in d['mt']]
w("\n## お便り（letters）\n")
for x in d['letters']:w(f"- [{x['mo']}月] ラジオネーム「{x['name']}」：{x['t']}\n  - 受け止め：{x.get('re','')}\n  - つなぎ：{x.get('to','')}" + (f"\n  - 曲：{x['s']}" if x.get('s') else ''))
if d.get('req'):
  w("\n## リクエストのお便り（req）：その曲が番組に入ったときだけ読まれる\n")
  for x in d['req']:w(f"- [{x['mo']}月] ラジオネーム「{x['name']}」：{x['t']}\n  - 受け止め：{x['re']}\n  - つなぎ：{x['to']}\n  - 曲：{x['s']}")
a=d['age'];w("\n## 年齢に合わせた文（age）\n")
w("### 子ども枠の曲\n");[w(f"- {s[0]}／{s[1]}（{s[6]}〜{s[7]}歳）") for s in a['songs']]
w("### 子ども向けの話題\n");[w(f"- [{x.get('mo','')}月] {x['t']}") for x in a['news']]
w("### あの頃のあなた（年齢の段階ごと）\n")
for st,arr in a['anokoro'].items():
  w(f"#### {st}")
  for o in arr:
    if isinstance(o,str):w(f"- （{o} と同じ）");continue
    songs=[e[0] for e in o.get('s',[])]
    w(f"- {o['t']}　→ {'・'.join(songs)}")
w("### 年齢のお便り\n")
for st,arr in a['letters'].items():
  for x in arr:
    if isinstance(x,dict):w(f"- [{st}] 「{x.get('name','')}」：{x.get('t','')}")
g=d['game'];w(f"\n## ゲームミュージック・セレクト（{g['name']}）\n")
for x in g['games']:
  w(f"- 『{x.get('g','')}』（{x.get('mo','')}月発売、作曲：{x.get('by','')}）：{x.get('t','')}　曲：" + "・".join(t[0] for t in x.get('tr',[])))
w("### 話題だけのゲーム\n");[w(f"- {t if isinstance(t,str) else t.get('t','')}") for t in g.get('talks',[])]
c=d['cinema'];w(f"\n## シネマ・セレクト（{c['name']}）\n")
for f in c['films']:
  w(f"- 『{f['f']}』（{f.get('mo','')}月に日本公開{'・子ども向け' if f.get('kids') else ''}）：{' '.join(f['t']) if isinstance(f['t'],list) else f['t']}\n  - 曲：{f['tr'][0]}／{f['tr'][1]}\n  - 曲のあと：{' '.join(f.get('a',[]))}")
open(sys.argv[2],'w').write("\n".join(L)+"\n")
print(sys.argv[2],len("\n".join(L)))
