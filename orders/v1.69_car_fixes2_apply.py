# TIME WAVE RADIO v1.69：2回目の放送で Spotify が鳴らない・エンディングの音切れ・裏で Spotify が止まらない、を直すスクリプト。
# 使い方は orders/v1.69_car_fixes2.md。リポジトリのいちばん上のフォルダで  python -X utf8 このファイル  と実行する。
# v1.67 の上でも v1.68 の上でも当たるように、v1.68 が変える文字列はさわらない。
# 1か所でも「変える前」の文字列の数が合わなければ、どのファイルも書きかえずに止まる。
import os,sys,re,hashlib,shutil,subprocess

HERE=os.path.dirname(os.path.abspath(__file__))
AUDIO={  # orders/v1.69/ に置いた音（エンディングの通しテーマ）→ jingles/theme/ へ写す
 "theme_close_s.mp3":"a1cd3c5d9bb6b4e89425df8640ac0a0a6da410e67af83d6018b4bceea43df920",
 "theme_close_m.mp3":"99428f3248cf74006f31cba9155987cb9595e210f2918a9100e3126e586260c3",
 "theme_close_l.mp3":"4da4611c23047d547fb664d49bcd717c590117e21b44fcfb220f5cc99723ce1f",
}

R=[]  # (変える前, 変えた後)

# ---- 1. 裏で Spotify が止まらない：止めた時刻を覚える・止める頼みが機器の指定で失敗したら指定なしでもう一度 ----
R.append(('''function spKeepOff(force){clearTimeout(spIdleT);if(spKeepOn||(force&&spTok)){spKeepOn=false;spSeq(async()=>{await spRep("off");await spApi("PUT","/me/player/pause"+(spDev?"?device_id="+spDev:"")).catch(()=>{})})}}''',
'''function spKeepOff(force){clearTimeout(spIdleT);if(spKeepOn||(force&&spTok)){spKeepOn=false;spOffAt=Date.now();lsS("twrsplive",null);spSeq(async()=>{await spRep("off");await spApi("PUT","/me/player/pause"+(spDev?"?device_id="+spDev:"")).catch(()=>spApi("PUT","/me/player/pause").catch(e=>lg("Spotifyを止められない "+(e.status||"")+" "+e.message)))})}}
/* v1.69 2回目の放送で Spotify が鳴らない件：番組の終わり・「番組を終了」で Spotify を止めると、iPhone は少しして Spotify を眠らせる。
   眠った Spotify は、機器の一覧に残っていても、再生を頼んでも鳴らない（v1.66 で止めるようにしてから起きた）。
   放送を始めるとき（放送開始・別の年をもう一度・終わったあとの ▶・長い一時停止のあとの ▶）は spGo を通す：
   無音の曲が本当に流れ始めたかを確かめ（spLive）、流れなければ Spotify アプリを開いて起こす（spWakeUp。◀ Safari で戻ると自動で続きが始まる）。
   止めてから15秒以上たっていれば、確かめずにすぐ起こす（タップの直後でないと、iPhone が Spotify アプリを開かせないことがあるため） */
let spOffAt=0,spEnd=false,spWakeCb=null,spIdleAt=0;
async function spLive(){if(!(await spDevice()))return false;spKeepOn=false;spKeep("放送開始");await spQ;
 if(!spSil||spSil==="-")return true; /* 無音の曲がないときは確かめられないので、今までどおり */
 for(let n=0;n<5;n++){await new Promise(f=>setTimeout(f,700));let p=null;try{p=await spApi("GET","/me/player?market=JP")}catch(e){continue}
  const it=p&&p.item,id=it&&((it.linked_from&&it.linked_from.id)||it.id);if(p&&p.is_playing&&id===spSil){lg("Spotify：無音の曲が流れているのを確かめた");spOffAt=0;return true}}
 lg("Spotify：無音の曲が流れない（眠っている？）");return false}
function spWakeUp(why,cb){spWake=true;spWakeCb=cb;lg("Spotifyが眠っている（"+why+"）→Spotifyアプリを開く");
 const t="Spotifyを起こしています。Spotifyが開いたら、画面の左上の「◀ Safari」を押して戻ってください。番組が自動で始まります（Spotifyが開かないときは、Spotifyアプリを自分で開いてから、この画面に戻ってください）";
 $("msg").textContent=t;$("cap").textContent=t;location.href="spotify:"}
function spGo(cb){spEnd=false;if(svc()!==SP||!spTok){cb();return}
 if(spOffAt&&Date.now()-spOffAt>15000){spWakeUp("止めてから"+Math.round((Date.now()-spOffAt)/1000)+"秒",cb);return}
 $("msg").textContent="Spotifyを確認しています…";
 spLive().then(ok=>{if(ok){$("msg").textContent="";cb()}else spWakeUp("無音の曲が流れない",cb)}).catch(e=>{lg("Spotifyの確認失敗 "+e.message);spWakeUp("確認失敗",cb)})}'''))

