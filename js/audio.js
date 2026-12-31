"use strict";
/* ===================== SOUND ===================== */
let AC=null;
function tone(f,d=.1,type="square",vol=.05,slide=0,delay=0){
  if(SAVE.muted) return;
  try{
    AC=AC||new (window.AudioContext||window.webkitAudioContext)();
    const t0=AC.currentTime+delay,o=AC.createOscillator(),g=AC.createGain();
    o.type=type;o.frequency.setValueAtTime(f,t0);
    if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t0+d);
    g.gain.setValueAtTime(vol,t0);g.gain.exponentialRampToValueAtTime(.0001,t0+d);
    o.connect(g).connect(AC.destination);o.start(t0);o.stop(t0+d+.02);
  }catch(e){}
}
const SFX={
  click:()=>tone(660,.05,"square",.025),
  hit:()=>tone(150,.14,"sawtooth",.06,-90),
  crit:()=>{tone(240,.18,"sawtooth",.07,-170);tone(900,.08,"square",.03)},
  heal:()=>tone(520,.2,"sine",.05,320),
  miss:()=>tone(900,.07,"triangle",.03,-500),
  death:()=>tone(110,.5,"sawtooth",.07,-70),
  flip:()=>tone(320,.06,"triangle",.03,220),
  sr:()=>[523,784].forEach((f,i)=>tone(f,.2,"triangle",.05,0,i*.08)),
  ssr:()=>[523,659,784,1047,1319].forEach((f,i)=>tone(f,.3,"triangle",.06,0,i*.08)),
  win:()=>[392,523,659,784].forEach((f,i)=>tone(f,.25,"square",.04,0,i*.11)),
  lose:()=>[330,262,196].forEach((f,i)=>tone(f,.35,"sawtooth",.04,0,i*.18)),
  gas:()=>tone(80,.6,"sawtooth",.04,40)
};
// 攻擊命中音：依攻擊者的職業不同（沒有職業的怪物、魔王維持原本的 hit／crit）。暴擊時再疊一層尖音
const ATK_SFX={
  tank:()=>tone(95,.16,"square",.07,-45),                                     // 沉重的盾擊
  warrior:()=>tone(420,.12,"sawtooth",.06,-330),                              // 刀劍劈砍
  assassin:()=>{tone(1100,.07,"triangle",.04,-700);tone(900,.07,"triangle",.035,-600,.06)}, // 輕快的連續兩劃
  ranger:()=>tone(1500,.07,"square",.035,-800),                               // 弓弦彈放
  support:()=>tone(880,.16,"sine",.05,-120),                                  // 輕柔的敲擊
  mage:()=>{tone(300,.2,"sine",.05,420);tone(1250,.1,"triangle",.025,0,.08)}  // 往上滑的魔法嗡鳴
};
SFX.atk=(cls,crit)=>{
  const f=ATK_SFX[cls];
  if(!f)return crit?SFX.crit():SFX.hit();
  f();if(crit)tone(900,.08,"square",.03);
};
function toggleMute(){SAVE.muted=!SAVE.muted;save();renderHeader();if(SAVE.muted&&S3V.phase==="voice"){stopS3Voice();s3VoiceDone();}}
function toggleBtn3d(){const on=document.body.classList.toggle("btn3d");try{localStorage.setItem("jbts_btn3d",on?"1":"0");}catch(e){}} // 立體按鈕：記在這台裝置（不進存檔），預設關
try{if(localStorage.getItem("jbts_btn3d")==="1")document.body.classList.add("btn3d");}catch(e){}
function toggleBtnGlass(){const on=document.body.classList.toggle("btnglass");try{localStorage.setItem("jbts_btnglass",on?"1":"0");}catch(e){}} // 半透明按鈕：記在這台裝置（不進存檔），預設關；可和立體按鈕同時開
try{if(localStorage.getItem("jbts_btnglass")==="1")document.body.classList.add("btnglass");}catch(e){}
function toggleBfx(){const off=document.body.classList.toggle("nobfx");try{localStorage.setItem("jbts_nobfx",off?"1":"");}catch(e){}} // 戰鬥特效（攻擊、技能、畫面震動）：記在這台裝置，預設開；純視覺，不影響戰鬥結果
try{if(localStorage.getItem("jbts_nobfx"))document.body.classList.add("nobfx");}catch(e){}
function toggleOrd(){const off=document.body.classList.toggle("noord");try{localStorage.setItem("jbts_noord",off?"1":"");}catch(e){}try{render();}catch(e){}} // 戰鬥畫面上方的「行動順序」列：記在這台裝置，預設開；純顯示
try{if(localStorage.getItem("jbts_noord"))document.body.classList.add("noord");}catch(e){}
function toggleSx(){const off=document.body.classList.toggle("nosx");try{localStorage.setItem("jbts_nosx",off?"1":"");}catch(e){}try{render();}catch(e){}} // 戰鬥結束時的「結算統計與 MVP」：記在這台裝置，預設開；純顯示
try{if(localStorage.getItem("jbts_nosx"))document.body.classList.add("nosx");}catch(e){}
function toggleCstat(){const on=document.body.classList.toggle("cstat");try{localStorage.setItem("jbts_cstat",on?"1":"");}catch(e){}try{render();}catch(e){}} // 戰鬥角色卡的「彩色數值」（血／攻／防）：記在這台裝置，預設關；純顯示
try{if(localStorage.getItem("jbts_cstat"))document.body.classList.add("cstat");}catch(e){}
function toggleGmark(){const on=document.body.classList.toggle("gmark");if(!on){GMARK.clear();GMARK_ONLY=false;}try{localStorage.setItem("jbts_gmark",on?"1":"");}catch(e){}try{render();}catch(e){}} // 裝備勾選：開關記在這台裝置，預設關；勾選內容只暫存（重新整理就清掉）
try{if(localStorage.getItem("jbts_gmark"))document.body.classList.add("gmark");}catch(e){}
function toggleCd(){SAVE.showCd=SAVE.showCd===false;save();render();} // 技能冷卻數字的顯示開關（預設開）
// 色系：原色＋七套深色配色；記在這台裝置（不進存檔）
const THEMES={"":"原色",rosepine:"松紫",tokyo:"夜藍",mocha:"摩卡",nord:"霧灰",gruvbox:"舊紙",flexoki:"暖黑",kanagawa:"墨色"};
// 設定裡按鈕前面的小色點
const THEME_DOT={"":"#8a94a0",rosepine:"#eb6f92",tokyo:"#7aa2f7",mocha:"#cba6f7",nord:"#88c0d0",gruvbox:"#fabd2f",flexoki:"#d14d41",kanagawa:"#e6c384"};
let THEME="";
function applyTheme(){const c=document.documentElement.classList;Object.keys(THEMES).forEach(k=>{if(k)c.toggle("th-"+k,THEME===k);});}
function setTheme(k){THEME=k;try{localStorage.setItem("jbts_theme",k);}catch(e){}applyTheme();SFX.click();}
try{const v=localStorage.getItem("jbts_theme");if(v&&THEMES[v])THEME=v;}catch(e){}
applyTheme();
// 右上角 ⚙ 的設定視窗：聲音常駐，戰鬥畫面與按鈕外觀預設收合；切換後視窗重開，狀態馬上更新
const SET_OPEN={}; // 哪些分類目前展開（重開視窗時維持）
function openSettings(){
  const row=(ic,name,on,fn)=>`<div class="row" style="align-items:center;margin:8px 0"><span style="flex:1">${ic} ${name}</span><button class="mini ${on?"ok":""}" style="min-width:64px" onclick="${fn};openSettings()">${on?"開":"關"}</button></div>`;
  const group=(k,name,rows)=>`<details class="setg" ${SET_OPEN[k]?"open":""} ontoggle="SET_OPEN.${k}=this.open"><summary>${name}</summary>${rows}</details>`;
  openModal(`<h3>⚙ 設定</h3>
    ${row("🎵","背景音樂",SAVE.bgm!==false,"toggleBgm()")}
    <div class="row" style="align-items:center;margin:8px 0"><span>🔉 音樂音量</span><input type="range" min="0" max="100" step="5" value="${BGM_VOL}" oninput="setBgmVol(this.value)" style="flex:1;min-width:0;margin:0 8px"><span id="bgmVolNum" style="min-width:44px;text-align:right">${BGM_VOL}%</span></div>
    ${row("🔊","音效",!SAVE.muted,"toggleMute()")}
    <div class="row" style="align-items:center;margin:8px 0;gap:6px"><span style="flex-basis:100%">🎨 色系</span>${Object.entries(THEMES).map(([k,l])=>`<button class="mini ${THEME===k?"pri":""}" onclick="setTheme('${k}');openSettings()"><i class="tdot" style="background:${THEME_DOT[k]}"></i>${l}</button>`).join("")}</div>
    ${row("☑️","裝備勾選",document.body.classList.contains("gmark"),"toggleGmark()")}
    ${group("battle","戰鬥畫面",
      row("✦","冷卻數字",SAVE.showCd!==false,"toggleCd()")
      +row("🎨","彩色數值",document.body.classList.contains("cstat"),"toggleCstat()")
      +row("💥","攻擊特效",!document.body.classList.contains("nobfx"),"toggleBfx()")
      +row("🔢","行動順序",!document.body.classList.contains("noord"),"toggleOrd()")
      +row("📊","結算統計",!document.body.classList.contains("nosx"),"toggleSx()"))}
    ${group("btn","按鈕外觀",
      row("🔘","立體按鈕",document.body.classList.contains("btn3d"),"toggleBtn3d()")
      +row("🫧","半透明按鈕",document.body.classList.contains("btnglass"),"toggleBtnGlass()"))}
    <p class="dim small" style="margin:10px 0 0">音量、色系、特效與外觀只記在這台裝置。</p>
    <div class="row" style="margin-top:12px"><button onclick="closeModal();openGuide(0)">❓ 玩法導引</button><button onclick="closeModal()" style="margin-left:auto">關閉</button></div>`);
}

