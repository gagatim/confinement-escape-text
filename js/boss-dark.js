"use strict";
/* ===================== DATA: 小丑系列（後期支線魔王） =====================
   解鎖：第三季通關第 30 章（s3AllClear）。看門狗、偽木偶獸、木偶獸開放給所有玩家；其餘還沒開放，只有 S3_ACCTS 裡的測試帳號看得到。
   強度：木偶獸＝比照第 6 位「永夜帝王」、海龍獸＝比照第 7 位「天命霸主」、機械龍獸＝比照第 8 位「終焉行者」，小丑皇＝終焉行者的 1.3 倍。四位另外有 2～3 個技能與較高的吸血減免。可以不打。
   順序：木偶獸 → 海龍獸 → 機械龍獸 → 小丑皇（最後）。獎勵：金條、經驗、突破石（第一版沒有專屬裝備）。
   頭像與爆氣圖還沒有：用 emoji（爆氣後換 emoji2）。之後把圖放進 images/bosses/{代號}_1.webp／_2.webp，並把 img:true 補上即可。 */
const DARK_LIST=["watchdog","fakepuppet","puppetbeast","fakesea","seadragon","fakemech","mechdragon","fakeclown","clownking"];
const DARK_FAKES={fakepuppet:"puppetbeast",fakemech:"mechdragon",fakesea:"seadragon",fakeclown:"clownking"}; // 偽王 → 本尊
const DARK_OFFSET=BOSS_LIST.length; // 獎勵公式接在 8 位支線魔王後面
const darkOpen=()=>s3AllClear();
const DARK_OPEN=["watchdog","fakepuppet","puppetbeast"]; // 一般玩家看得到的王；其餘還沒開放
const darkShown=()=>s3Test()?DARK_LIST:DARK_OPEN;
const darkLoot=id=>s3Test()||DARK_OPEN.includes(id); // 掉落物（專屬裝備、通行證）：開放的王才掉
const darkUnlocked=i=>darkOpen()&&(i===0||((s3Test()||DARK_OPEN.includes(DARK_LIST[i]))&&(SAVE.bosses[DARK_LIST[i-1]]||0)>=darkNeed(i)));
// 解鎖第 i 位要打倒上一位幾次：偽王要打倒 30 次（偽木偶獸 10 次）才輪到本尊，其他打倒 1 次
const darkNeed=i=>{const p=DARK_LIST[i-1];return p==="fakepuppet"?10:DARK_FAKES[p]?30:1;};
const DARK_KINGS=["puppetbeast","seadragon","mechdragon","clownking"]; // 四天王（看門狗、偽王不算）
// 第 0 位看門狗是守門關，獎勵比照第 3 位支線魔王；後面四位天王的獎勵不受影響
// 偽王的獎勵比照它前一位（偽木偶獸比照第 4 位支線魔王）
const darkReward=i=>{if(i===0)return bossReward(2);const id=DARK_LIST[i];if(id==="fakepuppet")return bossReward(3);return bossReward(DARK_OFFSET+DARK_KINGS.indexOf(DARK_FAKES[id]||id)-(DARK_FAKES[id]?1:0));};
// 每日挑戰次數（只限有列出的王）：開戰時就扣，輸贏都算，跨日重置；各王分開算。存 SAVE.darkday={d,n,m}（n＝看門狗次數，m＝其他王各自的次數）
const DARK_DAILY={watchdog:25,fakepuppet:50,fakemech:50,fakesea:50,fakeclown:50};
const darkToday=()=>{const x=SAVE.darkday;return x&&x.d===s3Today()?x:{d:s3Today(),n:0};};
const darkUsed=id=>{const x=darkToday();return id==="watchdog"?x.n:(x.m&&x.m[id])||0;};
const darkLeft=id=>DARK_DAILY[id]?Math.max(0,DARK_DAILY[id]-darkUsed(id)):Infinity;
// 後台通行證：打贏偽王有機率（各王分開設定）拿到本尊的通行證（不設上限）；挑戰本尊開戰時扣 1 張，輸贏都扣。存 SAVE.darkTks={本尊代號:張數}
const DARK_TK_RATE={}; // 沒列出的偽王用 30%
const tkRate=id=>DARK_TK_RATE[id]??.3;
const darkTkName=king=>({puppetbeast:"木偶獸",mechdragon:"機械龍獸",seadragon:"海龍獸",clownking:"小丑皇"})[king]+"後台通行證";
function darkTks(){
  if(!SAVE.darkTks)SAVE.darkTks={};
  if(SAVE.darkTk){SAVE.darkTks.puppetbeast=(SAVE.darkTks.puppetbeast||0)+SAVE.darkTk;delete SAVE.darkTk;} // 舊欄位（只有木偶獸時）
  return SAVE.darkTks;
}
const darkTk=king=>darkTks()[king]||0;
const darkNoTk=id=>DARK_KINGS.includes(id)&&darkTk(id)<1;
const fakeOf=king=>Object.keys(DARK_FAKES).find(f=>DARK_FAKES[f]===king);
// 專屬掉落：首次討伐全部必掉，之後每件各自依機率，沒有保底
const DARK_DROP={watchdog:["gateboots"],fakepuppet:["knotcap"],puppetbeast:["stringhat"],fakemech:["tingoggle"],mechdragon:["gearhelm"],
  fakesea:["leakboots"],seadragon:["tideboots"],fakeclown:["fakeshoes","fakecap"],clownking:["curtainshoes","curtaincap"]};
