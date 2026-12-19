# 年データ(years/*.json)を作る: リポジトリの一番上で python3 data/build.py
import json,sys,os,re
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H)
# 出力先：リポジトリでは一番上の years/、昔の web/ 形の写しでは web/years/
YD=os.path.join(H,'..','years') if os.path.isdir(os.path.join(H,'..','years')) else os.path.join(H,'..','web','years')
from y1990_94 import D as A
from y1995_2000 import D as B
from moods import NEWS,CALM,OPEN_SAD
from months import NEWS_M,CULT_M,SONG_M,THEME
from extra import SONGS as XS, NEWS as XN
from letters import L as LETTERS
from music_ids import IDS
from age import A as AGE
from fm1995 import FM
from request import R as REQ
from games import G as GAMES
from links import add_tlinks
from cinema import C as CINEMA
def _let(g,e):
    '''v1.36 お便り1通：[名前,本文,月,ムード(,受け止め,つなぎ)]。"段階:名前" はほかの段階の同じお便り'''
    if isinstance(e,str):
        k,n=e.split(':',1);e=[x for x in g['letters'][k] if not isinstance(x,str) and x[0]==n][0]
    d={"name":e[0],"t":e[1],"mo":e[2],"w":e[3]}
    if len(e)>4:d['re'],d['to']=e[4],e[5]
    return d
def add_age(y,o):
    '''年齢に合わせた番組づくりのデータ（data/age.py）を years/年.json の "age" に入れる'''
    if y not in AGE: return
    g=AGE[y];have={s[0] for s in o['songs']}
    miss=[t for t in g['kidhits'] if t not in have];assert not miss,(y,'kidhits',miss)
    assert all(len(s)==8 and s[2]=='k' and s[3] in 'bc' and 0<=s[4]<=12 for s in g['songs']),y
    for x in o['news']:
        for k,v in g['aud'].items():
            if k in x['t']: x['a']=v
    o['age']=dict(songs=g['songs'],kidhits=g['kidhits'],news=[{"t":t,"m":"b","mo":mo,"a":"k"} for t,mo in g['news']],
      talk=g['talk'],anokoro=g['anokoro'],
      letters={k:[_let(g,e) for e in v] for k,v in g['letters'].items()})
def add_links(y,o):
    '''v1.32 あの頃のあなたの話題と曲、ニュースと曲のつながり（data/age.py）を years/年.json に入れる。
    曲へのつなぎ：曲ごと → 話題共通 → （曲が複数なら）曲フリ fr → 空（番組側の汎用の言い方）'''
    if y not in AGE: return
    g=AGE[y];ag=o['age'];ls=g.get('lsongs',[])
    assert all(len(s)==6 and s[2]=='l' and s[3] in 'bc' for s in ls),y
    have={s[0] for s in o['songs']}|{s[0] for s in ag['songs']}
    assert not [s for s in ls if s[0] in have],(y,'lsongs dup')
    have|={s[0] for s in ls};fr=o.get('fr',{})
    an={}
    for k,v in g['anokoro'].items():
        an[k]=[]
        for e0 in v:
            if isinstance(e0,str):
                k0,i0=e0.split(':');e0=g['anokoro'][k0][int(i0)]
            t,ss,d=e0[:3]
            lock=len(e0)>3 and bool(e0[3])
            r=[]
            for e in ss:
                n,i=(e if isinstance(e,list) else [e,""])
                assert n in have,(y,'anokoro',n)
                r.append([n,i or d]) # v1.33：曲フリ（いまの口調）は振り返りのコーナーには使わない
            item={"t":t,"s":r}
            if lock: item["lock"]=1
            an[k].append(item)
    ag['anokoro']=an;o['lsongs']=ls
    xs=o['news']+o['culture']+ag['news'];nl={}
    for k,(n,i) in g.get('nlinks',{}).items():
        hit=[x['t'] for x in xs if k in x['t']];assert len(hit)==1,(y,'nlinks',k,len(hit));assert n in have,(y,'nlinks',n)
        nl[hit[0]]=[n,i]
    o['nlinks']=nl
