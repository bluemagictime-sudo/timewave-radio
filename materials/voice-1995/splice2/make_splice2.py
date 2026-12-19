# 2026-12-19 マサヤさんの聴き確認で「作り直す」になった英語の曲名10文を、よく聞こえた文（y5_410 ハロー・y5_781 ハロー・アゲイン・v2/y5_559 サンキュ.）の曲名を切り取ってつないだ。materials/voice-1995 で  python3 splice2/make_splice2.py
import subprocess,os,tempfile
T=tempfile.mkdtemp()
def seg(f,a,b,o):
    subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-ss',str(a),'-to',str(b),'-ar','44100','-ac','1',o],check=True)
def sil(d,o): subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','anullsrc=r=44100:cl=mono','-t',str(d),o],check=True)
H=('v1/y5_410.mp3',2.30,3.04); Hs=('v1/y5_410.mp3',2.30,2.86)
HA=('v1/y5_781.mp3',2.10,4.96); HAs=('v1/y5_781.mp3',2.10,4.80)
S=('v2/y5_559.mp3',1.90,2.80); Ss=('v2/y5_559.mp3',1.90,2.58)
P={
 'y5_093':[('v1/y5_093.mp3',0,1.40),H],
 'y5_241':[H],
 'y5_778':[('v1/y5_778.mp3',0,1.40),H],
 'y5_749':[('v1/y5_749.mp3',0,1.40),Hs,0.10,('v1/y5_749.mp3',2.15,2.80)],
 'y5_069':[HA],
 'y5_173':[('v1/y5_173.mp3',0,1.45),HA],
 'y5_713':[('v1/y5_713.mp3',0,1.36),HA],
 'y5_785':[('v1/y5_785.mp3',0,1.36),HAs,0.10,('v1/y5_785.mp3',4.57,5.20)],
 'y5_744':[('v1/y5_744.mp3',0,1.62),S],
 'y5_720':[('v1/y5_720.mp3',0,1.52),Ss,0.10,('v1/y5_720.mp3',2.50,3.20)],
}
for k,parts in P.items():
    fs=[]
    for n,p in enumerate(parts):
        o=f'{T}/{k}_{n}.wav'
        sil(p,o) if isinstance(p,float) else seg(*p,o)
        fs.append(o)
    lst=f'{T}/{k}.txt';open(lst,'w').write(''.join(f"file '{f}'\n" for f in fs))
    subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',lst,'-c:a','libmp3lame','-b:a','128k',f'splice2/{k}.mp3'],check=True)
print('ok',len(P))