# 番組を終える途中では、無音の曲を流し直さない（spEnd）。一時停止の時刻を覚える
R.append(('''function spIdle(why){if(!spTok)return;''','''function spIdle(why){if(!spTok||spEnd)return;spIdleAt=Date.now();'''))
R.append(('''if(SP.mode==="sp"&&prog[idx]&&prog[idx].type==="music"&&playing)return;''','''if(spEnd)return; /* v1.69 番組を終える途中 */if(SP.mode==="sp"&&prog[idx]&&prog[idx].type==="music"&&playing)return;'''))
# 無音の曲を流しているあいだは印を残す（ページを閉じたとき・次に開いたときに止めるため）
R.append(('''await spRep("track");''','''await spRep("track");lsS("twrsplive","1");'''))

# ---- 2. 放送の始め方を spGo に通す ----
R.append(('''$("go").addEventListener("click",async()=>{acInit();wakeOn();spAmbient(svc()===SP);unlockVo();const yv=+$("year").value;tpanGo(yv);if(!(DATA&&DATA.year===yv&&DATA.voice))primeTTS();
 if(svc()===SP){let ok=false;$("msg").textContent="Spotifyを確認しています…";try{ok=!!(await spDevice())}catch(e){lg("機器の確認失敗 "+e.message)}
  if(!ok){spWake=true;lg("Spotifyが眠っている→Spotifyアプリを開く");$("msg").textContent="Spotifyを起こしています。Spotifyが開いたら、画面の左上の「◀ Safari」を押して戻ってください。番組が自動で始まります";location.href="spotify:";return}
  $("msg").textContent="";spKeepOn=false;spKeep("放送開始")}
 beginShow()});''',
'''$("go").addEventListener("click",()=>{acInit();wakeOn();spAmbient(svc()===SP);unlockVo();const yv=+$("year").value;tpanGo(yv);if(!(DATA&&DATA.year===yv&&DATA.voice))primeTTS();
 spGo(beginShow)}); /* v1.69 Spotifyの確かめ・起こし方は spGo にまとめた */'''))
R.append(('''$("msg").textContent="";spKeepOn=false;spKeep("放送開始");wakeOn();beginShow()}''',
'''$("msg").textContent="";spKeepOn=false;spKeep("放送開始");spOffAt=0;wakeOn();const cb=spWakeCb||beginShow;spWakeCb=null;cb()} /* v1.69 起こす前に押したボタンの続きをする */'''))
R.append(('''if(idx>=prog.length){playing=true;start(0);return}playing?pause():play()});''',
'''if(idx>=prog.length){if(prog.length)spGo(()=>{playing=true;start(0)});return}if(playing){pause();return}if(svc()===SP&&spOffAt&&Date.now()-spOffAt>15000)spGo(play);else play()}); /* v1.69 終わったあと・長い一時停止のあとは spGo を通す */'''))
R.append(('''$("again").addEventListener("click",()=>{pause();wakeOn();spAmbient(svc()===SP);if(svc()===SP){spKeepOn=false;spKeep("放送開始")}unlockVo();if(!(DATA&&DATA.voice))primeTTS();showCredit();prog=build();if(svc()===SP)spPrefetch(prog);saveYear(DATA.year);saveHeard(DATA.year,prog);idx=0;chunk=0;playing=true;scrollTo(0,0);afterPrime(()=>{if(playing)start(0)})});''',
'''$("again").addEventListener("click",()=>{pause();wakeOn();spAmbient(svc()===SP);unlockVo();if(!(DATA&&DATA.voice))primeTTS();spGo(()=>{showCredit();prog=build();if(svc()===SP)spPrefetch(prog);saveYear(DATA.year);saveHeard(DATA.year,prog);idx=0;chunk=0;playing=true;scrollTo(0,0);afterPrime(()=>{if(playing)start(0)})})}); /* v1.69 spGo を通す */'''))