def add_req(y,o):
    '''v1.34 リクエストのお便り（data/request.py）を years/年.json の "req" に入れる。曲名はその年の曲一覧にあること'''
    if y not in REQ: return
    have={s[0] for s in o['songs']}
    miss=[r[6] for r in REQ[y] if r[6] not in have];assert not miss,(y,'req',miss)
    o['req']=[{"name":n,"t":t,"mo":mo,"w":w,"re":re,"to":to,"s":s} for n,t,mo,w,re,to,s in REQ[y]]
def add_game(y,o):
    '''v1.39 ゲームミュージック・セレクト（data/games.py）を years/年.json の "game" に入れる'''
    g=GAMES.get(y)
    if not g: return
    for x in g['games']:
        assert 1<=x['mo']<=12 and x['tr'],x['g']
        for t in x['tr']: assert len(t)==4 and re.fullmatch(r'[A-Za-z0-9]{22}',t[1]) and 0<=t[2]<t[3],t
    o['game']=g
def add_cinema(y,o):
    '''v1.55 シネマ・セレクト（data/cinema.py）を years/年.json の "cinema" に入れる'''
    c=CINEMA.get(y)
    if not c: return
    for f in c['films']:
        assert 1<=f['mo']<=12 and len(f['tr'])==3 and re.fullmatch(r'[A-Za-z0-9]{22}',f['tr'][2]),f['f']
    o['cinema']=c
def add_meta(y,o):
    '''v1.73 曲の情報（data/songmeta/年.json）を years/年.json の "meta" に入れる。曲名がその年の songs に1つでもなければ止める'''
    p=os.path.join(H,'songmeta',f'{y}.json')
    if not os.path.isfile(p): return
    ms=json.load(open(p,encoding='utf-8'))['songs']
    have={s[0] for s in o['songs']}
    miss=[t for t in ms if t not in have];assert not miss,(y,'meta',miss)
    o['meta']={t:({"r":v["rank"],"tie":v["tie"],"pat":v["pat"],"rel":v["rel"]} if v.get("rel") else {"r":v["rank"],"tie":v["tie"],"pat":v["pat"]}) for t,v in ms.items()}
def add_fm(y,o):
    '''FMらしい台本（data/fm1995.py など）：話題の締め・つなぎ、曲フリ、お便りの受け止めを years/年.json に入れる'''
    if y not in FM: return
    f=FM[y];have={s[0] for s in o['songs']}|{s[0] for s in o.get('age',{}).get('songs',[])}
    miss=[t for t in f['fr'] if t not in have];assert not miss,(y,'fr',miss)
    xs=o['news']+o['culture']+o.get('age',{}).get('news',[])
    ts={x['t'] for x in xs};miss=[t for t in list(f['af'])+list(f['to']) if t not in ts];assert not miss,(y,'af/to',miss)
    for x in xs:
        if x['t'] in f['af']:x['af']=f['af'][x['t']]
        if x['t'] in f['to']:x['to']=f['to'][x['t']]
    o['fr']=f['fr']
    if f.get('aft'):
        miss=[t for t in f['aft'] if t not in have];assert not miss,(y,'aft',miss)
        o['aft']=f['aft'] # v1.68 主題歌のあとの余韻（データだけ。番組で使うのは声をそろえてから）
    if f.get('live'):o['live']=True
    o['mt']=f.get('mt',[])
    ls=o['letters']+[l for v in o.get('age',{}).get('letters',{}).values() for l in v]
    miss=[n for n in f['let'] if n not in {l['name'] for l in ls}];assert not miss,(y,'let',miss)
    for l in ls:
        if l['name'] in f['let']:l['re'],l['to']=f['let'][l['name']]
