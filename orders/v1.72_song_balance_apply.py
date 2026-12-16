# TIME WAVE RADIO v1.72：選曲の偏りを減らす・DJの名前を藍沢真琴（台本の読みは「あいざわ まこと」）にするスクリプト。
# 使い方は orders/v1.72_song_balance.md。リポジトリのいちばん上のフォルダで  python -X utf8 このファイル  と実行する。
# v1.71 の入った main（版 1.71）の上で当てる。1か所でも「変える前」の文字列の数が合わなければ、どのファイルも書きかえずに止まる。
import os,sys,re,subprocess

R=[]  # index.html の (変える前, 変えた後)
V=[]  # voicemaker.html の (変える前, 変えた後)

# ---- 1. この年の最近3番組に流れた曲・話した話題を、この端末に覚えておく（twrsong・twrtopic） ----
# 前は番組ごとに毎回ゼロから選んでいたので、候補が少ない所では同じ曲が何度も続いた（例：1991年の SAY YES は毎回）。
# 同じ作品の曲（ちびまる子ちゃんの2曲など）は、1番組に1曲までにするための表も置く。
R.append(('''const D=KS.length?{...D0,songs:D0.songs.concat(KS)}:D0;''',
'''const D=KS.length?{...D0,songs:D0.songs.concat(KS)}:D0;
 /* v1.72 偏り防止：この端末で、この年の最近3番組に流れた曲（twrsong）と話した話題（twrtopic）。数字が大きいほど最近（前の番組=3、2つ前=2、3つ前=1） */
 const RH=k=>{let h={};try{h=JSON.parse(localStorage.getItem(k)||"{}")}catch(e){}return Array.isArray(h[y])?h[y]:[]},RS=RH("twrsong"),RT=RH("twrtopic");
 const rcS=t=>RS.reduce((a,p,i)=>a+(Array.isArray(p)&&p.includes(t)?3-i:0),0),rcT=t=>RT.reduce((a,p,i)=>a+(Array.isArray(p)&&p.includes(t)?3-i:0),0);
 /* v1.72 同じ作品の曲は1番組に1曲まで（曲名 → 作品） */
 const WORK={"うれしい予感":"ちびまる子ちゃん","針切じいさんのロケン・ロール":"ちびまる子ちゃん","おどるポンポコリン":"ちびまる子ちゃん"},wkOf=x=>WORK[x[0]]||"";
 const musN=()=>out.filter(z=>z.type==="music"&&!z.song.gm&&!z.song.cm).map(z=>z.song);'''))

# ---- 2. 話題とつながる曲が何曲か候補にあるときは、最近流れていない曲を選ぶ ----
R.append(('''const la=out.filter(x=>x.type==="music").map(x=>x.song[1]).pop(),c2=c.filter(s=>s[1]!==la);return pickOne(c2.length?c2:c)};''',
'''const la=out.filter(x=>x.type==="music").map(x=>x.song[1]).pop(),c2=c.filter(s=>s[1]!==la),c3=c2.length?c2:c,m0=Math.min(...c3.map(s=>rcS(s[0])));return pickOne(c3.filter(s=>rcS(s[0])===m0))}; /* v1.72 最近流れていない曲を先に */'''))

# ---- 3. ふつうの曲選び：同じアーティスト・同じ作品は1番組1回、子ども枠の曲は上限まで、最近の番組で流れた曲は避ける ----
# 候補が全部最近の曲なら、前後1か月の曲まで広げて探す。それでもなければ、いちばん前に流れた曲から選ぶ（曲が切れて止まることはない）。
R.append(('''  if(KIDS){const kw=w.filter(x=>x[2]==="k"||KH.has(x[0]));''',
'''  /* v1.72 偏り防止：①同じアーティスト・同じ作品は1番組1回 ②子ども枠の曲（k）は1番組に、未就学・小学生は2曲、中学生は1曲まで（合う曲がなければ今まで通り）
     ③最近の番組で流れた曲は避ける。候補が全部最近の曲なら、前後1か月 → 一年じゅう（季節限定の曲をのぞく）と広げて、より前に流れた曲を探す。それでもなければ、季節の候補のうち、いちばん前に流れた曲から */
  {const ms=musN(),A=new Set(ms.map(s=>s[1])),W=new Set(ms.map(wkOf).filter(Boolean)),kn=ms.filter(s=>s[2]==="k").length,kc=sg==="jhs"?1:2;
   const free=x=>!A.has(x[1])&&!(wkOf(x)&&W.has(wkOf(x)))&&!(x[2]==="k"&&kn>=kc),f=w.filter(free);if(f.length)w=f;
   const m0=Math.min(...w.map(x=>rcS(x[0])));
   if(m0>0){let far=D.songs.filter(x=>!used.has(x[0])&&(x[4]===0||(x[4]>=lo-1&&x[4]<=hi+1))&&(x[5]?S.th.includes(x[5]):true)&&(!want||x[3]===want)&&free(x)&&rcS(x[0])===0);
    if(!far.length){const wide=D.songs.filter(x=>!used.has(x[0])&&!x[5]&&(!want||x[3]===want)&&free(x)),mw=Math.min(...wide.map(x=>rcS(x[0])));if(wide.length&&mw<m0)far=wide.filter(x=>rcS(x[0])===mw)} /* それでもなければ、一年じゅうの曲（季節限定の曲をのぞく）から、より前に流れた曲を */
    w=far.length?far:w.filter(x=>rcS(x[0])===m0)}else w=w.filter(x=>rcS(x[0])===0)}
  if(KIDS){const kw=w.filter(x=>x[2]==="k"||KH.has(x[0]));'''))

