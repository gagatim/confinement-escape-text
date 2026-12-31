"use strict";
/* ===================== GEAR ===================== */
// 裝備放在 SAVE.gear，角色身上只記 uid（SAVE.owned[id].eq[slot]）；角色被遣散／合成掉時裝備自動回到倉庫
function gearById(uid){return uid?SAVE.gear.find(g=>g.uid===uid):null;}
function gearOwner(uid){return Object.keys(SAVE.owned).find(id=>{const e=SAVE.owned[id].eq;return e&&Object.values(e).includes(uid);})||null;}
function canWear(id,base){const G=GEAR[base],c=G.cls;return (!G.who||G.who.includes(id))&&(!c||c.includes(CARDS[id].cls));}
function lvOk(id,base){return lvOf(id)>=GEAR_REQ[GEAR[base].q];}
function reqTag(id,base){const r=GEAR_REQ[GEAR[base].q];if(r<=1)return "";return `<span class="req ${id&&!lvOk(id,base)?"bad":""}">需 Lv.${r}</span>`;}
// 新裝備：數值在範圍內浮動，並依稀有度抽隨機詞條（同一種詞條不重複）
function addGear(base,lv=0){
  const q=GEAR[base].q,[lo,hi]=GEAR_ROLL[q],fx=[];
  const keys=pickAffixKeys(affixCount(q));
  keys.forEach(k=>fx.push({k,v:affixRoll(k,q,GEAR[base].slot)}));
  const g={uid:++SAVE.gearUid,base,lv,roll:ri(lo,hi),fx};SAVE.gear.push(g);return g;
}
function rollGear(q){return pick(Object.keys(GEAR).filter(k=>GEAR[k].q===q&&!GEAR[k].off));}
function dropGear(q){return gearName(addGear(rollGear(q)))+`（${q}）`;}
// 身上生效的裝備（等級不足的不算）
// eq 是「欄位→裝備 uid」的對照；預覽時可以傳入假設的組合
function wornOf(id,eq){return Object.values(eq||{}).map(gearById).filter(g=>g&&lvOk(id,g.base));}
function setCountsOf(id,eq){const c={};wornOf(id,eq).forEach(g=>{const q=setKeyOf(g.base);c[q]=(c[q]||0)+1;});return c;}
function bonusOf(id,eq,noStore,noTal){
  const s={hp:0,atk:0,def:0,spd:0,crit:0,steal:0,dodge:0,dr:0,acc:0,pen:0,ccres:0};
  if(!noTal){const t=talentBonusOf(id);for(const k in t)s[k]=(s[k]||0)+t[k];} // 天賦（測試中；真人對戰不套用）
  if(!noTal){const t=cardBonusOf(id,eq);for(const k in t)s[k]=(s[k]||0)+t[k];} // 王卡（測試中；真人對戰不套用）
  if(!noStore){const t=storeBonusOf(id);for(const k in t)s[k]=(s[k]||0)+t[k];} // 存入角色加成（團隊賽不套用）
  wornOf(id,eq).forEach(g=>{const t=gearStats(g);for(const k in t)s[k]+=t[k];if(g.base==="noisecancel")s.noise=1;}); // noise：降噪電競耳機的戰鬥效果
  Object.entries(setCountsOf(id,eq)).forEach(([q,n])=>[2,3].forEach(k=>{if(n>=k)for(const st in SETS[q][k])s[st]+=SETS[q][k][st];}));
  if(SAVE.owned[id]){const f=fruitOf(id),g=gfruitOf(id);s.atk+=f.atk+g.atk*GFRUIT_GAIN;s.def+=f.def+g.def*GFRUIT_GAIN;s.spd+=f.spd+g.spd*GFRUIT_GAIN;} // 能力果實（含金色）
  return s;
}
function wornGear(id){const o=SAVE.owned[id];return o?wornOf(id,o.eq):[];}
function setCounts(id){const o=SAVE.owned[id];return o?setCountsOf(id,o.eq):{};}
function equipBonus(id,noStore,noTal){const o=SAVE.owned[id];return bonusOf(id,o&&o.eq,noStore,noTal);}
function setHtml(id){
  const c=setCounts(id),qs=Object.keys(c).filter(q=>c[q]>=1&&q!=="sig");
  if(!qs.length)return "";
  return `<div class="setb">${qs.map(q=>`<div><b class="r${SETS[q].cls||q}">${SETS[q].name}</b> ${Math.min(3,c[q])}/3　<span class="${c[q]>=2?"on":"off"}">2件：${statStr(SETS[q][2])}</span>　<span class="${c[q]>=3?"on":"off"}">3件：${statStr(SETS[q][3])}</span></div>`).join("")}</div>`;
}
function unequip(uid){const w=gearOwner(uid);if(w)Object.keys(SAVE.owned[w].eq).forEach(sl=>{if(SAVE.owned[w].eq[sl]===uid)delete SAVE.owned[w].eq[sl];});}
function equipTo(id,uid){
  const g=gearById(uid);if(!g||!canWear(id,g.base))return;
  if(!lvOk(id,g.base)){toast(`${CARDS[id].name} 等級不足（需 Lv.${GEAR_REQ[GEAR[g.base].q]}）`);return;}
  unequip(uid);const o=SAVE.owned[id];o.eq=o.eq||{};o.eq[GEAR[g.base].slot]=uid;
  save();SFX.click();toast(`${CARDS[id].name} 裝備了 ${GEAR[g.base].name}`);
}
// 角色卡片上點裝備欄：直接開「角色裝備調整」，停在那個角色的那一欄（可以邊看比較邊換）
function openSlot(id,sl){
  closeModal();FIT_CHAR=id;FIT_SLOT=sl;FIT_PICK=0;TEAM_OPEN=true;GEAR_MODE="fit";go("gear");
  const n=FIT_VIEW==="team"&&document.querySelector(".trow.open");if(n)n.scrollIntoView({block:"start"}); // 全隊總覽：捲到展開的那一列
}
// 裝備強度（戰力）：把數值（含品質浮動、強化、隨機詞條）加權成一個分數，方便排序比較。
// 權重：攻擊 3、防禦 3、速度 2.5、生命 0.5、暴擊 1.5、閃避 1.5、吸血 1（每 1% 算 1 點）
const POWER_W={atk:3,def:3,spd:2.5,hp:.5,crit:1.5,dodge:1.5,steal:1,dr:2,acc:1.5,pen:1.5,ccres:.5};
function gearPower(g){const t=gearStats(g);let p=0;for(const k in t)p+=(POWER_W[k]||0)*t[k];return Math.round(p);}
// 排序：強度／稀有度／強化等級／最新獲得；GEAR_ASC 為 true 時由低到高。選擇會記在這台裝置上
const GEAR_SORTS={power:"強度",rarity:"稀有度",roll:"品質%",lv:"強化等級",new:"最新獲得"};
let GEAR_SORT="power",GEAR_ASC=false;
try{const v=localStorage.getItem("jbts_gsort");if(v){const o=JSON.parse(v);if(GEAR_SORTS[o.k])GEAR_SORT=o.k;GEAR_ASC=!!o.asc;}}catch(e){}
function setGearSort(k){if(k===GEAR_SORT)GEAR_ASC=!GEAR_ASC;else{GEAR_SORT=k;GEAR_ASC=false;}
  try{localStorage.setItem("jbts_gsort",JSON.stringify({k:GEAR_SORT,asc:GEAR_ASC}));}catch(e){}SFX.click();render();}
function gearSort(a,b){
  const qa=GQ.indexOf(GEAR[a.base].q),qb=GQ.indexOf(GEAR[b.base].q);
  let d;
  if(GEAR_SORT==="power")d=gearPower(b)-gearPower(a)||qb-qa||b.lv-a.lv;
  else if(GEAR_SORT==="roll")d=(b.roll||100)-(a.roll||100)||qb-qa||gearPower(b)-gearPower(a);
  else if(GEAR_SORT==="lv")d=b.lv-a.lv||qb-qa||gearPower(b)-gearPower(a);
  else if(GEAR_SORT==="new")d=b.uid-a.uid;
  else d=qb-qa||b.lv-a.lv||gearPower(b)-gearPower(a);
  d=d||a.uid-b.uid;
  return GEAR_ASC?-d:d;
}
// 角色裝備調整的「簡化清單／顯示品質」，跟倉庫、強化轉移各算各的
let FIT_SIMPLE=false,FIT_SQ=false;
try{FIT_SIMPLE=localStorage.getItem("jbts_fsimple")==="1";FIT_SQ=localStorage.getItem("jbts_fsq")==="1";}catch(e){}
function toggleFitSimple(){FIT_SIMPLE=!FIT_SIMPLE;try{localStorage.setItem("jbts_fsimple",FIT_SIMPLE?"1":"0");}catch(e){}SFX.click();render();}
function toggleFitSq(){FIT_SQ=!FIT_SQ;try{localStorage.setItem("jbts_fsq",FIT_SQ?"1":"0");}catch(e){}SFX.click();render();}
function fitSimpleBar(){
  return `<div class="filters" style="justify-content:flex-end"><button class="${FIT_SIMPLE?"on":""}" onclick="toggleFitSimple()">${FIT_SIMPLE?"✓ ":""}簡化清單</button>${FIT_SIMPLE?`<button class="${FIT_SQ?"on":""}" onclick="toggleFitSq()">${FIT_SQ?"✓ ":""}顯示品質</button>`:""}</div>`;
}
function sortBar(fit,then=""){
  const sorts=Object.entries(GEAR_SORTS).map(([k,l])=>`<button class="${GEAR_SORT===k?"on":""}" onclick="setGearSort('${k}');${then}">${fit&&k==="power"?"提升":l}${GEAR_SORT===k?(GEAR_ASC?" ↑":" ↓"):""}</button>`).join("");
  return `<div class="filters sortbar"><span class="small dim" style="align-self:center">排序：</span>${sorts}</div>`;
}
// 倉庫的「簡化清單」開關放在清單上方，直接看得到（強化轉移另外有自己的一個）
function simpleBar(){
  return `<span class="bagopts"><button class="mini ${GEAR_SIMPLE?"on":""}" onclick="toggleGearSimple()">${GEAR_SIMPLE?"✓ ":""}簡化清單</button>${GEAR_SIMPLE?`<button class="mini ${GEAR_SQ?"on":""}" onclick="toggleGearSq()">${GEAR_SQ?"✓ ":""}顯示品質</button>`:""}</span>`;
}
// 簡化清單：只列合計素質（gearStats 本來就含詞條），不重複列詞條、品質、部位、職業；點開詳情看得到完整資料。記在這台裝置上
let GEAR_SIMPLE=false;
try{GEAR_SIMPLE=localStorage.getItem("jbts_gsimple")==="1";}catch(e){}
function toggleGearSimple(){GEAR_SIMPLE=!GEAR_SIMPLE;try{localStorage.setItem("jbts_gsimple",GEAR_SIMPLE?"1":"0");}catch(e){}SFX.click();render();}
// 簡化清單下要不要顯示「品質 xx%」（預設不顯示）；完整清單一律顯示
let GEAR_SQ=false;
try{GEAR_SQ=localStorage.getItem("jbts_gsq")==="1";}catch(e){}
function toggleGearSq(){GEAR_SQ=!GEAR_SQ;try{localStorage.setItem("jbts_gsq",GEAR_SQ?"1":"0");}catch(e){}SFX.click();render();}
const showGearQ=()=>!GEAR_SIMPLE||GEAR_SQ;
// 簡化清單下，名稱旁保留好詞條的記號：💎 稀有詞條、🌟 滿值詞條
function fxMark(g,on=GEAR_SIMPLE){
  if(!on)return "";
  const q=GEAR[g.base].q,sl=GEAR[g.base].slot,fx=g.fx||[];
  const rare=fx.some(f=>!f.oc&&f.v>affixSpan(f.k,q,sl)[1]),max=fx.some(f=>{const t=affixTop(f.k,q,sl);return !f.oc&&t&&f.v===t;});
  return `${rare?` <span title="有稀有詞條">💎</span>`:""}${max?` <span title="有滿值詞條">🌟</span>`:""}`;
}
const lockMark=g=>g.lock?` <span title="已上鎖">🔒</span>`:""; // 上鎖的裝備不能分解、一鍵售出、拿去兌換或合成
function toggleGearLock(uid){const g=gearById(uid);if(!g)return;if(g.lock)delete g.lock;else g.lock=1;save();SFX.click();openGear(uid);render();}
// 裝備勾選（⚙ 設定開啟才出現）：暫時做記號方便找裝備，不存檔、不影響分解與合成
const GMARK=new Set();
let GMARK_ONLY=false;
const gmarkOn=()=>document.body.classList.contains("gmark");
const markBtn=g=>gmarkOn()?`<button class="gmk ${GMARK.has(g.uid)?"on":""}" title="勾選／取消勾選" onclick="event.stopPropagation();toggleMarkGear(${g.uid},this)">${GMARK.has(g.uid)?"✔":""}</button>`:"";
function toggleMarkGear(uid,el){
  const on=!GMARK.delete(uid);if(on)GMARK.add(uid);
  el.classList.toggle("on",on);el.textContent=on?"✔":"";SFX.click();
  if(el.closest("#view")&&VIEW==="gear"&&GEAR_MODE==="bag")render(); // 更新「只看勾選」的件數與清單
}
function gearCard(g,onclick){
  const G=GEAR[g.base],w=gearOwner(g.uid);
  return `<div class="gcard ${G.q} ${g.lv>=ENH_OC?"oc20":""}" onclick="${onclick}">${g.lv>=ENH_OC?`<span class="ocb">⚡超頻</span>`:""}${g.lv?`<span class="lv ${g.lv>=ENH_MAX?"max":g.lv>=7?"hi":""}">+${g.lv}</span>`:""}${markBtn(g)}<div class="gi">${gearImg(g.base)}</div>
    <div class="gn r${G.q}">${qTag(G.q)}${G.name}${fxMark(g)}${lockMark(g)}</div><div class="small">${statStr(gearStats(g))}</div>${!GEAR_SIMPLE&&g.fx&&g.fx.length?`<div class="gfx">${fxStr(g)}</div>`:""}
    ${GEAR_SIMPLE?"":`<div class="small dim">${GQ_NAME[G.q]}・${SLOTS[G.slot]}・${gearCls(g.base)} ${reqTag(null,g.base)}</div>`}<div class="small gpow">⚡ 強度 ${gearPower(g)}${showGearQ()?`・品質 ${g.roll||100}%`:""}</div>${w?`<div class="who">👤 ${CARDS[w].name}</div>`:""}</div>`;
}