import links as _links, fm1996 as _f96 # v1.90 1996年の台本（data/fm1996.py）
_f96.wire(B,NEWS,NEWS_M,CULT_M,SONG_M,THEME,CALM,XS,XN,LETTERS,FM,GAMES,CINEMA,_links,AGE)
A.update(B)
for y,d in sorted(A.items()):
    d=dict(d)
    assert len(NEWS_M[y])==len(d['news']) and len(CULT_M[y])==len(d['culture']),y
    d['news']=[{"t":t,"m":m,"mo":mo} for t,m,mo in zip(d['news'],NEWS[y],NEWS_M[y])]
    d['culture']=[{"t":t,"mo":mo} for t,mo in zip(d['culture'],CULT_M[y])]
    miss=[t for t,a,g in d['songs'] if t not in SONG_M[y]];assert not miss,(y,miss)
    d['songs']=[[t,a,g,'c' if t in CALM else 'b',SONG_M[y][t],THEME.get(t,"")] for t,a,g in d['songs']]
    have={s[0] for s in d['songs']}
    d['songs']+=[x for x in XS.get(y,[]) if x[0] not in have]
    d['news']+=[{"t":t,"m":m,"mo":mo} for t,m,mo in XN.get(y,[])]
    d['letters']=[{"name":n,"t":t,"mo":mo,"w":w} for n,t,mo,w in LETTERS[y]]
    d['ids']=IDS.get(y,{})
    add_age(y,d)
    add_fm(y,d)
    add_links(y,d)
    add_req(y,d)
    add_game(y,d)
    add_cinema(y,d)
    add_tlinks(y,d)
    add_meta(y,d)
    if y in OPEN_SAD: d['openSad']=OPEN_SAD[y]
    json.dump(dict(year=y,**d),open(os.path.join(YD,f'{y}.json'),'w'),ensure_ascii=False)
    se={k:sum(1 for s in d['songs'] if s[4] in r) for k,r in [('冬',(1,2)),('春',(3,4,5)),('夏',(6,7,8)),('秋',(9,10)),('末',(11,12))]}
    print(y,se,'news by season',sorted(NEWS_M[y]))

# 2001年以降：1ファイルにムード・月・季節テーマまで書き込んだ形（data/y2001_05.py など）
from y2001_05 import D as C
for y,d in sorted(C.items()):
    o=dict(year=y,era=d['era'],open=d['open'],
      news=[{"t":t,"m":m,"mo":mo} for t,m,mo in d['news']],
      culture=[{"t":t,"mo":mo} for t,mo in d['culture']],
      talk=d['talk'],songs=d['songs'],
      letters=[{"name":n,"t":t,"mo":mo,"w":w} for n,t,mo,w in d['letters']],
      ids=IDS.get(y,{}))
    add_age(y,o)
    add_tlinks(y,o)
    add_meta(y,o)
    if y in OPEN_SAD: o['openSad']=OPEN_SAD[y]
    assert all(len(s)==6 and s[2] in "hgx" and s[3] in "bc" and 1<=s[4]<=12 for s in o['songs']),y
    assert all(x['m'] in "bcs" for x in o['news']),y
    json.dump(o,open(os.path.join(YD,f'{y}.json'),'w'),ensure_ascii=False)
    se={k:(sum(1 for s in o['songs'] if s[4] in r),sum(1 for s in o['songs'] if s[4] in r and s[3]=='c')) for k,r in [('冬',(1,2)),('春',(3,4,5)),('夏',(6,7,8)),('秋',(9,10,11)),('暮',(11,12))]}
    print(y,len(o['songs']),'曲 (季節:曲数,うち落ち着いた)',se,'news',sorted(x['mo'] for x in o['news']))

# 番号の表記ゆれチェック：IDS の曲名が、その年の曲一覧にない場合は知らせる
for y,m in IDS.items():
    o=json.load(open(os.path.join(YD,f'{y}.json'),encoding='utf8'))
    have={s[0] for s in o['songs']+o.get('age',{}).get('songs',[])+o.get('lsongs',[])+[x['s'] for x in o.get('mt',[])]} # v1.68 子ども枠・つながり専用・音楽の話題の曲も
    for t in m:
        if t not in have: print('注意: IDS の曲名が見つかりません',y,t)
