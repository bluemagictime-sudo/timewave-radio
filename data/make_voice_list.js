// 使い方: node data/make_voice_list.js . 1995 voice/1995.list.json（リポジトリの一番上で。昔の web/ 形なら web/voice/...）
// 指定した年の番組で話す可能性のある文（読み替え後）を全部集める。時刻・設定・前回の年・年齢（v1.21〜）をいろいろ変えて何度も組み立てる
const fs=require('fs');const dir=process.argv[2],Y=+process.argv[3],out=process.argv[4];
const H=fs.readFileSync(fs.existsSync(dir+'/web/index.html')?dir+'/web/index.html':dir+'/index.html','utf8');const code=H.slice(H.indexOf('const $=id'),H.indexOf('return out}')+11);
global.JSTYLE="theme";const store={};global.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v};global.document={getElementById:()=>({value:Y})};
const RD=Date;let HOUR=12;
global.Date=class extends RD{constructor(...a){if(a.length)super(...a);else{super();this.setHours(HOUR)}}static now(){return RD.now()}};
const f=new Function('DATAIN','STIN',code.replace(/const st=\{[^}]*\};/,'const st=STIN;').replace(/setInterval\(.*$/m,'')+`;DATA=DATAIN;const o=build();return o.filter(p=>p.type==="talk").flatMap(p=>p.text.split("¶").join("").split(/(?<=[。！])/).filter(x=>x.trim()).map(x=>yomi(x).trim()).filter(Boolean))`);
function pickA(){return AGES[Math.floor(Math.random()*AGES.length)]}
const D=JSON.parse(fs.readFileSync((fs.existsSync(dir+'/web/years')?dir+'/web/years/':dir+'/years/')+Y+'.json'));
/* v1.29：声がそろった年だけ入る文（コールドオープンなど）も集めるため、半分は「全部の声がある」ことにして組み立てる */
const DV={...D,voice:{map:new Proxy({},{get:()=>0})}};const set=new Set();const grow=[];
/* 年齢：空欄＋その年に「生まれる30年前〜60歳」になる年齢（v1.27で30年前まで）（年齢データがある年だけ） */
const CY=new RD().getFullYear(),AGES=[""].concat(D.age?Array.from({length:91},(_,i)=>String(CY-Y+i-30)).filter(a=>+a>=1&&+a<=110):[]);
for(let r=0;r<6;r++){for(let h=0;h<24;h++){HOUR=h;
 for(const len of ["15","30","60"])for(const mood of ["auto","classic","night","bright"])for(const pick of ["hits","hidden","mix"])for(let k=0;k<4;k++){
  const prev=[null,Y,1990+Math.floor(Math.random()*16)][k%3];if(prev)store.twrhist=JSON.stringify({year:prev,at:0});else delete store.twrhist;
  for(const c of f(k%2?DV:D,{len,mood,pick,svc:"mock",age:pickA()}))set.add(c)}}grow.push(set.size)}
/* 年齢ごとに変わる文（「この年、あなたは10歳。」など）を、全年齢で数回ずつ集める */
if(AGES.length>1)for(const age of AGES)for(let r=0;r<40;r++){HOUR=r%24;delete store.twrhist;
 for(const c of f(D,{len:["30","60"][r%2],mood:"classic",pick:"hits",svc:"mock",age}))set.add(c)}
const list=[...set].sort();fs.writeFileSync(out,JSON.stringify(list));
console.log(Y,"文の種類",list.length,"増え方",grow.join(","),"総文字数",list.reduce((a,b)=>a+b.length,0));