// 倉庫清單：一件一行
// o 可以覆寫點擊動作、簡化清單開關、附註文字、是否不可選（強化轉移的清單共用這個格式）
function bagRow(g,o={}){
  const G=GEAR[g.base],w=gearOwner(g.uid),simple=o.simple??GEAR_SIMPLE,sq=o.sq??(!simple||GEAR_SQ);
  return `<div class="frow brow ${G.q}${o.off?" cant":""}" ${o.off?"":`onclick="${o.click||`openGear(${g.uid})`}"`}>
    ${markBtn(g)}<div class="gi">${gearImg(g.base)}</div>
    <div class="fm"><div>${gearLine(g)}${fxMark(g,simple)}${lockMark(g)}${g.lv>=ENH_OC?` <span class="small" style="color:#ff8fab">⚡超頻</span>`:""}</div><div class="small">${statStr(gearStats(g))}</div>${!simple&&g.fx&&g.fx.length?`<div class="small gfx">${fxStr(g)}</div>`:""}
      ${simple||o.bare?"":`<div class="small dim">${SLOTS[G.slot]}・${gearCls(g.base)} ${reqTag(null,g.base)}</div>`}${o.note?`<div class="small dim">${o.note}</div>`:""}</div>
    <div class="fr small"><div class="gpow">⚡${gearPower(g)}</div>${sq?`<div class="dim">品質 ${g.roll||100}%</div>`:""}${w?`<div style="color:var(--green)">👤${CARDS[w].name}</div>`:""}</div></div>`;
}

/* ===== 角色裝備調整區：看倉庫與角色，預覽穿上之後的素質 ===== */
let GEAR_MODE="bag",FIT_CHAR="",FIT_SLOT="weapon",FIT_PICK=0;
function modeToggle(){
  return `<div class="filters" style="margin-top:0"><button class="${GEAR_MODE==="bag"?"on":""}" onclick="GEAR_MODE='bag';render()">📦 倉庫(強化區)</button>
    <button class="${GEAR_MODE==="xfer"?"on":""}" onclick="GEAR_MODE='xfer';render()">🔁 強化轉移</button>
    <button class="${GEAR_MODE==="fit"?"on":""}" onclick="GEAR_MODE='fit';render()">🧍 角色裝備調整</button>
    <button class="${GEAR_MODE==="dex"?"on":""}" onclick="GEAR_MODE='dex';render()">📖 裝備圖鑑</button></div>`;
}
// 角色的最終素質（基礎＋等級＋星數＋突破＋裝備＋套裝）；eq 可以傳入假設的裝備組合來預覽
function fitStats(id,eq){
  const o=SAVE.owned[id],s=cardStats(id,o.stars,lvScale(id),brOf(id),rbOf(id)),b=bonusOf(id,eq);
  return {hp:s.maxHp+b.hp,atk:s.atk+b.atk,def:s.def+b.def,spd:s.spd+b.spd,crit:b.crit,steal:b.steal,dodge:b.dodge,dr:b.dr,acc:b.acc,pen:b.pen,ccres:b.ccres};
}
const FIT_ROWS=["hp","atk","def","spd","crit","steal","dodge","dr","acc","pen","ccres"].map(k=>[k,(["acc","pen","ccres"].includes(k)?"":stIcon(k))+`<span class="st-${k}">${ST_LBL[k]}</span>`]);
// 角色戰力（含套裝；eq 可傳入假設的裝備組合）
function fitPow(id,eq){const s=fitStats(id,eq);let p=0;for(const k in s)p+=(POWER_W[k]||0)*s[k];return Math.round(p);}
// 換裝後套裝效果的變化：失去（紅）／湊成（綠）
function setNote(id,a,b){
  const ca=setCountsOf(id,a),cb=setCountsOf(id,b),out=[];
  Object.keys({...ca,...cb}).forEach(q=>[2,3].forEach(k=>{const x=(ca[q]||0)>=k,y=(cb[q]||0)>=k;
    if(x&&!y)out.push(`<span class="dneg">⚠ 失去${SETS[q].name}${k}件效果</span>`);else if(y&&!x)out.push(`<span class="dpos">✨ 湊成${SETS[q].name}${k}件效果</span>`);}));
  return out.join(" ");
}
const dpTxt=d=>d>0?`▲${d}`:d<0?`▼${-d}`:"±0";
function fitStatHtml(cur,nw){
  return `<div class="statgrid">${FIT_ROWS.map(([k,l])=>{
    const pct=ST_PCT[k]?"%":"",c=cur[k],n=nw?nw[k]:c,d=n-c;
    if(ST_PCT[k]&&!c&&!n)return "";
    return `<div class="stcell"><span class="dim small">${l}</span><b>${n}${pct}</b>${nw&&d?`<span class="${d>0?"dpos":"dneg"} small">${d>0?"▲+":"▼"}${Math.abs(d)}${pct}</span>`:""}</div>`;}).join("")}</div>`;
}

/* ===== 裝備圖鑑：35 件裝備全部展示（沒拿過的也看得到），點開看詳細資料與取得方式 ===== */
let DEX_Q="";
const GET_HOW={
  N:"商店直購（🪙10）、📦裝備補給箱、練功房第 1～4 關掉落",
  R:"商店直購（🪙25）、📦裝備補給箱、競技場、練功房掉落",
  SR:"商店直購（🪙70）、📦／🎁裝備箱、章節魔王、深淵守門者",
  SSR:"📦裝備補給箱（1%）、🎁黃金裝備箱（8%）、主線章節魔王、深淵守門者",
  UR:"🎁黃金裝備箱（2%）、第 5 章以後的章節魔王（6%）、深淵 D20 以下的守門者（5%）",
  EX:"只有對應的支線魔王會掉：首次討伐必掉，之後每次 2%"
};
function dexOwned(k){const l=SAVE.gear.filter(g=>g.base===k);return {n:l.length,best:l.reduce((a,g)=>Math.max(a,g.lv),-1)};}
// 隨機詞條數值表：直接讀 affixSpan，數值調整後會自動同步
function affixTable(){
  const qs=GQ.filter(q=>q!=="N"),cell="padding:3px 8px;text-align:center;border:1px solid var(--line,#444)";
  const cnt={R:"0～1",SR:"1",SSR:"1～2",UR:"2～3",EX:"3"};
  return `<details class="panel"><summary><b>📋 隨機詞條數值表</b></summary>
    <div style="overflow-x:auto;margin-top:8px"><table class="small" style="border-collapse:collapse;width:100%">
    <tr><th style="${cell}">詞條</th>${qs.map(q=>`<th style="${cell}" class="r${q}">${q}</th>`).join("")}</tr>
    ${Object.keys(AFFIX).map(k=>`<tr><td style="${cell}">${AFFIX[k].n}</td>${qs.map(q=>{const [a,b]=affixSpan(k,q),p=AFFIX[k].pct?"%":"";return `<td style="${cell}">${a===b?a:a+"～"+b}${p}</td>`;}).join("")}</tr>`).join("")}
    <tr><td style="${cell}">詞條數量</td>${qs.map(q=>`<td style="${cell}">${cnt[q]} 條</td>`).join("")}</tr></table></div>
    <p class="dim small" style="margin:6px 0 0">數值是固定加值，不吃強化；頭部和鞋子的詞條數值範圍減半（上下限各除以 2、四捨五入、最小 1）。普通（N）裝備沒有詞條。骰到該欄最大值會顯示 🌟 發光；另有 ${Math.round(AFFIX_RARE*100)}% 機率出現 💎 稀有詞條，數值為該欄最大值 +1（百分比 +1%、數字 +1）。</p></details>`;
}
function viewDex(){
  const keys=Object.keys(GEAR).filter(k=>dexOwned(k).n||(!LOCKED_SLOTS[GEAR[k].slot]&&(!GEAR[k].test||s3Test())&&(!GEAR[k].dark||darkOpen())&&!(GEAR[k].slot==="helmet"&&GEAR[k].off&&!GEAR[k].dark&&!itemBoxOf(k)))).sort((a,b)=>GQ.indexOf(GEAR[a].q)-GQ.indexOf(GEAR[b].q)||Object.keys(SLOTS).indexOf(GEAR[a].slot)-Object.keys(SLOTS).indexOf(GEAR[b].slot));
  const have=keys.filter(k=>dexOwned(k).n).length,show=keys.filter(k=>!DEX_Q||GEAR[k].q===DEX_Q);
  return `<h2>裝備</h2>${modeToggle()}
  <div class="panel"><b>圖鑑收集 ${have}／${keys.length} 種</b><div class="ratebar"><i style="width:${have/keys.length*100}%"></i></div>
    <span class="dim small">倉庫裡有的會亮起來，沒有的顯示成暗色，點開可以看詳細資料和取得方式。</span></div>
  ${affixTable()}
  <div class="filters"><button class="${DEX_Q?"":"on"}" onclick="DEX_Q='';render()">全部（${keys.length}）</button>${GQ.map(q=>`<button class="${DEX_Q===q?"on":""}" onclick="DEX_Q='${q}';render()">${q}（${keys.filter(k=>GEAR[k].q===q).length}）</button>`).join("")}</div>
  <div class="ggrid">${show.map(k=>{const G=GEAR[k],o=dexOwned(k);
    return `<div class="gcard ${G.q} ${o.n?"":"dexlock"}" onclick="openDex('${k}')">${o.n?`<span class="lv" style="color:var(--green)">×${o.n}</span>`:""}
      <div class="gi">${gearImg(k)}</div><div class="gn r${G.q}">${qTag(G.q)}${G.name}</div><div class="small">${statStr(G.st)}</div>
      <div class="small dim">${GQ_NAME[G.q]}・${SLOTS[G.slot]}・${gearCls(k)} ${reqTag(null,k)}</div>${o.n?"":`<div class="small dim">未擁有</div>`}</div>`;}).join("")}</div>
  <h3 style="margin-top:18px">🧩 套裝效果</h3>
  <p class="dim small" style="margin-top:0">同稀有度的裝備（任意部位）穿 2 件、3 件有額外效果（3 件會同時拿到 2 件的效果）。</p>
  <div class="panel small">${GQ.map(q=>`<div style="margin-bottom:6px"><b class="r${q}">${GQ_NAME[q]}・${SETS[q].name}</b>　2 件：${statStr(SETS[q][2])}　3 件：${statStr(SETS[q][3])}${q==="EX"?`<div class="small dim">不含永夜王冠、霸主金袍、終焉鎖鏈（這三件算「${SETS.throne.name}」）</div>`:""}</div>`).join("")}
    <div style="margin-bottom:6px"><b class="rEX">魔王專屬・${SETS.throne.name}</b>　2 件：${statStr(SETS.throne[2])}　3 件：${statStr(SETS.throne[3])}<div class="small dim">永夜王冠（飾品）＋霸主金袍（防具）＋終焉鎖鏈（武器），來自永夜帝王、天命霸主、終焉行者</div></div></div>
  <h3 style="margin-top:18px">📖 裝備素質說明</h3>
  <div class="panel small">${STAT_HELP.map(([l,t])=>`<div style="margin-bottom:6px"><b>${l}</b>　${t}</div>`).join("")}</div>
  <h3 style="margin-top:18px">🎲 裝備浮動屬性說明</h3>
  <div class="panel small">
    <div style="margin-bottom:8px"><b>① 品質浮動</b>　每件裝備獲得時會骰一個「品質」，基礎數值（生命、攻擊、防禦、速度）乘上這個百分比，在範圍內每個整數機率相同。同一種裝備可能強弱不同，裝備詳情會顯示品質。</div>
    <div style="margin-bottom:8px">${GQ.map(q=>`<span class="r${q}" style="margin-right:12px"><b>${q}</b> ${GEAR_ROLL[q][0]}%～${GEAR_ROLL[q][1]}%</span>`).join("")}</div>
    <div style="margin-bottom:8px"><b>② 強化加成</b>　最終數值 = 基礎 × 品質 × 強化。+1～+${ENH_MAX} 每級 +8%；SSR 以上可以進入超頻區（+${ENH_MAX+1}～+${ENH_OC}），每級 +3.5%。</div>
    <div style="margin-bottom:8px"><b>③ 隨機詞條</b>　N 沒有詞條；R 有 0～1 條（30% 有）、SR 1 條、SSR 1～2 條（50% 兩條）、UR 2～3 條（30% 三條）、EX 固定 3 條，種類不重複。詞條是固定加值，<b>不吃品質也不吃強化</b>；稀有度越高，每條的數值範圍越大（數值表見上方「隨機詞條數值表」）。</div>
    <div style="margin-bottom:8px"><b>④ 詞條數值分布</b>　數值多半落在範圍中間：最低 2%、偏低 13%、中間 70%、偏高 13%、最高 2%。骰到該欄最大值會顯示 <span class="fxmax">🌟</span> 發光。</div>
    <div style="margin-bottom:8px"><b>⑤ 稀有詞條</b>　每條詞條有 ${Math.round(AFFIX_RARE*100)}% 機率變成 <span class="fxrare">💎</span> 稀有詞條，數值為該欄最大值 +1（百分比 +1%、數字 +1）。</div>
    <div><b>⑥ 出現機率</b>　8 種詞條機會相同，只有「吸血」被抽到的機率是其他的一半。EX 魔王專屬裝備的詞條也是隨機的。</div>
  </div>`;
}
const STAT_HELP=[
  [stIcon("hp")+"生命","角色的血量。歸零就倒下，裝備的生命是直接加上去的固定數值。"],
  [stIcon("atk")+"攻擊","決定造成的傷害。每次攻擊的傷害會在 90%～110% 之間浮動。"],
  [stIcon("def")+"防禦","每 1 點防禦會抵銷 0.7 點受到的傷害（無視防禦的攻擊不受影響）。傷害最低仍有 1 點。"],
  [stIcon("spd")+"速度","決定每回合的行動順序，速度高的先出手。部分技能（例如刺客的背刺）也會比較雙方速度。"],
  [stIcon("crit")+"暴擊","每次攻擊多出的暴擊機率（%），基礎是 8%，會與職業加成累加。暴擊傷害為 1.5 倍。"],
  [stIcon("steal")+"吸血","攻擊命中後，把造成傷害的一部分（%）轉成自己的生命。有「吸血減免」的魔王會讓吸血效果打折。"],
  [stIcon("dodge")+"閃避","被攻擊時完全閃過的機率（%），閃過就不受任何傷害，總閃避率上限 50%。無視防禦的攻擊和固定傷害閃不掉。"],
  [stIcon("dr")+"減傷","受到的傷害再減少一定比例（%），上限 30%。無視防禦的攻擊不受影響。"]
];

