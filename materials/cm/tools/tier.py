# CM を、ジングルと同じ3段の大きさの mp3 にする（m=-16, s=-22.4, l=-13.3 LUFS）。2026-12-18 Claude
import subprocess,json,sys
src,base=sys.argv[1],sys.argv[2]
for suf,I in (("",-16.0),("_s",-22.4),("_l",-13.3)):
    m=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',src,'-af',f'loudnorm=I={I}:TP=-1.0:LRA=11:print_format=json','-f','null','-'],capture_output=True,text=True).stderr
    j=json.loads(m[m.rindex('{'):m.rindex('}')+1])
    af=f"loudnorm=I={I}:TP=-1.0:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',src,'-af',af,'-ar','44100','-ac','2','-c:a','libmp3lame','-b:a','160k','-map_metadata','-1',base+suf+'.mp3'],check=True)