const DARK_DROP_RATE={fakepuppet:.1,puppetbeast:.06,mechdragon:.06,seadragon:.06}; // 首次之後的掉率，各王分開設定；沒列出的用 4%
const DARK_REDROP=["fakepuppet"]; // 掉落物晚開放：開放前已首殺的人，下次打贏再必掉一次（領過記在 SAVE.redrop）
const darkRate=id=>DARK_DROP_RATE[id]??.04;
function darkDropText(k){const b=Object.keys(DARK_DROP).find(x=>DARK_DROP[x].includes(k));return b?`🤡 小丑系列・打倒${MONSTERS[b].name}掉落（首次必掉）`:"尚未開放取得";}
const darkArt=(id,px,p2)=>MONSTERS[id].img?`<img src="images/bosses/${id}_${p2?2:1}.webp" alt="" style="width:${px}px;height:${px}px;border-radius:14px;object-fit:cover">`:`<span class="emo" style="font-size:${Math.round(px*.7)}px">${p2&&MONSTERS[id].emoji2||MONSTERS[id].emoji}</span>`;
const aliveOf=(B,u)=>foes(B,u).filter(x=>x.alive);
// 蓄力砲（海龍獸、偽海龍獸）：鎖定生命最低的敵人，下一次行動發射（目標倒下或有人嘲諷時改打別人）
function chargeShot(B,u,msg,fireMsg,mult,pierce){
  const f=validTargets(B,u,"enemy").slice().sort((a,b)=>a.hp-b.hp)[0];if(!f)return;
  blog(B,`${msg}，牠瞄準了 ${nm(f)}。`,"bad");fx(B,u,"蓄力中","sk");
  u.flags.charge=()=>{const v=validTargets(B,u,"enemy"),t=v.includes(f)&&f.alive?f:pick(v);if(!t)return;blog(B,`${fireMsg}吞沒了 ${nm(t)}。`,"bad");castFx(B,u);hit(B,u,t,mult,{pierce,noSpread:true});};
}
// 結尾標籤（小丑皇、偽小丑皇）：先打一下再掛標籤（結算與撕掉在 battle.js）
function writeEnding(B,u,mult,msg){
  const f=validTargets(B,u,"enemy").filter(x=>!x.st.ending);if(!f.length)return;
  const t=pick(f);blog(B,msg,"bad");hit(B,u,t,1.0);
  if(t.alive){t.st.ending={t:2,m:mult,by:u.uid};blog(B,`🎬 ${nm(t)} 身上被掛上了結尾標籤。把血補滿才撕得掉！`,"bad");fx(B,t,"結尾","sk");}
}
// 收成吊飾（小丑皇、偽小丑皇）：至少留一名敵人在場（離場與救回在 battle.js）
function makeCharm(B,u,turns,msg){
  const free=aliveOf(B,u).filter(x=>!x.st.charm),f=free.filter(x=>x.id!=="master");if(free.length<2||!f.length)return;
  const t=pick(f);blog(B,msg,"bad");
  t.st.charm={t:turns,by:u.uid,hp:u.hp-Math.round(u.maxHp*.1)};blog(B,`🧸 ${nm(t)} 被收成了吊飾！`,"bad");fx(B,t,"吊飾","sk");
}
Object.assign(MONSTERS,{
  watchdog:{name:"看門狗",img:true,emoji:"🐕",emoji2:"🐺",r:"SSR",sureHit:.5,leechRed:0.3,drp:.1,gx:{ccres:30},hp:1120,atk:91,def:21,spd:28,boss2:{hp:.7,atk:.35,spd:2},
    quote:"票，只能進。不能出。",
    skills:[
      {name:"撲咬",cd:3,t:"enemy",kind:"dmg",desc:"造成1.8倍攻擊傷害，目標流血2回合（每回合約為自己攻擊的10%，效果同中毒）。爆氣後同時咬3名敵人。",
        use(B,u,t){blog(B,u.flags.p2?"🐺 三顆頭同時撲了上來！":`🐕 看門狗撲向 ${nm(t)}。`,"bad");
          const d=Math.max(1,Math.round(stat(u,"atk")*.1)),others=u.flags.p2?aliveOf(B,u).filter(x=>x!==t).sort(()=>rnd()-.5).slice(0,2):[];
          u.fxMode="bite";[t,...others].forEach(x=>{if(!x.alive)return;hit(B,u,x,1.8,{noSpread:!!u.flags.p2});if(x.alive)poison(B,x,d,2);});u.fxMode=null;}},
      {name:"嗅出弱者",cd:4,t:"none",kind:"dmg",desc:"盯上生命最低的敵人：防禦降低20%（2回合），再連咬兩口，各0.8倍攻擊傷害。",
        use(B,u){const f=validTargets(B,u,"enemy").slice().sort((a,b)=>a.hp-b.hp)[0];if(!f)return;blog(B,`🐕 牠聞到了 ${nm(f)} 身上的血味。`,"bad");
          buff(B,f,"def",-Math.max(1,Math.round(stat(f,"def")*.2)),2);lockFx(B,f);for(let n=0;n<2;n++)if(f.alive)hit(B,u,f,.8);}},
      {name:"狂吠",cd:5,t:"none",kind:"dmg",desc:"對全體敵人各造成0.7倍攻擊傷害，並使其攻擊降低15%（2回合）；存活的看門小犬攻擊提高15%（2回合）。",
        use(B,u){blog(B,"🐕 汪！汪！整條後台走廊都在震動。","bad");howlFx(B,u);u.fxMode="howl";
          aliveOf(B,u).forEach(t=>{hit(B,u,t,.7,{noSpread:true});if(t.alive)buff(B,t,"atk",-Math.max(1,Math.round(stat(t,"atk")*.15)),2);});u.fxMode=null;
          mates(B,u).filter(x=>x.id.startsWith("watchdog_m")&&x.alive).forEach(x=>buff(B,x,"atk",Math.max(1,Math.round(stat(x,"atk")*.15)),2));}}],
    passive:{name:"不讓過",desc:"「狂犬」：每次攻擊有50%機率發動絕對命中（無法被閃避）。｜受到的傷害降低10%；有30%機率抵抗暈眩；每倒下一名敵人或自己的看門小犬，攻擊永久+5%。｜項圈斷開（爆氣）：撲咬改為同時咬3人。｜激動模式（面對 5 人以上的隊伍時啟動）：單體攻擊擴散 20%，技能傷害 +10%，普通攻擊 +10%，且普通攻擊連打兩下。｜吸血減免：玩家對自己造成傷害時，吸血效果減少 30%。"}},
  fakepuppet:{name:"偽木偶獸",img:true,emoji:"🎎",emoji2:"🪆",r:"SSR",sureHit:.75,leechRed:0.3,drp:.15,regenp:.03,hp:1740,atk:57,def:5,spd:40,boss2:{hp:.7,atk:.35,spd:2},gx:{crit:10},
    quote:"我才是真的。……應該是吧。",
    skills:[
      {name:"粗製牽絲",cd:4,t:"enemy",kind:"dmg",desc:"造成1.8倍攻擊傷害，並用線纏住目標和另外隨機1名敵人（被牽連的人不受傷害），使其陷入「控制」（接下來2次行動，每次有50%機率被線操縱、無法操作並普通攻擊隊友）。",
        use(B,u,t){blog(B,`🎎 打結的粗線纏上了 ${nm(t)}。`,"bad");hit(B,u,t,1.8);
          const more=aliveOf(B,u).filter(x=>x!==t&&x.id!=="master").sort((a,b)=>!!a.st.ctrl-!!b.st.ctrl||rnd()-.5).slice(0,1); // 另外牽連 1 人：優先挑還沒被控制的
          [t,...more].forEach(x=>{if(x.alive)control(B,x,.5,2);});}},
      {name:"穿幫",cd:4,t:"none",kind:"dmg",desc:"對全體敵人各造成1.5倍攻擊傷害，之後被「控制」的敵人立刻被線操縱、普通攻擊隊友一次。",
        when:(B,u)=>aliveOf(B,u).some(x=>x.st.ctrl),
        use(B,u){blog(B,"🎎 線全打結了，連台下的人都被扯著走。","bad");
          aliveOf(B,u).forEach(t=>hit(B,u,t,1.5,{noSpread:true}));
          aliveOf(B,u).filter(x=>x.st.ctrl&&x.id!=="master").forEach(a=>{if(!a.alive)return;const o=aliveOf(B,u).filter(x=>x!==a);if(!o.length)return;
            const t=pick(o);blog(B,`🪢 ${nm(a)} 被線操縱，攻擊了 ${nm(t)}！`,"bad");hit(B,a,t,1,{noSpread:true});});}},
      {name:"召回次品",cd:7,t:"none",kind:"buff",desc:"讓1隻倒下的次品木偶以70%生命復活。",
        when:(B,u)=>B.units.some(x=>x.side===u.side&&!x.alive&&x.id==="fakepuppet_m"),
        use(B,u){const d=B.units.find(x=>x.side===u.side&&!x.alive&&x.id==="fakepuppet_m");if(!d)return;blog(B,`🎎 「壞掉了？沒關係，黏一黏還能用。」${nm(d)} 又站了起來。`,"bad");revive(B,d,.7);}}],
    passive:{name:"仿冒品",desc:"「絕對命中」：每次攻擊有75%機率發動（無法被閃避）。｜受到的傷害降低15%；每回合開始恢復3%最大生命。｜吸血減免：玩家對自己造成傷害時，吸血效果減少 30%。｜激動模式（面對 5 人以上的隊伍時啟動）：單體攻擊擴散 20%，技能傷害 +10%，普通攻擊 +10%。"}},
  puppetbeast:{name:"木偶獸",img:true,emoji:"🪆",emoji2:"🎭",r:"SSR",sureHit:1,leechRed:0.35,drp:.2,regenp:.03,hp:1999,atk:105,def:10,spd:54,boss2:{hp:.7,atk:.35,spd:2},gx:{crit:15},
    quote:"別動。動的話，線會斷。",
    skills:[
      {name:"牽絲",cd:4,t:"enemy",kind:"dmg",desc:"造成2.0倍攻擊傷害，並用線纏住目標和另外隨機1名敵人（被牽連的人不受傷害），使其陷入「控制」（接下來2次行動，每次有50%機率被線操縱、無法操作並普通攻擊隊友；爆氣後70%）。",
        use(B,u,t){blog(B,`🪆 銀線一抖，${nm(t)} 的手腳不聽使喚了。`,"bad");hit(B,u,t,2.0);
          const more=aliveOf(B,u).filter(x=>x!==t&&x.id!=="master").sort((a,b)=>!!a.st.ctrl-!!b.st.ctrl||rnd()-.5).slice(0,1); // 另外牽連 1 人：優先挑還沒被控制的
          [t,...more].forEach(x=>{if(x.alive)control(B,x,u.flags.p2?.7:.5,2);});}},
      {name:"傀儡劇",cd:4,t:"none",kind:"dmg",desc:"對全體敵人各造成1.0倍攻擊傷害（爆氣後1.2倍），之後被「控制」的敵人立刻被線操縱、普通攻擊隊友一次。",
        when:(B,u)=>aliveOf(B,u).some(x=>x.st.ctrl)||!canUseSkill(B,u,0), // 電腦先放牽絲上線，再用傀儡劇收線
        use(B,u){blog(B,"🪆 「各位觀眾，請欣賞——自相殘殺。」","bad");
          aliveOf(B,u).forEach(t=>hit(B,u,t,u.flags.p2?1.2:1.0,{noSpread:true}));
          aliveOf(B,u).filter(x=>x.st.ctrl&&x.id!=="master").forEach(a=>{if(!a.alive)return;const o=aliveOf(B,u).filter(x=>x!==a);if(!o.length)return;
            const t=pick(o);blog(B,`🪢 ${nm(a)} 被線操縱，攻擊了 ${nm(t)}！`,"bad");hit(B,a,t,1,{noSpread:true});});}},
      {name:"召回木偶",cd:7,t:"none",kind:"buff",desc:"讓1隻倒下的提線木偶以70%生命復活。",
        when:(B,u)=>B.units.some(x=>x.side===u.side&&!x.alive&&x.id==="puppetbeast_m"),
        use(B,u){const d=B.units.find(x=>x.side===u.side&&!x.alive&&x.id==="puppetbeast_m");if(!d)return;blog(B,`🪆 銀線一收，${nm(d)} 又被吊了起來。`,"bad");revive(B,d,.7);}}],
    passive:{name:"線在我手上",desc:"「絕對命中」：攻擊無法被閃避。｜受到的傷害降低20%；每回合開始恢復3%最大生命。｜吸血減免：玩家對自己造成傷害時，吸血效果減少 35%。｜激動模式（面對 5 人以上的隊伍時啟動）：單體攻擊擴散 20%，技能傷害 +10%，普通攻擊 +10%。"}},
  fakemech:{name:"偽機械龍獸",emoji:"🦖",emoji2:"🔧",r:"SSR",sureHit:0.9,leechRed:0.65,drp:0.18,hp:18500,atk:1035,def:305,spd:210,boss2:{hp:.7,atk:.35,spd:2},gx:{crit:12},
    quote:"合格。我自己蓋的章。",
    skills:[
      {name:"鬆脫拆甲",cd:3,t:"enemy",kind:"dmg",desc:"造成2.0倍攻擊傷害，目標防禦降低15%（2回合）。",
        use(B,u,t){blog(B,`🦖 生鏽的爪子刮過 ${nm(t)} 的防具。`,"bad");hit(B,u,t,2.0);if(t.alive)buff(B,t,"def",-Math.max(1,Math.round(stat(t,"def")*.15)),2);}},
      {name:"山寨雙砲",cd:6,t:"none",kind:"dmg",desc:"兩根排氣管改成的大砲接連開火，對全體敵人轟擊兩次，每次0.6倍攻擊傷害（爆氣後0.7倍）。",
        use(B,u){blog(B,"🦖 兩根排氣管「噗、噗」地噴出火光。","bad");for(let n=0;n<2;n++)aliveOf(B,u).forEach(t=>hit(B,u,t,u.flags.p2?.7:.6,{noSpread:true}));}},
      {name:"漏氣噴射",cd:5,t:"none",kind:"dmg",desc:"對全體敵人各造成0.8倍攻擊傷害（爆氣後0.9倍），之後自己攻擊永久+3%。",
        use(B,u){blog(B,"🦖 爐心嘶嘶漏氣，還是噴出了一團火。","bad");aliveOf(B,u).forEach(t=>hit(B,u,t,u.flags.p2?.9:.8,{noSpread:true}));u.perm.atk=(u.perm.atk||0)+Math.max(1,Math.round(u.atk*.03));}}],
    passive:{name:"仿冒品",desc:"「絕對命中」：每次攻擊有90%機率發動（無法被閃避）。｜受到的傷害降低18%。｜吸血減免：玩家對自己造成傷害時，吸血效果減少 65%。｜激動模式（面對 5 人以上的隊伍時啟動）：單體攻擊擴散 20%，技能傷害 +10%，普通攻擊 +10%。"}},
  mechdragon:{name:"機械龍獸",emoji:"🐉",emoji2:"🔥",r:"SSR",sureHit:1,leechRed:0.7,drp:.2,hp:20000,atk:1080,def:320,spd:240,boss2:{hp:.7,atk:.35,spd:2},gx:{crit:20},
    quote:"不合格的零件，全部拆掉。",
    skills:[
      {name:"拆甲",cd:3,t:"enemy",kind:"dmg",desc:"造成2.2倍攻擊傷害，清除目標身上所有增益，並使其防禦降低25%（2回合）。",
        use(B,u,t){blog(B,`🐉 利爪撕開了 ${nm(t)} 的防具。`,"bad");hit(B,u,t,2.2);if(t.alive){t.buffs=t.buffs.filter(b=>b.v<=0);buff(B,t,"def",-Math.max(1,Math.round(stat(t,"def")*.25)),2);}}},
      {name:"雙砲齊射",cd:6,t:"none",kind:"dmg",desc:"背上兩門大砲接連開火，對全體敵人轟擊兩次，每次1.0倍攻擊傷害（爆氣後1.2倍）。",
        use(B,u){blog(B,"🐉 背上的雙砲轉向，砲口同時亮了起來。","bad");for(let n=0;n<2;n++)aliveOf(B,u).forEach(t=>hit(B,u,t,u.flags.p2?1.2:1.0,{noSpread:true}));}},
      {name:"過載噴射",cd:5,t:"none",kind:"dmg",desc:"對全體敵人各造成1.3倍攻擊傷害（爆氣後1.5倍），之後自己攻擊永久+5%。",
        use(B,u){blog(B,"🐉 齒輪高速咬合，爐心噴出赤紅的火焰。","bad");aliveOf(B,u).forEach(t=>hit(B,u,t,u.flags.p2?1.5:1.3,{noSpread:true}));u.perm.atk=(u.perm.atk||0)+Math.max(1,Math.round(u.atk*.05));}}],
    passive:{name:"持續過載",desc:"「絕對命中」：攻擊無法被閃避。｜受到的傷害降低20%；每次施放「過載噴射」，攻擊永久+5%。｜吸血減免：玩家對自己造成傷害時，吸血效果減少 70%。｜激動模式（面對 5 人以上的隊伍時啟動）：單體攻擊擴散 20%，技能傷害 +10%，普通攻擊 +10%。"}},
  fakesea:{name:"偽海龍獸",emoji:"🐡",emoji2:"💧",r:"SSR",sureHit:0.85,leechRed:0.6,drp:0.18,hp:8500,atk:520,def:145,spd:100,boss2:{hp:.7,atk:.35,spd:2},gx:{crit:8},
    quote:"水很深。……大概到膝蓋。",
    skills:[
      {name:"漏水潮湧",cd:3,t:"enemy",kind:"dmg",desc:"造成2.4倍攻擊傷害，並使目標溺水（每回合約為自己攻擊的8%，2回合）。",
        use(B,u,t){blog(B,`🐡 一大桶髒水潑向 ${nm(t)}。`,"bad");hit(B,u,t,2.4);if(t.alive)poison(B,t,Math.max(1,Math.round(stat(u,"atk")*.08)),2);}},
      {name:"漏水主砲",cd:6,t:"none",kind:"dmg",desc:"鎖定生命最低的敵人開始蓄力，下一次行動發射：造成3.0倍攻擊傷害（爆氣後3.5倍）。暈眩只能延後發射；目標倒下或有人嘲諷時會改打別人。",
        use(B,u){chargeShot(B,u,"🐡 道具水管對準前方，咕嚕咕嚕地蓄水","💦 水管噴發！水柱",u.flags.p2?3.5:3.0,false);}},
      {name:"水槽翻倒",cd:5,t:"none",kind:"dmg",desc:"對全體敵人各造成0.5倍攻擊傷害，並使其溺水（每回合約為自己攻擊的6%，2回合；爆氣後9%）。",
        use(B,u){blog(B,"🐡 整座道具水槽翻了過來。","bad");const d=Math.max(1,Math.round(stat(u,"atk")*(u.flags.p2?.09:.06)));aliveOf(B,u).forEach(t=>{hit(B,u,t,.5,{noSpread:true});if(t.alive)poison(B,t,d,2);});}}],
    passive:{name:"仿冒品",desc:"「絕對命中」：每次攻擊有85%機率發動（無法被閃避）。｜受到的傷害降低18%。｜吸血減免：玩家對自己造成傷害時，吸血效果減少 60%。｜激動模式（面對 5 人以上的隊伍時啟動）：單體攻擊擴散 20%，技能傷害 +10%，普通攻擊 +10%。"}},
  seadragon:{name:"海龍獸",emoji:"🐋",emoji2:"🌊",r:"SSR",sureHit:1,leechRed:0.7,drp:.2,regenp:.02,hp:17000,atk:990,def:290,spd:180,boss2:{hp:.7,atk:.35,spd:2},gx:{dodge:10},
    quote:"底下很安靜。留下來吧。",
    skills:[
      {name:"蓄力主砲",cd:6,t:"none",kind:"dmg",desc:"鎖定生命最低的敵人開始蓄力，下一次行動發射：造成4.5倍攻擊傷害、無視防禦（爆氣後5.5倍）。暈眩只能延後發射；目標倒下或有人嘲諷時會改打別人。",
        use(B,u){chargeShot(B,u,"🐋 鼻頭的主砲開始發光","💥 主砲發射！光束",u.flags.p2?5.5:4.5,true);}},
      {name:"潮湧",cd:3,t:"enemy",kind:"dmg",desc:"造成2.8倍攻擊傷害，並使目標速度降低25%（2回合）。",
        use(B,u,t){blog(B,`🐋 巨浪拍下，${nm(t)} 被捲進了水底。`,"bad");hit(B,u,t,2.8);if(t.alive)buff(B,t,"spd",-Math.max(1,Math.round(stat(t,"spd")*.25)),2);}},
      {name:"深海壓力",cd:5,t:"none",kind:"dmg",desc:"對全體敵人各造成0.9倍攻擊傷害，並使其溺水（每回合約為自己攻擊的10%，3回合；爆氣後15%）。",
        use(B,u){blog(B,"🐋 水壓從四面八方擠壓過來，連呼吸都變得沉重。","bad");const d=Math.max(2,Math.round(stat(u,"atk")*(u.flags.p2?.15:.10)));aliveOf(B,u).forEach(t=>{hit(B,u,t,.9,{noSpread:true});if(t.alive)poison(B,t,d,3);});}}],
    passive:{name:"深海之軀",desc:"「絕對命中」：攻擊無法被閃避。｜受到的傷害降低20%；每回合開始恢復2%最大生命。｜吸血減免：玩家對自己造成傷害時，吸血效果減少 70%。｜激動模式（面對 5 人以上的隊伍時啟動）：單體攻擊擴散 20%，技能傷害 +10%，普通攻擊 +10%。"}},
  fakeclown:{name:"偽小丑皇",emoji:"🤹",emoji2:"🎪",r:"SSR",absEvade:.075,sureHit:0.95,leechRed:0.75,drp:0.22,hp:23000,atk:1230,def:365,spd:275,boss2:{hp:.7,atk:.35,spd:2},gx:{crit:15},
    quote:"掌聲呢？我明明有放錄音。",
    skills:[
      {name:"山寨落幕",cd:3,t:"none",kind:"dmg",desc:"挑生命最低的敵人，造成2.0倍攻擊傷害、無視防禦。",
        use(B,u){const f=aliveOf(B,u).sort((a,b)=>a.hp-b.hp)[0];if(!f)return;blog(B,`🤹 「${nm(f)}，你的結尾……我抄一下。」`,"bad");hit(B,u,f,2.0,{pierce:true});}},
      {name:"抄來的結尾",cd:6,t:"none",kind:"dmg",desc:"對一名敵人造成1.0倍攻擊傷害並掛上結尾標籤：目標再行動2次後，受到2.5倍攻擊傷害、無視防禦。期間把目標的生命補滿就能撕掉標籤。",
        when:(B,u)=>aliveOf(B,u).some(x=>!x.st.ending),
        use(B,u){writeEnding(B,u,2.5,"🤹 「這張標籤我撿到的，名字改一改還能用。」");}},
      {name:"先鞠個躬",cd:5,t:"enemy",kind:"dmg",desc:"造成1.0倍攻擊傷害，目標防禦降低15%（2回合）。",
        use(B,u,t){blog(B,`🤹 他自己先深深一鞠躬，再一把按下 ${nm(t)} 的頭。`,"bad");hit(B,u,t,1.0);if(t.alive)buff(B,t,"def",-Math.max(1,Math.round(stat(t,"def")*.15)),2);}},
      {name:"夾娃娃機",cd:7,t:"none",kind:"dmg",desc:"用一塊布蓋住一名敵人，收成小吊飾：1次行動內離場（無法行動，也不會被攻擊）。在那之前把施術者打掉最大生命的10%，就能提早救回。",
        when:(B,u)=>aliveOf(B,u).filter(x=>!x.st.charm&&x.id!=="master").length>1,
        use(B,u){makeCharm(B,u,1,"🤹 他拿出一塊桌巾，「咻」地蓋了下去。");}},
      {name:"道具雙劍",cd:4,t:"none",kind:"dmg",desc:"隨機射出2把劍，每把0.7倍攻擊傷害（爆氣後0.8倍），可能重複打中同一人。",
        use(B,u){blog(B,"🤹 兩把塑膠劍歪歪扭扭地飛了出去。","bad");for(let i=0;i<2;i++){const f=aliveOf(B,u);if(!f.length)return;hit(B,u,pick(f),u.flags.p2?0.8:0.7,{noSpread:true});}}},
      {name:"罐頭掌聲",cd:4,t:"none",kind:"dmg",desc:"對全體敵人各造成0.6倍攻擊傷害（爆氣後0.7倍）。",
        use(B,u){blog(B,"🤹 他按下錄音機，「啪啪啪」的掌聲震得人發疼。","bad");aliveOf(B,u).forEach(t=>hit(B,u,t,u.flags.p2?.7:.6,{noSpread:true}));}},
      {name:"山寨謝幕",cd:5,t:"none",kind:"dmg",desc:"對全體敵人各造成0.4倍攻擊傷害。爆氣後，再模仿三位天王的招式：操縱1名敵人攻擊隊友（1.0倍）、使全體溺水（每回合約攻擊的6%，2回合）、並使生命最低的敵人防禦降低15%（2回合）。",
        use(B,u){blog(B,"🤹 「接下來……呃，壓軸好戲！」","bad");aliveOf(B,u).forEach(t=>hit(B,u,t,.4,{noSpread:true}));
          if(!u.flags.p2)return;
          blog(B,"🤹 他翻了翻小抄：「這招我有偷學。」","bad");
          const a=aliveOf(B,u).filter(x=>x.id!=="master").sort(()=>rnd()-.5)[0];if(a){const o=aliveOf(B,u).filter(x=>x!==a);if(o.length)hit(B,a,pick(o),1.0,{noSpread:true});}
          const d=Math.max(1,Math.round(stat(u,"atk")*.06));aliveOf(B,u).forEach(t=>poison(B,t,d,2));
          const f=aliveOf(B,u).sort((a,b)=>a.hp-b.hp)[0];if(f)buff(B,f,"def",-Math.max(1,Math.round(stat(f,"def")*.15)),2);}}],
    passive:{name:"仿冒品",desc:"「絕對命中」：每次攻擊有95%機率發動（無法被閃避）。｜「絕對閃避」：受到攻擊時有7.5%機率完全閃掉（任何攻擊都適用）。｜受到的傷害降低22%。｜吸血減免：玩家對自己造成傷害時，吸血效果減少 75%。｜激動模式（面對 5 人以上的隊伍時啟動）：單體攻擊擴散 20%，技能傷害 +10%，普通攻擊 +10%。"}},
  clownking:{name:"小丑皇",emoji:"🤡",emoji2:"🃏",r:"SSR",absEvade:.15,sureHit:1,leechRed:0.8,drp:.25,hp:26000,atk:1404,def:416,spd:312,boss2:{hp:.7,atk:.35,spd:2},gx:{crit:20,steal:10},
    quote:"落幕最精彩。……而你們，是我的壓軸。",
    skills:[
      {name:"落幕",cd:3,t:"none",kind:"dmg",desc:"挑生命最低的敵人，造成2.4倍攻擊傷害、無視防禦（爆氣後3.0倍）。",
        use(B,u){const f=aliveOf(B,u).sort((a,b)=>a.hp-b.hp)[0];if(!f)return;blog(B,`🤡 「${nm(f)}，你的結尾，我來寫。」`,"bad");hit(B,u,f,u.flags.p2?3.0:2.4,{pierce:true});}},
      {name:"寫下結尾",cd:6,t:"none",kind:"dmg",desc:"對一名敵人造成1.0倍攻擊傷害並掛上結尾標籤：目標再行動2次後，受到4.0倍攻擊傷害、無視防禦。期間把目標的生命補滿就能撕掉標籤。",
        when:(B,u)=>aliveOf(B,u).some(x=>!x.st.ending),
        use(B,u){writeEnding(B,u,4.0,"🤡 「意外落幕、悲壯離場，還是英勇犧牲？我幫你選。」");}},
      {name:"鞠個躬吧",cd:5,t:"enemy",kind:"dmg",desc:"造成1.5倍攻擊傷害，使目標暈眩（1次行動）、防禦降低25%（2回合）。",
        use(B,u,t){blog(B,`🤡 「離場要有個漂亮的結尾。來，${nm(t)}，鞠個躬吧。」`,"bad");hit(B,u,t,1.5);if(t.alive){stun(B,t,1);buff(B,t,"def",-Math.max(1,Math.round(stat(t,"def")*.25)),2);}}},
      {name:"收成吊飾",cd:7,t:"none",kind:"dmg",desc:"用一塊布蓋住一名敵人，收成小吊飾：2次行動內離場（無法行動，也不會被攻擊）。在那之前把施術者打掉最大生命的10%，就能提早救回。",
        when:(B,u)=>aliveOf(B,u).filter(x=>!x.st.charm&&x.id!=="master").length>1,
        use(B,u){makeCharm(B,u,2,"🤡 一塊布輕輕落下——「這個，我收藏了。」");}},
      {name:"王牌四劍",cd:4,t:"none",kind:"dmg",desc:"隨機射出4把劍，每把0.9倍攻擊傷害（爆氣後1.1倍），可能重複打中同一人。",
        use(B,u){blog(B,"🤡 他抽出背後的四把劍，隨手一拋。","bad");for(let i=0;i<4;i++){const f=aliveOf(B,u);if(!f.length)return;hit(B,u,pick(f),u.flags.p2?1.1:0.9,{noSpread:true});}}},
      {name:"鼓掌",cd:4,t:"none",kind:"dmg",desc:"對全體敵人各造成1.0倍攻擊傷害（爆氣後1.2倍）。",
        use(B,u){blog(B,"🤡 啪、啪、啪。每一聲掌聲，都是一次重擊。","bad");aliveOf(B,u).forEach(t=>hit(B,u,t,u.flags.p2?1.2:1.0,{noSpread:true}));}},
      {name:"謝幕演出",cd:5,t:"none",kind:"dmg",desc:"對全體敵人各造成0.6倍攻擊傷害。爆氣後，再借三位天王的招式：操縱2名敵人攻擊隊友（1.3倍）、使全體溺水（每回合約攻擊的10%，3回合）、並使生命最低的敵人防禦降低25%（2回合）。",
        use(B,u){blog(B,"🤡 「接下來——壓軸好戲！」","bad");aliveOf(B,u).forEach(t=>hit(B,u,t,.6,{noSpread:true}));
          if(!u.flags.p2)return;
          blog(B,"🤡 他笑著拍了拍手：「來，借你們三位的招——」","bad");
          const ps=aliveOf(B,u).sort(()=>rnd()-.5).slice(0,2);
          ps.forEach(a=>{const o=aliveOf(B,u).filter(x=>x!==a);if(o.length&&a.alive)hit(B,a,pick(o),1.3,{noSpread:true});});
          const d=Math.max(2,Math.round(stat(u,"atk")*.10));aliveOf(B,u).forEach(t=>poison(B,t,d,3));
          const f=aliveOf(B,u).sort((a,b)=>a.hp-b.hp)[0];if(f)buff(B,f,"def",-Math.max(1,Math.round(stat(f,"def")*.25)),2);}}],
    passive:{name:"最後一幕",desc:"「絕對命中」：攻擊無法被閃避。｜「絕對閃避」：受到攻擊時有15%機率完全閃掉（任何攻擊都適用）。｜受到的傷害降低25%。｜吸血減免：玩家對自己造成傷害時，吸血效果減少 80%。｜激動模式（面對 5 人以上的隊伍時啟動）：單體攻擊擴散 20%，技能傷害 +10%，普通攻擊 +10%。"}}
});
// 看門狗帶 5 隻小犬（素質另外指定）；偽木偶獸和木偶獸帶 4 名、其他偽王和四天王各帶 2 名隨從（生命、攻擊、防禦、速度都是本尊的 1/3）
const DARK_MINION={
  watchdog:{name:"看門小犬",emoji:"🐶",n:5,ids:["watchdog_m1","watchdog_m2","watchdog_m3","watchdog_m4","watchdog_m5"]},
  fakepuppet:{name:"次品木偶",emoji:"🎎",pic:true,n:4,
    skills:[{name:"絆線",cd:3,t:"enemy",kind:"dmg",desc:"造成1.3倍攻擊傷害，有30%機率使目標攻擊降低10%（2回合）。",use(B,u,t){hit(B,u,t,1.3);if(t.alive&&rnd()<.3)buff(B,t,"atk",-Math.max(1,Math.round(stat(t,"atk")*.1)),2);}},
      {name:"打結",cd:4,t:"enemy",kind:"dmg",desc:"造成0.8倍攻擊傷害，優先打被「控制」的敵人，對其傷害提高為1.6倍。",
        when:(B,u)=>validTargets(B,u,"enemy").some(x=>x.st.ctrl), // 有人被控制時才出手
        use(B,u,t){const f=t.st.ctrl?t:validTargets(B,u,"enemy").find(x=>x.st.ctrl)||t;blog(B,`🎎 粗線在 ${nm(f)} 身上打了個死結。`,"bad");hit(B,u,f,f.st.ctrl?1.6:.8);}},
      {name:"掉零件",cd:4,t:"none",kind:"dmg",desc:"對全體敵人各造成0.4倍攻擊傷害，每人有20%機率防禦降低15%（2回合）。",
        use(B,u){blog(B,"🎎 螺絲和木屑噼哩啪啦掉了一地。","bad");aliveOf(B,u).forEach(t=>{hit(B,u,t,.4,{noSpread:true});if(t.alive&&rnd()<.2)buff(B,t,"def",-Math.max(1,Math.round(stat(t,"def")*.15)),2);});}}],
    passive:{name:"掉漆",desc:"受到的傷害降低5%。"}},
  puppetbeast:{name:"提線木偶",emoji:"🪆",pic:true,n:4,
    skill:{name:"纏線",cd:3,t:"enemy",kind:"dmg",desc:"造成1.3倍攻擊傷害，目標攻擊降低20%（2回合）。",use(B,u,t){hit(B,u,t,1.3);if(t.alive)buff(B,t,"atk",-Math.max(1,Math.round(stat(t,"atk")*.2)),2);}},
    passive:{name:"空洞",desc:"受到的傷害降低10%。"}},
  fakemech:{name:"廢鐵小龍",emoji:"🔩",
    skill:{name:"撞擊",cd:3,t:"enemy",kind:"dmg",desc:"造成1.3倍攻擊傷害。",use(B,u,t){hit(B,u,t,1.3);}},
    passive:{name:"生鏽",desc:"受到的傷害降低5%。"}},
  mechdragon:{name:"齒輪小龍",emoji:"⚙️",
    skill:{name:"咬合",cd:3,t:"enemy",kind:"dmg",desc:"造成1.5倍攻擊傷害，目標防禦降低15%（2回合）。",use(B,u,t){hit(B,u,t,1.5);if(t.alive)buff(B,t,"def",-Math.max(1,Math.round(stat(t,"def")*.15)),2);}},
    passive:{name:"鐵甲",desc:"受到的傷害降低15%。"}},
  fakesea:{name:"塑膠小魚",emoji:"🐠",
    skill:{name:"甩尾",cd:3,t:"enemy",kind:"dmg",desc:"造成1.3倍攻擊傷害。",use(B,u,t){hit(B,u,t,1.3);}},
    passive:{name:"輕飄飄",desc:"受到的傷害降低5%。"}},
  seadragon:{name:"深海幼龍",emoji:"🐟",regenp:.03,
    skill:{name:"水箭",cd:3,t:"enemy",kind:"dmg",desc:"造成1.3倍攻擊傷害，並使目標溺水（每回合約攻擊的12%，2回合）。",use(B,u,t){hit(B,u,t,1.3);if(t.alive)poison(B,t,Math.max(1,Math.round(stat(u,"atk")*.12)),2);}},
    passive:{name:"潮汐",desc:"每回合開始恢復3%最大生命。"}},
  fakeclown:{name:"紙板小丑",emoji:"🎭",
    skill:{name:"丟紙花",cd:3,t:"enemy",kind:"dmg",desc:"造成1.3倍攻擊傷害。",use(B,u,t){hit(B,u,t,1.3);}},
    passive:{name:"薄紙板",desc:"受到的傷害降低5%。"}},
  clownking:{name:"氣球小丑",emoji:"🎈",evade:.15,
    skill:{name:"拍手",cd:3,t:"none",kind:"dmg",desc:"對全體敵人各造成0.6倍攻擊傷害。",use(B,u){blog(B,"🎈 氣球小丑們跟著拍起手來。","bad");foes(B,u).forEach(t=>hit(B,u,t,.6,{noSpread:true}));}},
    passive:{name:"歡樂",desc:"被攻擊時15%機率閃避。"}}
};
// 五隻看門小犬：素質、「撲腿」、「護主」相同，各多一招特別技能（圖在 images/monsters/watchdog_m1～m5.webp）
const PUP_BASE={sureHit:1/3,leechRed:.2,hp:240,atk:19,def:4,spd:8,r:"R",pic:true,emoji:"🐶",minionOf:"watchdog",
  passive:{name:"護主",desc:"看門狗受到單體攻擊時，30%機率由一隻小犬代擋。｜絕對命中：每次攻擊有三分之一機率發動（無法被閃避）。｜吸血減免：玩家對自己造成傷害時，吸血效果減少 20%。"}};
