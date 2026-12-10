"use strict";
/* app.js — вся логика Tongue. Данные из data.js */

/* ---------- проверка данных ---------- */
if(typeof WORDS==="undefined"||!Array.isArray(WORDS)||!WORDS.length){
  document.body.innerHTML='<div style="padding:40px;font-family:sans-serif;color:#fff">data.js не загрузился или массив WORDS пуст.</div>';
  throw new Error("WORDS missing");
}
(function(){
  const missing=[];
  if(typeof TENSES==="undefined"||!TENSES.length)missing.push("TENSES");
  if(typeof PHRASES==="undefined"||!PHRASES.length)missing.push("PHRASES");
  if(typeof DIALOGS==="undefined"||!DIALOGS.length)missing.push("DIALOGS");
  if(typeof STORIES==="undefined"||!STORIES.length)missing.push("STORIES");
  if(typeof GLOSSARY==="undefined")missing.push("GLOSSARY");
  if(typeof LISTEN==="undefined"||!LISTEN.length)missing.push("LISTEN");
  if(missing.length)console.error("data.js: не хватает массивов:",missing.join(", "));
})();

/* ================= СОСТОЯНИЕ И SRS ================= */
const LS_KEY="tongue-v1", DAY=864e5;
const todayStr=()=>new Date().toISOString().slice(0,10);
function defaultState(){return{xp:0,streak:0,bestStreak:0,lastDay:null,days:{},deck:{},tenseDone:{},speechScores:[],plan:{date:null,review:false,neww:false,tense:false,speak:false,listen:false},badges:{}};}
let S;
try{S=JSON.parse(localStorage.getItem(LS_KEY))||defaultState();}catch(e){S=defaultState();}
for(const k in defaultState())if(!(k in S))S[k]=defaultState()[k];
function save(){try{localStorage.setItem(LS_KEY,JSON.stringify(S));}catch(e){}}
function touchDay(){
  const t=todayStr();
  S.days[t]=(S.days[t]||0)+1;
  if(S.lastDay!==t){
    const y=new Date(Date.now()-DAY).toISOString().slice(0,10);
    S.streak=(S.lastDay===y)?S.streak+1:1;
    S.bestStreak=Math.max(S.bestStreak,S.streak);
    S.lastDay=t;
  }
  if(!S.plan.date||S.plan.date!==t)S.plan={date:t,review:false,neww:false,tense:false,speak:false,listen:false};
}
function addXP(n,why){touchDay();S.xp+=n;save();renderStats();toast("+"+n+" XP — "+why);checkBadges();}
function schedule(word,g){
  const d=S.deck[word]||{ease:2.5,interval:0,due:0,reps:0,lapses:0};
  if(g===0){d.lapses++;d.reps=0;d.interval=0;d.due=Date.now()+60e3;d.ease=Math.max(1.3,d.ease-.2);}
  else{
    d.reps++;
    if(d.reps===1)d.interval=g===3?3:1;
    else if(d.reps===2)d.interval=g===3?7:3;
    else d.interval=Math.max(1,Math.round(d.interval*(g===1?1.2:g===2?d.ease:d.ease*1.3)));
    if(g===1)d.ease=Math.max(1.3,d.ease-.15);
    if(g===3)d.ease=Math.min(3,d.ease+.1);
    d.due=Date.now()+d.interval*DAY;
  }
  S.deck[word]=d;save();
}
function dueWords(){const now=Date.now();return WORDS.filter(w=>S.deck[w[0]]&&S.deck[w[0]].due<=now).map(w=>w[0]);}
function newWords(n){return WORDS.filter(w=>!S.deck[w[0]]).slice(0,n).map(w=>w[0]);}
function learnedCount(){return Object.keys(S.deck).length;}
const W=Object.fromEntries(WORDS.map(w=>[w[0],w]));

