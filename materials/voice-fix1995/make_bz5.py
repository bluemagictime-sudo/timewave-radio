# B'z y5_799：「曲は、ビーズ、…」の「ビーズ」の音の高さを PSOLA で「ビ↘ーズ」に描き直す（2026-12-19、Claude、parselmouth）
import parselmouth as pm
from parselmouth.praat import call
SRC='bz3/y5_799.mp3'
V={'p':[(0.97,290),(1.04,290),(1.10,235),(1.18,215)],
   'q':[(0.97,315),(1.03,315),(1.08,240),(1.18,205)],
   'r':[(0.97,275),(1.05,275),(1.11,235),(1.18,212)]}
import subprocess,tempfile;T=tempfile.mkdtemp()
subprocess.run(['ffmpeg','-v','error','-y','-i',SRC,'-ar','44100','-ac','1',T+'/s.wav'],check=True)
for k,pts in V.items():
    snd=pm.Sound(T+'/s.wav')
    man=call(snd,'To Manipulation',0.01,75,500)
    pt=call(man,'Extract pitch tier')
    call(pt,'Remove points between',0.955,1.20)
    for t,f in pts: call(pt,'Add point',t,f)
    call([pt,man],'Replace pitch tier')
    out=call(man,'Get resynthesis (overlap-add)')
    out.save(f'{T}/{k}.wav','WAV')
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'{T}/{k}.wav','-c:a','libmp3lame','-b:a','128k',f'bz5/y5_799_{k}.mp3'],check=True)
