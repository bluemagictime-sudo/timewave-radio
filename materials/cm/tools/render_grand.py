# 2000年代（⑤）用のサウンドロゴ「ソ・ラ」を、グランドピアノ風の音で書き出す。2026-12-18 Claude
# 曲（2000-2020）はニ長調なので、ラは D の和音の上に置くと曲に溶ける。使い方: python3 render_grand.py 出力.wav --kind 51..56
import numpy as np,argparse,subprocess
from scipy.signal import fftconvolve,lfilter,butter,sosfilt
SR=44100
a=argparse.ArgumentParser();a.add_argument('out');a.add_argument('--kind',type=int,default=51);a.add_argument('--up',type=int,default=0);o=a.parse_args()
k=o.kind
LEN={51:3.8,52:4.2,53:4.4,54:4.6,55:5.0,56:4.2}[k];N=int(LEN*SR);L=np.zeros(N);R=np.zeros(N)
def hz(m):return 440*2**((m-69)/12)
def place(sig,t,pan):
    i=int(t*SR);n=min(len(sig),N-i)
    if n>0:L[i:i+n]+=sig[:n]*np.cos((pan+1)*np.pi/4);R[i:i+n]+=sig[:n]*np.sin((pan+1)*np.pi/4)
rng=np.random.default_rng(11)
# 響板（短い木の響き）
bn=int(0.05*SR);body=rng.standard_normal(bn)*np.exp(-np.arange(bn)/(0.008*SR))
for fc,q in [(180,4),(420,5),(900,4),(2100,3)]:
    w=2*np.pi*fc/SR;al=np.sin(w)/(2*q);c=np.cos(w);bb=np.array([al,0,-al]);aa=np.array([1+al,-2*c,1-al]);body+=lfilter(bb,aa,rng.standard_normal(bn))*np.exp(-np.arange(bn)/(0.02*SR))*0.5
body/=np.abs(body).max();body[0]+=6
def piano(m,t0,vel,dur,felt=0.0):
    if o.up and m in (G5,A5):vel*=1.35   # 高い音域は細くなるので、旋律を少し前に出す
    f0=hz(m);n=int(dur*SR);tt=np.arange(n)/SR;y=np.zeros(n)
    B=7e-5*(f0/130)**1.3;cut=(1800+4200*vel)*(1-0.6*felt)
    nstr=3 if m>=52 else 2
    det=[0,0.9,-1.1][:nstr]
    tau_p=0.55*(330/f0)**0.5+0.15;tau_a=tau_p*6
    for h in range(1,60):
        fk=f0*h*np.sqrt(1+B*h*h)
        if fk>min(cut*3,16000):break
        amp=abs(np.sin(np.pi*h*0.12))/h**0.8*np.exp(-fk/cut)
        dk=1+(fk/1600)**1.6
        env=0.7*np.exp(-tt*dk/tau_p)+0.3*np.exp(-tt*dk/tau_a)
        # 弦ごとのわずかなずれ（うなり）
        s=np.zeros(n)
        for c in det:s+=np.sin(2*np.pi*fk*2**(c/1200)*tt+rng.uniform(0,6.28))
        y+=s/nstr*amp*env
    atk=0.002+0.006*felt;y*=np.minimum(1,tt/atk)
    y*=np.clip((dur-tt)/0.35,0,1)**2          # 指を離すときのダンパー
    hn=int(0.025*SR);th=rng.standard_normal(hn)*np.exp(-np.arange(hn)/(0.004*SR))*0.06*vel
    sos=butter(2,min(f0*3,3000)/(SR/2),output='sos');y[:hn]+=sosfilt(sos,th)
    y=fftconvolve(y,body)[:n]
    if felt>0:y=sosfilt(butter(2,(3500-1800*felt)/(SR/2),output='sos'),y)
    pan=np.clip((m-64)/30,-0.6,0.6)
    place(y*vel/np.sqrt(f0/260),t0,pan)
def chord(ms,t0,vel,dur,roll=0.0,felt=0.0):
    for i,m in enumerate(ms):piano(m,t0+i*roll,vel*(1.0 if i==len(ms)-1 else 0.62),dur-i*roll,felt)
G5,A5=79+o.up,81+o.up
rv=3.0;wet_mix=0.45
if k==51:   # 単音のソ・ラ（オクターブ下をそっと重ねる）
    piano(G5,0.05,.6,1.5);piano(67+o.up,0.05,.3,1.5)
    piano(A5,0.48,.62,3.2);piano(69+o.up,0.48,.3,3.2)
elif k==52: # ソは G の和音、ラは D の和音の上（曲に溶ける）
    chord([43,55,62,71,G5],0.05,.55,1.6)
    chord([38,50,57,66,74,A5],0.52,.6,3.6)
elif k==53: # 52をアルペジオでほどく（ピアニストが和音を転がす感じ）
    chord([43,55,62,71,G5],0.05,.5,1.7,roll=0.035)
    chord([38,50,57,66,74,A5],0.56,.58,3.7,roll=0.06)
elif k==54: # フェルトピアノ（こもった、やわらかい音）＋深い響き
    rv=4.2;wet_mix=0.6
    chord([43,55,62,71,G5],0.05,.55,1.8,roll=0.02,felt=0.8)
    chord([38,50,57,66,76,A5],0.58,.6,3.9,roll=0.04,felt=0.8)
elif k==55: # ゆったり、低いレを最後に足して長く残す
    rv=4.8;wet_mix=0.6
    chord([55,62,71,G5],0.05,.5,2.0,roll=0.03)
    chord([50,57,66,74,A5],0.72,.56,4.2,roll=0.05)
    piano(26,0.72,.5,4.2)
elif k==56: # 42番の方向（ラを A の和音）をグランドピアノで
    chord([43,55,62,71,G5],0.05,.55,1.6)
    chord([45,57,64,71,73,A5],0.52,.6,3.6,roll=0.03)
x=np.stack([L,R],1)
# ホールの響き：高い音ほど早く消える
irn=int(rv*SR);t=np.arange(irn)/SR;ir=np.zeros((irn,2))
for lo,hi,t60 in [(40,400,rv),(400,1500,rv*0.85),(1500,5000,rv*0.6),(5000,12000,rv*0.35)]:
    sos=butter(2,[lo/(SR/2),hi/(SR/2)],btype='band',output='sos')
    for c in range(2):ir[:,c]+=sosfilt(sos,rng.standard_normal(irn))*np.exp(-6.9*t/t60)
pre=int(0.02*SR);ir=np.vstack([np.zeros((pre,2)),ir])[:irn]
wet=np.stack([fftconvolve(x[:,c],ir[:,c])[:N] for c in range(2)],1)
wet*=np.sqrt(np.mean(x**2)/max(np.mean(wet**2),1e-12))
y=x*(1-wet_mix*0.5)+wet*wet_mix
fo=int(0.5*SR);y[-fo:]*=np.linspace(1,0,fo)[:,None]**2
y/=np.abs(y).max()*1.12
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-',o.out],input=y.astype(np.float32).tobytes(),check=True)