/* ================= УТИЛИТЫ ================= */
function $(s){const el=document.querySelector(s);if(!el)console.error("Нет элемента:",s);return el;}
function $$(s){return [...document.querySelectorAll(s)];}
function toast(msg){const t=$("#toast");if(!t)return;t.textContent=msg;t.classList.add("show");clearTimeout(t._tm);t._tm=setTimeout(()=>t.classList.remove("show"),2200);}
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function norm(s){return s.toLowerCase().replace(/ё/g,"е").replace(/['’`]/g,"'").replace(/\s+/g," ").trim();}
function pickVoice(){const vs=speechSynthesis.getVoices();return vs.find(v=>v.lang==="en-US"&&/natural|google/i.test(v.name))||vs.find(v=>v.lang==="en-US")||vs.find(v=>v.lang.startsWith("en"))||null;}
if("speechSynthesis" in window)speechSynthesis.onvoiceschanged=()=>{};
function say(text,rate=1){
  if(!("speechSynthesis" in window)){toast("Синтез речи не поддерживается");return;}
  try{
    speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text);u.lang="en-US";u.rate=rate;
    const v=pickVoice();if(v)u.voice=v;
    speechSynthesis.speak(u);
  }catch(e){}
}

/* ================= НАВИГАЦИЯ ================= */
function go(name){
  $$(".screen").forEach(s=>s.classList.remove("on"));
  const scr=$("#scr-"+name);if(scr)scr.classList.add("on");
  $$("[data-nav]").forEach(b=>{if(b.dataset.nav===name)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});
  history.replaceState(null,"","#"+name);
  window.scrollTo({top:0});
  if(name==="home")renderPlan();
  if(name==="words")renderWordsMenu();
  if(name==="progress")renderProgress();
  if(name==="reading")renderStory();
}
document.addEventListener("click",e=>{
  const nav=e.target.closest("[data-nav]");if(nav){go(nav.dataset.nav);return;}
  const g=e.target.closest("[data-go]");if(g)go(g.dataset.go);
});
function renderStats(){$("#st-streak").textContent=S.streak;$("#st-xp").textContent=S.xp;$("#st-due").textContent=dueWords().length;}

/* ================= ПЛАН ДНЯ ================= */
function renderPlan(){
  if(!S.plan.date||S.plan.date!==todayStr())S.plan={date:todayStr(),review:false,neww:false,tense:false,speak:false,listen:false};
  const due=dueWords().length;
  const items=[
    {k:"review",icon:"repeat",go:"words",act:"review",title:due?"Повторить "+due+" слов":"Повторения на сегодня выполнены",sub:"Интервальные повторения · ~3 мин"},
    {k:"neww",icon:"sparkles",go:"words",act:"new",title:"Выучить 10 новых слов",sub:"Частотный список · ~5 мин"},
    {k:"tense",icon:"clock",go:"tenses",act:null,title:"Одно время + тренажёр",sub:"Грамматика в действии · ~4 мин"},
    {k:"speak",icon:"mic",go:"speaking",act:null,title:"Произнести 3 фразы вслух",sub:"Речевая практика · ~3 мин"},
    {k:"listen",icon:"headphones",go:"listening",act:null,title:"Собрать 2 предложения на слух",sub:"Аудирование · ~3 мин"}
  ];
  const box=$("#daily-plan");box.innerHTML="";let done=0;
  items.forEach(it=>{
    const isDone=!!S.plan[it.k];if(isDone)done++;
    const b=document.createElement("button");
    b.className="plan-item"+(isDone?" done":"");
    b.innerHTML='<span class="pic"><svg class="ic" aria-hidden="true"><use href="#i-'+(isDone?"check":it.icon)+'"/></svg></span><span class="tx"><b>'+it.title+'</b><span>'+it.sub+'</span></span><svg class="ic go" style="width:17px;height:17px" aria-hidden="true"><use href="#i-arrow"/></svg>';
    b.addEventListener("click",()=>{go(it.go);if(it.act)startWords(it.act);});
    box.appendChild(b);
  });
  $("#greet-sub").textContent=done===5?"План выполнен — отличная работа!":"Выполнено "+done+" из 5 шагов";
  $("#home-headline").textContent=due>0?due+" слов ждут повторения — не дай им забыться":"15 минут — и английский двинется вперёд";
}

/* ================= СЛОВА ================= */
let TR=null;
function renderWordsMenu(){
  TR=null;
  $("#words-trainer").hidden=true;$("#words-deck").hidden=true;$("#words-menu").hidden=false;
  const due=dueWords().length;
  $("#due-badge").textContent=due?"· "+due:"";
  $("#btn-review").disabled=due===0;
  $("#btn-review").textContent=due?"Повторять "+due:"Всё повторено ✓";
  renderStats();
}
function startWords(mode){
  let q=[];
  if(mode==="review")q=dueWords();
  else if(mode==="new")q=newWords(10);
  else if(mode==="typing"){
    const known=Object.keys(S.deck).filter(w=>W[w]);
    if(known.length<4){toast("Сначала выучи хотя бы 4 слова — через «Новые слова»");return;}
    q=shuffle(known).slice(0,12);
  }
  if(!q.length){toast(mode==="new"?"Все слова уже в колоде — повторяй их!":"Нет слов для этого режима");return;}
  TR={queue:mode==="typing"?q:shuffle(q),pos:0,mode,phase:"front",busy:false,total:q.length,stats:{again:0,hard:0,good:0,easy:0}};
  $("#words-menu").hidden=true;$("#words-deck").hidden=true;$("#words-trainer").hidden=false;
  showCard();
}
function showCard(){
  const word=TR.queue[TR.pos],d=W[word];
  TR.phase="front";TR.busy=false;
  $("#flash").classList.remove("revealed");
  $("#fl-feedback").textContent="";$("#fl-feedback").className="feedback";
  $("#tr-bar").style.width=(TR.pos/TR.total*100)+"%";
  $("#tr-count").textContent=(TR.pos+1)+" / "+TR.total;
  $("#fl-type").hidden=true;$("#grade-row").hidden=true;
  $("#fl-reveal").hidden=false;$("#kbd-hint").style.display="";
  $("#fl-answer").textContent=d[2];$("#fl-example").textContent=d[3];
  if(TR.mode==="typing"){
    $("#fl-word").textContent=d[2];$("#fl-translit").textContent="";
    $("#fl-answer").textContent=d[0]+"  ["+d[1]+"]";
    $("#fl-hint").textContent="Напиши это слово по-английски";
    $("#fl-speak").hidden=true;$("#fl-reveal").hidden=true;
    $("#fl-type").hidden=false;$("#kbd-hint").style.display="none";
    const inp=$("#fl-input");inp.value="";inp.disabled=false;$("#fl-check").disabled=false;
    setTimeout(()=>inp.focus(),50);
  }else{
    $("#fl-word").textContent=d[0];$("#fl-translit").textContent="["+d[1]+"]";
    $("#fl-speak").hidden=false;
    if(TR.mode==="new"){
      $("#flash").classList.add("revealed");
      $("#fl-hint").textContent="Новое слово. Прочитай, послушай, запомни — и оцени, насколько легко далось";
      $("#fl-reveal").hidden=true;$("#grade-row").hidden=false;
      TR.phase="back";
      say(d[0]);
    }else{
      $("#fl-hint").textContent="Вспомни перевод, потом открой ответ";
    }
    const prev=previewIntervals(word);
    $("#gi1").textContent=prev[0];$("#gi2").textContent=prev[1];$("#gi3").textContent=prev[2];
  }
}
function previewIntervals(word){
  const d=S.deck[word]||{ease:2.5,interval:0,reps:0};
  const calc=g=>{
    if(g===0)return"1 мин";
    let iv;
    if(d.reps===0)iv=g===3?3:1;
    else if(d.reps===1)iv=g===3?7:3;
    else iv=Math.max(1,Math.round(d.interval*(g===1?1.2:g===2?d.ease:d.ease*1.3)));
    return iv+" дн";
  };
  return[calc(1),calc(2),calc(3)];
}
function reveal(){
  if(!TR||TR.mode==="typing"||TR.phase==="back"||TR.busy)return;
  TR.phase="back";
  $("#flash").classList.add("revealed");
  $("#fl-reveal").hidden=true;$("#grade-row").hidden=false;
  say(W[TR.queue[TR.pos]][0]);
}
function grade(g){
  if(!TR||TR.phase!=="back"||TR.busy)return;
  TR.busy=true;
  const word=TR.queue[TR.pos];
  schedule(word,g);
  if(g===0){TR.stats.again++;TR.queue.push(word);}
  else TR.stats[g===1?"hard":g===2?"good":"easy"]++;
  addXP(g===0?2:g===1?4:g===2?6:8,"слово "+word);
  advance();
}
function advance(){
  if(!TR)return;
  TR.pos++;
  if(TR.pos>=TR.queue.length){finishWords();return;}
  showCard();
}
function finishWords(){
  const m=TR.mode,st=TR.stats;
  $("#tr-bar").style.width="100%";
  if(m==="new")S.plan.neww=true;
  if(m==="review")S.plan.review=dueWords().length===0;
  save();
  const total=st.again+st.hard+st.good+st.easy;
  renderWordsMenu();
  toast(m==="typing"?"Тренажёр ввода завершён!":"Сессия завершена: "+total+" оценок, «снова» — "+st.again);
  checkBadges();
}
function checkTyping(){
  if(!TR||TR.mode!=="typing"||TR.busy)return;
  const val=norm($("#fl-input").value);
  if(!val){$("#fl-input").focus();return;}
  TR.busy=true;
  const word=TR.queue[TR.pos];
  $("#fl-input").disabled=true;$("#fl-check").disabled=true;
  const ok=val===norm(word);
  $("#flash").classList.add("revealed");
  const fb=$("#fl-feedback");
  if(ok){fb.textContent="Верно: "+word+"  ["+W[word][1]+"]";fb.className="feedback ok";schedule(word,2);addXP(8,"точный перевод");say(word);}
  else{fb.textContent="Твой вариант: «"+$("#fl-input").value.trim()+"». Правильно: "+word;fb.className="feedback no";schedule(word,0);addXP(2,"попытка");}
  setTimeout(advance,ok?1000:2000);
}
$("#btn-review").addEventListener("click",()=>startWords("review"));
$("#btn-new").addEventListener("click",()=>startWords("new"));
$("#btn-typing").addEventListener("click",()=>startWords("typing"));
$("#btn-deck").addEventListener("click",showDeck);
$("#tr-back").addEventListener("click",renderWordsMenu);
$("#deck-back").addEventListener("click",renderWordsMenu);
$("#fl-reveal").addEventListener("click",reveal);
$("#fl-speak").addEventListener("click",()=>{if(TR)say(W[TR.queue[TR.pos]][0]);});
$("#fl-check").addEventListener("click",checkTyping);
$("#fl-input").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();checkTyping();}});
$("#grade-row").addEventListener("click",e=>{const b=e.target.closest(".grade");if(b)grade(+b.dataset.g);});
document.addEventListener("keydown",e=>{
  if(!TR||$("#words-trainer").hidden||TR.mode==="typing")return;
  if(e.code==="Space"&&TR.phase==="front"){e.preventDefault();reveal();}
  else if(TR.phase==="back"&&["1","2","3","4"].includes(e.key)){e.preventDefault();grade(+e.key-1);}
});
function showDeck(){
  TR=null;
  $("#words-menu").hidden=true;$("#words-trainer").hidden=true;$("#words-deck").hidden=false;
  const entries=Object.entries(S.deck).sort((a,b)=>a[1].due-b[1].due);
  $("#deck-count").textContent="· "+entries.length;
  const box=$("#deck-list");
  if(!entries.length){box.innerHTML='<div class="empty"><p>Колода пуста. Начни с «Новые слова» или добавь слово из чтения.</p></div>';return;}
  const now=Date.now(),fmt=new Intl.DateTimeFormat("ru",{day:"numeric",month:"short"});
  box.innerHTML='<table class="forms"><thead><tr><th>Слово</th><th>Перевод</th><th>Повторение</th><th>Прочность</th></tr></thead><tbody>'
   +entries.map(([w,d])=>{
      const dd=W[w];if(!dd)return"";
      const dueTxt=d.due<=now?'<b style="color:#fff">сейчас</b>':fmt.format(new Date(d.due));
      const lvl=d.reps>=4?"●●●":d.reps>=2?"●●○":"●○○";
      return'<tr><td translate="no" style="color:var(--ink);font-weight:600">'+w+'</td><td>'+dd[2]+'</td><td class="num">'+dueTxt+'</td><td class="num">'+lvl+'</td></tr>';
    }).join("")+"</tbody></table>";
}