const PUP_BITE={name:"撲腿",cd:3,t:"enemy",kind:"dmg",desc:"造成1.3倍攻擊傷害，目標速度降低20%（2回合）。",use(B,u,t){hit(B,u,t,1.3);if(t.alive)buff(B,t,"spd",-Math.max(1,Math.round(stat(t,"spd")*.2)),2);}};
const packOf=(B,u)=>mates(B,u).filter(x=>x.alive&&(x.id==="watchdog"||x.id.startsWith("watchdog_m")));
[["阿衝",{name:"跟我上",cd:4,t:"none",kind:"buff",desc:"看門狗和所有小犬攻擊提高10%（2回合）。",
    use(B,u){blog(B,"🐶 阿衝第一個撲了出去：「汪！」","bad");packOf(B,u).forEach(x=>buff(B,x,"atk",Math.max(1,Math.round(stat(x,"atk")*.1)),2));}}],
 ["阿吵",{name:"汪到你煩",cd:4,t:"none",kind:"debuff",desc:"全體敵人速度降低10%（2回合）。",
    use(B,u){blog(B,"🐶 阿吵叫個不停，吵得人站不穩。","bad");aliveOf(B,u).forEach(t=>buff(B,t,"spd",-Math.max(1,Math.round(stat(t,"spd")*.1)),2));}}],
 ["阿咬",{name:"撕票",cd:3,t:"enemy",kind:"dmg",desc:"造成1.2倍攻擊傷害，並清除目標身上的增益。",
    use(B,u,t){blog(B,`🐶 阿咬死咬住 ${nm(t)} 不放，撕下了一大塊。`,"bad");hit(B,u,t,1.2);if(t.alive)t.buffs=t.buffs.filter(b=>b.v<=0);}}],
 ["阿躲",{name:"躲貓貓",cd:4,t:"none",kind:"dmg",desc:"獲得1次閃避，並偷咬一名敵人（0.8倍攻擊傷害）。",
    use(B,u){blog(B,"🐶 阿躲縮回布幕後面，又探頭咬了一口。","bad");u.st.evade=(u.st.evade||0)+1;const f=validTargets(B,u,"enemy");if(f.length)hit(B,u,pick(f),.8);}}],
 ["阿睡",{name:"打個盹",cd:5,t:"none",kind:"heal",desc:"自己和看門狗各恢復8%最大生命。",
    use(B,u){blog(B,"🐶 阿睡打了個大呵欠。");packOf(B,u).filter(x=>x===u||x.id==="watchdog").forEach(x=>heal(B,x,Math.max(1,Math.round(x.maxHp*.08))));}}]
].forEach(([name,sp],i)=>{MONSTERS["watchdog_m"+(i+1)]={...PUP_BASE,name,skills:[PUP_BITE,sp]};});
Object.keys(DARK_MINION).filter(k=>!DARK_MINION[k].ids).forEach(k=>{const M=MONSTERS[k];
  const D=DARK_MINION[k];
  MONSTERS[k+"_m"]={...D,r:"R",pic:true,
    hp:Math.max(1,Math.round(M.hp/3)),atk:Math.max(1,Math.round(M.atk/3)),def:Math.round(M.def/3),spd:Math.max(1,Math.round(M.spd/3)),minionOf:k};});
