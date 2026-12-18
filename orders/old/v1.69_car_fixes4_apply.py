# TIME WAVE RADIO v1.69：お便りコーナーの2曲目が流れない件の手当て・ドラゴンボールの曲を原曲の版で流す、のスクリプト。
# 使い方は orders/v1.69_car_fixes4.md。リポジトリのいちばん上のフォルダで  python -X utf8 このファイル  と実行する。
# main の v1.68 の上で当てる。1か所でも「変える前」の文字列の数が合わなければ、どのファイルも書きかえずに止まる。
import os,sys,re,subprocess

R=[]  # (変える前, 変えた後)

# ---- 1. ドラゴンボールZ『WE GOTTA POWER』を原曲の版で流す ----
# Spotify では原曲が「ドラゴンボールZ CD-BOX超全集」（歌手名が「ドラゴンボール」）に入っていて、曲さがしは歌手名が「影山ヒロノブ」の別の版（アレンジ）を選んでいた。
# 確かめた番号（CD-BOX超全集の版、3分58秒）で流す。リンダリンダと同じやり方。
R.append(('''const SP_FIX={"リンダリンダ|THE BLUE HEARTS":"0ycDeVGPNVVzxOZHLvmXlc"};''',
'''const SP_FIX={"リンダリンダ|THE BLUE HEARTS":"0ycDeVGPNVVzxOZHLvmXlc","WE GOTTA POWER|影山ヒロノブ":"4ebGbfQZmPe1i0fLTBcS4I"}; /* v1.69 WE GOTTA POWER は原曲（ドラゴンボールZ CD-BOX超全集の版）。曲さがしがアレンジの版を選んだため */'''))

# ---- 2. 曲の見張り（spWatch）：Spotify の状態の読み違いで、曲を飛ばさない ----
# Spotify に状態を聞くと、曲を替えた直後は、少し前の状態（前の曲や無音の曲）が返ることがある。
# いままでは1回でも「別の曲」と返ると、ステアリングのスキップと見なして次へ進み、曲が数秒で無音の曲に替わっていた。
# 2回続けて（約4秒）別の曲のときだけ次へ進む。ステアリングで曲を飛ばすのは、今までより2秒ほど遅れて効く。
R.append(('''let seen=false,miss=0,busy=false,endMiss=0;''','''let seen=false,miss=0,busy=false,endMiss=0,diff=0,rt=false;'''))
R.append(('''if(id&&id!==SP.cur){lg("Spotify側で別の曲になった（スキップ："+(it&&it.name||"")+"、"+Math.round(SP.pos/1000)+"秒のところ）→次へ");start(idx+1);return}''',
'''if(id&&id!==SP.cur){if(++diff<2){lg("Spotify側で別の曲？（"+(it&&it.name||"")+"）→もう一度確かめる");return} /* v1.69 2回続けて別の曲のときだけ */lg("Spotify側で別の曲になった（スキップ："+(it&&it.name||"")+"、"+Math.round(SP.pos/1000)+"秒のところ）→次へ");start(idx+1);return}diff=0;'''))
# ---- 3. 曲が始まらないとき：12秒で飛ばす前に、6秒で一度だけ頼み直す ----
R.append(('''if(!seen){if(Date.now()-SP.t0>12000){lg("Spotifyが12秒たっても始まらない（いまの曲 "+(it&&it.name||"なし")+"）→次へ");start(idx+1)}return}''',
'''if(!seen){if(!rt&&Date.now()-SP.t0>6000){rt=true;lg("Spotifyで曲が始まらない（いまの曲 "+(it&&it.name||"なし")+"）→もう一度頼む");const c=SP.cur;spSeq(()=>my!==token||SP.mode!=="sp"||SP.cur!==c?null:spApi("PUT","/me/player/play?device_id="+spDev,{uris:["spotify:track:"+c],position_ms:Math.round(g0)}).catch(e=>lg("頼み直し失敗 "+(e.status||"")+" "+e.message)));return} /* v1.69 */
   if(Date.now()-SP.t0>15000){lg("Spotifyが15秒たっても始まらない（いまの曲 "+(it&&it.name||"なし")+"）→次へ");start(idx+1)}return}'''))