# ---- 3. 番組を終える：無音を流し直さずにすぐ止める ----
R.append(('''$("stop").addEventListener("click",()=>{tpanBack();pause();''','''$("stop").addEventListener("click",()=>{tpanBack();spEnd=true;pause();'''))
R.append(('''clearInterval(spTW);if(svc()===SP)spKeepOff(true); /* v1.66 番組が終わったらすぐ止める */''','''clearInterval(spTW);spEnd=true;tcOn=false;if(svc()===SP)spKeepOff(true); /* v1.66 番組が終わったらすぐ止める（v1.69 無音を流し直さない） */'''))

# ---- 4. 画面を閉じる・裏に回す・次に開く ----
R.append(('''document.addEventListener("visibilitychange",()=>{lg("画面 "+(document.hidden?"非表示":"表示"));''',
'''/* v1.69 一時停止したまま画面を消す・ほかのアプリへ移ると、45秒のタイマーが動かず、無音の曲がいつまでも流れていた。
   一時停止中に画面が裏に回ったら、その場で Spotify を止める（戻って ▶ を押すと、spGo が Spotify を起こす） */
document.addEventListener("visibilitychange",()=>{if(document.hidden&&!playing&&spKeepOn&&!spWake&&svc()===SP){lg("一時停止中に画面が裏に回った→Spotifyを止める");spKeepOff()}});
/* v1.69 ページを閉じるとき（タブを閉じる・再読み込み）：無音の曲を流していれば止める頼みを送る（届くかは端末しだい。アプリの切りかえ画面で Safari を終了したときは、何も送れない） */
addEventListener("pagehide",()=>{if(spWake||!spTok||lsG("twrsplive")!=="1")return;try{fetch("https://api.spotify.com/v1/me/player/pause"+(spDev?"?device_id="+spDev:""),{method:"PUT",headers:{Authorization:"Bearer "+spTok.a},keepalive:true}).catch(()=>{})}catch(e){}});
/* v1.69 前にページが閉じられて、無音の曲が流れたまま残っていたら、次にこのページを開いたときに止める（流れているのが無音の曲のときだけ。自分で流している曲は止めない） */
if(spTok&&lsG("twrsplive")==="1"&&spSil&&spSil!=="-")setTimeout(async()=>{if(document.body.classList.contains("on")||spKeepOn)return;try{const p=await spApi("GET","/me/player?market=JP");const it=p&&p.item,id=it&&((it.linked_from&&it.linked_from.id)||it.id);
 if(id===spSil&&!document.body.classList.contains("on")&&!spKeepOn){lg("前に残った無音の曲を止める");await spRep("off");await spApi("PUT","/me/player/pause").catch(()=>{})}}catch(e){lg("残った無音の曲の確認失敗 "+e.message)}if(!spKeepOn)lsS("twrsplive",null)},1500);
document.addEventListener("visibilitychange",()=>{lg("画面 "+(document.hidden?"非表示":"表示"));'''))