const darkCount=id=>DARK_MINION[id].n||2;
const darkMinions=id=>DARK_MINION[id]?(DARK_MINION[id].ids||Array.from({length:darkCount(id)},()=>id+"_m")).map(m=>({id:m,stars:1,gx:DARK_MINION[id].gx||{}})):[];
const DARK_STORY={
  watchdog:["牠守在小丑皇後台的入口。脖子上掛著一串舊名牌，每一塊都屬於一個走進去、卻沒有走出來的人。","牠不討厭任何人。牠只記得一條命令：驗票，放行，然後不准任何人回頭。","你們手上的票寫著「為米討回來」。牠聞了很久，喉嚨裡發出低低的聲音。"],
  fakepuppet:["牠是提線師做壞的那一批裡，唯一沒被丟掉的一具。","牠學真品走路、學真品說話，連歪頭的角度都練過。只有線，怎麼綁都會打結。","牠相信只要沒人走到後面去，就不會有人發現誰才是假的。"],
  puppetbeast:["牠原本是提線師手下最完美的一具木偶，沒有一根線是斷過的。","提線師倒下的那天，牠沒有倒。因為牠發現，所有的線，原來都握在自己手裡。","牠不再需要誰來牽，而是反過來，牽住每一個走進舞台的人。「別動。動的話，線會斷。」"],
  fakemech:["牠是拆解工坊報廢區自己站起來的一堆零件。","牠照著真品的樣子拼裝自己，多出來的螺絲就吞掉。","牠每天給自己蓋一次合格章。"],
  mechdragon:["牠是拆解工坊最後一件成品，由拆解技師用一百二十具失敗品的零件拼成。","技師倒下以後，牠繼續工作。牠不懂什麼叫壞掉，只知道每個不合格的零件，都要拆掉，再換新的。","現在，牠把你們也算作零件。"],
  fakesea:["牠住在沉水劇院的道具水槽裡，身上的鱗片是亮片貼的。","牠沒有看過真正的海，只聽過海龍獸說底下很安靜。","所以牠也想找人留下來陪牠。"],
  seadragon:["牠不是從海裡來的，是從沉水劇院的底下醒來的。那些永遠停不下來的掌聲，是牠最初的搖籃曲。","牠記得每一個沒能等到「散場」的觀眾。牠不想讓任何人離開，因為離開以後，就沒有人記得他們了。","「底下很安靜。留下來吧。」"],
  fakeclown:["他撿走小丑皇丟掉的戲服，對著鏡子練了很多年的笑。","他背得出每一句台詞，只是沒有人為他鼓掌。","今天，他決定自己主持一場謝幕。"],
  clownking:["他不記得自己是從什麼時候開始笑的。他只記得，第一個為他鼓掌的人，笑得很大聲。","他相信，每一個人都值得一個漂亮的結尾。所以他替所有人寫了結尾：意外落幕、悲壯離場、英勇犧牲。","米是他唯一一次，改了劇本的人。他沒有生氣，他只是覺得：這一幕，意外地好看。","現在，輪到你們了。他站在舞台中央，笑著，等你們走上來。"]
};
function darkCard(id,i){
  const M=MONSTERS[id],ok=darkUnlocked(i),n=SAVE.bosses[id]||0;
  const need=i?darkNeed(i):1,lockTxt=need>1?`打倒${MONSTERS[DARK_LIST[i-1]].name} ${need} 次後解鎖（${Math.min(need,SAVE.bosses[DARK_LIST[i-1]]||0)}／${need}）`:"打倒上一位後解鎖",king=DARK_KINGS.indexOf(id)+1;
  return `<div class="bosscard ${ok?"":"lockc"}" onclick="${ok?`openDark('${id}')`:`toast('${lockTxt}')`}">
    <div class="bav">${ok?darkArt(id,64):`<span class="emo" style="font-size:44px">🔒</span>`}</div>
    <div class="bn">${king?`${king}. `:i?"前哨・":"守門・"}${M.name}</div><div class="small dim">${ok?M.quote:lockTxt}</div>
    <div class="small" style="color:${n?"var(--green)":"var(--gold)"}">${n?`已討伐 ${n} 次`:ok?"未討伐":""}</div>${DARK_KINGS.includes(id)?`<div class="small" style="color:var(--gold)">🎫 通行證 ${darkTk(id)} 張</div>`:""}</div>`;
}
function viewDarkBosses(){
  if(!darkOpen())return `<h3 style="margin-top:18px">🤡 小丑系列</h3><div class="panel dim">通關第三季第 30 章「天亮之前」後開放。</div>`;
  return `<h3 style="margin-top:18px">🤡 小丑系列（後期支線・可以不打）</h3>
    <p class="dim small">第三季的結尾，小丑皇留下的邀請。入口有看門狗守著。戰鬥固定 1 倍速（無法加速），打倒第一條命後會<b style="color:var(--red)">爆氣</b>。${s3Test()?"（四天王測試中，只有測試帳號看得到，頭像先用表情符號。）":""}</p>
    <div class="bossgrid">${darkShown().map(darkCard).join("")}</div>`;
}
function openDark(id){
  const i=DARK_LIST.indexOf(id),M=MONSTERS[id],r=darkReward(i),n=SAVE.bosses[id]||0;
  openModal(`<div class="detail"><div class="av">${darkArt(id,110)}</div><div style="flex:1">
    <div class="rEX">小丑系列・${DARK_KINGS.includes(id)?`${DARK_KINGS.indexOf(id)+1}／4`:i?"前哨":"守門"}</div><h2 style="margin:2px 0">${M.name}</h2><div class="small" style="font-style:italic">「${M.quote}」</div>
    <div class="small">${stChip("hp",M.hp)}（爆氣後再 ${Math.round(M.hp*M.boss2.hp)}） ${["atk","def","spd"].map(k=>stChip(k,M[k])).join(" ")}</div></div></div>
    <div class="sk"><b>📜 ${M.name}的故事</b>${DARK_STORY[id].map(p=>`<p style="margin:6px 0">${p}</p>`).join("")}</div>
    ${skillHtml(M)}
    ${DARK_MINION[id].ids?`<div class="sk"><b>🧑‍🤝‍🧑 隨從：${DARK_MINION[id].name} ×${darkCount(id)}</b> <span class="dim small">（每隻 ${["hp","atk","def","spd"].map(k=>stChip(k,PUP_BASE[k])).join(" ")}，都會「撲腿」和「護主」，另有一招特別技能）</span></div>`+DARK_MINION[id].ids.map(m=>{const P=MONSTERS[m],K=P.skills[1];return `<div class="sk"><img src="images/monsters/${m}.webp" alt="" style="width:40px;height:40px;border-radius:8px;vertical-align:middle;margin-right:6px"><b>${P.name}・${K.name}</b> <span class="dim small">冷卻 ${K.cd}</span><br>${K.desc}</div>`;}).join("")+skillHtml({skills:[PUP_BITE],passive:PUP_BASE.passive}):`<div class="sk"><b>🧑‍🤝‍🧑 隨從：${DARK_MINION[id].name} ×${darkCount(id)}</b> <span class="dim small">（生命、攻擊、防禦、速度都是本尊的 1/3，開戰時一起出場）</span></div>${skillHtml(MONSTERS[id+"_m"])}`}
    <div class="sk"><b>💢 爆氣（第二階段）</b><br>第一條命打完後立刻爆氣：生命回復到 ${Math.round(M.boss2.hp*100)}%、攻擊+${Math.round(M.boss2.atk*100)}%、速度+${M.boss2.spd}、解除身上的減益與中毒、技能冷卻 -1。</div>
    <div class="sk"><b>🎁 獎勵</b><br>每次討伐：🪙${r.gold}、經驗 +${r.exp}${n?"":`<br>首次討伐：額外 🪙${r.first}、💎突破石 ×${r.stone}`}<br>${(darkLoot(id)?DARK_DROP[id]:[]).map(k=>`<br>專屬裝備 <b class="r${GEAR[k].q}">${GEAR[k].name}</b>（${GEAR[k].q}・${statStr(GEAR[k].st)}）：首次討伐必掉，之後 ${Math.round(darkRate(id)*100)}% 機率掉落`).join("")}</div>
    ${DARK_DAILY[id]?`<div class="sk"><b>⏳ 今日剩餘挑戰：${darkLeft(id)}／${DARK_DAILY[id]} 次</b> <span class="dim small">開戰就扣次數，輸贏都算；每天 0 點重置。</span></div>`:""}
    ${DARK_FAKES[id]&&darkLoot(id)?`<div class="sk"><b>🎫 ${darkTkName(DARK_FAKES[id])}</b><br>打贏有 ${Math.round(tkRate(id)*100)}% 機率得到 1 張（目前 ${darkTk(DARK_FAKES[id])} 張），只能用來挑戰${MONSTERS[DARK_FAKES[id]].name}。</div>`:""}
    ${DARK_KINGS.includes(id)?`<div class="sk"><b>🎫 ${darkTkName(id)}：${darkTk(id)} 張</b> <span class="dim small">開戰扣 1 張，輸贏都扣；打贏${MONSTERS[fakeOf(id)].name}有機率取得。</span></div>`:""}
    <div class="row" style="margin-top:12px"><button class="pri" onclick="startDark('${id}')" ${SAVE.team.length&&darkLeft(id)>0&&!darkNoTk(id)?"":"disabled"}>⚔ ${darkLeft(id)<=0?"今天次數用完了":darkNoTk(id)?"沒有通行證":"挑戰"}</button><button onclick="closeModal()" style="margin-left:auto">關閉</button></div>`);
}
function startDark(id){
  if(!SAVE.team.length)return;
  const M=MONSTERS[id];
  openModal(`<div style="text-align:center"><div style="filter:drop-shadow(0 0 18px rgba(255,60,60,.55))">${darkArt(id,220)}</div>
    <div class="rEX" style="margin-top:6px">小丑系列</div><h2 style="margin:2px 0">${M.name}</h2>
    <p style="font-size:18px;font-style:italic;margin:14px 8px;line-height:1.6;text-shadow:0 0 12px rgba(229,72,77,.6)">「${M.quote}」</p>
    <div class="row" style="justify-content:center"><button class="pri" onclick="beginDark('${id}')">⚔ 開戰</button><button onclick="closeModal()">撤退</button></div></div>`);
}
function beginDark(id){
  if(!SAVE.team.length)return;
  closeModal();
  if(darkLeft(id)<=0){toast("今天的挑戰次數用完了，明天再來");return;}
  if(darkNoTk(id)){toast(`沒有${darkTkName(id)}，先去打${MONSTERS[fakeOf(id)].name}`);return;}
  if(DARK_DAILY[id]){const x=darkToday();if(id==="watchdog")x.n++;else(x.m=x.m||{})[id]=darkUsed(id)+1;SAVE.darkday=x;save();}
  if(DARK_KINGS.includes(id)){darkTks()[id]=darkTk(id)-1;save();}
  const i=DARK_LIST.indexOf(id),M=MONSTERS[id],r=darkReward(i),ids=SAVE.team.slice();
  startBattle({title:`小丑系列・${M.name}`,home:"boss",bg:DARK_BG[id],lock1x:true,maxRound:200,A:ids.map(teamUnit),B:[{id,stars:1,gx:M.gx}].concat(darkMinions(id)),bgm:BOSS_BGM[id],
    intro:`「${M.quote}」（${DARK_MINION[id].name} ×${darkCount(id)} 站到了他的身後）`,
    resultNote:B=>B.over==="A"?`${M.name} 倒下了。`:`${M.name} 太強了……升級、升星、換裝備後再來。`,
    onEnd(win,B){
      const notes=[];
      if(win){
        const first=!SAVE.bosses[id],dead=B.units.filter(u=>u.side==="A"&&!u.alive).map(u=>u.id);
        SAVE.bosses[id]=(SAVE.bosses[id]||0)+1;
        SAVE.gold+=r.gold;notes.push(`🪙+${r.gold}`);
        if(first){SAVE.gold+=r.first;SAVE.charms.stone+=r.stone;notes.push(`🏅 首次討伐：🪙+${r.first}、💎突破石 ×${r.stone}`);}
        notes.push(expLine(r.exp,gainExp(ids,r.exp,dead)));
        const k=DARK_FAKES[id];if(k&&darkLoot(id)&&seededRoll("tk:"+id,()=>rnd()<tkRate(id))){darkTks()[k]=darkTk(k)+1;notes.push(`🎫 ${darkTkName(k)} +1（共 ${darkTk(k)} 張）`);}
        const redrop=DARK_REDROP.includes(id),sure=first||(redrop&&!(SAVE.redrop||{})[id]);
        if(darkLoot(id))seededRoll("boss:"+id,()=>DARK_DROP[id].forEach(k=>{if(!sure&&rnd()>=darkRate(id))return;const g=addGear(k);notes.push(`🎁 <b class="r${GEAR[k].q}">專屬裝備：${gearName(g)}</b>（${statStr(gearStats(g))}${g.fx.length?" "+fxStr(g):""}）`);SFX.ssr();}));
        if(redrop&&sure&&darkLoot(id))(SAVE.redrop=SAVE.redrop||{})[id]=1;
        if(i+1<darkShown().length&&SAVE.bosses[id]===darkNeed(i+1))notes.push(`🔓 下一位出現了：<b>${MONSTERS[DARK_LIST[i+1]].name}</b>`);
        if(i+1===DARK_LIST.length&&first)notes.push("🎬 <b>小丑系列全部討伐完成！</b>米的那一幕，你們替她討回來了。");
      }
      save();CUR_B=null;VIEW="boss";render();
      if(win)openModal(`<h3>⚔ 討伐成功：${M.name}</h3><div class="detail"><div class="av">${darkArt(id,96,true)}</div><div><p>${notes.join("<br>")}</p></div></div>
        <div class="row"><button class="pri" onclick="openDark('${id}')">再挑戰一次</button><button onclick="closeModal()">關閉</button></div>`);
    }});
}
// 有專屬戰鬥場景的王（其他王沒有，沿用一般底色）
const DARK_BG={watchdog:"watchdog",fakepuppet:"fakepuppet",puppetbeast:"puppetbeast"};
// 戰鬥背景音樂沿用現有魔王的曲子
Object.assign(BOSS_BGM,{fakemech:"boss_heavy2",fakesea:"boss_heavy1",fakeclown:"boss_heavy1",watchdog:"boss_watchdog",fakepuppet:"boss_fakepuppet",puppetbeast:"boss_puppet",mechdragon:"boss_heavy2",seadragon:"boss_heavy1",clownking:"boss_heavy1"});
