/* 1995年の声の目録 voice/1995.json と voice/1995/番号.m4a を Miki の声で作り直す（v1.80、Claude、2026-12-18）
   使い方：リポジトリのいちばん上で  node tools/make_1995_voice.js   （ffmpeg が要る）
   元の声：materials/voice-1995/v1（903文）と v2（作り直した17文）の mp3。一覧は materials/voice-1995/lines.json（to=1995 は年の目録、to=common は共通の目録へ足す）。
   - v2 を使う文は、ディレクターが聴き比べで選んだものだけ（下の NEW）。つないだ声（splice/）と書き方を変えた声（v3/）は PICK。ほかは v1。
   - 何度動かしてもよい（共通の目録に同じ番号で入っている文は作り直すだけ）。
   - 冒頭の呼びかけ（COLD）は年の目録だけを見るので、共通の目録の同じ文の音を年の目録にも写す。
   - 見出し・音の形・大きさは tools/make_common_voice.js と同じ（yomi() の見出し、m4a、-16 LUFS・-1.5 dBTP）。 */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const repo=process.cwd();const {makeEnv}=require(path.join(repo,'tools','app_harness.js'));
const {api}=makeEnv(repo);
const NEW=new Set(['y5_073','y5_332','y5_605','y5_654','y5_179','y5_559','y5_744','y5_675']);
// 2026-12-18：ディレクターが選んだ、ほかの文の声の一部をつないだ声（splice/）と、書き方を変えて作り直した声（v3/）。NEW より優先
const PICK={y5_073:'splice/y5_073.mp3',y5_761:'splice/y5_761.mp3',y5_652:'v3/y5_652_kanji.mp3',
  // 2026-12-19：英語の曲名を、よく聞こえた文の曲名から切り取ってつないだ声（splice2/、マサヤさんが聴いて選んだもの）
  y5_093:'splice2/y5_093.mp3',y5_241:'splice2/y5_241.mp3',y5_749:'splice2/y5_749.mp3',y5_778:'splice2/y5_778.mp3',y5_720:'splice2/y5_720.mp3',y5_744:'splice2/y5_744.mp3',y5_069:'splice2/y5_069.mp3',y5_173:'splice2/y5_173.mp3',y5_713:'splice2/y5_713.mp3',y5_785:'splice2/y5_785.mp3',
  // 2026-12-19：B'z は「ビィズ」と書くと「ビ↘ーズ」になる（bz2/ の i）。ピッチは PHS にそろえて作り直し（bz2/）
  y5_569:'../voice-fix1995/bz2/y5_569_i.mp3',y5_095:'../voice-fix1995/bz2/y5_095_phs.mp3',y5_097:'../voice-fix1995/bz2/y5_097_phs.mp3',
  // B'z の残り：i の「ビィズ」を切り取ってつないだ声（bz4/、make_bz4.py）
  y5_031:'../voice-fix1995/bz4/y5_031.mp3',y5_254:'../voice-fix1995/bz4/y5_254.mp3',y5_770:'../voice-fix1995/bz4/y5_770.mp3',
  // y5_799 は後ろに下がる場所がなく、切り取り・音の高さの描き直し（bz5/）もだめ → ビィズで作った声のまま（マサヤさん、めったに出ない）
  y5_799:'../voice-fix1995/bz3/y5_799.mp3'};
const COLD=["あの頃の空気を、もう一度。","あの頃の街へ、ダイヤルを合わせます。","もう一度、あの季節へ。"];
const src=path.join(repo,'materials','voice-1995');
const L=JSON.parse(fs.readFileSync(path.join(src,'lines.json'),'utf8'));
function enc(inp,dst){
  const m=cp.spawnSync('ffmpeg',['-hide_banner','-nostats','-i',inp,'-af','loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json','-f','null','-'],{encoding:'utf8'}).stderr;
  const j=JSON.parse(m.slice(m.lastIndexOf('{'),m.lastIndexOf('}')+1));
  const af=`loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true`;
  const r=cp.spawnSync('ffmpeg',['-hide_banner','-nostats','-y','-i',inp,'-af',af,'-ar','44100','-ac','1','-c:a','aac','-b:a','96k','-movflags','+faststart','-map_metadata','-1','-fflags','+bitexact',dst],{encoding:'utf8'});
  if(r.status!==0)throw new Error('ffmpeg 失敗 '+inp+'\n'+r.stderr.slice(-500));
}
// 年の目録：古い声（凛音エル）の m4a を消してから作る
const ydir=path.join(repo,'voice','1995');
for(const f of fs.readdirSync(ydir))if(f.endsWith('.m4a'))fs.unlinkSync(path.join(ydir,f));
const ymap={};
const com=JSON.parse(fs.readFileSync(path.join(repo,'voice','common.json'),'utf8'));
let ny=0,nc=0;
for(const x of L){
  const key=api.yomi(x.text).trim();
  const mp3=PICK[x.id]?path.join(src,PICK[x.id]):path.join(src,NEW.has(x.id)?'v2':'v1',x.id+'.mp3');
  if(x.to==='1995'){
    if(ymap[key]!=null)throw new Error('年の目録で見出しが重なった: '+key);
    ymap[key]=x.id;enc(mp3,path.join(ydir,x.id+'.m4a'));ny++;
  }else if(x.to==='common'){
    // 2回目からは、同じ番号で入っていれば作り直す（別の番号で入っていたら止める）
    if(com.map[key]!=null&&com.map[key]!==x.id)throw new Error('共通の目録にもうある: '+key);
    com.map[key]=x.id;enc(mp3,path.join(repo,'voice','common',x.id+'.m4a'));nc++;
  }
}
COLD.forEach((t,i)=>{const key=api.yomi(t).trim(),id=com.map[key];
  if(id==null)throw new Error('共通の目録に冒頭の文がない: '+t);
  const yid='cold_'+(i+1);ymap[key]=yid;
  fs.copyFileSync(path.join(repo,'voice','common',id+'.m4a'),path.join(ydir,yid+'.m4a'));});
const cat={year:1995,credit:'ElevenLabs：Miki',voice:'Miki',made:'2026/12/18',dir:'1995',ext:'m4a',map:ymap};
fs.writeFileSync(path.join(repo,'voice','1995.json'),JSON.stringify(cat,null,0)+'\n');
com.made='2026/12/18';
fs.writeFileSync(path.join(repo,'voice','common.json'),JSON.stringify(com,null,0)+'\n');
console.log(`年の目録 ${Object.keys(ymap).length} 文（うち作り直し ${NEW.size}、冒頭 ${COLD.length}）、共通の目録に ${nc} 文を足しました`);
