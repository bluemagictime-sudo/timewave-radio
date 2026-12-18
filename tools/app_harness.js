/* index.html の build()（番組の組み立て）を、ブラウザなしで node で動かすための偽の画面。tools/sim_app.js が使う */
const fs=require('fs'),vm=require('vm'),path=require('path');
function makeEnv(repo,opt={}){
  const html=(opt.html!=null?opt.html:fs.readFileSync(path.join(repo,'index.html'),'utf8')).split('\n');
  const s=html.findIndex(l=>l.trim()==='<script>'),e=html.map(l=>l.trim()).lastIndexOf('</script>');
  let src=html.slice(s+1,e).join('\n');
  src=src.replace('const tod=()=>{const h=new Date().getHours()','const tod=()=>{const h=(globalThis.__H??new Date().getHours())');
  const i=src.lastIndexOf('paint();spCallback();');
  src=src.slice(0,i)+'globalThis.__api={build,st,paint,script,PITCH,RECAP,PT:typeof PT!=="undefined"?PT:null,SP_SLOTS:typeof SP_SLOTS!=="undefined"?SP_SLOTS:null,lcdState:typeof lcdState!=="undefined"?lcdState:null,LCD_FX:typeof LCD_FX!=="undefined"?LCD_FX:null,yomi:typeof yomi!=="undefined"?yomi:null,parts:typeof parts!=="undefined"?parts:null,load:typeof load!=="undefined"?load:null,loadCommonVoice:typeof loadCommonVoice!=="undefined"?loadCommonVoice:null,makeVset:typeof makeVset!=="undefined"?makeVset:null,voSet:typeof voSet!=="undefined"?voSet:null,voFind:typeof voFind!=="undefined"?voFind:null,voUrl:typeof voUrl!=="undefined"?voUrl:null,voCredit:typeof voCredit!=="undefined"?voCredit:null,m4aDur:typeof m4aDur!=="undefined"?m4aDur:null,tcEst:typeof tcEst!=="undefined"?tcEst:null,setJingleOn:v=>{jOn=!!v},setData:d=>{DATA=d},get DATA(){return DATA}};'+src.slice(i);
  const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>'' :k==='length'?0:k==='then'?undefined:any,apply:()=>any,construct:()=>any,set:()=>true});
  const win=new Proxy({},{get:(t,k)=>k in t?t[k]:any,set:(t,k,v)=>{t[k]=v;return true}});
  const store=new Map(Object.entries(opt.initStore||{}));
  const ls={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k),clear:()=>store.clear()};
  const ctx={console,Math,JSON,Date,Promise,Object,Array,Set,Map,String,Number,Boolean,RegExp,Error,parseInt,parseFloat,isNaN,Symbol,Proxy,Reflect,Intl,
    document:any,window:win,navigator:{},location:any,localStorage:ls,sessionStorage:ls,fetch:opt.fetch||(()=>new Promise(()=>{})),
    setTimeout:()=>0,clearTimeout:()=>0,setInterval:()=>0,clearInterval:()=>0,requestAnimationFrame:()=>0,matchMedia:()=>({matches:false,addEventListener(){}}),
    Audio:function(){return any},MediaMetadata:function(){},performance:{now:()=>0},URLSearchParams,URL:{createObjectURL:()=>"blob:x",revokeObjectURL(){}},AudioContext:function(){return any},addEventListener(){},speechSynthesis:any,ResizeObserver:function(){return any},IntersectionObserver:function(){return any},MutationObserver:function(){return any},getComputedStyle:()=>any,Image:function(){return any},Blob:function(){},FileReader:function(){return any},history:any,screen:any,innerWidth:400,innerHeight:800,devicePixelRatio:1,CSS:any};
  ctx.globalThis=ctx;ctx.self=ctx;vm.createContext(ctx);
  try{vm.runInContext(src,ctx,{filename:'index.js'})}catch(err){if(!ctx.__api)throw err}
  return {ctx,store,api:ctx.__api};
}
module.exports={makeEnv};