# 曲が流れ始めたことをログに残す（車で確かめるときの手がかり）
R.append(('''if(id===SP.cur&&p.is_playing){if(!seen&&gE){''','''if(id===SP.cur&&p.is_playing){if(!seen)lg("Spotify：曲が流れ始めた（"+Math.round((Date.now()-SP.t0)/1000)+"秒後、"+Math.round(pos/1000)+"秒のところ）");if(!seen&&gE){'''))

# ---- 4. トーク中の見張り（spTalkWatch）も、2回続けて別の曲のときだけ次へ ----
R.append(('''let seen=false,miss=0,busy=false,retried=false;''','''let seen=false,miss=0,busy=false,retried=false,chg=0;'''))
R.append(('''if(id&&id!==spSil){if(Date.now()-lastSkipAt<2500)return;''','''if(id&&id!==spSil){if(++chg<2){lg("トーク中にSpotify側で別の曲？（"+(it&&it.name||"")+"）→もう一度確かめる");return} /* v1.69 */if(Date.now()-lastSkipAt<2500)return;'''))
R.append(('''if(!on){if(++miss>=2){miss=0;lg("トーク中にSpotify側で一時停止→番組も一時停止");SP.extPaused=true;pause()}}else miss=0},2000)}''',
'''chg=0;if(!on){if(++miss>=2){miss=0;lg("トーク中にSpotify側で一時停止→番組も一時停止");SP.extPaused=true;pause()}}else miss=0},2000)}'''))

# ---- 5. 前に「見つからない」と覚えた曲は、もう一度さがす（見つからない曲はモック音源のチャイムのような音になるため） ----
R.append(('''if(k in spIds)return spIds[k];''','''if(spIds[k])return spIds[k]; /* v1.69 見つからなかった曲は覚えずに、毎回さがし直す */'''))

# ---- 6. 動作ログを長く残す（80行→400行。車で聴いたあと、止めて「動作ログ」を開けば、お便りコーナーのところまでさかのぼれるように） ----
R.append(('''if(LOGS.length>80)LOGS.pop();''','''if(LOGS.length>400)LOGS.pop(); /* v1.69 80→400行 */'''))

def stop(m):
    sys.exit("止まりました："+m)

def main():
    if not (os.path.isfile('index.html') and os.path.isfile('version.json') and os.path.isdir('jingles/theme')):
        stop('リポジトリのいちばん上のフォルダ（index.html がある所）で実行してください。')
    h=open('index.html',encoding='utf-8').read()
    m=re.search(r'<span id="appv">(1\.68)</span>',h)
    if not m: stop('index.html の版の表記が 1.68 ではありません（main の v1.68 から作ったブランチで実行してください）。')
    old=m.group(1)
    for a,b in R:
        n=h.count(a)
        if n!=1: stop('index.html の「変える前」の文字列が %d か所ありました（1か所のはず）：%s' % (n,a[:60]))
    for a,b in R: h=h.replace(a,b)
    for a,b in [('<span id="appv">%s</span>'%old,'<span id="appv">1.69</span>'),('APP_V="%s"'%old,'APP_V="1.69"')]:
        if h.count(a)!=1: stop('版の表記 %s が1か所ではありません。' % a)
        h=h.replace(a,b)
    open('index.html','w',encoding='utf-8',newline='').write(h)
    open('version.json','w',encoding='utf-8',newline='').write('{"v":"1.69"}')
    print('置きかえ %d か所と版（%s→1.69）を当てました' % (len(R),old))
    try:
        js="const h=require('fs').readFileSync('index.html','utf8');const m=[...h.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)];let bad=0;m.forEach((x,i)=>{try{new Function(x[1])}catch(e){bad++;console.log('script '+i+': '+e.message)}});console.log('index.html の script '+m.length+' 個、文法エラー '+bad+' 個');process.exit(bad||!m.length?1:0)"
        r=subprocess.run(['node','-e',js],capture_output=True,text=True)
        print(r.stdout.strip())
        if r.returncode!=0: stop('index.html の文法の確かめで、エラーが出ました。')
    except FileNotFoundError:
        print('node が見つからないので、index.html の文法の確かめは飛ばしました（報告に書いてください）')
    print('OK：v1.69 の書きかえが、すべて決まったとおりにできました。')

main()
