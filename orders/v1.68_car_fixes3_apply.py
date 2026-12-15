# TIME WAVE RADIO v1.68：一時停止で Spotify を止める・リンダリンダがカラオケ版になる、を直すスクリプト。
# 使い方は orders/v1.68_car_fixes3.md。リポジトリのいちばん上のフォルダで  python -X utf8 このファイル  と実行する。
# main の v1.67 の上で当てる。1か所でも「変える前」の文字列の数が合わなければ、どのファイルも書きかえずに止まる。
import os,sys,re,subprocess

R=[]  # (変える前, 変えた後)

# ---- 1. 番組の一時停止で、Spotify もすぐ止める ----
# 前は、一時停止のあいだも Spotify を眠らせないように無音の曲を流し続け、45秒たってから止めていた。
# 画面を消したり車を降りたりすると45秒のタイマーが動かず、無音の曲が流れ続けていた。
# v1.67 から、長く止めたあとの再開では Spotify を確かめて起こせる（spGo）ので、一時停止ですぐ止める。
# ただし、車のボタンや Spotify アプリの側で一時停止したとき（SP.extPaused）は今までどおり：Spotify 側の再生ボタンで番組も再開できるように。
R.append(('''function spIdle(why){if(!spTok||spEnd)return;spIdleAt=Date.now();if(!spKeepOn)spKeep(why);clearTimeout(spIdleT);''',
'''function spIdle(why){if(!spTok||spEnd)return;spIdleAt=Date.now();clearTimeout(spIdleT);
 if(!SP.extPaused){lg("一時停止→Spotifyもすぐ止める");spKeepOff(true);return} /* v1.68 番組の一時停止ではすぐ止める（再開は再生ボタンで。長く止めたあとは spGo が起こす） */
 if(!spKeepOn)spKeep(why);'''))

# ---- 2. リンダリンダがカラオケ版になった：確かめた Spotify の番号で流す・カラオケやカバーの歌手名の曲を選ばない ----
R.append(('''async function spFind(song){const k=song[0]+"|"+song[1];if(k in spIds)return spIds[k];''',
'''const SP_FIX={"リンダリンダ|THE BLUE HEARTS":"0ycDeVGPNVVzxOZHLvmXlc"}; /* v1.68 確かめた番号（THE BLUE HEARTS 本人）。曲さがしがカラオケ版を選んだため */
async function spFind(song){const k=song[0]+"|"+song[1];if(SP_FIX[k])return SP_FIX[k];if(k in spIds)return spIds[k];'''))
R.append(('''remix|リミックス|acoustic|tribute/i;''',
'''remix|リミックス|acoustic|tribute|原曲歌手|オリジナル歌手|originally performed|in the style of|made famous/i,SP_BADA=/orgel|オルゴール|music ?box|karaoke|カラオケ|tribute|cover|カバー/i; /* v1.68 カバーやオルゴール版を選ばないよう、曲名の言葉を足し、歌手名も見る */'''))
R.append(('''if(SP_BAD.test(it.name)&&!SP_BAD.test(song[0]))s-=3;''',
'''if((SP_BAD.test(it.name)&&!SP_BAD.test(song[0]))||(it.artists||[]).some(x=>SP_BADA.test(x.name)))s-=3;'''))
# 覚えている曲（カラオケ版を覚えている）を、もう一度だけ忘れて選び直す
R.append(('''lsG("twrspidsv")!=="67"){lsS("twrspids",null);lsS("twrspidsv","67")}''','''lsG("twrspidsv")!=="68"){lsS("twrspids",null);lsS("twrspidsv","68")}'''))

def stop(m):
    sys.exit("止まりました："+m)

def main():
    if not (os.path.isfile('index.html') and os.path.isfile('version.json') and os.path.isdir('jingles/theme')):
        stop('リポジトリのいちばん上のフォルダ（index.html がある所）で実行してください。')
    h=open('index.html',encoding='utf-8').read()
    m=re.search(r'<span id="appv">(1\.67)</span>',h)
    if not m: stop('index.html の版の表記が 1.67 ではありません（main の v1.67 から作ったブランチで実行してください）。')
    old=m.group(1)
    for a,b in R:
        n=h.count(a)
        if n!=1: stop('index.html の「変える前」の文字列が %d か所ありました（1か所のはず）：%s' % (n,a[:60]))
    for a,b in R: h=h.replace(a,b)
    for a,b in [('<span id="appv">%s</span>'%old,'<span id="appv">1.68</span>'),('APP_V="%s"'%old,'APP_V="1.68"')]:
        if h.count(a)!=1: stop('版の表記 %s が1か所ではありません。' % a)
        h=h.replace(a,b)
    open('index.html','w',encoding='utf-8',newline='').write(h)
    open('version.json','w',encoding='utf-8',newline='').write('{"v":"1.68"}')
    print('置きかえ %d か所と版（%s→1.68）を当てました' % (len(R),old))
    try:
        js="const h=require('fs').readFileSync('index.html','utf8');const m=[...h.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)];let bad=0;m.forEach((x,i)=>{try{new Function(x[1])}catch(e){bad++;console.log('script '+i+': '+e.message)}});console.log('index.html の script '+m.length+' 個、文法エラー '+bad+' 個');process.exit(bad||!m.length?1:0)"
        r=subprocess.run(['node','-e',js],capture_output=True,text=True)
        print(r.stdout.strip())
        if r.returncode!=0: stop('index.html の文法の確かめで、エラーが出ました。')
    except FileNotFoundError:
        print('node が見つからないので、index.html の文法の確かめは飛ばしました（報告に書いてください）')
    print('OK：v1.68 の書きかえが、すべて決まったとおりにできました。')

main()
