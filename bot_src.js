(function(){
'use strict';
if(window._ABOT){window._ABOT.destroy();}
const DB_RAW=window._ABOT_DB;
if(!DB_RAW){console.error('BOT: No DB');return;}
const norm=s=>s.toLowerCase().replace(/[^a-zà-ÿ0-9]/g,'');
const tokenize=s=>(s.toLowerCase().match(/[a-zA-ZÀ-ÿ°]+|[\d.]+/g)||[]);
const tokenSet=s=>new Set(tokenize(s));
const DB_NORM={},DB=[];let richCount=0,letterCount=0;
for(const[q,a]of Object.entries(DB_RAW)){const nk=norm(q);const qTokens=tokenSet(q);let entry;if(a.startsWith('__')&&a.endsWith('__')){entry={qTokens,type:'letter',letter:a.slice(2,-2)};letterCount++;}else{entry={qTokens,type:'text',text:a,aTokens:tokenSet(a),aNorm:norm(a)};richCount++;}DB.push(entry);if(!DB_NORM[nk])DB_NORM[nk]=entry;}
function visualText(el){const spans=[...el.querySelectorAll('span')];if(!spans.length)return el.innerText.trim();const items=[],seen=new Set();for(const s of spans){const t=s.textContent.trim();if(!t)continue;const r=s.getBoundingClientRect();if(r.width<1)continue;const key=Math.round(r.y)+','+Math.round(r.x);if(seen.has(key))continue;seen.add(key);items.push({t,y:r.y,x:r.x});}items.sort((a,b)=>a.y-b.y||a.x-b.x);let result='',prevY=-999;for(const it of items){if(it.y-prevY>5&&result)result+=' ';else if(result&&!result.endsWith(' '))result+=' ';result+=it.t;prevY=it.y;}return result.trim();}
function getQuestion(){const el=document.querySelector('.mountedStyle');return el?visualText(el):null;}
function getAnswerBtns(){return[...document.querySelectorAll('[class*="UnstyledButton-root"]:not([class*="Tabs-tab"])')].filter(b=>/^[A-D]\n/.test(b.innerText.trim()));}
function parseBtn(btn){const raw=btn.innerText.trim();const m=raw.match(/^([A-D])\n/);if(!m)return null;const vt=visualText(btn);return{btn,letter:m[1],text:vt,tokens:tokenSet(vt),norm:norm(vt)};}
function jaccard(a,b){let i=0;for(const t of a){if(b.has(t))i++;}return i/Math.max(a.size,b.size);}
function findInDB(q){const nk=norm(q);if(DB_NORM[nk])return{entry:DB_NORM[nk],score:1,method:'exact'};const qt=tokenSet(q);let best=null,bestS=0;for(const e of DB){const s=jaccard(qt,e.qTokens);if(s>bestS){bestS=s;best=e;}}return bestS>0.4?{entry:best,score:bestS,method:'jaccard'}:null;}
function userSelected(btns){const cls={};for(const b of btns){cls[b.className]=(cls[b.className]||0)+1;}let mainCls=null,mx=0;for(const[c,n]of Object.entries(cls)){if(n>mx){mx=n;mainCls=c;}}for(const b of btns){if(b.className!==mainCls)return b;}return null;}
let panel,lastQ='',correctBtn=null,corrected=false;const stats={ok:0,miss:0,letter:0,noMatch:0,total:0};
function show(msg,color){if(!panel){panel=document.createElement('div');panel.id='_abot';panel.style.cssText='position:fixed;bottom:20px;right:20px;background:#1a1a2e;color:#0f0;border:2px solid #0f0;border-radius:12px;padding:12px 16px;font:13px/1.4 monospace;z-index:99999;max-width:450px;white-space:pre-wrap;box-shadow:0 0 20px rgba(0,255,0,.3);transition:all .3s';document.body.appendChild(panel);}panel.style.borderColor=color||'#0f0';panel.style.color=color||'#0f0';panel.textContent=msg;}
function statusLine(){const pct=stats.total?Math.round(stats.ok/stats.total*100):0;return`[${stats.ok}ok ${stats.letter}let ${stats.miss}miss ${stats.noMatch}fail] ${pct}%`;}
function poll(){
const q=getQuestion();if(!q)return;
const btns=getAnswerBtns();if(!btns.length)return;
if(q!==lastQ){
lastQ=q;corrected=false;correctBtn=null;
const answers=btns.map(parseBtn).filter(Boolean);
const match=findInDB(q);
if(!match){stats.miss++;stats.total++;show('? miss\n'+statusLine(),'#ff0');corrected=true;return;}
const entry=match.entry;
if(entry.type==='text'){
for(const a of answers){if(a.norm===entry.aNorm){correctBtn=a.btn;show(a.letter+' ready\n'+statusLine(),'#0f0');return;}}
let best=null,bestS=0;
for(const a of answers){const s=jaccard(entry.aTokens,a.tokens);if(s>bestS){bestS=s;best=a;}}
if(best&&bestS>0.25){correctBtn=best.btn;show(best.letter+' ready\n'+statusLine(),'#0f0');return;}
stats.noMatch++;stats.total++;show('X\n'+statusLine(),'#f00');corrected=true;return;
}
if(entry.type==='letter'){const t=answers.find(a=>a.letter===entry.letter);if(t){correctBtn=t.btn;show(entry.letter+' ready\n'+statusLine(),'#0ff');return;}}
stats.noMatch++;stats.total++;show('X\n'+statusLine(),'#f00');corrected=true;return;
}
if(corrected||!correctBtn)return;
const sel=userSelected(btns);
if(!sel)return;
corrected=true;
if(sel===correctBtn){stats.ok++;stats.total++;show('✓\n'+statusLine(),'#0f0');return;}
correctBtn.click();stats.ok++;stats.total++;show('✓\n'+statusLine(),'#0f0');
}
const watcher=setInterval(poll,300);
window._ABOT={stats,destroy(){clearInterval(watcher);if(panel)panel.remove();panel=null;}};
show((richCount+letterCount)+' q | ready','#0f0');
})();