/* ================= ВРЕМЕНА ================= */
let TD=null;
function renderTenseGrid(){
  const g=$("#tense-grid");g.innerHTML="";
  TENSES.forEach(t=>{
    const done=S.tenseDone[t.id];
    const b=document.createElement("button");
    b.className="card tense-card";
    b.innerHTML='<span class="lvl">'+t.lvl+'</span><h3 style="font-size:15.5px">'+t.name+'</h3><div class="sub" style="font-size:12.5px">'+t.ru+'</div><div class="formula" translate="no">'+t.formula+'</div><div class="ex" translate="no">'+t.ex+'</div>'+(done!=null?'<div style="margin-top:8px;font-size:12px;color:#fff;font-weight:600">Тренажёр: '+done+'%</div>':"");
    b.addEventListener("click",()=>openTense(t.id));
    g.appendChild(b);
  });
}
function openTense(id){
  const t=TENSES.find(x=>x.id===id);if(!t)return;
  $("#tense-list-view").hidden=true;$("#tense-detail-view").hidden=false;
  const box=$("#tense-detail");
  box.innerHTML='<p class="eyebrow">'+t.lvl+' · '+t.ru+'</p><h2 style="font-size:24px;margin-bottom:4px">'+t.name+'</h2><div style="font-family:var(--font-mono);color:#d4d4d4;font-size:14px" translate="no">'+t.formula+'</div><div class="rule">'+t.rule+'</div><p class="eyebrow" style="margin-bottom:4px">Слова-маркеры</p><div class="marker-chips">'+t.markers.map(m=>'<span translate="no">'+m+'</span>').join("")+'</div><table class="forms"><tbody>'+t.forms.map(f=>'<tr><td>'+f[0]+'</td><td translate="no">'+f[1]+' <button class="speak-btn" style="width:30px;height:30px;display:inline-grid;vertical-align:middle;margin-left:6px" data-say="'+f[1].replace(/"/g,"&quot;")+'" aria-label="Прослушать пример"><svg class="ic" style="width:14px;height:14px" aria-hidden="true"><use href="#i-volume"/></svg></button></td></tr>').join("")+'</tbody></table><h3 class="section-title" style="font-size:15px"><svg class="ic" aria-hidden="true"><use href="#i-zap"/></svg>Тренажёр: выбери правильную форму</h3><div class="card" id="td-card"></div>';
  box.querySelectorAll("[data-say]").forEach(b=>b.addEventListener("click",()=>say(b.dataset.say)));
  TD={tense:t,i:0,right:0,locked:false};
  renderDrill();
}
function renderDrill(){
  const c=$("#td-card");if(!c||!TD)return;
  TD.locked=false;
  if(TD.i>=TD.tense.drills.length){
    const pct=Math.round(TD.right/TD.tense.drills.length*100);
    S.tenseDone[TD.tense.id]=Math.max(S.tenseDone[TD.tense.id]||0,pct);
    if(pct>=75)S.plan.tense=true;
    addXP(10+TD.right*3,"времена: "+TD.tense.name);save();
    c.innerHTML='<div style="text-align:center;padding:14px"><div class="num" style="font-size:38px;font-weight:700;color:#fff">'+pct+'%</div><p class="sub" style="margin:8px 0 16px">'+(pct===100?"Идеально! Время покорено.":pct>=75?"Хорошо! Ещё чуть-чуть до идеала.":"Перечитай правило и попробуй снова.")+'</p><button class="btn ghost small" id="td-retry">Пройти ещё раз</button></div>';
    $("#td-retry").addEventListener("click",()=>{TD.i=0;TD.right=0;renderDrill();});
    return;
  }
  const d=TD.tense.drills[TD.i];
  c.innerHTML='<p class="eyebrow">Вопрос '+(TD.i+1)+' из '+TD.tense.drills.length+'</p><div style="font-size:18px;font-weight:600;margin-bottom:4px" translate="no">'+d.q+'</div><div class="opts" id="td-opts"></div><div class="feedback" id="td-fb" aria-live="polite"></div>';
  const opts=$("#td-opts");
  d.opts.forEach((o,idx)=>{
    const b=document.createElement("button");
    b.className="opt";b.textContent=o;b.setAttribute("translate","no");
    b.addEventListener("click",()=>{
      if(TD.locked)return;TD.locked=true;
      opts.querySelectorAll(".opt").forEach(x=>x.disabled=true);
      const fb=$("#td-fb");
      if(idx===d.a){b.classList.add("right");TD.right++;fb.textContent="Верно! "+d.why;fb.className="feedback ok";}
      else{b.classList.add("wrong");opts.children[d.a].classList.add("right");fb.textContent=d.why;fb.className="feedback no";}
      setTimeout(()=>{TD.i++;renderDrill();},1900);
    });
    opts.appendChild(b);
  });
}
$("#tense-back").addEventListener("click",()=>{$("#tense-detail-view").hidden=true;$("#tense-list-view").hidden=false;renderTenseGrid();});

/* ================= РЕЧЬ ================= */
let sayIdx=0,rec=null,recActive=false;
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
function renderPhrase(){
  const p=PHRASES[sayIdx];if(!p)return;
  $("#say-topic").textContent=p.t;$("#say-phrase").textContent=p.en;$("#say-ru").textContent=p.ru;
  $("#say-result").textContent="";$("#say-score").innerHTML="";
  $("#say-note").textContent=SR?"Нажми на микрофон и произнеси фразу целиком":"Распознавание речи недоступно в этом браузере — открой в Chrome или Edge. Слушай и повторяй вслух!";
}
$("#say-listen").addEventListener("click",()=>say(PHRASES[sayIdx].en,.95));
$("#say-next").addEventListener("click",()=>{sayIdx=(sayIdx+1)%PHRASES.length;renderPhrase();});
$("#say-mic").addEventListener("click",()=>{
  if(!SR){toast("Нужен Chrome или Edge для распознавания речи");return;}
  if(recActive){rec&&rec.stop();return;}
  try{rec=new SR();}catch(e){toast("Микрофон недоступен");return;}
  rec.lang="en-US";rec.interimResults=false;rec.maxAlternatives=1;
  const btn=$("#say-mic");
  rec.onstart=()=>{recActive=true;btn.classList.add("rec");$("#say-result").textContent="Слушаю…";};
  rec.onerror=e=>{$("#say-result").textContent=e.error==="not-allowed"?"Разреши доступ к микрофону в настройках сайта":"Не расслышал, попробуй ещё раз";};
  rec.onend=()=>{recActive=false;btn.classList.remove("rec");};
  rec.onresult=ev=>scoreSpeech(PHRASES[sayIdx].en,ev.results[0][0].transcript);
  rec.start();
});
function scoreSpeech(target,heard){
  const tw=norm(target).split(" "),hw=new Set(norm(heard).split(" "));
  let hit=0;
  const html=tw.map(w=>{const ok=hw.has(w);if(ok)hit++;return'<span class="w '+(ok?"hit":"miss")+'" translate="no">'+w+'</span>';}).join("");
  const pct=Math.round(hit/tw.length*100);
  $("#say-result").innerHTML='Распознано: <i translate="no">“'+heard+'”</i> — <b class="num">'+pct+'%</b>';
  $("#say-score").innerHTML=html;
  S.speechScores.push(pct);if(S.speechScores.length>50)S.speechScores.shift();
  if(pct>=70){S.plan.speak=true;addXP(12,"произношение "+pct+"%");}else addXP(4,"попытка произношения");
  save();checkBadges();
}
let dlgIdx=0,dlgRevealed=false;
function renderDialog(){
  const d=DIALOGS[dlgIdx];if(!d)return;
  dlgRevealed=false;
  $("#dlg-reveal").textContent="Показать мой ответ";
  const box=$("#dialog-card");
  box.innerHTML='<p class="eyebrow">'+d.scene+'</p>'+d.lines.map(l=>{
    const mine=l.who==="me";
    return'<div class="dialog-line '+(mine?"me ":"")+(mine&&!dlgRevealed?"hidden-line":"")+'"><span class="who">'+(mine?"Я":l.who)+'</span><div class="bubble" '+(mine?'data-mine="1"':"")+' translate="no">'+l.en+'<small translate="yes">'+l.ru+'</small></div></div>';
  }).join("");
  box.querySelectorAll("[data-mine]").forEach(b=>b.addEventListener("click",revealDialog));
}
function revealDialog(){
  dlgRevealed=true;
  $("#dialog-card").querySelectorAll(".hidden-line").forEach(x=>x.classList.remove("hidden-line"));
  $("#dlg-reveal").textContent="Прослушать диалог";
}
$("#dlg-reveal").addEventListener("click",()=>{
  if(!dlgRevealed){revealDialog();return;}
  const lines=DIALOGS[dlgIdx].lines;let i=0;
  speechSynthesis.cancel();
  const step=()=>{
    if(i>=lines.length)return;
    const u=new SpeechSynthesisUtterance(lines[i].en);
    u.lang="en-US";u.rate=.95;const v=pickVoice();if(v)u.voice=v;
    u.onend=()=>{i++;setTimeout(step,350);};
    speechSynthesis.speak(u);
  };
  step();
});
$("#dlg-next").addEventListener("click",()=>{dlgIdx=(dlgIdx+1)%DIALOGS.length;renderDialog();});

/* ================= АУДИРОВАНИЕ ================= */
let lsIdx=0,lsPicked=[],lsLocked=false;
function renderListen(){
  const sent=LISTEN[lsIdx];if(!sent)return;
  lsPicked=[];lsLocked=false;
  $("#ls-count").textContent="Предложение "+(lsIdx+1)+" / "+LISTEN.length;
  $("#ls-feedback").textContent="";$("#ls-feedback").className="feedback";
  const bank=$("#ls-bank");bank.innerHTML="";
  shuffle(sent.replace(/[.,?!]/g,"").split(" ")).forEach(w=>{
    const b=document.createElement("button");
    b.className="opt";b.style.padding="9px 14px";b.textContent=w;b.setAttribute("translate","no");
    b.addEventListener("click",()=>{
      if(b.disabled||lsLocked)return;
      b.disabled=true;b.style.opacity=.35;
      lsPicked.push({w,btn:b});drawAnswer();
    });
    bank.appendChild(b);
  });
  drawAnswer();
}
function drawAnswer(){
  const box=$("#ls-answer");box.innerHTML="";
  if(!lsPicked.length){box.innerHTML='<span style="color:var(--muted);font-size:13.5px">Нажимай на слова в правильном порядке…</span>';return;}
  lsPicked.forEach((p,idx)=>{
    const b=document.createElement("button");
    b.className="opt";b.style.padding="7px 12px";b.textContent=p.w;b.setAttribute("translate","no");
    b.setAttribute("aria-label","Убрать слово "+p.w);
    b.addEventListener("click",()=>{
      if(lsLocked)return;
      p.btn.disabled=false;p.btn.style.opacity=1;
      lsPicked.splice(idx,1);drawAnswer();
    });
    box.appendChild(b);
  });
}
$("#ls-play").addEventListener("click",()=>say(LISTEN[lsIdx],.95));
$("#ls-slow").addEventListener("click",()=>say(LISTEN[lsIdx],.65));
$("#ls-next").addEventListener("click",()=>{lsIdx=(lsIdx+1)%LISTEN.length;renderListen();});
$("#ls-check").addEventListener("click",()=>{
  if(lsLocked)return;
  if(!lsPicked.length){toast("Сначала собери предложение из слов");return;}
  lsLocked=true;
  const target=LISTEN[lsIdx].replace(/[.,?!]/g,"").toLowerCase();
  const attempt=lsPicked.map(p=>p.w).join(" ").toLowerCase();
  const fb=$("#ls-feedback");
  if(attempt===target){fb.textContent="Идеально! "+LISTEN[lsIdx];fb.className="feedback ok";S.plan.listen=true;addXP(10,"аудирование");say(LISTEN[lsIdx]);}
  else{fb.textContent="Пока не то. Послушай ещё раз медленно и проверь порядок слов.";fb.className="feedback no";addXP(2,"попытка аудирования");lsLocked=false;}
});

/* ================= ЧТЕНИЕ ================= */
let storyIdx=0,pop=null;
function renderStoryTabs(){
  const tabs=$("#story-tabs");tabs.innerHTML="";
  STORIES.forEach((s,i)=>{
    const b=document.createElement("button");
    b.className="btn small "+(i===storyIdx?"":"ghost");
    b.textContent=s.title+" · "+s.lvl;
    b.addEventListener("click",()=>{storyIdx=i;renderStory();});
    tabs.appendChild(b);
  });
}
function renderStory(){
  renderStoryTabs();
  const s=STORIES[storyIdx];if(!s)return;
  closePop();
  $("#story-title").textContent=s.title;
  $("#story-text").innerHTML=s.text.split(/(\s+)/).map(tok=>{
    if(/^\s+$/.test(tok)||!tok)return tok;
    const clean=tok.replace(/[^a-zA-Z']/g,"").toLowerCase();
    if(!clean)return tok;
    return'<span class="w'+(S.deck[clean]?" saved":"")+'" data-w="'+clean+'" role="button" tabindex="0">'+tok+'</span>';
  }).join("");
}
$("#story-text").addEventListener("click",e=>{const el=e.target.closest(".w");if(el)showWordPop(el);});
$("#story-text").addEventListener("keydown",e=>{
  if(e.key==="Enter"||e.key===" "){const el=e.target.closest(".w");if(el){e.preventDefault();showWordPop(el);}}
});
function closePop(){if(pop){pop.remove();pop=null;}}
document.addEventListener("click",e=>{if(pop&&!pop.contains(e.target)&&!e.target.closest(".w"))closePop();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closePop();});
function showWordPop(el){
  closePop();
  const w=el.dataset.w;
  const tr=GLOSSARY[w]||(W[w]?W[w][2]:null);
  pop=document.createElement("div");
  pop.className="word-pop";
  pop.innerHTML='<b translate="no">'+w+'</b><div class="tr">'+(tr||"перевод не найден")+'</div><div style="display:flex;gap:8px"><button class="btn small ghost" data-act="say" aria-label="Произнести слово">🔊</button>'+(S.deck[w]?'<span style="color:#fff;font-size:12.5px;font-weight:600;align-self:center">В колоде ✓</span>':'<button class="btn small" data-act="add">В колоду</button>')+'</div>';
  document.body.appendChild(pop);
  const r=el.getBoundingClientRect();
  pop.style.left=Math.min(Math.max(8,r.left),window.innerWidth-278)+"px";
  let y=r.bottom+8;if(y+130>window.innerHeight)y=r.top-130;
  pop.style.top=y+"px";
  pop.querySelector('[data-act="say"]').addEventListener("click",()=>say(w));
  const add=pop.querySelector('[data-act="add"]');
  if(add)add.addEventListener("click",()=>{
    S.deck[w]={ease:2.5,interval:0,due:Date.now(),reps:0,lapses:0};
    save();addXP(4,"слово из чтения: "+w);
    el.classList.add("saved");closePop();renderStats();
  });
}
$("#story-listen").addEventListener("click",()=>say(STORIES[storyIdx].text,.92));

/* ================= ПРОГРЕСС ================= */
const BADGES=[
 {id:"first",icon:"star",name:"Первые шаги",test:()=>learnedCount()>=1},
 {id:"ten",icon:"layers",name:"10 слов",test:()=>learnedCount()>=10},
 {id:"fifty",icon:"brain",name:"50 слов",test:()=>learnedCount()>=50},
 {id:"streak3",icon:"flame",name:"Серия 3 дня",test:()=>S.bestStreak>=3},
 {id:"streak7",icon:"flame",name:"Неделя подряд",test:()=>S.bestStreak>=7},
 {id:"xp500",icon:"zap",name:"500 XP",test:()=>S.xp>=500},
 {id:"tense5",icon:"clock",name:"5 времён ≥75%",test:()=>Object.values(S.tenseDone).filter(v=>v>=75).length>=5},
 {id:"speaker",icon:"mic",name:"Чёткая речь 90%",test:()=>S.speechScores.some(v=>v>=90)},
 {id:"plan",icon:"check",name:"Полный план дня",test:()=>S.plan.review&&S.plan.neww&&S.plan.tense&&S.plan.speak&&S.plan.listen}
];
function checkBadges(){BADGES.forEach(b=>{if(!S.badges[b.id]&&b.test()){S.badges[b.id]=todayStr();save();toast("Достижение: "+b.name);}});}
function renderProgress(){
  $("#pg-words").textContent=learnedCount();
  const tot=document.getElementById("pg-total");if(tot)tot.textContent=WORDS.length;
  $("#pg-words-bar").style.width=Math.min(100,learnedCount()/WORDS.length*100)+"%";
  $("#pg-streak").textContent=S.streak;
  $("#pg-best").textContent="Рекорд: "+S.bestStreak;
  $("#pg-xp").textContent=S.xp;
  const sp=S.speechScores;
  $("#pg-speech").textContent=sp.length?Math.round(sp.reduce((a,b)=>a+b,0)/sp.length)+"%":"—";
  const bb=$("#badges");bb.innerHTML="";
  BADGES.forEach(b=>{
    const el=document.createElement("span");
    el.className="badge"+(S.badges[b.id]?"":" locked");
    el.innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-'+b.icon+'"/></svg>'+b.name;
    bb.appendChild(el);
  });
  const hm=$("#heatmap");hm.innerHTML="";
  for(let i=13;i>=0;i--){
    const d=new Date(Date.now()-i*DAY),key=d.toISOString().slice(0,10),n=S.days[key]||0;
    const cell=document.createElement("div");
    cell.title=key+": "+n+" действий";
    cell.style.cssText="width:34px;height:34px;border-radius:8px;display:grid;place-items:center;font-size:10px;font-weight:600;font-family:var(--font-mono);background:"+(n===0?"var(--raise)":n<5?"rgba(255,255,255,.2)":n<15?"rgba(255,255,255,.45)":"#fff")+";color:"+(n>=15?"#000":"var(--muted)");
    cell.textContent=d.getDate();
    hm.appendChild(cell);
  }
}
$("#btn-reset").addEventListener("click",()=>{
  if(confirm("Точно сбросить весь прогресс? Это действие нельзя отменить.")){
    S=defaultState();save();renderStats();renderProgress();renderPlan();toast("Прогресс сброшен");
  }
});

/* ================= СТАРТ ================= */
renderStats();renderPlan();renderTenseGrid();renderPhrase();renderDialog();renderListen();renderStory();renderWordsMenu();
const hash=location.hash.slice(1);
if(["home","words","tenses","speaking","listening","reading","progress"].includes(hash))go(hash);
console.log("app.js готов. Слов:",WORDS.length);