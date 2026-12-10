"use strict";
/* fix-words.js v3 — автономный словарный тренажёр + кнопка «Дальше».
   Порядок подключения ОБЯЗАТЕЛЕН: data.js → app.js → extend.js → fix-words.js */
(function(){
try{
if(typeof WORDS==="undefined"||!Array.isArray(WORDS)||!WORDS.length){
  console.error("fix-words: нет WORDS — проверь data.js");return;
}
if(!document.getElementById("fw-css"))
  document.head.insertAdjacentHTML("beforeend",'<style id="fw-css">[hidden]{display:none!important}</style>');

/* ---------- общее состояние БЕЗ падения из-за порядка загрузки ---------- */
let SHARED=null;
try{ if(typeof S!=="undefined"&&S&&typeof S.deck==="object") SHARED=S; }catch(e){ SHARED=null; }
const HAS_APP=typeof window.save==="function";
let myS=null;
function getS(){
  if(SHARED)return SHARED;
  if(!myS){
    try{myS=JSON.parse(localStorage.getItem("tongue-v1"))||{};}catch(e){myS={};}
    if(!myS.deck)myS.deck={};
    if(!myS.plan)myS.plan={};
  }
  return myS;
}
function doSave(){try{if(HAS_APP)window.save();else localStorage.setItem("tongue-v1",JSON.stringify(myS));}catch(e){}}
function doXP(n,why){try{if(typeof window.addXP==="function")window.addXP(n,why);else doToast("+"+n+" XP — "+why);}catch(e){}}
function doToast(m){try{
  if(typeof window.toast==="function"){window.toast(m);return;}
  let t=document.getElementById("toast");
  if(!t){t=document.createElement("div");t.id="toast";t.className="toast";document.body.appendChild(t);}
  t.textContent=m;t.classList.add("show");clearTimeout(t._tm);t._tm=setTimeout(()=>t.classList.remove("show"),2200);
}catch(e){}}
function doStats(){try{
  if(typeof window.renderStats==="function"){window.renderStats();return;}
  const st=getS();
  const a=document.getElementById("st-streak");if(a)a.textContent=st.streak||0;
  const b=document.getElementById("st-xp");if(b)b.textContent=st.xp||0;
  const c=document.getElementById("st-due");if(c)c.textContent=dueList().length;
}catch(e){}}

/* ---------- данные и SRS ---------- */
const DICT=Object.fromEntries(WORDS.map(w=>[w[0],w]));
const $=id=>document.getElementById(id);
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const norm=s=>s.toLowerCase().replace(/ё/g,"е").replace(/['’`]/g,"'").replace(/\s+/g," ").trim();
function speak(t,r){try{
  if(!("speechSynthesis" in window))return;
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(t);u.lang="en-US";u.rate=r||1;
  const vs=speechSynthesis.getVoices();
  const v=vs.find(x=>x.lang==="en-US"&&/natural|google/i.test(x.name))||vs.find(x=>x.lang==="en-US")||vs.find(x=>x.lang.startsWith("en"));
  if(v)u.voice=v;speechSynthesis.speak(u);
}catch(e){}}
function dueList(){const now=Date.now(),st=getS();return WORDS.filter(w=>st.deck[w[0]]&&st.deck[w[0]].due<=now).map(w=>w[0]);}
function freshList(n){const st=getS();return WORDS.filter(w=>!st.deck[w[0]]).slice(0,n).map(w=>w[0]);}
function sched(word,g){
  const st=getS();
  const d=st.deck[word]||{ease:2.5,interval:0,due:0,reps:0,lapses:0};
  if(g===0){d.lapses++;d.reps=0;d.interval=0;d.due=Date.now()+60e3;d.ease=Math.max(1.3,d.ease-.2);}
  else{
    d.reps++;
    if(d.reps===1)d.interval=g===3?3:1;
    else if(d.reps===2)d.interval=g===3?7:3;
    else d.interval=Math.max(1,Math.round(d.interval*(g===1?1.2:g===2?d.ease:d.ease*1.3)));
    if(g===1)d.ease=Math.max(1.3,d.ease-.15);
    if(g===3)d.ease=Math.min(3,d.ease+.1);
    d.due=Date.now()+d.interval*864e5;
  }
  st.deck[word]=d;doSave();
}
function preview(word){
  const st=getS(),d=st.deck[word]||{ease:2.5,interval:0,reps:0};
  const c=g=>{
    if(g===0)return"1 мин";
    let iv;
    if(d.reps===0)iv=g===3?3:1;
    else if(d.reps===1)iv=g===3?7:3;
    else iv=Math.max(1,Math.round(d.interval*(g===1?1.2:g===2?d.ease:d.ease*1.3)));
    return iv+" дн";
  };
  return[c(1),c(2),c(3)];
}

/* ---------- СВОИ органы управления ---------- */
(function buildControls(){
  if($("fw-controls"))return;
  const anchor=$("fl-reveal");if(!anchor)return;
  const box=document.createElement("div");
  box.id="fw-controls";
  box.innerHTML='<button class="btn" id="fw-reveal" style="width:100%;margin-top:14px">Показать ответ</button>'
   +'<div class="grade-row" id="fw-grades" style="margin-top:14px">'
   +'<button class="grade g0" data-g="0">Снова<small>&lt; 1 мин</small></button>'
   +'<button class="grade g1" data-g="1">Трудно<small id="fw-gi1">1 дн</small></button>'
   +'<button class="grade g2" data-g="2">Хорошо<small id="fw-gi2">3 дн</small></button>'
   +'<button class="grade g3" data-g="3">Легко<small id="fw-gi3">7 дн</small></button>'
   +'</div>'
   +'<button class="btn" id="fw-next" style="width:100%;margin-top:14px">Дальше</button>';
  anchor.insertAdjacentElement("afterend",box);
  const og=$("grade-row"),or2=$("fl-reveal");
  if(og)og.style.display="none";
  if(or2)or2.style.display="none";
})();

/* ---------- тренажёр ---------- */
let T=null;
function menu(){
  T=null;
  $("words-trainer").hidden=true;$("words-deck").hidden=true;$("words-menu").hidden=false;
  const due=dueList().length;
  const db=$("due-badge");if(db)db.textContent=due?"· "+due:"";
  const br=$("btn-review");if(br){br.disabled=due===0;br.textContent=due?"Повторять "+due:"Всё повторено ✓";}
  doStats();
}
function start(mode){
  let q=[];
  if(mode==="review")q=dueList();
  else if(mode==="new")q=freshList(10);
  else if(mode==="typing"){
    const st=getS(),known=Object.keys(st.deck).filter(w=>DICT[w]);
    if(known.length<4){doToast("Сначала выучи хотя бы 4 слова — через «Новые слова»");return;}
    q=shuf(known).slice(0,12);
  }
  if(!q.length){doToast(mode==="new"?"Все слова уже в колоде — повторяй их!":"Нет слов для этого режима");return;}
  T={queue:mode==="typing"?q:shuf(q),pos:0,mode,phase:"front",busy:false,total:q.length,again:0};
  $("words-menu").hidden=true;$("words-deck").hidden=true;$("words-trainer").hidden=false;
  card();
}
function setControls(reveal,grades,nextBtn){
  $("fw-reveal").style.display=reveal?"":"none";
  $("fw-grades").style.display=grades?"":"none";
  $("fw-next").style.display=nextBtn?"":"none";
  $("fw-next").disabled=!nextBtn;
}
function card(){
  const word=T.queue[T.pos],d=DICT[word];
  if(!d){T.pos++;if(T.pos>=T.queue.length){finish();return;}card();return;}
  T.phase="front";T.busy=false;
  $("flash").classList.remove("revealed");
  $("fl-feedback").textContent="";$("fl-feedback").className="feedback";
  $("tr-bar").style.width=(T.pos/T.total*100)+"%";
  $("tr-count").textContent=(T.pos+1)+" / "+T.total;
  $("fl-type").hidden=true;
  $("fl-answer").textContent=d[2];$("fl-example").textContent=d[3];
  if(T.mode==="typing"){
    $("fl-word").textContent=d[2];$("fl-translit").textContent="";
    $("fl-answer").textContent=d[0]+"  ["+d[1]+"]";
    $("fl-hint").textContent="Напиши это слово по-английски";
    $("fl-speak").hidden=true;
    $("fl-type").hidden=false;$("kbd-hint").style.display="none";
    setControls(false,false,false);
    $("fl-input").value="";$("fl-input").disabled=false;$("fl-check").disabled=false;
    setTimeout(()=>{try{$("fl-input").focus();}catch(e){}},50);
  }else{
    $("fl-word").textContent=d[0];$("fl-translit").textContent="["+d[1]+"]";
    $("fl-speak").hidden=false;
    $("kbd-hint").style.display="";
    if(T.mode==="new"){
      $("flash").classList.add("revealed");
      $("fl-hint").textContent="Новое слово. Прочитай, послушай, запомни — и оцени, насколько легко далось";
      setControls(false,true,false);
      T.phase="back";
      speak(d[0]);
    }else{
      $("fl-hint").textContent="Вспомни перевод, потом открой ответ";
      setControls(true,false,false);
    }
    const p=preview(word);
    $("fw-gi1").textContent=p[0];$("fw-gi2").textContent=p[1];$("fw-gi3").textContent=p[2];
  }
}
function reveal(){
  if(!T||T.mode==="typing"||T.phase==="back"||T.busy)return;
  T.phase="back";
  $("flash").classList.add("revealed");
  setControls(false,true,false);
  speak(DICT[T.queue[T.pos]][0]);
}
function grade(g){
  if(!T||T.phase!=="back"||T.busy)return;
  T.busy=true;
  const word=T.queue[T.pos];
  try{sched(word,g);}catch(e){console.error(e);}
  if(g===0){T.again++;T.queue.push(word);}
  doXP(g===0?2:g===1?4:g===2?6:8,"слово "+word);
  next();
}
function next(){
  if(!T)return;
  T.pos++;
  if(T.pos>=T.queue.length){finish();return;}
  card();
}
function finish(){
  const m=T.mode,again=T.again;
  $("tr-bar").style.width="100%";
  try{
    const st=getS();
    if(m==="new")st.plan.neww=true;
    if(m==="review")st.plan.review=dueList().length===0;
    doSave();
  }catch(e){}
  menu();
  doToast(m==="typing"?"Тренажёр ввода завершён!":"Сессия завершена, «снова» — "+again);
  try{if(typeof window.checkBadges==="function")window.checkBadges();}catch(e){}
}
function checkInput(){
  if(!T||T.mode!=="typing"||T.busy)return;
  const val=norm($("fl-input").value);
  if(!val){$("fl-input").focus();return;}
  T.busy=true;
  const word=T.queue[T.pos];
  $("fl-input").disabled=true;$("fl-check").disabled=true;
  const ok=val===norm(word);
  $("flash").classList.add("revealed");
  const fb=$("fl-feedback");
  /* сначала показываем результат и кнопку «Дальше» — потом уже учёт */
  if(ok){fb.textContent="Верно: "+word+"  ["+DICT[word][1]+"]";fb.className="feedback ok";}
  else{fb.textContent="Твой вариант: «"+$("fl-input").value.trim()+"». Правильно: "+word;fb.className="feedback no";}
  setControls(false,false,true);
  try{
    sched(word,ok?2:0);
    if(ok){doXP(8,"точный перевод");speak(word);}else{doXP(2,"попытка");}
  }catch(e){console.error(e);}
}
function deck(){
  T=null;
  $("words-menu").hidden=true;$("words-trainer").hidden=true;$("words-deck").hidden=false;
  const st=getS();
  const entries=Object.entries(st.deck).sort((a,b)=>a[1].due-b[1].due);
  $("deck-count").textContent="· "+entries.length;
  const box=$("deck-list");
  if(!entries.length){box.innerHTML='<div class="empty"><p>Колода пуста. Начни с «Новые слова» или добавь слово из чтения.</p></div>';return;}
  const now=Date.now(),fmt=new Intl.DateTimeFormat("ru",{day:"numeric",month:"short"});
  box.innerHTML='<table class="forms"><thead><tr><th>Слово</th><th>Перевод</th><th>Повторение</th><th>Сложность</th></tr></thead><tbody>'
   +entries.map(([w,d])=>{
      const dd=DICT[w];if(!dd)return"";
      const dueTxt=d.due<=now?'<b style="color:#fff">сейчас</b>':fmt.format(new Date(d.due));
      const sc=(2.5-d.ease)*2+(d.lapses||0);
      const dif=sc>=2?"тяжёлое":sc>=0.8?"среднее":"лёгкое";
      return'<tr><td translate="no" style="color:var(--ink);font-weight:600">'+w+'</td><td>'+dd[2]+'</td><td class="num">'+dueTxt+'</td><td>'+dif+'</td></tr>';
    }).join("")+"</tbody></table>";
}

/* ---------- кнопки меню: снять чужие слушатели ---------- */
function rebind(id,fn){
  const old=$(id);if(!old)return;
  const c=old.cloneNode(true);
  old.parentNode.replaceChild(c,old);
  c.addEventListener("click",()=>{try{fn();}catch(e){console.error("fix-words:",e);}});
}
rebind("btn-review",()=>start("review"));
rebind("btn-new",()=>start("new"));
rebind("btn-typing",()=>start("typing"));
rebind("btn-deck",deck);
rebind("tr-back",menu);
rebind("deck-back",menu);
rebind("fl-speak",()=>{if(T)speak(DICT[T.queue[T.pos]][0]);});
rebind("fl-check",checkInput);
$("fl-input").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();checkInput();}});

/* ---------- ЕДИНАЯ capture-точка кликов ---------- */
document.addEventListener("click",e=>{
  try{
    const gr=e.target.closest("#fw-grades .grade, #grade-row .grade");
    if(gr){e.preventDefault();e.stopPropagation();grade(+gr.dataset.g);return;}
    if(e.target.closest("#fw-reveal")){e.preventDefault();e.stopPropagation();reveal();return;}
    if(e.target.closest("#fw-next")){e.preventDefault();e.stopPropagation();next();return;}
  }catch(err){console.error("fix-words click:",err);}
},true);

document.addEventListener("keydown",e=>{
  if(!T||$("words-trainer").hidden||T.mode==="typing")return;
  if(e.code==="Space"&&T.phase==="front"){e.preventDefault();reveal();}
  else if(T.phase==="back"&&["1","2","3","4"].includes(e.key)){e.preventDefault();grade(+e.key-1);}
});

/* ---------- безопасные перехваты для плана дня ---------- */
try{
  window.startWords=m=>{try{start(m);}catch(e){console.error(e);}};
  window.startReview=()=>{try{start("review");}catch(e){}};
  window.startNew=()=>{try{start("new");}catch(e){}};
  window.renderWordsMenu=()=>{try{menu();}catch(e){}};
}catch(e){}

/* ---------- старт + ремонт плана, если он пуст ---------- */
menu();
try{
  const plan=document.getElementById("daily-plan");
  if(plan&&!plan.children.length&&typeof window.renderPlan==="function")window.renderPlan();
}catch(e){}
console.log("fix-words v3 активен. Слов:",WORDS.length);
}catch(fatal){console.error("fix-words fatal:",fatal);}
})();