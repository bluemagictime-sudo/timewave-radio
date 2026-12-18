/* 3パターン選曲の検証：たくさんの組を続けて作り、曲切れ・補充・偏りを数える。
   使い方：node tools/sim_songplan.js <曲の一覧.json> [組の数]
   曲の一覧.json：{"名前":[{t,a,mo,mood,rank,tie,work}, ...], ...} */
const fs=require('fs');require('./songplan.js');const {planSet}=globalThis.SONGPLAN;
function seeded(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function run(songs,N,seed=1){const rnd=seeded(seed);let prev=new Set();const plays={},inSet={},log={culture:[0,0,0,0,0,0],ranking:[0,0,0,0,0,0],season:[0,0,0,0,0,0]};
 let exSets=0,carry=0,dupA=0,slots=0;
 for(let i=0;i<N;i++){const {out,log:l}=planSet(songs,{rnd,prev,plays});const all=new Set();let ex=false;
  for(const p in out){l[p].forEach((v,k)=>{log[p][k]+=v;if(k>=4&&v)ex=true});out[p].forEach(s=>{all.add(s.t);plays[s.t]=(plays[s.t]||0)+1});
   const as=out[p].map(s=>s.a);dupA+=as.length-new Set(as).size;slots+=out[p].length}
  if(ex)exSets++;carry+=[...all].filter(t=>prev.has(t)).length;all.forEach(t=>inSet[t]=(inSet[t]||0)+1);prev=all}
 const sh=songs.map(s=>(inSet[s.t]||0)/N*100).sort((a,b)=>b-a);
 const pct=(p,ks)=>+(ks.reduce((a,k)=>a+log[p][k],0)/(N*8)*100).toFixed(1);
 return {songs:songs.length,culture:songs.filter(s=>["drama","anime","movie","tv"].includes(s.tie)).length,rank30:songs.filter(s=>s.rank&&s.rank<=30).length,
  曲切れの組:+(exSets/N*100).toFixed(1),
  曲切れ枠:{カルチャー:pct('culture',[4,5]),ランキング:pct('ranking',[4,5]),季節:pct('season',[4,5])},
  補充枠:{カルチャー:pct('culture',[2,3]),ランキング:pct('ranking',[2,3]),季節:pct('season',[2,3])},
  一番多い曲:+sh[0].toFixed(1),一番少ない曲:+sh[sh.length-1].toFixed(1),一度も出ない曲:sh.filter(x=>x===0).length,
  前の組と同じ曲:+(carry/N).toFixed(1),同じアーティスト重複:+(dupA/N).toFixed(2)}}
if(require.main===module){const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),N=+process.argv[3]||3000;const r={};for(const k in data)r[k]=run(data[k],N);console.log(JSON.stringify(r,null,1))}
module.exports={run};
