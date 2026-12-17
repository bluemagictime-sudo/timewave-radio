/* 共通の声の目録 voice/common.json と voice/common/番号.m4a を作る（v1.79 の準備、Claude、2026-12-18）
   使い方：リポジトリのいちばん上で  node tools/make_common_voice.js   （ffmpeg が要る）
   元の声：materials/voice-generic/v1〜v3 の mp3 と map.json（Miki・ElevenLabs API・eleven_v4。元の mp3 は消さずに残す）
   - 目録の見出し（map のキー）は、アプリが声を引くときと同じ「台本の文 → index.html の yomi() → 前後の空白を取る」。
   - 音はアプリの他の声と同じ m4a（AAC）にする。index.html の m4aDur() で長さが読めるため（エンディングの逆算に使う）。
   - 大きさは1995年の声（凛音エル、およそ -14 LUFS）に近づけるため、1文ずつ -16 LUFS・ピーク -1.5 dBTP にそろえる（ffmpeg loudnorm の2回通し）。
     元の Miki はおよそ -20〜-23 LUFS で、そのままだと番組のBGMに対して小さい。声の質はいじらない。 */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const repo=process.cwd();const {makeEnv}=require(path.join(repo,'tools','app_harness.js'));
const {api}=makeEnv(repo);
const out=path.join(repo,'voice','common');fs.mkdirSync(out,{recursive:true});
const map={};let n=0;
for(const v of ['v1','v2','v3']){
  const src=path.join(repo,'materials','voice-generic',v);
  for(const [id,e] of Object.entries(JSON.parse(fs.readFileSync(path.join(src,'map.json'),'utf8')))){
    const key=api.yomi(e.text).trim();
    if(map[key]!=null)throw new Error('見出しが重なった: '+key);
    map[key]=id;
    const inp=path.join(src,id+'.mp3'),dst=path.join(out,id+'.m4a');
    const m=cp.spawnSync('ffmpeg',['-hide_banner','-nostats','-i',inp,'-af','loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json','-f','null','-'],{encoding:'utf8'}).stderr;
    const j=JSON.parse(m.slice(m.lastIndexOf('{'),m.lastIndexOf('}')+1));
    const af=`loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true`;
    const r=cp.spawnSync('ffmpeg',['-hide_banner','-nostats','-y','-i',inp,'-af',af,'-ar','44100','-ac','1','-c:a','aac','-b:a','96k','-movflags','+faststart','-map_metadata','-1','-fflags','+bitexact',dst],{encoding:'utf8'});
    if(r.status!==0)throw new Error('ffmpeg 失敗 '+id+'\n'+r.stderr.slice(-500));
    n++;
  }
}
const cat={credit:'ElevenLabs：Miki',voice:'Miki',made:'2026/12/17',dir:'common',ext:'m4a',map};
fs.writeFileSync(path.join(repo,'voice','common.json'),JSON.stringify(cat,null,0)+'\n');
console.log(n+' 文の声と voice/common.json を作りました');