/* ===================== BGM ===================== */
// 依場景換曲：選單 main、遠征探索 run、無盡深淵 abyss（music/ 裡的 CC0 曲子）；
// 戰鬥中與逃出成功的畫面 battle 改播 YouTube 嵌入播放器（不下載音檔）。
// 瀏覽器規定要使用者點過頁面才能出聲，所以第一次點擊時才開始播
const BGM_ID="2uGf8-vfFLI";
const BGM_KEYS=["main","town","shop","ach","train","run","abyss","story","arena","duel","dino","boss_hard1","boss_hard2","boss_heavy1","boss_heavy2","boss_watchdog","boss_fakepuppet","boss_puppet","xmas"];
// 限時聖誕歌：首頁三首輪播，到 XMAS_END（2027/1/1 0:00，依裝置時間）自動換回原本的主頁音樂
const XMAS_END=new Date(2027,0,1).getTime();
const XMAS_SONGS=["music/xmas/xmas1.mp3","music/xmas/xmas2.mp3","music/xmas/xmas3.mp3"];
let XMAS_I=0;
function nextXmas(){ // 一首播完接下一首
  const a=$("#bgm_xmas");XMAS_I=(XMAS_I+1)%XMAS_SONGS.length;a.src=XMAS_SONGS[XMAS_I];
  if(BGM_CUR==="xmas"&&!BGM_DUCK)a.play().catch(()=>{});
}
// 支線八大魔王各自的戰鬥配樂（OpenGameArt MintoDog，CC0）；越後面的魔王越重
const BOSS_BGM={doomhunter:"boss_hard1",voidlord:"boss_heavy2",fatejudge:"boss_hard2",reaper:"boss_heavy2",abyssking:"boss_hard1",nightemperor:"boss_heavy2",overlord:"boss_heavy1",endwalker:"boss_heavy1"};
let BGM=null,BGM_READY=false,BGM_STARTED=false,BGM_CUR=null;
function loadBgm(){
  applyBgmVol();
  window.onYouTubeIframeAPIReady=()=>{
    BGM=new YT.Player("bgmPlayer",{videoId:BGM_ID,
      playerVars:{loop:1,playlist:BGM_ID,controls:1,playsinline:1,rel:0,modestbranding:1},
      events:{onReady(){BGM_READY=true;BGM.setVolume(BGM_VOL);BGM_CUR=null;syncBgm();}}});
  };
  const s=document.createElement("script");s.src="https://www.youtube.com/iframe_api";document.head.appendChild(s);
}
// 背景音樂音量（0～100，預設 20）：記在這台裝置，不進存檔
let BGM_VOL=20;
try{const v=localStorage.getItem("jbts_bgmvol");if(v!==null&&v!=="")BGM_VOL=Math.max(0,Math.min(100,+v||0));}catch(e){}
const BGM_GAIN={}; // iOS 不接受 audio.volume，改走 WebAudio 的音量節點（YouTube 那首在 iOS 上調不了）
function applyBgmVol(){
  BGM_KEYS.forEach(k=>{const a=$("#bgm_"+k);if(!a)return;if(BGM_GAIN[k])BGM_GAIN[k].gain.value=BGM_VOL/100;else a.volume=BGM_VOL/100;});
  if(BGM_READY)BGM.setVolume(BGM_VOL);
}
function setBgmVol(v){
  BGM_VOL=Math.max(0,Math.min(100,+v||0));try{localStorage.setItem("jbts_bgmvol",BGM_VOL);}catch(e){}
  applyBgmVol();const t=$("#bgmVolNum");if(t)t.textContent=BGM_VOL+"%";
}
function hookBgmGain(){ // 要在玩家點擊時呼叫，AudioContext 才能啟動
  const t=new Audio();t.volume=.5;if(t.volume===.5)return; // 音量可以直接調的裝置不用接
  try{
    AC=AC||new (window.AudioContext||window.webkitAudioContext)();
    BGM_KEYS.forEach(k=>{const a=$("#bgm_"+k);if(!a||BGM_GAIN[k])return;const g=AC.createGain();AC.createMediaElementSource(a).connect(g).connect(AC.destination);BGM_GAIN[k]=g;});
  }catch(e){}
  applyBgmVol();
}
document.addEventListener("click",()=>{if(AC&&AC.state!=="running")AC.resume().catch(()=>{});},true);
// 劇情配音、短片播放時暫停背景音樂，播完接回原本的位置
let BGM_DUCK=false,BGM_TALK_AT=0;
function isTalking(){
  const au=[typeof S3V!=="undefined"&&S3V.audio,typeof ENDV!=="undefined"&&ENDV.audio,typeof NPCV!=="undefined"&&NPCV.audio,typeof BOSS_VOICE!=="undefined"&&BOSS_VOICE,typeof RCV!=="undefined"&&RCV.audio];
  return au.some(a=>a&&!a.paused&&!a.ended)||[...document.querySelectorAll("video")].some(v=>!v.paused&&!v.ended&&!v.muted);
}
setInterval(()=>{
  if(isTalking())BGM_TALK_AT=Date.now();
  const duck=Date.now()-BGM_TALK_AT<1500; // 段落之間的空檔不接回，避免音樂忽大忽小
  if(duck===BGM_DUCK)return;BGM_DUCK=duck;
  const a=BGM_CUR&&$("#bgm_"+BGM_CUR);
  if(a&&a.play){if(duck)a.pause();else a.play().catch(()=>{});}
  if(BGM_READY&&BGM_CUR==="battle"){if(duck)BGM.pauseVideo();else BGM.playVideo();}
},250);
function bgmWant(){
  if(!BGM_STARTED||SAVE.bgm===false)return null;
  if(VIEW==="battle"){
    if(CUR_B&&CUR_B.cfg&&CUR_B.cfg.bgm)return CUR_B.cfg.bgm; // 支線魔王專屬配樂
    // 競技場、雙人對決（含網路對戰）的戰鬥用各自的專屬曲，其他戰鬥用 YouTube 那首
    if(CUR_B&&(CUR_B.online||CUR_B.guest||BATTLE_HOME==="duel"))return "duel";
    if(BATTLE_HOME==="arena")return "arena";
    if(BATTLE_HOME==="train")return "train"; // 練功房的戰鬥也用練功房專屬曲
    return "battle";
  }
  if(VIEW==="run"&&RUN&&!RUN.active&&RUN.escaped)return "battle";
  if(VIEW==="shop")return "shop"; // 商店：輕鬆的爵士
  if(VIEW==="ach")return "ach"; // 成就：凱旋的號角與弦樂
  if(VIEW==="train")return "train"; // 練功房：熱血的重金屬搖滾
  if(VIEW==="arena")return "arena";
  if(VIEW==="boss")return "boss_heavy1"; // 魔王討伐頁：用魔王戰的配樂
  if(VIEW==="duel")return "duel";
  if(VIEW==="run"&&RUN&&RUN.active)return RUN.ch===ABYSS?"abyss":"run";
  if(VIEW==="story")return "story"; // 老國王的故事頁：莊嚴的合唱曲
  if(VIEW==="gacha"||VIEW==="team"||VIEW==="dex"||VIEW==="gear"||VIEW==="fuse"||VIEW==="swapgear"||VIEW==="log"||VIEW==="qa"||VIEW==="tips"||VIEW==="plan")return "town"; // 招募、隊伍、裝備、更新說明、Q&A：輕鬆的中世紀風
  if(VIEW==="home"&&Date.now()<XMAS_END)return "xmas";
  return "main";
}
function syncBgm(){
  const w=bgmWant();if(w===BGM_CUR)return;BGM_CUR=w;
  BGM_KEYS.forEach(k=>{const a=$("#bgm_"+k);if(!a||!a.play)return;
    if(w===k){if(k!=="xmas")a.currentTime=0; // 聖誕歌回到首頁時接著播，三首才輪得完
     if(!BGM_DUCK)a.play().catch(()=>{});}else a.pause();});
  if(BGM_READY){if(w==="battle"){BGM.seekTo(0,true);if(BGM_DUCK)BGM.pauseVideo();else BGM.playVideo();}else BGM.pauseVideo();}
}
function startBgm(){if(BGM_STARTED)return;BGM_STARTED=true;hookBgmGain();syncBgm();}
function toggleBgm(){
  SAVE.bgm=SAVE.bgm===false;save();BGM_STARTED=true;hookBgmGain();syncBgm();
  renderHeader();toast(SAVE.bgm?"🎵 背景音樂：開":"🎵 背景音樂：關");
}

