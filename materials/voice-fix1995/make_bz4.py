# B'z の残り4文：うまくいった bz2/y5_569_i の「ビィズ」を切り取り、bz3 の文につなぐ（2026-12-19、Claude）
import subprocess,tempfile,os
T=tempfile.mkdtemp()
def cut(src,a,b,name,fade=0):
    af=['-af',f'afade=t=out:st={b-a-fade}:d={fade}'] if fade else []
    subprocess.run(['ffmpeg','-v','error','-y','-i',src,'-ss',str(a)]+(['-t',str(b-a)] if b else [])+af+['-ar','44100','-ac','1',f'{T}/{name}.wav'],check=True);return f'{T}/{name}.wav'
def sil(d,name):
    subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','anullsrc=r=44100:cl=mono','-t',str(d),f'{T}/{name}.wav'],check=True);return f'{T}/{name}.wav'
def join(parts,out):
    n=len(parts);args=sum([['-i',p] for p in parts],[])
    subprocess.run(['ffmpeg','-v','error','-y']+args+['-filter_complex',''.join(f'[{i}]' for i in range(n))+f'concat=n={n}:v=0:a=1','-c:a','libmp3lame','-b:a','128k',out],check=True)
I='bz2/y5_569_i.mp3'
join([cut(I,0,0.35,'a1'),cut('bz3/y5_031.mp3',0.35,None,'a2')],'bz4/y5_031.mp3')
join([cut(I,0,0.66,'b1'),sil(0.33,'b2'),cut('bz3/y5_770.mp3',0.99,None,'b3')],'bz4/y5_770.mp3')
join([sil(0.05,'c0'),cut('bz3/y5_770.mp3',0.97,None,'c1')],'bz4/y5_254.mp3')
join([cut('bz3/y5_799.mp3',0,0.95,'d1'),cut(I,0.04,0.34,'d2'),cut('bz3/y5_799.mp3',1.29,None,'d3')],'bz4/y5_799.mp3')  # 2回目：ズの終わりはこの文のもの（1回目はズが切れた）