# ---- 4. 話題（ニュース・カルチャー）も、最近の番組で話していないものを先に ----
R.append(('''const ns=shuf(n);if(KIDS)ns.sort((p,q)=>rk(p)-rk(q));return {n:ns,c:shuf(c)}};''',
'''const ns=shuf(n).sort((p,q)=>rcT(p.t)-rcT(q.t));if(KIDS)ns.sort((p,q)=>rk(p)-rk(q));return {n:ns,c:shuf(c).sort((p,q)=>rcT(p.t)-rcT(q.t))}}; /* v1.72 最近話していない話題を先に（子どもの年齢の並べ方はそのまま優先） */'''))
R.append(('''C0=shuf(D.culture.filter(x=>!x.mo))''','''C0=shuf(D.culture.filter(x=>!x.mo)).sort((p,q)=>rcT(p.t)-rcT(q.t))'''))

# ---- 5. お便り：季節のお便り・年齢のお便りも、最近読んだものを避ける（前はリクエストのお便りだけ） ----
R.append(('''LSA.length&&Math.random()<.7?pickOne(LSA):LS.length?pickOne(LS):null;''',
'''LSA.length&&Math.random()<.7?LSA[pickNRok("lta"+y+sg,LSA,3,()=>true)]:LS.length?LS[pickNRok("lts"+y,LS,3,()=>true)]:null; /* v1.72 最近読んだお便りを避ける */'''))

# 2通目も、最近読んでいないお便りを先に（お便りの名前も話題と一緒に覚える。6. を見る）
R.append(('''   let c=rest.filter(x=>toSea(x.mo)===toSea(L1.mo));if(L1.s&&Math.random()<.6&&c.some(x=>!x.s))c=c.filter(x=>!x.s);''',
'''   let c=rest.filter(x=>toSea(x.mo)===toSea(L1.mo));if(L1.s&&Math.random()<.6&&c.some(x=>!x.s))c=c.filter(x=>!x.s);if(c.length){const m1=Math.min(...c.map(x=>rcT(x.name)));c=c.filter(x=>rcT(x.name)===m1)} /* v1.72 最近読んだお便りを避ける */'''))

# ---- 6. 番組を作り終えたら、その番組の曲と話題（お便りの名前も）を覚える（この年の最近3番組ぶん） ----
R.append(('''pickNR("sign",SIGN,1),{bed:"theme"});jingle("ending");''',
'''pickNR("sign",SIGN,1),{bed:"theme"});jingle("ending");
 /* v1.72 この番組の曲（ゲーム・映画をのぞく）と話題を覚える */
 {const svH=(k,a)=>{let h={};try{h=JSON.parse(localStorage.getItem(k)||"{}")}catch(e){}h[y]=[a].concat(Array.isArray(h[y])?h[y]:[]).slice(0,3);try{localStorage.setItem(k,JSON.stringify(h))}catch(e){}};
  svH("twrsong",musN().map(s=>s[0]));svH("twrtopic",[...usedT].concat(LETS.map(x=>x.name)))}'''))