function openDex(k){
  const G=GEAR[k],o=dexOwned(k),[lo,hi]=GEAR_ROLL[G.q],m=AFFIX_MULT[G.q];
  const rng=Object.keys(G.st).map(s=>{const a=Math.max(1,Math.round(G.st[s]*lo/100)),b=Math.max(1,Math.round(G.st[s]*hi/100));return stChip(s,a===b?a:a+"～"+b);}).join(" ");
  const max=Object.keys(G.st).map(s=>stChip(s,Math.max(1,Math.round(G.st[s]*(1+.08*ENH_MAX))))).join(" ");
  const cnt={N:"0 條",R:"0～1 條",SR:"1 條",SSR:"1～2 條",UR:"2～3 條",EX:"3 條"}[G.q];
  const aff=Object.entries(AFFIX).map(([a,A])=>{const [x,y]=affixSpan(a,G.q,G.slot);return `${A.n} +${x===y?x:x+"～"+y}${A.pct?"%":""}`;}).join("、");
  const boss=Object.keys(BOSS_DROP).find(b=>BOSS_DROP[b]===k);
  openModal(`<div class="detail"><div class="bigicon fx-${G.q}">${gearImg(k)}</div><div style="flex:1">
    <div class="r${G.q}">${G.q}（${GQ_NAME[G.q]}）・${SLOTS[G.slot]}</div><h2 style="margin:2px 0">${qTag(G.q)}${G.name}</h2>
    <div class="small">${o.n?`倉庫裡有 <b>${o.n}</b> 件，最高 +${o.best}`:`<span class="dim">倉庫裡還沒有</span>`}</div>
    <div class="small dim">可裝備：${gearCls(k)}・穿戴等級 Lv.${GEAR_REQ[G.q]}</div></div></div>
    ${G.note?`<div class="sk"><b>🎧 專屬效果</b><br>${G.note}</div>`:""}
    <div class="sk"><b>📊 數值</b><br>基礎：${statStr(G.st)}<br>品質浮動（${lo}%～${hi}%）：${rng}<br>強化到 +${ENH_MAX}：${max}（以 100% 品質計）</div>
    <div class="sk"><b>✦ 隨機詞條</b>（${cnt}）<br><span class="small">${aff}</span></div>
    <div class="sk"><b>🧩 套裝</b>：${SETS[setKeyOf(k)].name}<br>2 件：${statStr(SETS[setKeyOf(k)][2])}　3 件：${statStr(SETS[setKeyOf(k)][3])}</div>
    <div class="sk"><b>🎁 怎麼取得</b><br>${(ds=>ds.length?ds.map(([Z,d])=>`🥚 恐龍蛋專區${Z.n} ${dinoN(Z)} 關全部通過時有 ${Math.round(d[1]*100)}% 機率掉落（包含在每天 ${Z.daily} 次獎勵內）`).join("<br>")+(itemBoxOf(k)?`<br>${itemBoxOf(k).icon} 商店的${itemBoxOf(k).name}抽取`:""):G.dark?darkDropText(k):itemBoxOf(k)?`${itemBoxOf(k).icon} 商店的${itemBoxOf(k).name}抽取`:G.off?"尚未開放取得":GET_HOW[G.q])(DINO_ZONES.filter(Z=>Z.open&&Z.drop).map(Z=>[Z,Z.drop.find(x=>x[0]===k)]).filter(x=>x[1]))}${boss?`<br><b class="rEX">掉落自：${MONSTERS[boss].name}</b>`:""}</div>
    <div class="row" style="margin-top:12px">${GEAR_PRICE[G.q]&&!G.off?`<button class="gold" onclick="closeModal();SHOP_TAB='gear';go('shop')">🛒 去商店</button>`:""}<button onclick="closeModal()" style="margin-left:auto">關閉</button></div>`);
}
let FIT_ALL=false; // 清單預設只列目前角色穿得上的
function fitSel(id){
  const el=document.querySelector(".fitchars"),x=el?el.scrollLeft:0;
  FIT_CHAR=id;FIT_PICK=0;SFX.click();render();
  const n=document.querySelector(".fitchars");if(n)n.scrollLeft=x;
}
function fitSlot(sl){FIT_SLOT=sl;FIT_PICK=0;SFX.click();render();}
function fitPick(uid){
  if(!gearById(uid))return;
  FIT_PICK=FIT_PICK===uid?0:uid;SFX.click();render();
}
function fitEquip(){if(!FIT_PICK)return;equipTo(FIT_CHAR,FIT_PICK);FIT_PICK=0;render();}
function fitTakeOff(sl){const o=SAVE.owned[FIT_CHAR];if(o&&o.eq){delete o.eq[sl];save();}FIT_PICK=0;SFX.click();render();}
// 一鍵卸下：目前角色身上的裝備全部放回倉庫
function fitTakeAll(){const o=SAVE.owned[FIT_CHAR];if(!o||!o.eq||!Object.keys(o.eq).length)return;o.eq={};save();FIT_PICK=0;SFX.click();toast(`${CARDS[FIT_CHAR].name} 的裝備全部卸下了`);render();}
// 兩組素質的差異，只列有變動的
function fitDiff(a,b){
  return FIT_ROWS.map(([k,l])=>{const d=b[k]-a[k];if(!d)return "";return `<span class="${d>0?"dpos":"dneg"}">${l}${d>0?"▲":"▼"}${Math.abs(d)}${ST_PCT[k]?"%":""}</span>`;}).join(" ");
}
function fitWhy(id,g){return !canWear(id,g.base)?(GEAR[g.base].who?"限定角色":"職業不符"):!lvOk(id,g.base)?`需 Lv.${GEAR_REQ[GEAR[g.base].q]}`:"";}
function gearLine(g){const G=GEAR[g.base];return `${qTag(G.q)}<b class="r${G.q}">${G.name}</b>${g.lv?` <b style="color:var(--gold)">+${g.lv}</b>`:""}`;}
function fitRow(id,eq,cur,g,dp){
  const sl=FIT_SLOT,isCur=eq[sl]===g.uid,w=gearOwner(g.uid),why=fitWhy(id,g),ne={...eq,[sl]:g.uid};
  const diff=isCur?`<span class="dpos">✔ 穿著中</span>`:why?`<span class="dneg">✕ ${why}</span>`:(fitDiff(cur,fitStats(id,ne))||`<span class="dim">素質不變</span>`)+" "+setNote(id,eq,ne);
  return `<div class="frow ${FIT_PICK===g.uid?"sel":""} ${why?"cant":""} ${isCur?"cur":""}" onclick="fitPick(${g.uid})">
    <div class="gi">${gearImg(g.base)}</div>
    <div class="fm"><div>${gearLine(g)}</div><div class="small fd">${diff}</div></div>
    <div class="fr small">${isCur||why?"":`<div class="gpow fpd ${dp>0?"dpos":dp<0?"dneg":""}">⚡${dpTxt(dp)}</div>`}${w&&w!==id?`<div style="color:var(--gold)">👤${CARDS[w].name}</div>`:""}</div></div>`;
}
// 固定在畫面下方的比較列：目前穿的 → 點到的那件
function fitBar(id,eq,cur){
  const g=FIT_PICK&&gearById(FIT_PICK);
  if(!g||GEAR[g.base].slot!==FIT_SLOT){FIT_PICK=0;return "";}
  const old=gearById(eq[FIT_SLOT]),isCur=eq[FIT_SLOT]===g.uid,why=fitWhy(id,g),w=gearOwner(g.uid);
  const nw=isCur||why?null:fitStats(id,{...eq,[FIT_SLOT]:g.uid});
  const side=(label,x)=>`<div class="fcmp"><div class="small dim">${label}</div>${x?`<div>${gearLine(x)}${fxMark(x,FIT_SIMPLE)}</div><div class="small">${statStr(gearStats(x))}</div>${!FIT_SIMPLE&&x.fx&&x.fx.length?`<div class="small gfx">${fxStr(x)}</div>`:""}${(!FIT_SIMPLE||FIT_SQ)?`<div class="small dim">品質 ${x.roll||100}%</div>`:""}`:`<div class="dim">（空）</div>`}</div>`;
  const rows=nw?FIT_ROWS.filter(([k])=>cur[k]!==nw[k]).map(([k,l])=>{const d=nw[k]-cur[k],p=ST_PCT[k]?"%":"";return `<tr><td>${l}</td><td>${cur[k]}${p}</td><td>→</td><td><b>${nw[k]}${p}</b></td><td class="${d>0?"dpos":"dneg"}">${d>0?"▲":"▼"}${Math.abs(d)}${p}</td></tr>`;}).join(""):"";
  const dp=nw?fitPow(id,{...eq,[FIT_SLOT]:g.uid})-fitPow(id,eq):0,sn=nw?setNote(id,eq,{...eq,[FIT_SLOT]:g.uid}):"";
  return `<div class="fitbar">
    <div class="fcmps">${isCur?side("目前穿著",g):side("目前穿著",old)+side("換成",g)}</div>
    ${nw?`<table class="fcmpt">${rows||`<tr><td class="dim">素質不變</td></tr>`}</table><div class="small">${sn?sn+"　":""}角色戰力 <b class="${dp>0?"dpos":dp<0?"dneg":""}">⚡${dpTxt(dp)}</b></div>`:""}
    ${why?`<div class="small dneg">✕ ${CARDS[id].name} ${why}</div>`:""}
    ${!isCur&&w&&w!==id?`<div class="small" style="color:var(--gold)">👤 ${CARDS[w].name} 穿著中，穿上會從他身上拿走</div>`:""}
    <div class="row" style="margin-top:6px">${isCur?`<button class="pri" onclick="fitTakeOff('${FIT_SLOT}')">卸下</button>`:`<button class="pri" onclick="fitEquip()" ${why?"disabled":""}>✅ 穿上</button>`}
      <button onclick="openGear(${g.uid})">🔨 詳情／強化</button><button style="margin-left:auto" onclick="FIT_PICK=0;render()">關閉</button></div></div>`;
}
/* ----- 四種版面（清單／格子／全隊總覽／紙娃娃）：素質、穿脫、比較列都共用，只有排列方式不同。選擇記在這台裝置上 ----- */
const FIT_VIEWS={list:"📋 清單",grid:"🔲 格子",team:"👥 全隊總覽",doll:"🧍 紙娃娃"};
let FIT_VIEW="list",TEAM_OPEN=false;
try{const v=localStorage.getItem("jbts_fitview");if(FIT_VIEWS[v])FIT_VIEW=v;}catch(e){}
function setFitView(k){FIT_VIEW=k;FIT_PICK=0;TEAM_OPEN=false;try{localStorage.setItem("jbts_fitview",k);}catch(e){}SFX.click();render();}
function viewBar(){return `<div class="filters fviews"><span class="small dim" style="align-self:center">版面：</span>${Object.entries(FIT_VIEWS).map(([k,l])=>`<button class="${FIT_VIEW===k?"on":""}" onclick="setFitView('${k}')">${l}</button>`).join("")}</div>`;}
// 角色排序：出戰的在前，再依稀有度
function fitChars(){return Object.keys(SAVE.owned).sort((a,b)=>(SAVE.team.includes(b)?1:0)-(SAVE.team.includes(a)?1:0)||R_ORDER[CARDS[a].r]-R_ORDER[CARDS[b].r]||a.localeCompare(b));}
function charStrip(id){
  const mini=c=>{const e=SAVE.owned[c].eq||{};return slotsOf(c).map(sl=>{const g=gearById(e[sl]);return `<i class="${g?GEAR[g.base].q:""}">${g?gearImg(g.base):""}</i>`;}).join("");};
  return `<div class="fitchars">${fitChars().map(c=>`<div class="fchar ${c===id?"on":""}" onclick="fitSel('${c}')"><div class="av">${avatar(c)}</div>
    <div class="fn">${CARDS[c].name}</div><div class="small dim">Lv.${lvOf(c)}${SAVE.team.includes(c)?" <span style='color:var(--red)'>出戰</span>":""}</div><div class="fmini">${mini(c)}</div></div>`).join("")}</div>`;
}
function fitActions(){const e=(SAVE.owned[FIT_CHAR]||{}).eq||{};return `<button class="mini" style="margin-left:auto" onclick="openBest()">✨ 一鍵最佳</button><button class="mini" onclick="fitTakeAll()" ${Object.keys(e).length?"":"disabled"}>⏏ 一鍵卸下</button><button class="mini gold" onclick="openMove()">⇄ 交給其他角色</button>`;}
function fitSlotBtn(id,eq,sl){
  const g=gearById(eq[sl]);
  return `<div class="gslot ${g?"has "+GEAR[g.base].q:""} ${FIT_SLOT===sl?"fitsel":""}" onclick="fitSlot('${sl}')"><div class="small dim">${SLOTS[sl]}</div>
    <div class="gi">${g?gearImg(g.base):"＋"}</div>${g?`<div class="fsn r${GEAR[g.base].q}">${GEAR[g.base].name}${g.lv?" +"+g.lv:""}</div>${lvOk(id,g.base)?"":`<div class="req bad">需 Lv.${GEAR_REQ[GEAR[g.base].q]}</div>`}`:""}</div>`;
}
function fitNow(cur){return `<div class="small fnow">${FIT_ROWS.filter(([k])=>!ST_PCT[k]||cur[k]).map(([k,l])=>`<span>${l} <b>${cur[k]}${ST_PCT[k]?"%":""}</b></span>`).join("")}</div>`;}
// 格子版的一格：圖示、稀有度、強化等級、戰力升降
function fitTile(id,eq,g,dp){
  const G=GEAR[g.base],isCur=eq[FIT_SLOT]===g.uid,w=gearOwner(g.uid),why=fitWhy(id,g);
  const foot=isCur?`<span class="dpos">✔ 穿著</span>`:why?`<span class="dneg">✕ ${why}</span>`:`<b class="${dp>0?"dpos":dp<0?"dneg":""}">${dpTxt(dp)}</b>`;
  return `<div class="ftile ${G.q} ${FIT_PICK===g.uid?"sel":""} ${why?"cant":""} ${isCur?"cur":""}" onclick="fitPick(${g.uid})" title="${G.name}">
    <span class="tq r${G.q}">${G.q}</span>${g.lv?`<span class="tlv">+${g.lv}</span>`:""}<div class="gi">${gearImg(g.base)}</div>
    <div class="small">${foot}</div>${w&&w!==id?`<div class="twho">👤${CARDS[w].name}</div>`:""}</div>`;
}
// 目前欄位的裝備清單（含標題、隱藏開關、排序）；tiles=true 排成格子
function fitItems(id,eq,cur,tiles){
  if(!slotsOf(id).includes(FIT_SLOT))FIT_SLOT="weapon"; // 換到沒有專屬欄的角色
  const all=SAVE.gear.filter(g=>GEAR[g.base].slot===FIT_SLOT).sort(gearSort);
  const curP=fitPow(id,eq),gain={};all.forEach(g=>{gain[g.uid]=fitWhy(id,g)?-1e9:eq[FIT_SLOT]===g.uid?0:fitPow(id,{...eq,[FIT_SLOT]:g.uid})-curP;});
  const list=all.filter(g=>FIT_ALL||!fitWhy(id,g)||eq[FIT_SLOT]===g.uid),hidden=all.length-all.filter(g=>!fitWhy(id,g)||eq[FIT_SLOT]===g.uid).length;
  if(GEAR_SORT==="power")list.sort((a,b)=>(GEAR_ASC?-1:1)*(gain[b.uid]-gain[a.uid])||gearSort(a,b));
  const items=list.map(g=>tiles?fitTile(id,eq,g,gain[g.uid]):fitRow(id,eq,cur,g,gain[g.uid])).join("");
  return `<div class="row" style="margin-top:10px;align-items:center"><b>📦 ${SLOTS[FIT_SLOT]}（${list.length} 件）</b>
    ${eq[FIT_SLOT]?`<button class="mini" style="margin-left:8px" onclick="fitTakeOff('${FIT_SLOT}')">卸下目前的${SLOTS[FIT_SLOT]}</button>`:""}
    ${hidden||FIT_ALL?`<button class="mini" style="margin-left:auto" onclick="FIT_ALL=!FIT_ALL;render()">${FIT_ALL?"隱藏穿不了的":`顯示穿不了的（${hidden}）`}</button>`:""}</div>
  ${sortBar(true)}
  ${fitSimpleBar()}
  ${items?`<div class="${tiles?"ftiles":"flist"}">${items}</div>`:`<span class="dim">${!all.length&&!Object.entries(GEAR).some(([k,G])=>G.slot===FIT_SLOT&&(!G.off||itemBoxOf(k)))?`目前還沒有可以取得的${SLOTS[FIT_SLOT]}裝備。`:`沒有 ${CARDS[id].name} 穿得上的${SLOTS[FIT_SLOT]}。去「商店」買，或打倒敵人掉落。`}</span>`}`;
}
// 清單版與格子版：上方角色列＋固定的欄位區
function fitClassic(id,eq,cur,tiles){
  return `${charStrip(id)}
  <div class="fithead">
    <div class="row" style="align-items:center;gap:8px"><b class="r${CARDS[id].r}">${CARDS[id].name}</b>${clsTag(id)}<span class="small dim">Lv.${lvOf(id)}</span>${fitActions()}</div>
    <div class="fslots">${slotsOf(id).map(sl=>fitSlotBtn(id,eq,sl)).join("")}</div>
    ${fitNow(cur)}
  </div>
  ${setHtml(id)}
  ${fitItems(id,eq,cur,tiles)}`;
}
// 紙娃娃版：大頭像在中間，欄位圍在兩側；點裝備時下方素質直接預覽
function fitDoll(id,eq,cur){
  const sls=slotsOf(id),half=Math.ceil(sls.length/2),pick=gearById(FIT_PICK);
  const nw=pick&&GEAR[pick.base].slot===FIT_SLOT&&!fitWhy(id,pick)?fitStats(id,{...eq,[FIT_SLOT]:pick.uid}):null;
  const col=l=>`<div class="dcol">${l.map(sl=>fitSlotBtn(id,eq,sl)).join("")}</div>`;
  return `${charStrip(id)}
  <div class="panel doll">
    <div class="row" style="align-items:center;gap:8px"><b class="r${CARDS[id].r}">${CARDS[id].name}</b>${clsTag(id)}<span class="small dim">Lv.${lvOf(id)}</span>${fitActions()}</div>
    <div class="dstage">${col(sls.slice(0,half))}
      <div class="dmid"><div class="av fx-${CARDS[id].r}">${avatar(id)}</div><div class="gpow">⚡ 戰力 ${fitPow(id,eq)}</div></div>
      ${col(sls.slice(half))}</div>
    ${fitStatHtml(cur,nw)}
  </div>
  ${setHtml(id)}
  ${fitItems(id,eq,cur,true)}`;
}
// 全隊總覽版：一個角色一列，點某一格就在那一列下面展開可換的裝備
function teamPick(c,sl){
  const same=TEAM_OPEN&&FIT_CHAR===c&&FIT_SLOT===sl;
  TEAM_OPEN=!same;FIT_CHAR=c;FIT_SLOT=sl;FIT_PICK=0;SFX.click();render();
  const n=!same&&document.querySelector(".trow.open");if(n)n.scrollIntoView({block:"start"});
}
function fitTeam(){
  return `<p class="small dim">點任一格就能換裝，再點一次收起來。</p>${fitChars().map(c=>{
    const eq=SAVE.owned[c].eq||{},open=TEAM_OPEN&&c===FIT_CHAR;
    return `<div class="trow ${open?"open":""}">
      <div class="thead"><div class="av">${avatar(c)}</div><b class="r${CARDS[c].r}">${CARDS[c].name}</b><span class="small dim">Lv.${lvOf(c)}${SAVE.team.includes(c)?" <span style='color:var(--red)'>出戰</span>":""}</span><span class="small gpow">⚡${fitPow(c,eq)}</span></div>
      <div class="tslots">${slotsOf(c).map(sl=>{const g=gearById(eq[sl]);
        return `<div class="gslot ${g?"has "+GEAR[g.base].q:""} ${open&&FIT_SLOT===sl?"fitsel":""}" onclick="teamPick('${c}','${sl}')"><div class="gi">${g?gearImg(g.base):"＋"}</div>
          <div class="fsn ${g?"r"+GEAR[g.base].q:"dim"}">${g?GEAR[g.base].name+(g.lv?" +"+g.lv:""):SLOTS[sl]}</div>${g&&!lvOk(c,g.base)?`<div class="req bad">需 Lv.${GEAR_REQ[GEAR[g.base].q]}</div>`:""}</div>`;}).join("")}</div>
      ${open?`<div class="row" style="margin-top:8px;align-items:center">${clsTag(c)}${fitActions()}</div>${fitNow(fitStats(c,eq))}${setHtml(c)}${fitItems(c,eq,fitStats(c,eq),false)}`:""}
    </div>`;}).join("")}`;
}
function viewFit(){
  const ids=Object.keys(SAVE.owned);
  if(!ids.length)return `<h2>裝備</h2>${modeToggle()}<p class="dim">還沒有角色。</p>`;
  if(!SAVE.owned[FIT_CHAR])FIT_CHAR=SAVE.team[0]||ids[0];
  const id=FIT_CHAR,eq=SAVE.owned[id].eq||{},cur=fitStats(id,eq);
  if(FIT_VIEW==="team"&&!TEAM_OPEN)FIT_PICK=0;
  const bar=fitBar(id,eq,cur);
  const body=FIT_VIEW==="team"?fitTeam():FIT_VIEW==="doll"?fitDoll(id,eq,cur):fitClassic(id,eq,cur,FIT_VIEW==="grid");
  return `<h2>裝備</h2>${modeToggle()}${viewBar()}
  ${body}
  ${bar?`<div class="fitpad"></div>${bar}`:""}`;
}
/* ----- 一鍵最佳裝備：以角色戰力（含套裝）挑每個欄位最好的；不會拿走其他角色身上的裝備 ----- */
// 優先素質（最多 3 個，依點選順序＝重要程度）；空的就用「角色戰力」。記在這台裝置上
const BEST_STATS=["hp","atk","def","spd","crit","steal","dodge","dr"],BEST_W=[3,2,1];
let BEST_PRI=[];
try{const v=JSON.parse(localStorage.getItem("jbts_bestpri"));if(Array.isArray(v))BEST_PRI=v.filter(k=>BEST_STATS.includes(k)).slice(0,3);}catch(e){}
// 每個欄位逐一挑最高分的裝備（跑兩輪，讓套裝效果也算進去）
function fitSearch(id,score){
  const o=SAVE.owned[id],eq={...(o.eq||{})};
  for(let pass=0;pass<2;pass++)slotsOf(id).forEach(sl=>{
    let best=eq[sl]&&!fitWhy(id,gearById(eq[sl]))?eq[sl]:0,bp=best?score(eq):-1e9;
    SAVE.gear.filter(g=>GEAR[g.base].slot===sl&&!fitWhy(id,g)&&(!gearOwner(g.uid)||gearOwner(g.uid)===id)).forEach(g=>{
      const p=score({...eq,[sl]:g.uid});if(p>bp){bp=p;best=g.uid;}});
    if(best)eq[sl]=best;});
  return eq;
}
// 優先素質模式：每個素質先算出「單獨追求它」能達到的最大值，再把各項達成的比例依 3:2:1 加權（戰力只拿來分高下）
function fitBest(id,pri=BEST_PRI){
  if(!pri.length)return fitSearch(id,eq=>fitPow(id,eq));
  const ref=pri.map(k=>{const e=fitSearch(id,q=>fitStats(id,q)[k]);return fitStats(id,e)[k];});
  return fitSearch(id,eq=>{const s=fitStats(id,eq);return pri.reduce((a,k,i)=>a+(ref[i]>0?BEST_W[i]*s[k]/ref[i]:0),0)+fitPow(id,eq)*1e-9;});
}
function bestPri(k){
  const i=BEST_PRI.indexOf(k);
  if(i>=0)BEST_PRI.splice(i,1);else if(BEST_PRI.length<3)BEST_PRI.push(k);else{toast("最多選 3 個，先取消一個");return;}
  try{localStorage.setItem("jbts_bestpri",JSON.stringify(BEST_PRI));}catch(e){}
  SFX.click();openBest();
}
function bestClear(){BEST_PRI=[];try{localStorage.setItem("jbts_bestpri","[]");}catch(e){}SFX.click();openBest();}
function openBest(){
  const id=FIT_CHAR,o=SAVE.owned[id],cur=o.eq||{},nw=fitBest(id);
  const ch=Object.keys(SLOTS).filter(sl=>nw[sl]!==cur[sl]);
  const pick=`<div class="small dim" style="margin-top:6px">最在乎的素質（最多 3 個，<b>先點的最優先</b>；不選就看角色戰力）：</div>
    <div class="filters" style="margin-top:4px">${BEST_STATS.map(k=>{const i=BEST_PRI.indexOf(k);return `<button class="${i>=0?"on":""}" onclick="bestPri('${k}')">${i>=0?["①","②","③"][i]+" ":""}${stIcon(k)}${ST_LBL[k]}</button>`;}).join("")}${BEST_PRI.length?`<button onclick="bestClear()">清除</button>`:""}</div>`;
  const rule=BEST_PRI.length?`依 ${BEST_PRI.map(k=>ST_LBL[k]).join("＞")} 的順序，盡量把這些素質拉到最高（第 1、2、3 項的重視程度約 3：2：1）。`:"以角色戰力（含套裝效果）計算。";
  const head=`<h3>✨ ${CARDS[id].name} 的最佳裝備</h3><p class="dim small">${rule}只用倉庫裡沒人穿的裝備，不會拿走其他角色的。</p>${pick}`;
  if(!ch.length)return openModal(`${head}<p class="dim">${CARDS[id].name} 身上已經是這個條件下最好的搭配了。</p><div class="row"><button onclick="closeModal()">關閉</button></div>`);
  const dp=fitPow(id,nw)-fitPow(id,cur),sn=setNote(id,cur,nw);
  openModal(`${head}
    ${ch.map(sl=>{const x=gearById(cur[sl]),y=gearById(nw[sl]);return `<div class="mvrow"><div><div class="small dim">${SLOTS[sl]}</div><div class="small">${x?gearLine(x):`<span class="dim">空</span>`} → ${gearLine(y)}</div></div></div>`;}).join("")}
    <div class="sk">${fitDiff(fitStats(id,cur),fitStats(id,nw))||`<span class="dim">素質不變</span>`}<div class="small">${sn?sn+"　":""}角色戰力 <b class="${dp>0?"dpos":dp<0?"dneg":""}">⚡${dpTxt(dp)}</b></div></div>
    <div class="row" style="margin-top:10px"><button class="pri" onclick="doBest()">✅ 全部換上</button><button style="margin-left:auto" onclick="closeModal()">取消</button></div>`);
}
function doBest(){
  const id=FIT_CHAR;if(!SAVE.owned[id])return;
  SAVE.owned[id].eq=fitBest(id);save();SFX.click();closeModal();toast(`${CARDS[id].name} 換上最佳裝備`);FIT_PICK=0;render();
}
/* ----- 整套交給其他角色：搬過去，或兩人互換 ----- */
let MV={to:"",swap:false,off:{}};
function openMove(to){
  const from=FIT_CHAR;
  if(to===undefined){MV={to:"",swap:false,off:{}};}else MV.to=to;
  const src=SAVE.owned[from].eq||{};
  if(!MV.to){
    const others=Object.keys(SAVE.owned).filter(c=>c!==from).sort((a,b)=>(SAVE.team.includes(b)?1:0)-(SAVE.team.includes(a)?1:0)||R_ORDER[CARDS[a].r]-R_ORDER[CARDS[b].r]);
    return openModal(`<h3>⇄ ${CARDS[from].name} 的裝備要交給誰？</h3>
      <div class="fitchars wrap">${others.map(c=>`<div class="fchar" onclick="openMove('${c}')"><div class="av">${avatar(c)}</div><div class="fn">${CARDS[c].name}</div><div class="small dim">Lv.${lvOf(c)}${SAVE.team.includes(c)?" <span style='color:var(--red)'>出戰</span>":""}</div></div>`).join("")||`<span class="dim">沒有其他角色</span>`}</div>
      <div class="row" style="margin-top:10px"><button onclick="closeModal()">取消</button></div>`);
  }
  const b=MV.to,dst=SAVE.owned[b].eq||{},plan=movePlan(from,b);
  const stat=(c,oldEq,newEq)=>`<div class="small" style="margin-top:4px"><b>${CARDS[c].name}</b>　${fitDiff(fitStats(c,oldEq),fitStats(c,newEq))||`<span class="dim">素質不變</span>`}</div>`;
  const cell=(g,who)=>g?`${gearLine(g)}${fitWhy(who,g)?` <span class="dneg">✕${fitWhy(who,g)}</span>`:""}`:`<span class="dim">空</span>`;
  openModal(`<h3>⇄ ${CARDS[from].name} → ${CARDS[b].name}</h3>
    <div class="filters" style="margin-top:0"><button class="${MV.swap?"":"on"}" onclick="MV.swap=false;openMove(MV.to)">搬過去</button><button class="${MV.swap?"on":""}" onclick="MV.swap=true;openMove(MV.to)">兩人互換</button></div>
    <p class="dim small">${MV.swap?"勾選的欄位，兩人的裝備對調。":`勾選的欄位搬給 ${CARDS[b].name}；${CARDS[b].name} 原本那件放回倉庫。`}</p>
    ${slotsOf(from).map(sl=>{const x=gearById(src[sl]),y=gearById(dst[sl]),ok=plan.ok[sl];
      if(!x&&!(MV.swap&&y))return "";
      return `<label class="mvrow ${ok?"":"cant"}"><input type="checkbox" ${plan.use[sl]?"checked":""} ${ok?"":"disabled"} onchange="MV.off['${sl}']=!this.checked;openMove(MV.to)">
        <div><div class="small dim">${SLOTS[sl]}</div><div class="small">${cell(x,b)} ${MV.swap?"⇄":"→"} ${cell(y,MV.swap?from:b)}</div></div></label>`;}).join("")||`<p class="dim">${CARDS[from].name} 身上沒有裝備。</p>`}
    <div class="sk">${stat(from,src,plan.a)}${stat(b,dst,plan.b)}</div>
    <div class="row" style="margin-top:10px"><button class="pri" onclick="doMove()" ${Object.values(plan.use).some(Boolean)?"":"disabled"}>✅ 確定</button><button onclick="openMove()">← 換人</button><button style="margin-left:auto" onclick="closeModal()">取消</button></div>`);
}
// 算出交換後兩人的裝備組合；接手的人穿不上（職業、等級）的欄位不能勾
function movePlan(from,to){
  const a={...(SAVE.owned[from].eq||{})},b={...(SAVE.owned[to].eq||{})},ok={},use={};
  slotsOf(from).forEach(sl=>{
    const x=gearById(a[sl]),y=gearById(b[sl]);
    ok[sl]=MV.swap?!!(x||y)&&(!x||!fitWhy(to,x))&&(!y||!fitWhy(from,y)):!!x&&!fitWhy(to,x);
    use[sl]=ok[sl]&&!MV.off[sl];
    if(!use[sl])return;
    if(x)b[sl]=x.uid;else delete b[sl];
    if(MV.swap&&y)a[sl]=y.uid;else delete a[sl];
  });
  return {a,b,ok,use};
}
function doMove(){
  const from=FIT_CHAR,to=MV.to;if(!SAVE.owned[from]||!SAVE.owned[to]||from===to)return;
  const p=movePlan(from,to);if(!Object.values(p.use).some(Boolean))return;
  SAVE.owned[from].eq=p.a;SAVE.owned[to].eq=p.b;
  save();SFX.click();closeModal();toast(MV.swap?`${CARDS[from].name} 和 ${CARDS[to].name} 互換了裝備`:`裝備交給 ${CARDS[to].name} 了`);
  FIT_CHAR=to;FIT_PICK=0;render();
}
/* ----- 整備室「換裝」分頁：整套裝備轉移，選兩名角色按一下就完成（規則跟「交給其他角色」相同） ----- */
let QM={from:"",to:"",undo:null};
function qmPick(k,id){QM[k]=id;if(QM.from===QM.to)QM[k==="from"?"to":"from"]="";SFX.click();render();}
function qmDo(swap){
  const {from,to}=QM;if(!SAVE.owned[from]||!SAVE.owned[to]||from===to)return;
  MV={to,swap,off:{}};const p=movePlan(from,to);if(!Object.values(p.use).some(Boolean))return;
  QM.undo={from,to,a:{...(SAVE.owned[from].eq||{})},b:{...(SAVE.owned[to].eq||{})},na:p.a,nb:p.b};
  SAVE.owned[from].eq=p.a;SAVE.owned[to].eq=p.b;
  save();SFX.click();toast(swap?`${CARDS[from].name} 和 ${CARDS[to].name} 互換了裝備`:`裝備交給 ${CARDS[to].name} 了`);render();
}
// 復原上一步：兩人身上沒再被改過、舊裝備還在且沒被別人穿走才復原
function qmUndo(){
  const u=QM.undo;if(!u)return;
  const same=(x,y)=>Object.keys(SLOTS).every(k=>x[k]===y[k]);
  const free=eq=>Object.values(eq).every(uid=>{const w=gearOwner(uid);return gearById(uid)&&(!w||w===u.from||w===u.to);});
  QM.undo=null;
  if(!SAVE.owned[u.from]||!SAVE.owned[u.to]||!same(SAVE.owned[u.from].eq||{},u.na)||!same(SAVE.owned[u.to].eq||{},u.nb)||!free(u.a)||!free(u.b)){toast("裝備已經變動過，無法復原");render();return;}
  SAVE.owned[u.from].eq=u.a;SAVE.owned[u.to].eq=u.b;save();SFX.click();toast("已復原");render();
}
function viewSwapGear(){
  const worn=c=>Object.values(SAVE.owned[c].eq||{}).filter(uid=>gearById(uid)).length;
  const ids=fitChars();
  if(!SAVE.owned[QM.from]||!worn(QM.from))QM.from="";
  if(!SAVE.owned[QM.to])QM.to="";
  const {from,to}=QM;
  const tile=(k,c)=>`<div class="fchar ${QM[k]===c?"on":""}" onclick="qmPick('${k}','${c}')"><div class="av">${avatar(c)}</div><div class="fn">${CARDS[c].name}</div><div class="small dim">${worn(c)} 件${SAVE.team.includes(c)?" <span style='color:var(--red)'>出戰</span>":""}</div></div>`;
  let plan=`<p class="dim small">先選「從誰」，再選「給誰」。</p>`;
  if(from&&to){
    MV={to,swap:false,off:{}};const move=movePlan(from,to);
    MV.swap=true;const both=movePlan(from,to);
    const src=SAVE.owned[from].eq||{};
    const lines=slotsOf(from).map(sl=>{const x=gearById(src[sl]);if(!x)return "";const why=fitWhy(to,x);
      return `<div class="small ${why?"dim":""}">${SLOTS[sl]}：${gearLine(x)}${why?` <span class="dneg">✕${why}（不搬）</span>`:""}</div>`;}).join("");
    const can=p=>Object.values(p.use).some(Boolean);
    plan=`<div class="sk"><b>${CARDS[from].name} → ${CARDS[to].name}</b>${lines}
      <div class="row" style="margin-top:8px"><button class="pri" onclick="qmDo(false)" ${can(move)?"":"disabled"}>⇄ 全部轉移</button><button onclick="qmDo(true)" ${can(both)?"":"disabled"}>🔁 兩人互換</button></div>
      <p class="dim small" style="margin:6px 0 0">按下立刻完成。轉移時 ${CARDS[to].name} 同部位原本的裝備會放回倉庫。</p></div>`;
  }
  return `<h2>⇄ 整套換裝</h2>${QM.undo?`<div class="row" style="margin-bottom:6px"><button class="mini" onclick="qmUndo()">↩ 復原上一步</button></div>`:""}${plan}
  <h3>從誰</h3><div class="fitchars wrap">${ids.filter(worn).map(c=>tile("from",c)).join("")||`<span class="dim">目前沒有角色穿著裝備。</span>`}</div>
  <h3>給誰</h3><div class="fitchars wrap">${ids.filter(c=>c!==from).map(c=>tile("to",c)).join("")}</div>`;
}
let GEAR_TAB="",BAG_TOOLS=false;
const BAG_PAGE=30;let BAG_SHOW=BAG_PAGE; // 倉庫一次先列 30 件
function viewGear(){return GEAR_MODE==="xfer"?viewXfer():GEAR_MODE==="fit"?viewFit():GEAR_MODE==="dex"?viewDex():viewBag();}
// 強化轉移分頁：列出所有可以轉出的裝備（規則見下面的 openXfer），點一件再挑目標
function viewXfer(){
  const list=SAVE.gear.filter(canXfer).sort(gearSort);
  const row=g=>bagRow(g,{simple:XFER_SIMPLE,sq:showXferQ(),bare:true,click:`openXfer(${g.uid})`});
  return `<h2>裝備</h2>${modeToggle()}
  <p class="small dim">把一件裝備的強化等級轉給另一件：同品質（SSR、UR、EX 可以互轉）、同部位、等級比它低。只有 SR／SSR／UR／EX 可以轉出；詞條不會跟著走。</p>
  ${list.length?`${sortBar()}<div class="filters" style="justify-content:flex-end">${xferSimpleBtn()}</div>${list.map(row).join("")}`:`<p class="dim">目前沒有可以轉出的裝備（需要已強化的 SR／SSR／UR／EX）。</p>`}`;
}
function viewBag(){
  const marked=SAVE.gear.filter(g=>GMARK.has(g.uid)).length,only=gmarkOn()&&GMARK_ONLY;
  const list=SAVE.gear.filter(g=>(!GEAR_TAB||GEAR[g.base].slot===GEAR_TAB)&&(!only||GMARK.has(g.uid))).sort(gearSort);
  return `<h2>裝備</h2>${modeToggle()}
  <details class="small dim" style="margin:6px 0"><summary style="cursor:pointer">❓ 倉庫說明</summary>點裝備可以「強化」「分解」或「上鎖」（上鎖的不會被分解、一鍵售出或拿去兌換）；要穿到角色身上或換給別人，到「角色裝備調整」。武器有職業限制，防具、飾品全職業可用。<br>
  強化：+1～+4 失敗沒有損失；+5～+10 失敗會掉 1 級（裝備不會碎）。🧿保護符可以防止掉級。</details>
  <div class="row small"><span>💎 突破石 ×${SAVE.charms.stone}</span><span>🧿 保護符 ×${SAVE.charms.protect}</span><span>🍀 幸運符 ×${SAVE.charms.luck}</span><button class="mini gold" style="margin-left:auto" onclick="go('shop')">🛒 去商店</button></div>
  ${cardInvHtml()}
  <div class="filters onerow"><button class="${GEAR_TAB?"":"on"}" onclick="GEAR_TAB='';BAG_SHOW=BAG_PAGE;render()">全部（${SAVE.gear.length}）</button>${Object.keys(SLOTS).filter(k=>k!=="sig"||sigOpen()).map(k=>`<button class="${GEAR_TAB===k?"on":""}" onclick="GEAR_TAB='${k}';BAG_SHOW=BAG_PAGE;render()">${SLOTS[k]}</button>`).join("")}</div>
  <div class="row bagbar"><button class="mini ${BAG_TOOLS?"pri":""}" onclick="BAG_TOOLS=!BAG_TOOLS;render()">🧰 排序・兌換・售出 ${BAG_TOOLS?"▾":"▸"}</button>${simpleBar()}</div>
  ${BAG_TOOLS?`${sortBar()}
    <div class="row" style="margin-bottom:8px"><button class="mini gold" onclick="openGearSwap()">🔄 裝備兌換</button>${["N","R","SR","SSR"].map(q=>`<button class="mini" onclick="sellAllGear('${q}')">💰 一鍵售出 ${q} 裝</button>`).join("")}</div>`:""}
  ${gmarkOn()?`<div class="row" style="margin-bottom:8px"><button class="mini ${only?"pri":""}" onclick="GMARK_ONLY=!GMARK_ONLY;BAG_SHOW=BAG_PAGE;render()">☑️ 只看勾選（${marked}）</button><button class="mini" onclick="GMARK.clear();render()" ${marked?"":"disabled"}>清除勾選</button></div>`:""}
  <div>${list.slice(0,BAG_SHOW).map(g=>bagRow(g)).join("")||`<span class="dim">${only?"這一類沒有勾選的裝備。":"還沒有裝備。去「商店」買一件，或在遠征、競技場打倒敵人掉落。"}</span>`}</div>
  ${list.length>BAG_SHOW?`<button class="more" onclick="BAG_SHOW+=BAG_PAGE;render()">顯示更多（還有 ${list.length-BAG_SHOW} 件）</button>`:""}`;
}
function openGear(uid){
  const g=gearById(uid);if(!g)return closeModal();
  const G=GEAR[g.base],w=gearOwner(uid),cands=Object.keys(SAVE.owned).filter(id=>canWear(id,g.base)&&lvOk(id,g.base)&&id!==w).sort((a,b)=>R_ORDER[CARDS[a].r]-R_ORDER[CARDS[b].r]);
  const sell=GEAR_SELL[G.q]+Math.min(g.lv,ENH_MAX)*4;
  openModal(`<div class="detail"><div class="bigicon fx-${G.q}">${gearImg(g.base)}</div><div style="flex:1">
    <div class="r${G.q}">${G.q}（${GQ_NAME[G.q]}）・${SLOTS[G.slot]}</div><h2 style="margin:2px 0">${qTag(G.q)}${G.name}${g.lv?` <span style="color:var(--gold)">+${g.lv}</span>`:""}</h2>
    <div>${statStr(gearStats(g))}</div>
    <div class="small dim">品質 ${g.roll||100}%（同種裝備數值會浮動）</div>
    ${g.fx&&g.fx.length?`<div class="gfx">隨機詞條：${fxStr(g)}</div>`:`<div class="small dim">沒有隨機詞條</div>`}
    <div class="small dim">可裝備：${gearCls(g.base)}・穿戴等級 Lv.${GEAR_REQ[G.q]}</div>
    ${G.note?`<div class="small" style="color:var(--gold)">專屬效果：${G.note}</div>`:""}
    ${G.slot==="sig"?"":`<div class="small dim">套裝：${SETS[setKeyOf(g.base)].name}（2件 ${statStr(SETS[setKeyOf(g.base)][2])}／3件 ${statStr(SETS[setKeyOf(g.base)][3])}）</div>`}
    ${w?`<div class="small" style="color:var(--green)">👤 ${CARDS[w].name} 正在使用</div>`:""}</div></div>
    ${cardSlotsHtml(g)}
    <div class="row" style="margin-top:12px">
      <button class="pri" onclick="openEnhance(${uid})" ${g.lv>=enhCap(g)?"disabled":""}>🔨 強化${g.lv>=enhCap(g)?"（已滿）":""}</button>
      ${canXfer(g)?`<button onclick="openXfer(${uid})">🔁 強化轉移</button>`:""}
      ${w?`<button onclick="unequip(${uid});save();openGear(${uid});render()">卸下</button>`:""}
      <button onclick="toggleGearLock(${uid})">${g.lock?"🔓 解除上鎖":"🔒 上鎖"}</button>
      <button onclick="confirmGearSell(${uid})" ${g.lock?"disabled":""}>💰 分解（🪙+${sell}）</button>
      <button style="margin-left:auto" onclick="closeModal()">關閉</button></div>
    ${cands.length?`<div class="sk"><b>👤 裝備給</b><div class="row" style="margin-top:6px">${cands.map(id=>`<button class="mini" onclick="equipTo('${id}',${uid});openGear(${uid});render()">${CARDS[id].name}</button>`).join("")}</div></div>`:""}`);
}
function confirmGearSell(uid){
  const g=gearById(uid),p=GEAR_SELL[GEAR[g.base].q]+Math.min(g.lv,ENH_MAX)*4;
  if(g.lock){toast("這件裝備上鎖了");return;}
  openModal(`<h3>分解 ${qTag(GEAR[g.base].q)}${gearName(g)}？</h3><p class="dim">裝備會消失，換得 🪙${p}。</p>
    <div class="row"><button class="pri" onclick="sellGear(${uid})">分解</button><button onclick="openGear(${uid})">取消</button></div>`);
}
function sellGear(uid){
  const g=gearById(uid);if(!g||g.lock)return;const p=GEAR_SELL[GEAR[g.base].q]+Math.min(g.lv,ENH_MAX)*4;
  unequip(uid);SAVE.gear=SAVE.gear.filter(x=>x!==g);SAVE.gold+=p;save();closeModal();toast(`分解完成，🪙+${p}`);render();
}
// 一鍵售出：同品質、沒穿在角色身上、沒強化過（+0）的裝備全部分解
function sellAllGear(q,go){
  const list=SAVE.gear.filter(g=>GEAR[g.base].q===q&&!g.lv&&!g.lock&&!gearOwner(g.uid)),p=list.length*GEAR_SELL[q];
  if(!list.length){toast(`沒有可以售出的 ${q} 裝備`);return;}
  if(!go)return openModal(`<h3>一鍵售出 ${q} 裝備？</h3><p class="dim">會分解 ${list.length} 件沒穿在角色身上、沒強化過、沒上鎖的 ${q} 裝備，共換得 🪙${p}。</p>
    <div class="row"><button class="pri" onclick="sellAllGear('${q}',true)">售出</button><button onclick="closeModal()">取消</button></div>`);
  const ids=new Set(list.map(g=>g.uid));
  SAVE.gear=SAVE.gear.filter(g=>!ids.has(g.uid));SAVE.gold+=p;save();closeModal();toast(`售出 ${list.length} 件，🪙+${p}`);render();
}
// 換裝：投入同品質的裝備，換 1 件同品質的隨機裝備（不能指定、不含 EX）。強化等級不會保留
// UR 例外：投入的 4 件全部同一款時，換回同一款（詞條與品質重抽）；混款才是隨機
const GSWAP_COST={N:2,R:2,SR:2,SSR:3,UR:4};
const gswapSame=gs=>GSW.q==="UR"&&gs.length===GSWAP_COST.UR&&gs.every(g=>g.base===gs[0].base)?gs[0].base:null;
let GSW={q:"N",pick:[]};
function openGearSwap(q){
  if(q&&q!==GSW.q)GSW={q,pick:[]};
  const t=GSW.q,need=GSWAP_COST[t];
  GSW.pick=GSW.pick.filter(u=>gearById(u));
  const list=SAVE.gear.filter(g=>GEAR[g.base].q===t).sort(gearSort);
  openModal(`<h3>🔄 裝備兌換</h3>
    <div class="row swaprow"><span class="small dim">隨機兌換</span>${Object.keys(GSWAP_COST).map(k=>`<button class="mini ${k===t?"pri":""}" onclick="openGearSwap('${k}')">${k} ×${GSWAP_COST[k]}</button>`).join("")}</div>
    <div class="row swaprow"><span class="small dim">同款合成</span>${bootFuseOpen()?`<button class="mini gold" onclick="openBootFuse()">👢 聖煌之靴 ×${BOOT_FUSE_NEED}</button>`:""}<button class="mini gold" onclick="openExFuse()">✨ EX 合成 ×${EX_FUSE_NEED}</button></div>
    <p class="dim small">投入 ${need} 件 ${t} 裝備，換 1 件隨機 ${t} 裝備（完全隨機、不能指定，也可能換到同款）。投入的裝備會消失，強化等級不保留，新裝備從 +0 開始。穿在角色身上的要先卸下。</p>
    ${t==="UR"?`<p class="small" style="color:var(--gold)">※ ${need} 件全部<b>同一款</b>時，換到的是<b>同一款</b>（詞條和品質重新抽）；款式混著放才是隨機。</p>`:""}
    <div class="ggrid">${list.map(g=>{const w=gearOwner(g.uid),on=GSW.pick.includes(g.uid);
      return `<div class="${on?"fitgear sel":""}">${gearCard(g,g.lock?`toast('上鎖中，先解除上鎖才能換')`:w?`toast('穿在角色身上，先卸下才能換')`:`gswapPick(${g.uid})`)}</div>`;}).join("")||`<span class="dim">沒有 ${t} 裝備</span>`}</div>
    <div class="row mfoot"><b style="margin-right:auto;color:${GSW.pick.length===need?"var(--gold)":"inherit"}">已選 ${GSW.pick.length}/${need}</b>
      <button onclick="GSW.pick=[];openGearSwap()">清除</button>
      <button class="pri" onclick="doGearSwap()" ${GSW.pick.length===need?"":"disabled"}>${gswapSame(GSW.pick.map(gearById))?"兌換（同款）":"兌換"}</button><button onclick="closeModal()">關閉</button></div>`);
}
function gswapPick(uid){
  const i=GSW.pick.indexOf(uid);
  if(i>=0)GSW.pick.splice(i,1);
  else if(GSW.pick.length>=GSWAP_COST[GSW.q]){toast(`已經選滿 ${GSWAP_COST[GSW.q]} 件了`);return;}
  else GSW.pick.push(uid);
  SFX.click();openGearSwap();
}
function doGearSwap(){
  const t=GSW.q,gs=GSW.pick.map(gearById).filter(Boolean);
  if(gs.length!==GSWAP_COST[t]||gs.some(g=>GEAR[g.base].q!==t||g.lock||gearOwner(g.uid)))return;
  const same=gswapSame(gs),g=seededRoll("gswap:"+(same||t),()=>addGear(same||rollGear(t))); // 防讀檔重抽
  SAVE.gear=SAVE.gear.filter(x=>!GSW.pick.includes(x.uid)||x===g);GSW.pick=[];
  save();SFX.click();render();
  openModal(`<h3>🔄 兌換完成</h3><div class="ggrid">${gearCard(g,`openGear(${g.uid})`)}</div>
    <div class="row" style="margin-top:12px"><button class="pri" onclick="openGearSwap()">繼續兌換</button><button onclick="closeModal()">關閉</button></div>`);
}
// 聖煌之靴合成（已開放給所有玩家）：投入 3 雙聖煌之靴，換 1 雙新的聖煌之靴（詞條重新抽，抽法與掉落完全相同）
const BOOT_FUSE_BASE="holyboots",BOOT_FUSE_NEED=3;
function bootFuseOpen(){return true;}
let BFU=[];
// EX 合成：投入 3 件同一款 EX，換 1 件新的同款（抽法與王掉落相同）。跟靴子合成共用畫面與流程；FUSE_EX＝目前開的是哪一種
const EX_FUSE_NEED=3;
let FUSE_EX=false;
const fuseNeed=()=>FUSE_EX?EX_FUSE_NEED:BOOT_FUSE_NEED;
// 這次合成的款式：靴子固定；EX 由第一件選的決定（還沒選是 null）
const fuseBase=()=>FUSE_EX?(gearById(BFU[0])||{}).base||null:BOOT_FUSE_BASE;
const fuseOk=(g,base)=>g.base===base&&!g.lock&&!gearOwner(g.uid);
// 整備室「合成」分頁：裝備同款合成的入口（裝備兌換視窗裡的按鈕也保留）
function viewFuse(){
  const free=g=>!g.lock&&!gearOwner(g.uid);
  const boots=SAVE.gear.filter(g=>g.base===BOOT_FUSE_BASE&&free(g)).length;
  const ex=SAVE.gear.filter(g=>GEAR[g.base].q==="EX"&&!GEAR[g.base].who&&free(g));
  const same=Math.max(0,...ex.map(g=>ex.filter(x=>x.base===g.base).length)); // 同一款最多有幾件
  return `<h2>✨ 裝備合成</h2>
    <p class="dim small">投入同款裝備換 1 件新的同款，品質浮動與詞條重新抽。上鎖或穿在角色身上的不能投入。</p>
    <div class="row">${bootFuseOpen()?`<button class="gold" onclick="openBootFuse()">👢 聖煌之靴合成（可用 ${boots}／需 ${BOOT_FUSE_NEED}）</button>`:""}
      <button class="gold" onclick="openExFuse()">✨ EX 合成（同款最多 ${same}／需 ${EX_FUSE_NEED}）</button></div>`;
}
function openBootFuse(){if(!bootFuseOpen())return;if(FUSE_EX){FUSE_EX=false;BFU=[];}openFuse();}
function openExFuse(){if(!FUSE_EX){FUSE_EX=true;BFU=[];}openFuse();}
function openFuse(){
  BFU=BFU.filter(u=>gearById(u));
  const need=fuseNeed(),base=fuseBase(),unit=FUSE_EX?"件":"雙",name=FUSE_EX?"EX 裝備":"聖煌之靴";
  const list=SAVE.gear.filter(g=>FUSE_EX?GEAR[g.base].q==="EX"&&!GEAR[g.base].who&&(!base||g.base===base):g.base===base)
    .sort((a,b)=>a.base===b.base?gearSort(a,b):a.base<b.base?-1:1);
  openModal(`<h3>${FUSE_EX?"✨ EX 裝備合成":"👢 聖煌之靴合成"}</h3>
    <div class="row" style="margin-bottom:8px"><button class="mini" onclick="openGearSwap()">← 回裝備兌換</button></div>
    <p class="dim small">投入 ${need} ${unit}${FUSE_EX?"<b>同一款</b> EX，換 1 件新的同款 EX":"聖煌之靴，換 1 雙新的聖煌之靴"}：基礎數值不變，品質浮動與詞條會重新抽（機率跟掉落的完全一樣，不會比較好也不會比較差）。投入的${FUSE_EX?"裝備":"鞋子"}會消失，強化等級不保留。穿在角色身上的要先卸下。</p>
    <div class="ggrid">${list.map(g=>{const w=gearOwner(g.uid),on=BFU.includes(g.uid);
      return `<div class="${on?"fitgear sel":""}">${gearCard(g,g.lock?`toast('上鎖中，先解除上鎖才能合成')`:w?`toast('穿在角色身上，先卸下才能合成')`:`fusePick(${g.uid})`)}</div>`;}).join("")||`<span class="dim">沒有${name}</span>`}</div>
    <div class="row mfoot"><b style="margin-right:auto;color:${BFU.length===need?"var(--gold)":"inherit"}">已選 ${BFU.length}/${need}</b>
      <button onclick="BFU=[];openFuse()">清除</button>
      <button class="pri" onclick="doFuse()" ${BFU.length===need?"":"disabled"}>合成</button><button onclick="closeModal()">關閉</button></div>`);
}
function fusePick(uid){
  const i=BFU.indexOf(uid);
  if(i>=0)BFU.splice(i,1);
  else if(BFU.length>=fuseNeed()){toast(`已經選滿 ${fuseNeed()} 件了`);return;}
  else BFU.push(uid);
  SFX.click();openFuse();
}
function doFuse(sure){
  const need=fuseNeed(),base=fuseBase(),gs=BFU.map(gearById).filter(Boolean);
  if(!base||gs.length!==need||gs.some(g=>!fuseOk(g,base)))return;
  const enh=gs.filter(g=>g.lv>0);
  if(enh.length&&!sure){
    return openModal(`<h3>⚠️ 有已強化的裝備</h3>
      <p>投入的裝備裡有 ${enh.length} 件已經強化過：${enh.map(g=>`<b style="color:var(--gold)">+${g.lv}</b>`).join("、")}。</p>
      <p class="dim small">合成後這些裝備會消失，強化等級與花掉的金條都<b>不會退還</b>，新裝備從 +0 開始。確定要繼續嗎？</p>
      <div class="row" style="margin-top:12px"><button class="pri" onclick="doFuse(true)">確定合成</button><button onclick="openFuse()">返回</button></div>`);
  }
  const used=new Set(BFU);
  SAVE.gear=SAVE.gear.filter(x=>!used.has(x.uid));BFU=[];
  const g=seededRoll("fuse:"+base,()=>addGear(base));
  save();SFX.click();render();
  openModal(`<h3>${FUSE_EX?"✨":"👢"} 合成完成</h3><div class="ggrid">${gearCard(g,`openGear(${g.uid})`)}</div>
    <div class="row" style="margin-top:12px"><button class="pri" onclick="openFuse()">繼續合成</button><button onclick="closeModal()">關閉</button></div>`);
}
// 強化：成功率依目前等級遞減；幸運符 +10%；保護符防止失敗時掉級。裝備不會因強化失敗而損毀
// 強化轉移：只轉強化等級，把一件裝備的強化等級完整轉給同品質、同類型、等級比它低的另一件；來源變 +0，目標原本的等級直接蓋掉。詞條（含超頻額外詞條）都不動
// 目標身上如果有 ⚡ 超頻額外詞條（oc 標記）就不能當目標。只開放 SR／SSR／UR／EX，費用依品質（XFER_COST）
const XFER_COST={SR:500,SSR:500,UR:500,EX:500};
function canXfer(g){return !!XFER_COST[GEAR[g.base].q]&&g.lv>0;}
// 目標條件：同品質（SSR、UR、EX 可以互轉）、同欄位（武器轉武器、防具轉防具…）、等級比來源低
const xferGroup=q=>q==="EX"||q==="UR"?"SSR":q;
function xferOk(g,t){return t.uid!==g.uid&&xferGroup(GEAR[t.base].q)===xferGroup(GEAR[g.base].q)&&GEAR[t.base].slot===GEAR[g.base].slot&&t.lv<g.lv;}
function xferTargets(g){return SAVE.gear.filter(x=>xferOk(g,x));}
// 目標身上有 ⚡ 超頻額外詞條就不能當目標
function xferBlocked(t){return (t.fx||[]).some(f=>f.oc);}
// 一件裝備目前的屬性、詞條、品質（強化轉移的來源與目標清單用）
// 強化轉移的「簡化清單」自己記一份，不跟倉庫的開關連動，預設關閉
let XFER_SIMPLE=false;
try{XFER_SIMPLE=localStorage.getItem("jbts_xsimple")==="1";}catch(e){}
function toggleXferSimple(uid){XFER_SIMPLE=!XFER_SIMPLE;try{localStorage.setItem("jbts_xsimple",XFER_SIMPLE?"1":"0");}catch(e){}SFX.click();if(uid)openXfer(uid);else render();}
const xferSimpleBtn=uid=>`<button class="mini ${XFER_SIMPLE?"pri":""}" onclick="toggleXferSimple(${uid||""})">${XFER_SIMPLE?"✓ ":""}簡化清單</button>${XFER_SIMPLE?` <button class="mini ${XFER_SQ?"pri":""}" onclick="toggleXferSq(${uid||""})">${XFER_SQ?"✓ ":""}顯示品質</button>`:""}`;
let XFER_SQ=false;
try{XFER_SQ=localStorage.getItem("jbts_xsq")==="1";}catch(e){}
function toggleXferSq(uid){XFER_SQ=!XFER_SQ;try{localStorage.setItem("jbts_xsq",XFER_SQ?"1":"0");}catch(e){}SFX.click();if(uid)openXfer(uid);else render();}
const showXferQ=()=>!XFER_SIMPLE||XFER_SQ;
function xferInfo(g){
  // 「簡化清單」開著時只列合計素質（gearStats 本來就含詞條），詞條改用名稱旁的 💎🌟 記號表示
  return `<div class="small">${statStr(gearStats(g))}</div>${XFER_SIMPLE?"":g.fx&&g.fx.length?`<div class="small gfx">${fxStr(g)}</div>`:`<div class="small dim">沒有隨機詞條</div>`}<div class="small dim">${showXferQ()?`品質 ${g.roll||100}%・`:""}⚡ 強度 ${gearPower(g)}</div>`;
}
// 比較頁的一欄：轉移前 → 轉移後的每項數值；詞條與品質不會變
function xferSide(label,g,lv){
  const after={...g,lv},a=gearStats(g),b=gearStats(after),w=gearOwner(g.uid),q=GEAR[g.base].q;
  return `<div class="fcmp"><div class="small dim">${label}${w?`・👤${CARDS[w].name}`:""}</div>
    <div>${qTag(q)}<b class="r${q}">${GEAR[g.base].name}</b>${fxMark(g,XFER_SIMPLE)}</div>
    <div><b style="color:var(--gold)">+${g.lv} → +${lv}</b></div>
    ${Object.keys(ST_LBL).filter(k=>a[k]||b[k]).map(k=>{const x=a[k]||0,y=b[k]||0,p=ST_PCT[k]?"%":"";
      return `<div class="small">${stIcon(k)}<span class="st-${k}">${ST_LBL[k]}</span> ${x}${p}${x===y?"":` → <b class="${y>x?"dpos":"dneg"}">${y}${p}</b>`}</div>`;}).join("")}
    ${XFER_SIMPLE?"":`<div class="small gfx" style="margin-top:4px">${g.fx&&g.fx.length?fxStr(g):`<span class="dim">沒有隨機詞條</span>`}</div>`}
    ${showXferQ()?`<div class="small dim">品質 ${g.roll||100}%</div>`:""}
    <div class="small gpow">⚡ 強度 ${gearPower(g)} → ${gearPower(after)}</div></div>`;
}
function openXfer(uid){
  const g=gearById(uid);if(!g||!canXfer(g))return closeModal();
  const q=GEAR[g.base].q,cost=XFER_COST[q],list=xferTargets(g).sort(gearSort);
  const row=t=>{const bad=xferBlocked(t);
    return bagRow(t,{simple:XFER_SIMPLE,sq:showXferQ(),bare:true,off:bad,click:`confirmXfer(${uid},${t.uid})`,note:bad?"有 ⚡ 超頻額外詞條，不能當目標":""});};
  openModal(`<h3 class="xwide">🔁 強化轉移</h3>
    <div class="row" style="align-items:center;margin-bottom:4px"><span style="margin-right:auto">來源：${qTag(q)}<b>${gearName(g)}</b>${fxMark(g,XFER_SIMPLE)}　費用 🪙${cost}</span>${xferSimpleBtn(uid)}</div>
    <div class="fcmp">${xferInfo(g)}</div>
    <p class="dim small">選一件同品質（SSR、UR、EX 可以互轉）、同類型（同一個欄位，例如武器轉武器）、等級比來源低的裝備當目標。來源會變 +0，目標直接變成 +${g.lv}（目標原本的強化等級會被蓋掉）。只轉強化等級，所有詞條（包含 ⚡ 超頻額外詞條）與品質浮動都不變；身上有 ⚡ 超頻額外詞條的裝備不能當目標。</p>
    ${list.length?`${sortBar(false,`openXfer(${uid})`)}<div class="xlist">${list.map(row).join("")}</div>`:`<p class="dim">沒有可以轉移的目標（需要另一件同品質（SSR／UR／EX 互通）、同類型、等級比 +${g.lv} 低的裝備）。</p>`}
    <div class="row" style="margin-top:12px"><button onclick="openGear(${uid})">返回</button><button style="margin-left:auto" onclick="closeModal()">關閉</button></div>`);
}
function confirmXfer(uid,tid){
  const g=gearById(uid),t=gearById(tid);if(!g||!t||!canXfer(g)||!xferOk(g,t)||xferBlocked(t))return openXfer(uid);
  const q=GEAR[g.base].q,cost=XFER_COST[q];
  openModal(`<h3 class="xwide">🔁 轉移前後比較</h3>
    <div class="fcmps">${xferSide("來源",g,0)}${xferSide("目標",t,g.lv)}</div>
    <p class="dim small">只轉強化等級，詞條和品質留在原本的裝備上。轉移後無法復原。</p>
    <div class="row"><button class="pri" onclick="doXfer(${uid},${tid})" ${SAVE.gold<cost?"disabled":""}>轉移（🪙${cost}）</button><button onclick="openXfer(${uid})">返回</button></div>`);
}
function doXfer(uid,tid){
  const g=gearById(uid),t=gearById(tid);if(!g||!t||!canXfer(g)||!xferOk(g,t)||xferBlocked(t))return openXfer(uid);
  const cost=XFER_COST[GEAR[g.base].q];if(SAVE.gold<cost){toast("金條不足");return;}
  SAVE.gold-=cost;
  const q=GEAR[t.base].q;
  t.lv=g.lv;g.lv=0;
  SFX.sr();save();renderHeader();
  openModal(`<h3>🔁 轉移完成</h3><div>${qTag(q)}<b>${gearName(t)}</b></div><div class="small">${statStr(gearStats(t))}${t.fx&&t.fx.length?" "+fxStr(t):""}</div>
    <div class="row" style="margin-top:12px"><button onclick="openGear(${tid})">查看目標裝備</button><button style="margin-left:auto" onclick="closeModal();render()">關閉</button></div>`);
}
let ENH={uid:0,protect:false,luck:false,res:null};
function openEnhance(uid){
  if(ENH.uid!==uid)ENH={uid,protect:false,luck:false,res:null};
  const g=gearById(uid);
  if(!g){openModal(`${ENH.res?`<div class="enhres bad">${ENH.res.msg}</div>`:""}<div class="row"><button onclick="closeModal();render()">關閉</button></div>`);return;}
  if(!SAVE.charms.protect)ENH.protect=false;
  if(!SAVE.charms.luck||g.lv>LUCK_MAX_LV)ENH.luck=false;
  const cap=enhCap(g),max=g.lv>=cap,rate=max?0:Math.min(100,ENH_RATE[g.lv]+(ENH.luck?10:0)),cost=enhCost(g.lv);
  const risk=g.lv<4?"失敗：沒有損失":g.lv>=ENH_MAX?"⚡超頻區：失敗掉 1 級":"失敗：掉 1 級";
  const nx={...g,lv:g.lv+1};
  openModal(`<h3>🔨 強化 ${qTag(GEAR[g.base].q)}${gearName(g)}</h3>
    ${ENH.res?`<div class="enhres ${ENH.res.ok?"ok":"bad"}">${ENH.res.msg}</div>`:""}
    ${max?`<p>已經強化到 +${cap}，無法再強化。</p>`:`
    <div>${statStr(gearStats(g))} <b>→</b> <span style="color:var(--green)">${statStr(gearStats(nx))}</span></div>
    <div style="margin-top:8px">成功率 <b style="color:var(--gold)">${rate}%</b>　<span class="dim small">${ENH.protect?"🧿 已使用保護符：失敗不掉級":risk}</span></div>
    <div class="ratebar"><i style="width:${rate}%"></i></div>
    <div class="row small" style="margin-top:6px">
      <label><input type="checkbox" ${ENH.protect?"checked":""} ${SAVE.charms.protect?"":"disabled"} onchange="ENH.protect=this.checked;openEnhance(${uid})"> 🧿 保護符（剩 ${SAVE.charms.protect}）</label>
      <label><input type="checkbox" ${ENH.luck?"checked":""} ${SAVE.charms.luck&&g.lv<=LUCK_MAX_LV?"":"disabled"} onchange="ENH.luck=this.checked;openEnhance(${uid})"> 🍀 幸運符 +10%（剩 ${SAVE.charms.luck}${g.lv>LUCK_MAX_LV?`，+${LUCK_MAX_LV} 以上不能用`:""}）</label></div>`}
    <div class="row" style="margin-top:12px">
      ${max?"":`<button class="pri" onclick="doEnhance(${uid})" ${SAVE.gold<cost?"disabled":""}>🔨 強化（🪙${cost}）</button>`}
      <button onclick="openGear(${uid})">返回</button><button style="margin-left:auto" onclick="closeModal();render()">關閉</button></div>`);
}
function doEnhance(uid){
  const g=gearById(uid);if(!g||g.lv>=enhCap(g))return;
  const cost=enhCost(g.lv);if(SAVE.gold<cost){toast("金條不足");return;}
  SAVE.gold-=cost;
  const prot=ENH.protect&&SAVE.charms.protect>0,luck=ENH.luck&&SAVE.charms.luck>0&&g.lv<=LUCK_MAX_LV;
  if(luck)SAVE.charms.luck--;
  const rate=Math.min(100,ENH_RATE[g.lv]+(luck?10:0)),from=g.lv;
  seededRoll("enh:"+g.uid,()=>{ // 每件裝備分開計次
  if(rnd()*100<rate){g.lv++;ENH.res={ok:true,msg:`✨ 強化成功！+${from} → +${g.lv}`};g.lv>=7?SFX.ssr():SFX.sr();
    if(g.lv===ENH_OC&&!(g.fx||[]).some(f=>f.oc)){ // +20：額外增加 1 條隨機詞條（不與現有的重複），每件只送一次；詞條標上 oc:1，強化轉移時留在原裝備
      g.fx=g.fx||[];const [k]=pickAffixKeys(1,g.fx.map(f=>f.k));
      if(k){g.fx.push({k,v:affixRoll(k,GEAR[g.base].q,GEAR[g.base].slot),oc:1});ENH.res.msg+=`<br>⚡ 超頻完成！獲得額外詞條：${fxStr({base:g.base,fx:[g.fx[g.fx.length-1]]})}`;}
      SFX.ssr();}}
  else if(from<4){ENH.res={ok:false,msg:`💥 強化失敗……（+${from}，沒有損失）`};SFX.lose();}
  else if(prot){SAVE.charms.protect--;ENH.res={ok:false,msg:`💥 強化失敗！🧿 保護符碎了，等級保住在 +${from}`};SFX.miss();}
  else{g.lv--;ENH.res={ok:false,msg:`💥 強化失敗！+${from} → +${g.lv}`};SFX.lose();}
  });
  save();renderHeader();openEnhance(uid);
}

