/* TIME WAVE RADIO 3パターン選曲の割り当て（模型）
   1つの年について、3パターン（季節・ランキング・カルチャー）の曲を「ひと組」としてまとめて決める。
   - 取る順は、条件のきびしいカルチャー → ランキング → 季節
   - 1つの枠に入れる曲は、下の段から順に探す（見つかった段で止まる）
       段1：条件に合う・この組でまだ使っていない・前の組でも流れていない
       段2：条件に合う・この組でまだ使っていない（前の組の曲もよい）
       段3：別ジャンルから補充（条件をゆるめる）・この組でまだ使っていない
       段4：条件なし・この組でまだ使っていない
       段5：この組で使った曲を再解禁（使った回数の少ない曲から）＝「曲切れ」
   - 1番組の中では、同じアーティスト・同じ作品は1回まで（段5でどうしても足りないときだけ破る）
   ブラウザ（index.html）にも、そのまま入れられる書き方にしてある。 */
(function(root){
const SEA_MO={冬:[1,2],春:[3,4,5],夏:[6,7,8],秋:[9,10,11],暮:[11,12]};
const near=(mo,sea,w)=>{if(!mo)return true;const r=SEA_MO[sea];return mo>=r[0]-w&&mo<=r[r.length-1]+w};
const TIE=t=>!t?"":/ドラマ/.test(t)?"drama":/アニメ/.test(t)?"anime":/映画/.test(t)?"movie":/CM|ＣＭ|「/.test(t)?"cm":/『/.test(t)?"tv":"";
/* 番組の枠（ふつうの曲8曲。レギュラーの形：オープニング・春・夏・お便り2・あの頃・秋・年の瀬・エンディング＝9か所のうち、あの頃は年齢を入れた人だけなので8） */
const SLOTS={
 season:[["冬"],["春"],["夏"],["夏","letter"],["秋","letter"],["秋"],["暮"],["暮","end"]],
 ranking:[["冬"],["春"],["夏"],["夏","letter"],["秋","letter"],["秋"],["暮"],["暮","end"]],
 culture:[["冬"],["春"],["夏"],["夏","letter"],["秋","letter"],["秋"],["暮"],["暮","end"]]};
/* パターンごとの条件。strict＝段1・2、loose＝段3（別ジャンルから補充） */
const COND={
 culture:{strict:(s)=>["drama","anime","movie","tv"].includes(s.tie),loose:(s)=>!!s.tie&&s.tie!=="none"},
 ranking:{strict:(s,rk)=>s.rank&&s.rank<=rk,loose:(s,rk)=>s.rank&&s.rank<=rk*2},
 season:{strict:(s,_,sl)=>near(s.mo,sl[0],0),loose:(s,_,sl)=>near(s.mo,sl[0],1)}};
const ORDER=["culture","ranking","season"];
function planSet(songs,opt={}){
 const rnd=opt.rnd||Math.random,prev=opt.prev||new Set(),plays=opt.plays||{},rk=opt.rankTop||30;
 const pick=a=>a[Math.floor(rnd()*a.length)];
 const usedN={},out={},log={};
 for(const p of ORDER){
  const prog=[],A=new Set(),W=new Set();log[p]=[0,0,0,0,0,0];
  for(const sl of SLOTS[p]){
   const free=s=>!A.has(s.a)&&!(s.work&&W.has(s.work));
   const end=sl[1]==="end";
   const base=songs.filter(s=>!prog.includes(s)&&(!end||s.mood==="c"||songs.every(z=>z.mood!=="c")));
   const st=COND[p].strict,lo=COND[p].loose;
   const seasonOK=s=>p==="season"||near(s.mo,sl[0],2); /* 季節以外のパターンも、季節から大きく外れない曲を先に */
   const stages=[
    s=>st(s,rk,sl)&&!usedN[s.t]&&!prev.has(s.t)&&free(s)&&seasonOK(s),
    s=>st(s,rk,sl)&&!usedN[s.t]&&free(s),
    s=>lo(s,rk,sl)&&!usedN[s.t]&&free(s),
    s=>!usedN[s.t]&&free(s),
    s=>free(s),
    s=>true];
   let got=null;
   for(let k=0;k<stages.length&&!got;k++){
    let c=base.filter(stages[k]);if(!c.length)continue;
    if(k>=4){const m=Math.min(...c.map(s=>usedN[s.t]||0));c=c.filter(s=>(usedN[s.t]||0)===m)}
    /* よく流れている曲ほど選ばれにくく（これまでの回数の少ない曲から） */
    const m=Math.min(...c.map(s=>plays[s.t]||0));let c2=c.filter(s=>(plays[s.t]||0)<=m+1);
    if(p==="ranking"&&k<3){c2.sort((x,y)=>x.rank-y.rank);c2=c2.slice(0,4)}
    got=pick(c2);log[p][k]++}
   prog.push(got);A.add(got.a);if(got.work)W.add(got.work);usedN[got.t]=(usedN[got.t]||0)+1}
  out[p]=prog}
 return {out,log}}
root.SONGPLAN={planSet,TIE,SLOTS,ORDER,near};
})(typeof globalThis!=="undefined"?globalThis:this);
