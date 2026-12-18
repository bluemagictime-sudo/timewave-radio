# ジングルの終わりと iPhone のBGMの頭をなめらかにする（v1.81、2026-12-18 Claude）
# ① jingles/theme のコーナー用ジングル：最後の2.5秒を cos² で0まで下げる（長さは同じ）
# ② jingles/*_bed_long*.mp3（iPhone のBGM）：頭の1秒を sin² で0から上げる
# 使い方：リポジトリのいちばん上で python3 materials/cm/tools/jingle_fix.py 出力先（ffmpeg が要る）
import numpy as np,subprocess,sys,os,json
SR=44100;out=sys.argv[1];os.makedirs(out+'/jingles/theme',exist_ok=True)
def info(p):
    j=json.loads(subprocess.run(['ffprobe','-v','error','-show_entries','stream=bit_rate,channels','-of','json',p],capture_output=True,text=True).stdout)['streams'][0]
    return int(j['bit_rate']),int(j['channels'])
def ld(p,ch):
    b=subprocess.run(['ffmpeg','-loglevel','error','-i',p,'-f','f32le','-ac',str(ch),'-ar',str(SR),'-'],capture_output=True,check=True).stdout
    return np.frombuffer(b,np.float32).reshape(-1,ch).astype(float)
def sv(x,p,br,ch):
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f64le','-ar',str(SR),'-ac',str(ch),'-i','-','-c:a','libmp3lame','-b:a',str(br//1000)+'k',p],input=x.tobytes(),check=True)
J=['letter_jingle','anokoro_jingle','game_jingle','cinema_jingle','corner','mid_id']
for k in J:
    for s in ('','_s','_l'):
        p='jingles/theme/'+k+s+'.mp3';br,ch=info(p);x=ld(p,ch);n=int(2.5*SR)
        x[-n:]*=(np.cos(np.linspace(0,np.pi/2,n))**2)[:,None];sv(x,out+'/'+p,br,ch)
for k in ['talk','letter','anokoro','theme','game','cinema','opening']:
    for s in ('','_s','_l'):
        p='jingles/'+k+'_bed_long'+s+'.mp3';br,ch=info(p);x=ld(p,ch);n=int(1.0*SR)
        x[:n]*=(np.sin(np.linspace(0,np.pi/2,n))**2)[:,None];sv(x,out+'/'+p,br,ch)
print('done')
