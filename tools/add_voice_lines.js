/* 作った声を、今ある目録（voice/年.json・voice/common.json）に足す（v1.85 の85文から。Claude、2026-12-19）
   使い方：リポジトリのいちばん上で  node tools/add_voice_lines.js materials/voice-v185/lines.json materials/voice-v185/v1 [作り直した声のフォルダ …]
   - 一覧の to が年の数字なら voice/年.json へ、common なら voice/common.json へ。見出しは yomi() を通した文（tools/make_1995_voice.js と同じ）。
   - 後ろに書いたフォルダに同じ番号の mp3 があれば、そちらを使う（作り直した声）。
   - 音の形・大きさは make_1995_voice.js と同じ（m4a、-16 LUFS・-1.5 dBTP、AAC 96kbps）。
   - 何度動かしてもよい（同じ番号で入っていれば作り直すだけ。別の番号で同じ見出しがあれば止める）。 */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const repo=process.cwd();const {makeEnv}=require(path.join(repo,'tools','app_harness.js'));const {api}=makeEnv(repo);
const [listF,...dirs]=process.argv.slice(2);if(!listF||!dirs.length){console.error('使い方：node tools/add_voice_lines.js 一覧.json 声のフォルダ [作り直した声のフォルダ …]');process.exit(1)}
function enc(inp,dst){
  const m=cp.spawnSync('ffmpeg',['-hide_banner','-nostats','-i',inp,'-af','loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json','-f','null','-'],{encoding:'utf8'}).stderr;
  const j=JSON.parse(m.slice(m.lastIndexOf('{'),m.lastIndexOf('}')+1));
  const af=`loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true`;
  const r=cp.spawnSync('ffmpeg',['-hide_banner','-nostats','-y','-i',inp,'-af',af,'-ar','44100','-ac','1','-c:a','aac','-b:a','96k','-movflags','+faststart','-map_metadata','-1','-fflags','+bitexact',dst],{encoding:'utf8'});
  if(r.status!==0)throw new Error('ffmpeg 失敗 '+inp+'\n'+r.stderr.slice(-500));
}
const L=JSON.parse(fs.readFileSync(listF,'utf8'));const cats={};const today=new Date().toLocaleDateString('ja-JP');
const catOf=to=>{if(!cats[to]){const f=path.join(repo,'voice',to+'.json');cats[to]={f,c:JSON.parse(fs.readFileSync(f,'utf8')),n:0}}return cats[to]};
for(const x of L){
  const key=api.yomi(x.text).trim(),C=catOf(String(x.to));
  if(C.c.map[key]!=null&&C.c.map[key]!==x.id)throw new Error(`${x.to} の目録にもう別の番号である: ${key}（${C.c.map[key]}）`);
  const src=[...dirs].reverse().map(d=>path.join(d,x.id+'.mp3')).find(f=>fs.existsSync(f));if(!src)throw new Error('声がない: '+x.id);
  C.c.map[key]=x.id;enc(src,path.join(repo,'voice',C.c.dir||String(x.to),x.id+'.m4a'));C.n++;
}
for(const [to,C] of Object.entries(cats)){C.c.made=today;fs.writeFileSync(C.f,JSON.stringify(C.c,null,0)+'\n');console.log(`${to} の目録に ${C.n} 文（いま ${Object.keys(C.c.map).length} 文）`)}