# ---- 5. エンディング：テーマを1本で流し、最後のあいさつの長さから流し始める位置を逆算する ----
R.append(('''function endJingle(my,fb){''',
'''/* v1.69 エンディングの通しテーマ（jingles/theme/theme_close_BGMの大きさ.mp3）。最後のあいさつから放送の終わりまでを、メインテーマ1本で流す（音の入れかえをしない）。
   中身：最後のあいさつのBGM（theme_bed_long）3回分 94.4秒 → テーマの2回目のサビから終わりまで 52.7秒（最後の盛り上がりは133.6秒から）。全長147.1秒。
   最後のあいさつの長さ（声ファイルの長さ＋文の間＋話し始めの0.6秒。声ファイルがない文は文字数から）を見積もり（tcEst）、
   「最後の盛り上がりの2.5秒前に話し終わる」位置から流し始める（逆算）。話し終えたら、そのまま最後まで流して放送終了（tcEnd）。
   見積もりより早く話し終えて盛り上がりまで12秒以上あくとき（▶▶で飛ばしたときも）だけ、盛り上がりの1秒前へ進める */
const TC_SW=133.6,TC_PAD=2.5,tcU=()=>"jingles/theme/theme_close_"+BV+".mp3",tcOK=()=>bedOn&&jOn&&JSTYLE==="theme";let tcOn=false;
const tcAt=i=>{const s=prog[i],n=prog[i+1];return !!(tcOK()&&s&&s.type==="talk"&&s.bed==="theme"&&!s.noBed&&n&&n.type==="jingle"&&n.kind==="ending")};
function m4aDur(b){const u=new Uint8Array(b),dv=new DataView(b);for(let i=0;i+36<u.length;i++)if(u[i]===109&&u[i+1]===118&&u[i+2]===104&&u[i+3]===100)return u[i+4]===1?(dv.getUint32(i+28)*4294967296+dv.getUint32(i+32))/dv.getUint32(i+24):dv.getUint32(i+20)/dv.getUint32(i+16);return 0}
/* 少し先に最後のあいさつがあれば、通しテーマと、声ファイルの長さを先に読んでおく */
function tcPrep(i){for(let j=i;j<Math.min(prog.length,i+3);j++){if(!tcAt(j))continue;memPre(tcU());const V=DATA&&DATA.voice;if(!V||!V.dir)return;V.dur=V.dur||{};
 for(const c of parts(prog[j].text).ch){const id=V.map[yomi(c).trim()];if(id==null||V.dur[id])continue;voFetch(V,id).then(u=>u?fetch(u):null).then(r=>r?r.arrayBuffer():null).then(b=>{const d=b?m4aDur(b):0;if(d>0)V.dur[id]=d}).catch(()=>{})}}}
function tcEst(s){const P=parts(s.text),V=DATA&&DATA.voice,base={classic:400,night:650,bright:280}[em()];let t=.6;
 P.ch.forEach((c,i)=>{const h=V?V.map[yomi(c).trim()]:null,d=Array.isArray(h)?h[2]-h[1]:h!=null&&V.dur?V.dur[h]:0;t+=d>0?d:c.length/(h!=null?5.2:6.5);
  if(i<P.ch.length-1)t+=(P.br.has(i)?1100:/[…‥]/.test(c)?base*2.2:base)/1000});return t}
function tcStart(s){const my=token,est=tcEst(s),at=Math.max(0,TC_SW-TC_PAD-est);tcOn=true;bedOut(1.2);
 lg("エンディング：あいさつの見積もり"+est.toFixed(1)+"秒→通しテーマを"+at.toFixed(1)+"秒から（盛り上がりは"+TC_SW+"秒）");
 let go=false;const begin=()=>{if(go||my!==token)return;go=true;if(!playing)return;au.play().catch(()=>{});$("cap").textContent="";setTimeout(()=>{if(my===token&&playing)speak()},600)};
 const seek=()=>{if(my!==token)return;au.addEventListener("seeked",begin,{once:true});setTimeout(begin,1500);try{au.currentTime=at}catch(e){begin()}};
 au.loop=false;au.onerror=()=>{if(my!==token||!tcOn)return;lg("通しテーマ読めず→今までのBGM");tcOn=false;au.onerror=null;talkBed(s);if(playing){au.play().catch(()=>{});if(!go){go=true;speak()}}};
 au.addEventListener("loadedmetadata",seek,{once:true});
 setTimeout(()=>{if(!go&&my===token&&au.readyState<1){lg("通しテーマの準備待ち2秒→流しながら頭出し");au.removeEventListener("loadedmetadata",seek);go=true;if(!playing)return;au.play().then(()=>{try{au.currentTime=at}catch(e){}}).catch(()=>{});setTimeout(()=>{if(my===token&&playing)speak()},600)}},2000);
 au.src=memSrc(tcU());au.load()}
function tcEnd(my){let done=false;const next=()=>{if(done||my!==token)return;done=true;au.onended=null;lg("通しテーマ終わり");start(idx+1)};
 au.loop=false;au.onended=next;if(au.ended){next();return}
 const w=TC_SW-au.currentTime;if(w>12){lg("盛り上がりまで"+Math.round(w)+"秒あく→1秒前へ進める");try{au.currentTime=TC_SW-1}catch(e){}}
 if(playing&&au.paused)au.play().catch(()=>{});
 const rest=Math.max(3,(isFinite(au.duration)&&au.duration>0?au.duration:147.2)-Math.max(au.currentTime,w>12?TC_SW-1:0));setTimeout(()=>{if(!done&&my===token){lg("通しテーマ打ち切り");next()}},(rest+5)*1000)}
function endJingle(my,fb){'''))
R.append(('''function playJingle(kind){const my=token;''','''function playJingle(kind){const my=token;if(kind==="ending"&&tcOn){tcEnd(my);return} /* v1.69 */'''))
R.append(('''chunk=0;mPos=0;voAhead(idx);bedAhead(idx);''','''if(!(s.type==="jingle"&&s.kind==="ending"))tcOn=false; /* v1.69 */chunk=0;mPos=0;voAhead(idx);bedAhead(idx);tcPrep(idx);'''))
R.append(('''const wa=talkBed(s);''','''if(tcAt(idx)){tcStart(s);return} /* v1.69 最後のあいさつは通しテーマで */const wa=talkBed(s);'''))
R.append(('''if(s.type==="talk"){acInit();talkBed(s);au.play().catch(()=>{});''','''if(s.type==="talk"){acInit();if(!tcOn)talkBed(s); /* v1.69 */au.play().catch(()=>{});'''))
R.append(('''if(!s.noBed)bedIn();speak()}else svc().play();render()}''','''if(!s.noBed&&!tcOn)bedIn();speak()}else svc().play();render()}'''))
R.append(('''if(s.type==="jingle"&&s.kind==="ending")return; /* v1.66 */''','''if(s.type==="jingle"&&s.kind==="ending"&&!tcOn)return; /* v1.66（v1.69 通しテーマのときは流し直す） */'''))

