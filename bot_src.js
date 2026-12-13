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
function getAnswers(){return[...document.querySelectorAll('[class*="UnstyledButton-root"]:not([class*="Tabs-tab"])')].map(btn=>{const raw=btn.innerText.trim(),m=raw.match(/^([A-D])\n/);if(!m)return null;const vt=visualText(btn);return{btn,letter:m[1],text:vt,tokens:tokenSet(vt),norm:norm(vt)};}).filter(Boolean);}
function jaccard(a,b){let i=0;for(const t of a){if(b.has(t))i++;}return i/Math.max(a.size,b.size);}
function findInDB(q){const nk=norm(q);if(DB_NORM[nk])return{entry:DB_NORM[nk],score:1,method:'exact'};const qt=tokenSet(q);let best=null,bestS=0;for(const e of DB){const s=jaccard(qt,e.qTokens);if(s>bestS){bestS=s;best=e;}}return bestS>0.4?{entry:best,score:bestS,method:'jaccard'}:null;}
function goNext(){const next=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Next question');if(next){next.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));next.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));next.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));return true;}return false;}
let panel,autoMode=false,autoTimer=null,lastQ='';const stats={ok:0,miss:0,letter:0,noMatch:0,total:0};
function show(msg,color){if(!panel){panel=document.createElement('div');panel.id='_abot';panel.style.cssText='position:fixed;bottom:20px;right:20px;background:#1a1a2e;color:#0f0;border:2px solid #0f0;border-radius:12px;padding:12px 16px;font:13px/1.4 monospace;z-index:99999;max-width:450px;white-space:pre-wrap;box-shadow:0 0 20px rgba(0,255,0,.3);transition:all .3s;cursor:pointer';panel.addEventListener('click',e=>{e.stopPropagation();toggleAuto();});document.body.appendChild(panel);}panel.style.borderColor=color||'#0f0';panel.style.color=color||'#0f0';panel.textContent=msg;}
function statusLine(){const pct=stats.total?Math.round(stats.ok/stats.total*100):0;return`[${stats.ok}ok ${stats.letter}let ${stats.miss}miss ${stats.noMatch}fail] ${pct}% | ${autoMode?'AUTO':'click/~ to start'}`;}
function solve(){
const q=getQuestion();
if(!q){show('waiting...\n'+statusLine(),'#ff0');return false;}
if(q===lastQ){goNext();return false;}
const match=findInDB(q);const answers=getAnswers();
if(!match){stats.miss++;stats.total++;lastQ=q;console.log('MISS:',q.substring(0,80));show('? '+q.substring(0,50)+'\n'+statusLine(),'#ff0');if(autoMode&&answers.length){answers[0].btn.click();setTimeout(goNext,1200);}return false;}
if(!answers.length){show('waiting...\n'+statusLine(),'#ff0');return false;}
const entry=match.entry;
if(entry.type==='text'){
for(const a of answers){if(a.norm===entry.aNorm){a.btn.click();stats.ok++;stats.total++;lastQ=q;show(a.letter+' exact\n'+statusLine(),'#0f0');if(autoMode)setTimeout(goNext,1200);return true;}}
let best=null,bestS=0;
for(const a of answers){const s=jaccard(entry.aTokens,a.tokens);if(s>bestS){bestS=s;best=a;}}
if(best&&bestS>0.25){best.btn.click();stats.ok++;stats.total++;lastQ=q;show(best.letter+' '+Math.round(bestS*100)+'%\n'+statusLine(),'#0f0');if(autoMode)setTimeout(goNext,1200);return true;}
stats.noMatch++;stats.total++;lastQ=q;console.log('FAIL ans:',q.substring(0,50));if(autoMode&&answers.length){answers[0].btn.click();setTimeout(goNext,1200);}show('X\n'+statusLine(),'#f00');return false;
}
if(entry.type==='letter'){const t=answers.find(a=>a.letter===entry.letter);if(t){t.btn.click();stats.letter++;stats.total++;lastQ=q;show(entry.letter+' letter\n'+statusLine(),'#0ff');if(autoMode)setTimeout(goNext,1200);return true;}}
stats.noMatch++;stats.total++;lastQ=q;if(autoMode&&answers.length){answers[0].btn.click();setTimeout(goNext,1200);}show('X\n'+statusLine(),'#f00');return false;
}
function autoStep(){if(!autoMode)return;solve();autoTimer=setTimeout(autoStep,2500);}
function toggleAuto(){autoMode=!autoMode;if(autoMode)autoStep();else if(autoTimer){clearTimeout(autoTimer);autoTimer=null;}show((autoMode?'AUTO ON':'STOP')+'\n'+statusLine(),autoMode?'#0f0':'#ff0');}
document.addEventListener('keydown',function(e){if(e.key==='`'||e.key==='~'){e.preventDefault();toggleAuto();}if(e.key==='Escape'){autoMode=false;if(autoTimer){clearTimeout(autoTimer);autoTimer=null;}show('STOP\n'+statusLine(),'#f00');}});
window._ABOT={solve,toggleAuto,stats,destroy(){autoMode=false;if(autoTimer)clearTimeout(autoTimer);if(panel)panel.remove();panel=null;}};
show(richCount+' rich + '+letterCount+' letter = '+(richCount+letterCount)+'\nclick here or press ~ to start','#0f0');
console.log('Bot loaded. '+(richCount+letterCount)+' questions.');
})();
