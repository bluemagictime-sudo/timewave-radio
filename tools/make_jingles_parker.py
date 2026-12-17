# 2026-12-17 タイトルコール（Parker、eleven_v4・en）をジングル6本に重ねた試聴を作る
# 加工：make_tc_v152.py と同じFM風 → 響きはコーナー別（あの頃はディレクターの感想「エコーききすぎ」で浅く）
# 曲の切り方・声の位置・大きさは make_tc_v152.py / make_cinema_jingle.py と同じ
import numpy as np,subprocess,os
SR=44100;R='/mnt/project-files/titlecall-v2/';O=R+'jingle';os.makedirs(O,exist_ok=True)
BC='/mnt/project-files/bgm_corner/';TH='/mnt/project-files/uploads/hearth/279ebb73-7496-4453-9a9e-e4e2fa2a6553'  # メインテーマ（mid_id と照合で一致を確認）
FM="highpass=f=300:poles=2,lowpass=f=4500:poles=2,equalizer=f=1800:t=q:w=1.2:g=3,acompressor=threshold=-22dB:ratio=3:attack=4:release=60:makeup=2,"
TRIM="silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,afade=t=in:d=0.02,aresample=44100,"
ECHO={'station':("2.8","aecho=0.85:0.8:190|380|570|760:0.5|0.34|0.22|0.13,aecho=0.9:0.6:23|31:0.3|0.25"),
 'letter':("1.2","aecho=0.9:0.85:90|180:0.25|0.12,aecho=0.9:0.6:17|23:0.2|0.15"),
 'anokoro':("2.2","aecho=0.85:0.8:200|400|600:0.36|0.22|0.12,aecho=0.9:0.6:29|41:0.25|0.18"),
 'game':("0.8","aecho=0.9:0.85:70|140:0.3|0.12"),
 'cinema':("3.0","aecho=0.8:0.9:37|53|79|113|167|233|311|409|523:0.45|0.42|0.38|0.34|0.3|0.25|0.2|0.15|0.1,lowpass=f=3800")}
def ld(p,ch=2):
    b=subprocess.run(["ffmpeg","-loglevel","error","-i",p,"-f","f32le","-ac",str(ch),"-ar",str(SR),"-"],capture_output=True,check=True).stdout
    return np.frombuffer(b,np.float32).reshape(-1,ch).astype(float)
def rms_db(x): return 20*np.log10(np.sqrt(np.mean(x**2))+1e-12)
SRCX={'letter':'_slow3','anokoro':'_tag'}  # 12-17 21:06 お便り・あの頃は「もう少しゆっくり」→ [softly, slowly] などの指示つきで作り直した版
def call(k):
    pad,e=ECHO[k];tc='/tmp/_tc.wav'
    subprocess.run(["ffmpeg","-y","-loglevel","error","-i",R+f'raw/parker_{k}'+SRCX.get(k,'')+'.mp3',"-af",TRIM+FM+f"aformat=channel_layouts=stereo,apad=pad_dur={pad},"+e,tc],check=True)
    v=ld(tc);return v*10**((-15-rms_db(v[:int(1.2*SR)]))/20)
def put(m,v,at,name,endfade=0.6):
    m=m.copy();s=int(at*SR);L=min(len(v),len(m)-s);v=v[:L]
    env=np.abs(v).max(1);w=int(0.4*SR);env=np.convolve(env,np.ones(w)/w,'same');duck=1-0.5*np.clip(env/(env.max()+1e-9)*1.5,0,1)
    m[s:s+L]*=duck[:,None];m[s:s+L]+=v
    if endfade:f=int(endfade*SR);m[-f:]*=np.linspace(1,0,f)[:,None]
    pk=np.abs(m).max();m=m*0.95/pk if pk>0.95 else m
    subprocess.run(["ffmpeg","-y","-loglevel","error","-f","f64le","-ar",str(SR),"-ac","2","-i","-","-b:a","160k",f"{O}/{name}.mp3"],input=m.tobytes(),check=True)
J={"letter":("letter_jingle",0.35,122.4),"game":("game_jingle",0.21,122.0),"cinema":("cinema_jingle",0.09,119.3)}
for k,(n,st,bpm) in J.items():
    bar=4*60/bpm;x=ld(BC+n+'.mp3');m=x[int(st*SR):int((st+4*bar+0.4)*SR)].copy()
    m*=10**((-24-rms_db(m))/20);a=int(0.01*SR);m[:a]*=np.linspace(0,1,a)[:,None];b=int(1.2*SR);m[-b:]*=np.linspace(1,0,b)[:,None]
    put(m,call(k),bar,n)
# あの頃：make_anokoro_v162.py と同じ切り方（2.84〜9.85秒、声は 0.04秒＋1小節）
ST,ON,BPM=2.84,2.88,122.7;bar=4*60/BPM;x=ld(BC+'anokoro_jingle.mp3');m=x[int(ST*SR):int(9.85*SR)].copy()
m*=10**((-24-rms_db(m))/20);a=int(0.01*SR);m[:a]*=np.linspace(0,1,a)[:,None];b=int(0.5*SR);m[-b:]*=np.linspace(1,0,b)[:,None]
put(m,call('anokoro'),(ON-ST)+bar,'anokoro_jingle',endfade=0.5)
TB=0.4918;T0=1.054;bar=lambda k:T0+4*TB*k;th=ld(TH);seg=lambda a,b:th[int(a*SR):int(b*SR)].copy()
st=seg(0.80,bar(4));st*=10**((-24-rms_db(st))/20);n=int(0.8*SR);st[-n:]*=np.linspace(1,10**(-12/20),n)[:,None];st[:int(0.01*SR)]*=np.linspace(0,1,int(0.01*SR))[:,None]
mid=seg(bar(31),bar(36));a=int(0.01*SR);mid[:a]*=np.linspace(0,1,a)[:,None];b=int(1.5*SR);mid[-b:]*=np.linspace(1,0,b)[:,None];mid*=10**((-24-rms_db(mid))/20)
v=call('station');put(st,v,3.7,"station_id",endfade=0);put(mid,v,3.0,"mid_id",endfade=0.5)  # 12-17 21:06 途中のIDは声を1秒遅く
print(sorted(os.listdir(O)))
