# サウンドロゴ「吹き上がる風（8番）＋90年代のシンセブラス（22番）」を音のファイルに書き出す。2026-12-18 Claude
# 試聴ページ（Web Audio）と同じ作りを numpy/scipy で写したもの。使い方: python3 render_logo.py 出力.wav [--wind 1.0] [--chime 0]
import numpy as np,argparse,subprocess
from scipy.signal import lfilter,fftconvolve
SR=44100
a=argparse.ArgumentParser();a.add_argument('out');a.add_argument('--wind',type=float,default=1.0);a.add_argument('--chime',type=float,default=0.0);a.add_argument('--len',type=float,default=3.4)
o=a.parse_args()
N=int(o.len*SR);L=np.zeros(N);R=np.zeros(N)
G3,B3,D4,G4,A3,B4,D5,E4,Cs5,E5,A4,A5,A6=196,246.94,293.66,392,220,493.88,587.33,329.63,554.37,659.25,440,880,1760
def biq(kind,f,q):
    w=2*np.pi*f/SR;al=np.sin(w)/(2*q);c=np.cos(w)
    if kind=='lp':b=[(1-c)/2,1-c,(1-c)/2]
    else:b=[al,0,-al]
    A=[1+al,-2*c,1-al];return np.array(b)/A[0],np.array(A)/A[0]
def tvfilter(x,kind,fcurve,q,blk=256):
    y=np.zeros_like(x);zi=np.zeros(2)
    for i in range(0,len(x),blk):
        b,A=biq(kind,min(max(fcurve[i],20),SR*0.45),q);y[i:i+blk],zi=lfilter(b,A,x[i:i+blk],zi=zi)
    return y
def place(sig,t,pan=0.0):
    i=int(t*SR);n=min(len(sig),N-i)
    if n<=0:return
    l=np.cos((pan+1)*np.pi/4);r=np.sin((pan+1)*np.pi/4)
    L[i:i+n]+=sig[:n]*l*1.414/2*2**.5/1.414;R[i:i+n]+=sig[:n]*r*1.414/2*2**.5/1.414
def saw(f,n,dt=0,sq=False):
    f=f*2**(dt/1200);t=np.arange(n)/SR;y=np.zeros(n);k=1
    while k*f<16000:
        if not sq or k%2: y+=np.sin(2*np.pi*k*f*t)/k
        k+=1
    return y*(2/np.pi if not sq else 4/np.pi)
def noise_sweep(t0,dur,f0,f1,vol,pan):
    n=int(dur*SR);x=np.random.default_rng(int(pan*100)+7).uniform(-1,1,n)
    tt=np.arange(n)/SR;fc=f0*(f1/f0)**np.minimum(tt/(dur*.85),1)
    y=tvfilter(x,'bp',fc,1.2)
    g=np.interp(tt,[0,dur*.6,dur],[0,vol,0]);place(y*g,t0,pan)
def brass2(fs,t0,dur,vol,bright=6000,fall=.3):
    n=int(dur*SR);tt=np.arange(n)/SR
    fc=np.where(tt<.05,500+(bright-500)*tt/.05,bright*.45+(bright-bright*.45)*np.exp(-(tt-.05)/fall))
    g=np.where(tt<.025,vol*tt/.025,vol*.55+(vol-vol*.55)*np.exp(-(tt-.025)/fall))
    hold=max(.05,dur-.35);g=np.where(tt>hold,g*np.clip((dur-tt)/(dur-hold),0,1),g)
    for pi,pn in enumerate([-.5,0,.5]):
        x=np.zeros(n)
        for k,f in enumerate(fs):x+=saw(f,n,[-9,0,9][pi]+(3 if k%2 else -3),sq=(pi==1))
        place(tvfilter(x,'lp',fc,1.5)*g,t0,pn)
def pad(fs,t0,dur,vol,cut=1500):
    n=int(dur*SR);tt=np.arange(n)/SR;x=np.zeros(n)
    for f in fs:
        for dt in(-7,7):x+=saw(f,n,dt)
    g=np.interp(tt,[0,.25,dur-.6,dur],[0,vol,vol,0]);place(tvfilter(x,'lp',np.full(n,cut),.5)*g,t0,0)
def bell(f,t0,vol,dec=.9):
    n=int(dec*6*SR);tt=np.arange(n)/SR;y=np.zeros(n)
    for i,(r,am) in enumerate(zip([1,4,10.2],[1,.35,.15])):y+=np.sin(2*np.pi*f*r*tt)*am*np.exp(-tt/(dec/(i*1.6+1)))*np.minimum(1,tt/.004)
    place(y*vol,t0,0)
w=o.wind;tb=w*.85
noise_sweep(0,w,300,4000,.35,0)
brass2([G4,B4,D5],tb,.25,.07);brass2([A4,Cs5,E5,A5],tb+.27,1.5,.075);pad([A3,E4],tb+.27,1.6,.04)
if o.chime>0:bell(A6,tb+.27,.3*o.chime)
x=np.stack([L,R],1)
ir_n=int(3.2*SR);rng=np.random.default_rng(3);ir=np.stack([rng.uniform(-1,1,ir_n)*(1-np.arange(ir_n)/ir_n)**3.2 for _ in range(2)],1)
wet=np.stack([fftconvolve(x[:,c],ir[:,c])[:N] for c in range(2)],1)
wet*=np.abs(x).max()/max(np.abs(wet).max(),1e-9)*.5
y=x+wet*.35/0.5*.5
f=int(.4*SR);y[-f:]*=np.linspace(1,0,f)[:,None]
y/=np.abs(y).max()*1.12
subprocess.run(["ffmpeg","-y","-loglevel","error","-f","f64le","-ar",str(SR),"-ac","2","-i","-",o.out],input=y.tobytes(),check=True)
print(o.out,round(N/SR,2))
