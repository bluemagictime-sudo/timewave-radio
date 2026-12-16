/* いまのアプリ（index.html）の選曲の偏りを数える。
   使い方：リポジトリのいちばん上で  node tools/sim_app.js [1年あたりの番組数=800] [年（例 1995,1996）]
   同じ端末で同じ年を何度も聴いた形で、番組を続けて作る（localStorage は年ごとに空から）。
   1995年は、年齢なし・3歳・9歳・14歳・17歳・30歳の6とおり。長さ・雰囲気・選曲方針・時間帯は毎回ばらばら。 */
const fs=require('fs'),path=require('path');const {makeEnv}=require('./app_harness.js');
const repo=process.cwd(),N=+process.argv[2]||800,only=process.argv[3];
const {api,store,ctx}=makeEnv(repo);const CY=new Date().getFullYear();
const years=fs.readdirSync(path.join(repo,'years')).filter(f=>/^\d{4}\.json$/.test(f)).map(f=>+f.slice(0,4)).filter(y=>!only||only.split(',').includes(String(y)));
const pick=a=>a[Math.floor(Math.random()*a.length)];const res={};
for(const y of years){const d=JSON.parse(fs.readFileSync(path.join(repo,'years',y+'.json')));d.voice=null;d.oc={};
 for(const ag of d.age?[null,3,9,14,17,30]:[null]){store.clear();const key=y+(ag==null?'':' '+ag+'歳');const cnt={},prev=[];let rep=0,dupA=0;
  for(let i=0;i<N;i++){Object.assign(api.st,{len:pick(['15','30','30','60']),mood:pick(['classic','night','bright','auto']),pick:pick(['hits','hidden','mix']),age:ag==null?'':String(ag+(CY-y))});
   ctx.__H=pick([7,12,19,1]);api.setData(JSON.parse(JSON.stringify(d)));
   const ms=api.build().filter(x=>x.type==='music'&&!x.song.gm&&!x.song.cm);const u=new Set(ms.map(x=>x.song[0]));
   u.forEach(s=>cnt[s]=(cnt[s]||0)+1);rep+=[...u].filter(s=>prev.includes(s)).length;prev.length=0;prev.push(...u);const as=ms.map(x=>x.song[1]);dupA+=as.length-new Set(as).size}
  const arr=Object.entries(cnt).sort((a,b)=>b[1]-a[1]),pc=c=>+(c/N*100).toFixed(1);
  res[key]={曲数:d.songs.length,一番多い曲:[arr[0][0],pc(arr[0][1])],一番少ない曲:[arr[arr.length-1][0],pc(arr[arr.length-1][1])],前の番組と同じ曲:+(rep/N).toFixed(2),同じアーティスト重複:+(dupA/N).toFixed(2)}}}
console.log(JSON.stringify(res,null,1));
