(function(){
'use strict';
if(window._ABOT){window._ABOT.destroy();}
const DB_RAW=window._ABOT_DB;
if(!DB_RAW){console.error('BOT: No DB');return;}
const norm=s=>(s.toLowerCase().match(/[a-zà-ÿ0-9]+/g)||[]).sort().join('');
const tokenize=s=>(s.toLowerCase().match(/[a-zA-ZÀ-ÿ°]+|[\d.]+/g)||[]);
const tokenSet=s=>new Set(tokenize(s));
const jaccard=(a,b)=>{let i=0;for(const t of a){if(b.has(t))i++;}return i/Math.max(a.size,b.size);};
const DB_NORM={},DB=[];let richCount=0,multiCount=0;
for(const[q,a]of Object.entries(DB_RAW)){
const nk=norm(q);const qTokens=tokenSet(q);let entry;
if(typeof a==='object'&&a.a){
entry={qTokens,type:'multi',answers:a.a,correct:a.c};multiCount++;
}else if(typeof a==='string'){
entry={qTokens,type:'text',text:a,aTokens:tokenSet(a),aNorm:norm(a)};richCount++;
}else{continue;}
DB.push(entry);if(!DB_NORM[nk])DB_NORM[nk]=entry;
}
function visualText(el){const spans=[...el.querySelectorAll('span')];if(!spans.length)return el.innerText.trim();const items=[],seen=new Set();for(const s of spans){const t=s.textContent.trim();if(!t)continue;const r=s.getBoundingClientRect();if(r.width<1)continue;const key=Math.round(r.y)+','+Math.round(r.x);if(seen.has(key))continue;seen.add(key);items.push({t,y:r.y,x:r.x});}items.sort((a,b)=>a.y-b.y||a.x-b.x);let result='',prevY=-999;for(const it of items){if(it.y-prevY>5&&result)result+=' ';else if(result&&!result.endsWith(' '))result+=' ';result+=it.t;prevY=it.y;}return result.trim();}
function getQuestion(){const el=document.querySelector('.mountedStyle');return el?visualText(el):null;}
function getAnswerBtns(){return[...document.querySelectorAll('[class*="UnstyledButton-root"]:not([class*="Tabs-tab"])')].filter(b=>/^[A-D]\n/.test(b.innerText.trim()));}
function parseBtn(btn){const raw=btn.innerText.trim();const m=raw.match(/^([A-D])\n/);if(!m)return null;const vt=visualText(btn);return{btn,letter:m[1],text:vt,tokens:tokenSet(vt),norm:norm(vt)};}
function findInDB(q){const nk=norm(q);if(DB_NORM[nk])return{entry:DB_NORM[nk],score:1};const qt=tokenSet(q);let best=null,bestS=0;for(const e of DB){const s=jaccard(qt,e.qTokens);if(s>bestS){bestS=s;best=e;}}return bestS>0.4?{entry:best,score:bestS}:null;}
function findCorrectBtn(entry,answers){
if(entry.type==='text'){
for(const a of answers){if(a.norm===entry.aNorm)return a.btn;}
let best=null,bestS=0;
for(const a of answers){const s=jaccard(entry.aTokens,a.tokens);if(s>bestS){bestS=s;best=a;}}
if(best&&bestS>0.25)return best.btn;
return null;
}
if(entry.type==='multi'){
const dbAnswers=entry.answers;const ci=entry.correct;
const used=new Set();const mapping=[];
for(let i=0;i<dbAnswers.length;i++){
const dbNorm=norm(dbAnswers[i]);const dbTokens=tokenSet(dbAnswers[i]);
let bestA=null,bestS=0;
for(const a of answers){
if(used.has(a.letter))continue;
const s=Math.max(a.norm===dbNorm?1:0,jaccard(dbTokens,a.tokens));
if(s>bestS){bestS=s;bestA=a;}
}
if(bestA){mapping[i]={answer:bestA,score:bestS};used.add(bestA.letter);}
}
if(mapping[ci])return mapping[ci].answer.btn;
return null;
}
return null;
}
function userSelected(btns){const cls={};for(const b of btns){cls[b.className]=(cls[b.className]||0)+1;}let mainCls=null,mx=0;for(const[c,n]of Object.entries(cls)){if(n>mx){mx=n;mainCls=c;}}for(const b of btns){if(b.className!==mainCls)return b;}return null;}
let lastQ='',correctBtn=null,corrected=false,botClicking=false,userClicked=false;
const stats={ok:0,miss:0,noMatch:0,total:0};
function doCorrect(){
if(corrected||!correctBtn)return;
corrected=true;
botClicking=true;
correctBtn.click();
stats.ok++;stats.total++;
setTimeout(()=>{botClicking=false;},100);
}
document.addEventListener('click',function(e){
if(botClicking)return;
const btn=e.target.closest('[class*="UnstyledButton-root"]:not([class*="Tabs-tab"])');
if(!btn||!/^[A-D]\n/.test(btn.innerText.trim()))return;
userClicked=true;
if(correctBtn&&!corrected){
if(btn===correctBtn){corrected=true;stats.ok++;stats.total++;return;}
doCorrect();
}
},true);
function poll(){
const q=getQuestion();if(!q)return;
const btns=getAnswerBtns();if(!btns.length)return;
if(q!==lastQ){
lastQ=q;corrected=false;correctBtn=null;userClicked=false;
const answers=btns.map(parseBtn).filter(Boolean);
if(!answers.length)return;
const match=findInDB(q);
if(!match){stats.miss++;stats.total++;corrected=true;return;}
correctBtn=findCorrectBtn(match.entry,answers);
if(!correctBtn){stats.noMatch++;stats.total++;corrected=true;return;}
}
if(corrected||!correctBtn)return;
if(userClicked){doCorrect();return;}
const sel=userSelected(btns);
if(sel){userClicked=true;if(sel===correctBtn){corrected=true;stats.ok++;stats.total++;return;}doCorrect();}
}
const watcher=setInterval(poll,150);
window._ABOT={stats,destroy(){clearInterval(watcher);}};
console.log('Bot ready. '+richCount+' rich + '+multiCount+' multi = '+(richCount+multiCount));
})();