# ---- 7. DJの名前：ミナト → 藍沢 真琴（画面の表示）。台本の名乗りは、読みまちがえないように「あいざわ まこと」 ----
R.append(('''const ME={classic:"タイムウェーブ・レディオ、DJのミナトです。",night:"タイムウェーブ・レディオ、ミナトです。今夜もゆっくり、お付き合いください。",bright:"タイムウェーブ・レディオ、DJのミナトです！今日も元気にいきましょう！"};''',
'''const ME={classic:"タイムウェーブ・レディオ、DJの、あいざわ まことです。",night:"タイムウェーブ・レディオ、あいざわ まことです。今夜もゆっくり、お付き合いください。",bright:"タイムウェーブ・レディオ、DJの、あいざわ まことです！今日も元気にいきましょう！"}; /* v1.72 DJの名前は藍沢 真琴（台本は読みのひらがな） */'''))
R.append(('''me="タイムウェーブ・レディオ、ミナトです。ゆっくり、お付き合いください。";''',
'''me="タイムウェーブ・レディオ、あいざわ まことです。ゆっくり、お付き合いください。";'''))
R.append(('''(m==="bright"?"ミナトでした！":"お相手は、ミナトでした。");''',
'''(m==="bright"?"あいざわ まことでした！":"お相手は、あいざわ まことでした。");'''))
R.append(('''s.type==="jingle"?"ジングル":"DJミナトのトーク";''','''s.type==="jingle"?"ジングル":"DJ 藍沢 真琴のトーク";'''))
R.append(('''artist:s.type==="music"?s.song[1]:"DJミナト",''','''artist:s.type==="music"?s.song[1]:"DJ 藍沢 真琴",'''))
V.append(('''DJミナトの声をまとめて作る道具。''','''DJ 藍沢 真琴の声をまとめて作る道具。'''))
V.append(('''<p class="lead">DJミナトの声（''','''<p class="lead">DJ 藍沢 真琴の声（'''))

def stop(m):
    sys.exit("止まりました："+m)

def rep(name,h,pairs):
    for a,b in pairs:
        n=h.count(a)
        if n!=1: stop('%s の「変える前」の文字列が %d か所ありました（1か所のはず）：%s' % (name,n,a[:60]))
    for a,b in pairs: h=h.replace(a,b)
    return h

def main():
    if not (os.path.isfile('index.html') and os.path.isfile('version.json') and os.path.isfile('voicemaker.html')):
        stop('リポジトリのいちばん上のフォルダ（index.html がある所）で実行してください。')
    h=open('index.html',encoding='utf-8').read()
    vm=open('voicemaker.html',encoding='utf-8').read()
    m=re.search(r'<span id="appv">(1\.71)</span>',h)
    if not m: stop('index.html の版の表記が 1.71 ではありません（v1.71 が main に入ってから、その main から作ったブランチで実行してください）。')
    old=m.group(1)
    h=rep('index.html',h,R)
    vm=rep('voicemaker.html',vm,V)
    for a,b in [('<span id="appv">%s</span>'%old,'<span id="appv">1.72</span>'),('APP_V="%s"'%old,'APP_V="1.72"')]:
        if h.count(a)!=1: stop('版の表記 %s が1か所ではありません。' % a)
        h=h.replace(a,b)
    if 'ミナト' in h: stop('index.html に「ミナト」が残っています。')
    if 'ミナト' in vm: stop('voicemaker.html に「ミナト」が残っています。')
    open('index.html','w',encoding='utf-8',newline='').write(h)
    open('voicemaker.html','w',encoding='utf-8',newline='').write(vm)
    open('version.json','w',encoding='utf-8',newline='').write('{"v":"1.72"}')
    print('置きかえ index.html %d か所・voicemaker.html %d か所と版（%s→1.72）を当てました' % (len(R),len(V),old))
    try:
        js="const fs=require('fs');let bad=0,n=0;for(const f of ['index.html','voicemaker.html']){const h=fs.readFileSync(f,'utf8');const m=[...h.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)];n+=m.length;m.forEach((x,i)=>{try{new Function(x[1])}catch(e){bad++;console.log(f+' script '+i+': '+e.message)}})}console.log('script '+n+' 個、文法エラー '+bad+' 個');process.exit(bad||!n?1:0)"
        r=subprocess.run(['node','-e',js],capture_output=True,text=True)
        print(r.stdout.strip())
        if r.returncode!=0: stop('文法の確かめで、エラーが出ました。')
    except FileNotFoundError:
        print('node が見つからないので、文法の確かめは飛ばしました（報告に書いてください）')
    print('OK：v1.72 の書きかえが、すべて決まったとおりにできました。')

main()