# ---- 4. お便りの1曲目が30秒ほどで止まった：Spotify の曲さがしが、40秒ほどの短い版（CMの版など）を選んでいた ----
# 90秒より短い曲は選びにくくし、見つけた曲の長さをログに出す。前に選んで覚えている曲（twrspids）は、一度だけ消して覚え直す
R.append(("const ar=(it.artists||[]).map(x=>spN(x.name));","if(it.duration_ms&&it.duration_ms<90000)s-=4; /* v1.69 短い版（CMの版・試聴用など）を避ける */const ar=(it.artists||[]).map(x=>spN(x.name));"))
R.append(('best.artists.map(x=>x.name).join("、")','best.artists.map(x=>x.name).join("、")+"（"+Math.round((best.duration_ms||0)/1000)+"秒）"'))
R.append(('let spIds={};try{spIds=JSON.parse(lsG("twrspids")||"{}")}catch(e){}','if(lsG("twrspidsv")!=="69"){lsS("twrspids",null);lsS("twrspidsv","69")} /* v1.69 前に選んだ曲を一度だけ忘れて覚え直す（短い版を覚えていることがあるため） */\nlet spIds={};try{spIds=JSON.parse(lsG("twrspids")||"{}")}catch(e){}'))

def stop(m):
    sys.exit("止まりました："+m)

def main():
    if not (os.path.isfile('index.html') and os.path.isfile('version.json') and os.path.isdir('jingles/theme')):
        stop('リポジトリのいちばん上のフォルダ（index.html がある所）で実行してください。')
    h=open('index.html',encoding='utf-8').read()
    m=re.search(r'<span id="appv">(1\.6[78])</span>',h)
    if not m: stop('index.html の版の表記が 1.67 でも 1.68 でもありません。')
    old=m.group(1)
    for a,b in R:
        n=h.count(a)
        if n!=1: stop('index.html の「変える前」の文字列が %d か所ありました（1か所のはず）：%s' % (n,a[:60]))
    for f,sha in AUDIO.items():
        p=os.path.join(HERE,'v1.69',f)
        if not os.path.isfile(p): stop('音のファイル %s が見つかりません。' % p)
        if hashlib.sha256(open(p,'rb').read()).hexdigest()!=sha: stop('音のファイル %s の中身が違います。' % f)
    for a,b in R: h=h.replace(a,b)
    for a,b in [('<span id="appv">%s</span>'%old,'<span id="appv">1.69</span>'),('APP_V="%s"'%old,'APP_V="1.69"')]:
        if h.count(a)!=1: stop('版の表記 %s が1か所ではありません。' % a)
        h=h.replace(a,b)
    for f in AUDIO: shutil.copyfile(os.path.join(HERE,'v1.69',f),os.path.join('jingles','theme',f))
    open('index.html','w',encoding='utf-8',newline='').write(h)
    open('version.json','w',encoding='utf-8',newline='').write('{"v":"1.69"}')
    print('置きかえ %d か所と版（%s→1.69）を当て、音のファイル %d 個を jingles/theme/ に写しました' % (len(R),old,len(AUDIO)))
    try:
        js="const h=require('fs').readFileSync('index.html','utf8');const m=[...h.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)];let bad=0;m.forEach((x,i)=>{try{new Function(x[1])}catch(e){bad++;console.log('script '+i+': '+e.message)}});console.log('index.html の script '+m.length+' 個、文法エラー '+bad+' 個');process.exit(bad||!m.length?1:0)"
        r=subprocess.run(['node','-e',js],capture_output=True,text=True)
        print(r.stdout.strip())
        if r.returncode!=0: stop('index.html の文法の確かめで、エラーが出ました。')
    except FileNotFoundError:
        print('node が見つからないので、index.html の文法の確かめは飛ばしました（報告に書いてください）')
    print('OK：v1.69 の書きかえが、すべて決まったとおりにできました。')

main()
