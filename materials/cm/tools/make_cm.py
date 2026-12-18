# 番組内CM（約15秒）を1つの音にまとめる。2026-12-18 Claude
# 使い方: python3 make_cm.py 曲 せりふ 出力.m4a [--logo ロゴ音] [--start 秒] [--intro 1.0] [--tail 2.0] [--duck 8] [--bpm 拍数] [--post 1.5]
#  --post：ロゴがないとき、声のあと曲を元の大きさで流す秒数（そのあと tail 秒でフェードアウト）。
#  曲：Gemini で作った一定のリズムの曲（長さは問わない）。--start から使う。
#  せりふ：ナレーターの声（せりふ→キャッチコピーまで1本）。曲だけ intro 秒のあとに乗せる。声の間は曲を duck dB 下げる。
#  ロゴ：サウンドロゴ（なければ曲のまま）。声のあと0.3秒で入れ、ロゴの後 tail 秒でフェードアウト。
#  --bpm を渡すと、声の入りとロゴの入りを拍の頭にそろえる。
#  仕上げ：-16 LUFS / TP -1.5、AAC 96k（声の目録と同じ大きさ）。
import numpy as np,subprocess,sys,argparse,json
SR=44100
def ld(p):
    b=subprocess.run(["ffmpeg","-loglevel","error","-i",p,"-f","f32le","-ac","2","-ar",str(SR),"-"],capture_output=True,check=True).stdout
    return np.frombuffer(b,np.float32).reshape(-1,2).astype(float)
def trim(v,th=-45):
    e=20*np.log10(np.abs(v).max(1)+1e-9);i=np.where(e>th)[0];return v[i[0]:i[-1]+1] if len(i) else v
def ramp(n,up=True):
    c=np.sin(np.linspace(0,np.pi/2,n))**2;return c if up else c[::-1]
a=argparse.ArgumentParser();a.add_argument('music');a.add_argument('voice');a.add_argument('out')
a.add_argument('--logo');a.add_argument('--start',type=float,default=0);a.add_argument('--intro',type=float,default=1.0)
a.add_argument('--tail',type=float,default=2.0);a.add_argument('--duck',type=float,default=8);a.add_argument('--bpm',type=float);a.add_argument('--post',type=float,default=1.5)
o=a.parse_args()
m=ld(o.music)[int(o.start*SR):];v=trim(ld(o.voice));lg=trim(ld(o.logo)) if o.logo else None
beat=60/o.bpm if o.bpm else None
q=lambda t:(np.ceil(t/beat-1e-6)*beat if beat else t)
t_v=q(o.intro);t_ve=t_v+len(v)/SR;t_lg=q(t_ve+0.3)
end=t_lg+(len(lg)/SR if lg is not None else o.post)+o.tail
N=int(end*SR)
if len(m)<N: m=np.concatenate([m]*int(np.ceil(N/len(m))))  # 曲が短ければくり返す
m=m[:N].copy()
# 曲の大きさを決め、声の間だけ下げる（下げ・戻しは0.25秒）
g=np.ones(N);d=10**(-o.duck/20);r=int(.25*SR);s0,s1=int(t_v*SR),int(t_ve*SR)
g[s0-r:s0]=1-(1-d)*ramp(r);g[s0:s1]=d;g[s1:s1+r]=d+(1-d)*ramp(r)
if lg is not None:  # ロゴが別の音なら、ロゴの間は曲を引っこめる
    s2=int(t_lg*SR);g[s2-r:s2]*=ramp(r,False);g[s2:]=0
m*=g[:,None]
m[:int(.01*SR)]*=ramp(int(.01*SR))[:,None]
x=m;x[s0:s0+len(v)]+=v
if lg is not None:
    s2=int(t_lg*SR);L=min(len(lg),N-s2);x[s2:s2+L]+=lg[:L]
f=int(o.tail*SR);x[-f:]*=ramp(f,False)[:,None]  # 最後はなめらかに0へ
tmp='/tmp/_cm.wav'
subprocess.run(["ffmpeg","-y","-loglevel","error","-f","f64le","-ar",str(SR),"-ac","2","-i","-",tmp],input=x.tobytes(),check=True)
subprocess.run(["ffmpeg","-y","-loglevel","error","-i",tmp,"-af","loudnorm=I=-16:TP=-1.5:LRA=11","-ar","44100","-c:a","aac","-b:a","96k",o.out],check=True)
print(json.dumps({"out":o.out,"len":round(end,2),"voice_in":round(t_v,2),"voice_end":round(t_ve,2),"logo_in":round(t_lg,2)},ensure_ascii=False))
