"use strict";
/* extend.js — дополнения: активность 30 дней, цели день/месяц/год, сложность в колоде,
   популярность времён + понимание на слух, тест чтения вслух, перевод на слух + аудиокнига,
   свои книги в чтении. Подключать ПОСЛЕ app.js. */

/* страховка: скрытие элементов */
document.head.insertAdjacentHTML("beforeend",'<style id="ext-css">[hidden]{display:none!important}'
+'.ext-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}'
+'.ext-tab{padding:8px 14px;border-radius:10px;background:var(--raise);border:1px solid var(--line2);font-weight:600;font-size:13.5px;color:var(--muted)}'
+'.ext-tab.on{background:#fff;color:#000;border-color:#fff}'
+'.goal-row{display:flex;align-items:center;gap:12px;margin-bottom:10px;flex-wrap:wrap}'
+'.goal-row label{font-size:13px;color:var(--muted);min-width:150px}'
+'.goal-row input{width:80px;padding:8px 10px;border-radius:8px;border:1px solid var(--line2);background:var(--raise);color:var(--ink);font-family:var(--font-mono)}'
+'.day-detail{margin-top:14px;padding:16px;border-radius:var(--r-md);background:var(--raise);border:1px solid var(--line2);font-size:14px}'
+'.day-detail b{color:#fff}'
+'.cur-sent{background:rgba(255,255,255,.14);border-radius:4px}'
+'.pop-badge{position:absolute;top:14px;left:14px;font-size:10px;font-weight:700;padding:3px 8px;border-radius:99px;letter-spacing:.05em}'
+'.pop-hot{background:#fff;color:#000}.pop-cold{background:var(--raise);color:var(--muted);border:1px solid var(--line)}'
+'</style>');

/* ================= МИГРАЦИЯ И СТАТИСТИКА ДНЯ ================= */
function dayKey(d){return (d||new Date()).toISOString().slice(0,10);}
function dayObj(key){
  let v=S.days[key];
  if(v==null)v={acts:0,wordsNew:0,reviews:0,xp:0,min:0,speech:[]};
  if(typeof v==="number")v={acts:v,wordsNew:0,reviews:0,xp:0,min:0,speech:[]};
  if(!v.speech)v.speech=[];
  S.days[key]=v;return v;
}
function logDay(field,inc){const d=dayObj(dayKey());d[field]=(d[field]||0)+inc;save();}
(function wrapCounters(){
  const oSchedule=window.schedule,oAddXP=window.addXP;
  window.schedule=function(w,g){
    const wasNew=!S.deck[w]||S.deck[w].reps===0;
    oSchedule(w,g);
    dayObj(dayKey());
    if(wasNew)S.days[dayKey()].wordsNew++;else S.days[dayKey()].reviews++;
    save();
  };
  window.addXP=function(n,why){dayObj(dayKey());S.days[dayKey()].xp+=n;oAddXP(n,why);};
  setInterval(()=>{logDay("min",0.5);},30000);
})();
function logSpeech(pct){const d=dayObj(dayKey());d.speech.push(pct);save();}

/* ================= ЦЕЛИ: ДЕНЬ / МЕСЯЦ / ГОД ================= */
if(!S.goals)S.goals={dayWords:10,dayMin:15,monthWords:150,yearWords:1000};
function sumRange(pred,field){
  let s=0;
  for(const k in S.days){if(pred(k)){const v=dayObj(k);s+=v[field]||0;}}
  return s;
}
function renderGoals(){
  let box=document.getElementById("goals-card");
  if(!box){
    box=document.createElement("div");
    box.id="goals-card";box.className="card";
    const plan=document.getElementById("daily-plan");
    plan.parentNode.insertBefore(box,plan.previousElementSibling);
  }
  const now=new Date(),ym=dayKey().slice(0,7),yy=dayKey().slice(0,4);
  const d=dayObj(dayKey());
  const mWords=sumRange(k=>k.startsWith(ym),"wordsNew");
  const yWords=sumRange(k=>k.startsWith(yy),"wordsNew");
  const bar=(cur,goal)=>'<div class="bar" style="flex:1;min-width:120px"><i style="width:'+Math.min(100,goal?cur/goal*100:0)+'%"></i></div><span class="num" style="font-size:12.5px;color:var(--muted)">'+Math.round(cur)+" / "+goal+"</span>";
  box.innerHTML='<p class="eyebrow">Цели от Tongue</p>'
   +'<div class="goal-row"><label>Сегодня: новых слов</label>'+bar(d.wordsNew||0,S.goals.dayWords)+"</div>"
   +'<div class="goal-row"><label>Сегодня: минут</label>'+bar(d.min||0,S.goals.dayMin)+"</div>"
   +'<div class="goal-row"><label>Месяц: новых слов</label>'+bar(mWords,S.goals.monthWords)+"</div>"
   +'<div class="goal-row"><label>Год: новых слов</label>'+bar(yWords,S.goals.yearWords)+"</div>"
   +'<details style="margin-top:6px"><summary style="cursor:pointer;color:var(--muted);font-size:13px">Изменить цели</summary>'
   +'<div style="margin-top:10px">'
   +'<div class="goal-row"><label>Слов в день</label><input id="g-dw" type="number" min="1" value="'+S.goals.dayWords+'"><label>Минут в день</label><input id="g-dm" type="number" min="1" value="'+S.goals.dayMin+'"></div>'
   +'<div class="goal-row"><label>Слов в месяц</label><input id="g-mw" type="number" min="1" value="'+S.goals.monthWords+'"><label>Слов в год</label><input id="g-yw" type="number" min="1" value="'+S.goals.yearWords+'"></div>'
   +'<button class="btn small" id="g-save">Сохранить цели</button></div></details>';
  document.getElementById("g-save").addEventListener("click",()=>{
    S.goals.dayWords=Math.max(1,+document.getElementById("g-dw").value||10);
    S.goals.dayMin=Math.max(1,+document.getElementById("g-dm").value||15);
    S.goals.monthWords=Math.max(1,+document.getElementById("g-mw").value||150);
    S.goals.yearWords=Math.max(1,+document.getElementById("g-yw").value||1000);
    save();renderGoals();toast("Цели обновлены");
  });
}
const origRenderPlan=window.renderPlan;
window.renderPlan=function(){origRenderPlan();renderGoals();};

/* ================= АКТИВНОСТЬ 30 ДНЕЙ + КЛИК ПО ДНЮ ================= */
const origRenderProgress=window.renderProgress;
window.renderProgress=function(){
  origRenderProgress();
  const hm=document.getElementById("heatmap");
  hm.innerHTML="";
  for(let i=29;i>=0;i--){
    const dt=new Date(Date.now()-i*864e5),key=dayKey(dt),v=dayObj(key);
    const n=(v.wordsNew||0)+(v.reviews||0);
    const cell=document.createElement("button");
    cell.className="num";
    cell.dataset.day=key;
    cell.title=key;
    cell.style.cssText="width:34px;height:34px;border-radius:8px;display:grid;place-items:center;font-size:10px;font-weight:600;border:none;cursor:pointer;background:"+(n===0?"var(--raise)":n<5?"rgba(255,255,255,.2)":n<15?"rgba(255,255,255,.45)":"#fff")+";color:"+(n>=15?"#000":"var(--muted)");
    cell.textContent=dt.getDate();
    hm.appendChild(cell);
  }
  let det=document.getElementById("day-detail");
  if(!det){det=document.createElement("div");det.id="day-detail";det.className="day-detail";det.hidden=true;hm.parentNode.appendChild(det);}
  hm.onclick=e=>{
    const c=e.target.closest("[data-day]");if(!c)return;
    const v=dayObj(c.dataset.day);
    const sp=v.speech&&v.speech.length?Math.round(v.speech.reduce((a,b)=>a+b,0)/v.speech.length)+"%":"—";
    det.hidden=false;
    det.innerHTML="<b>"+c.dataset.day+"</b><br>Новых слов: <b>"+(v.wordsNew||0)+"</b> · Повторений: <b>"+(v.reviews||0)+"</b> · XP: <b>"+(v.xp||0)+"</b> · Время: <b>"+Math.round(v.min||0)+" мин</b> · Точность речи: <b>"+sp+"</b>";
  };
};

/* ================= КОЛОДА: СЛОЖНОСТЬ ВМЕСТО ПРОЧНОСТИ ================= */
function difficulty(d){
  const score=(2.5-d.ease)*2+d.lapses;
  if(score>=2)return"тяжёлое";
  if(score>=0.8)return"среднее";
  return"лёгкое";
}
function myShowDeck(){
  TR=null;
  document.getElementById("words-menu").hidden=true;
  document.getElementById("words-trainer").hidden=true;
  document.getElementById("words-deck").hidden=false;
  const entries=Object.entries(S.deck).sort((a,b)=>a[1].due-b[1].due);
  document.getElementById("deck-count").textContent="· "+entries.length;
  const box=document.getElementById("deck-list");
  if(!entries.length){box.innerHTML='<div class="empty"><p>Колода пуста. Начни с «Новые слова» или добавь слово из чтения.</p></div>';return;}
  const now=Date.now(),fmt=new Intl.DateTimeFormat("ru",{day:"numeric",month:"short"});
  box.innerHTML='<table class="forms"><thead><tr><th>Слово</th><th>Перевод</th><th>Повторение</th><th>Сложность</th></tr></thead><tbody>'
   +entries.map(([w,d])=>{
      const dd=W[w];if(!dd)return"";
      const dueTxt=d.due<=now?'<b style="color:#fff">сейчас</b>':fmt.format(new Date(d.due));
      return'<tr><td translate="no" style="color:var(--ink);font-weight:600">'+w+'</td><td>'+dd[2]+'</td><td class="num">'+dueTxt+'</td><td>'+difficulty(d)+' <span class="num" style="color:var(--muted)">('+d.lapses+' сб.)</span></td></tr>';
    }).join("")+"</tbody></table>";
}
(function rebindDeck(){
  const b=document.getElementById("btn-deck");
  const c=b.cloneNode(true);b.parentNode.replaceChild(c,b);
  c.addEventListener("click",myShowDeck);
})();

/* ================= ВРЕМЕНА: ПОПУЛЯРНОСТЬ + ПОНИМАНИЕ НА СЛУХ ================= */
const POP={ps:3,pc:3,pp:3,past:3,fs:3,ppc:2,pastc:2,pastp:2,fc:2,fp:1,pastpc:1,fpc:1};
const SENT_TENSE=[
["She works in a bank.","ps"],["He never drinks coffee.","ps"],
["They are watching a film now.","pc"],["I am reading at the moment.","pc"],
["I have finished my work.","pp"],["She has never been to Paris.","pp"],
["He has been running for an hour.","ppc"],["We have been waiting since morning.","ppc"],
["We visited Rome last year.","past"],["She called me yesterday.","past"],
["I was sleeping at midnight.","pastc"],["They were playing when I came.","pastc"],
["The train had left before we arrived.","pastp"],["She had cooked dinner by six.","pastp"],
["He had been working all day before the call.","pastpc"],["They had been driving for hours when it broke.","pastpc"],
["I will help you tomorrow.","fs"],["It will rain tonight.","fs"],
["At eight I will be flying home.","fc"],["She will be working at noon.","fc"],
["By May I will have graduated.","fp"],["They will have built it by winter.","fp"],
["By June she will have been teaching for ten years.","fpc"],["I will have been living here for a year.","fpc"]
];
let LC=null;
const origTenseGrid=window.renderTenseGrid;
window.renderTenseGrid=function(){
  origTenseGrid();
  const view=document.getElementById("tense-list-view");
  document.querySelectorAll(".tense-card").forEach((card,i)=>{
    const t=TENSES[i];if(!t)return;
    const hot=POP[t.id]>=3, mid=POP[t.id]===2;
    const b=document.createElement("span");
    b.className="pop-badge "+(hot?"pop-hot":"pop-cold");
    b.textContent=hot?"топ в речи":mid?"часто":"редко";
    card.appendChild(b);
  });
  if(!document.getElementById("listen-tense-btn")){
    const wrap=document.createElement("div");
    wrap.style.marginBottom="14px";
    wrap.innerHTML='<button class="btn ghost" id="listen-tense-btn">Тренировка: понять время на слух</button><div id="listen-tense-box" hidden style="margin-top:14px"></div>';
    view.insertBefore(wrap,document.getElementById("tense-grid"));
    document.getElementById("listen-tense-btn").addEventListener("click",startListenTense);
  }
};
function startListenTense(){
  const box=document.getElementById("listen-tense-box");
  box.hidden=false;
  LC={i:0,right:0,total:6,pool:shuffle(SENT_TENSE).slice(0,6),locked:false};
  renderListenTense();
}
function renderListenTense(){
  const box=document.getElementById("listen-tense-box");
  if(LC.i>=LC.total){
    const pct=Math.round(LC.right/LC.total*100);
    addXP(LC.right*4,"понимание времён на слух");
    box.innerHTML='<div class="card" style="text-align:center"><div class="num" style="font-size:32px;font-weight:700">'+pct+'%</div><p class="sub" style="margin:8px 0 12px">'+(pct>=70?"Отличный слух на времена!":"Послушай примеры в карточках времён ещё раз.")+'</p><button class="btn ghost small" id="lt-again">Ещё раз</button></div>';
    document.getElementById("lt-again").addEventListener("click",startListenTense);
    return;
  }
  const item=LC.pool[LC.i],correct=item[1];
  const opts=shuffle([correct,...shuffle(TENSES.filter(t=>t.id!==correct)).slice(0,3).map(t=>t.id)]);
  LC.locked=false;
  box.innerHTML='<div class="card"><p class="eyebrow">Предложение '+(LC.i+1)+" из "+LC.total+'</p><div style="display:flex;gap:10px;margin-bottom:12px"><button class="btn small" id="lt-play">Прослушать</button></div><div class="opts" id="lt-opts"></div><div class="feedback" id="lt-fb" aria-live="polite"></div></div>';
  document.getElementById("lt-play").addEventListener("click",()=>say(item[0],.9));
  say(item[0],.9);
  const optsBox=document.getElementById("lt-opts");
  opts.forEach(id=>{
    const t=TENSES.find(x=>x.id===id);
    const b=document.createElement("button");
    b.className="opt";b.textContent=t.name;
    b.addEventListener("click",()=>{
      if(LC.locked)return;LC.locked=true;
      optsBox.querySelectorAll(".opt").forEach(x=>x.disabled=true);
      const fb=document.getElementById("lt-fb");
      if(id===correct){b.classList.add("right");LC.right++;fb.textContent="Верно: "+t.name;fb.className="feedback ok";}
      else{b.classList.add("wrong");fb.textContent="Это "+TENSES.find(x=>x.id===correct).name+": "+item[0];fb.className="feedback no";}
      setTimeout(()=>{LC.i++;renderListenTense();},1800);
    });
    optsBox.appendChild(b);
  });
}

/* ================= РЕЧЬ: ТЕСТ ЧТЕНИЯ ВСЛУХ ================= */
const READ_TESTS=[
"My name is Artem and I am sixteen years old. I practise boxing twice a week and I have been playing the guitar for two years. Music helps me relax after school, and English helps me talk to people from all over the world. I believe that small steps every day lead to big results.",
"Yesterday I went to a small coffee shop near my house. The weather was cold, so I ordered a hot chocolate and a piece of apple pie. While I was waiting, I read a few pages of an English book. The words were simple, and I understood almost everything.",
"By next summer I will have learned more than five hundred English words. I review them every morning before school, and it takes only ten minutes. My teacher says that regular practice is more important than talent, and I agree with her."
];
let RT={idx:0,rec:null,active:false};
(function buildSpeechTest(){
  const scr=document.getElementById("scr-speaking");
  const old=scr.querySelector(".say-card");
  if(old)old.style.display="none";
  const card=document.createElement("div");
  card.className="card";
  card.id="read-test";
  card.innerHTML='<p class="eyebrow">Тест: чтение вслух</p><div id="rt-text" class="reader-text" style="font-size:16px" translate="no"></div><div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap"><button class="btn" id="rt-start">Читать вслух</button><button class="btn ghost small" id="rt-next">Другой текст</button><button class="btn ghost small" id="rt-listen">Прослушать эталон</button></div><div class="say-result" id="rt-result" aria-live="polite"></div><div class="say-score" id="rt-score"></div><p class="say-note" id="rt-note">Нажми «Читать вслух» и прочитай весь текст ровно и ясно</p>';
  scr.insertBefore(card,scr.querySelector(".section-title"));
  renderReadTest();
  document.getElementById("rt-next").addEventListener("click",()=>{RT.idx=(RT.idx+1)%READ_TESTS.length;renderReadTest();});
  document.getElementById("rt-listen").addEventListener("click",()=>say(READ_TESTS[RT.idx],.95));
  document.getElementById("rt-start").addEventListener("click",toggleReadTest);
})();
function renderReadTest(){
  stopReadTest();
  document.getElementById("rt-text").innerHTML=READ_TESTS[RT.idx].split(" ").map(w=>'<span class="w" translate="no">'+w+"</span>").join(" ");
  document.getElementById("rt-result").textContent="";
  document.getElementById("rt-score").innerHTML="";
  document.getElementById("rt-note").textContent=SR?"Нажми «Читать вслух» и прочитай весь текст ровно и ясно":"Нужен Chrome или Edge для проверки произношения";
}
function stopReadTest(){
  if(RT.rec&&RT.active){try{RT.rec.stop();}catch(e){}}
  RT.active=false;
  const b=document.getElementById("rt-start");
  if(b)b.textContent="Читать вслух";
}
function toggleReadTest(){
  if(!SR){toast("Нужен Chrome или Edge для распознавания речи");return;}
  if(RT.active){stopReadTest();return;}
  try{RT.rec=new SR();}catch(e){toast("Микрофон недоступен");return;}
  RT.rec.lang="en-US";RT.rec.interimResults=false;RT.rec.maxAlternatives=1;
  RT.rec.onstart=()=>{RT.active=true;document.getElementById("rt-start").textContent="Стоп — я закончил";document.getElementById("rt-result").textContent="Слушаю… читай вслух";};
  RT.rec.onerror=e=>{document.getElementById("rt-result").textContent=e.error==="not-allowed"?"Разреши микрофон в настройках сайта":"Не расслышал. Говори громче и ближе к микрофону";};
  RT.rec.onend=()=>{RT.active=false;document.getElementById("rt-start").textContent="Читать вслух";};
  RT.rec.onresult=ev=>scoreReadTest(ev.results[0][0].transcript);
  RT.rec.start();
}
function scoreReadTest(heard){
  const target=norm(READ_TESTS[RT.idx]).split(" ");
  const hw=new Set(norm(heard).split(" "));
  let hit=0;
  const spans=[...document.querySelectorAll("#rt-text .w")];
  spans.forEach(sp=>{
    const ok=hw.has(norm(sp.textContent));
    sp.classList.add(ok?"hit":"miss");
    if(ok)hit++;
  });
  const pct=Math.round(hit/target.length*100);
  document.getElementById("rt-result").innerHTML='Тест прочитан на <b class="num">'+pct+'%</b> '+(pct>=80?"— отличная дикция!":pct>=60?"— хорошо, но часть слов смазалась.":"— попробуй медленнее и чётче.");
  logSpeech(pct);
  if(pct>=70){S.plan.speak=true;addXP(15,"тест чтения "+pct+"%");}else addXP(5,"попытка теста");
  save();checkBadges();
}

/* ================= АУДИРОВАНИЕ: ПЕРЕВОД НА СЛУХ + АУДИОКНИГА ================= */
(function buildListening(){
  const scr=document.getElementById("scr-listening");
  const oldCard=scr.querySelector(".card");
  const tabs=document.createElement("div");
  tabs.className="ext-tabs";
  tabs.innerHTML='<button class="ext-tab on" data-lt="build">Сборка</button><button class="ext-tab" data-lt="tr">Перевод на слух</button><button class="ext-tab" data-lt="book">Аудиокнига</button>';
  scr.insertBefore(tabs,oldCard);
  const trBox=document.createElement("div");
  trBox.id="ls-tr-box";trBox.hidden=true;
  trBox.innerHTML='<div class="card"><p class="eyebrow">Слушай по-английски — пиши по-русски</p><div style="display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap"><button class="btn" id="ltr-play">Прослушать</button><button class="btn ghost small" id="ltr-slow">Медленно</button><span class="tr-count num" id="ltr-count" style="margin-left:auto"></span></div><div class="type-row"><input id="ltr-input" placeholder="Перевод на русский…" autocomplete="off"><button class="btn small" id="ltr-check">Проверить</button></div><div class="feedback" id="ltr-fb" aria-live="polite"></div><div style="margin-top:10px"><button class="btn ghost small" id="ltr-next">Дальше</button></div></div>';
  scr.insertBefore(trBox,oldCard.nextSibling);
  const bookBox=document.createElement("div");
  bookBox.id="ls-book-box";bookBox.hidden=true;
  bookBox.innerHTML='<div class="card"><p class="eyebrow">Аудиокнига</p><div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px"><label class="btn ghost small" style="cursor:pointer">Загрузить аудио<input type="file" id="bk-file" accept="audio/*" hidden></label><button class="btn ghost small" id="bk-text-btn">Вставить текст</button></div><audio id="bk-audio" controls style="width:100%;display:none;margin-bottom:12px"></audio><div id="bk-text-wrap" hidden><textarea id="bk-text" rows="6" placeholder="Вставь текст книги на английском…" style="width:100%;padding:12px;border-radius:var(--r-md);border:1px solid var(--line2);background:var(--raise);color:var(--ink);font-size:14px"></textarea><div style="display:flex;gap:10px;margin-top:10px"><button class="btn small" id="bk-read">Читать вслух</button><button class="btn ghost small" id="bk-stop">Стоп</button></div></div><div id="bk-live" class="reader-text" style="font-size:15px;margin-top:12px" translate="no"></div></div>';
  scr.insertBefore(bookBox,trBox.nextSibling);
  tabs.addEventListener("click",e=>{
    const t=e.target.closest("[data-lt]");if(!t)return;
    tabs.querySelectorAll(".ext-tab").forEach(x=>x.classList.remove("on"));
    t.classList.add("on");
    oldCard.style.display=t.dataset.lt==="build"?"":"none";
    trBox.hidden=t.dataset.lt!=="tr";
    bookBox.hidden=t.dataset.lt!=="book";
    if(t.dataset.lt==="tr")renderListenTr();
  });
  /* перевод на слух */
  let LTR={i:0,locked:false};
  function renderListenTr(){
    LTR.locked=false;
    const p=PHRASES[LTR.i%PHRASES.length];
    document.getElementById("ltr-count").textContent=(LTR.i%PHRASES.length+1)+" / "+PHRASES.length;
    document.getElementById("ltr-input").value="";
    document.getElementById("ltr-fb").textContent="";document.getElementById("ltr-fb").className="feedback";
    say(p.en,.95);
  }
  window.renderListenTr=renderListenTr;
  document.getElementById("ltr-play").addEventListener("click",()=>say(PHRASES[LTR.i%PHRASES.length].en,.95));
  document.getElementById("ltr-slow").addEventListener("click",()=>say(PHRASES[LTR.i%PHRASES.length].en,.6));
  document.getElementById("ltr-next").addEventListener("click",()=>{LTR.i++;renderListenTr();});
  document.getElementById("ltr-check").addEventListener("click",()=>{
    if(LTR.locked)return;
    const p=PHRASES[LTR.i%PHRASES.length];
    const val=norm(document.getElementById("ltr-input").value);
    if(!val)return;
    LTR.locked=true;
    const key=norm(p.ru).split(" ").filter(w=>w.length>3);
    const vw=new Set(val.split(" "));
    const hit=key.filter(w=>vw.has(w)).length;
    const pct=key.length?Math.round(hit/key.length*100):0;
    const fb=document.getElementById("ltr-fb");
    if(pct>=60){fb.textContent="Зачёт ("+pct+"% смысла). Эталон: "+p.ru;fb.className="feedback ok";S.plan.listen=true;addXP(10,"перевод на слух");}
    else{fb.textContent="Не совсем. Эталон: "+p.ru;fb.className="feedback no";addXP(3,"попытка перевода");}
    logSpeech(pct);
  });
  /* аудиокнига */
  document.getElementById("bk-file").addEventListener("change",e=>{
    const f=e.target.files[0];if(!f)return;
    const a=document.getElementById("bk-audio");
    a.src=URL.createObjectURL(f);a.style.display="block";
    toast("Аудиокнига загружена");
  });
  document.getElementById("bk-text-btn").addEventListener("click",()=>{
    const w=document.getElementById("bk-text-wrap");w.hidden=!w.hidden;
  });
  let bkSent=[],bkIdx=0,bkPlaying=false;
  document.getElementById("bk-read").addEventListener("click",()=>{
    const text=document.getElementById("bk-text").value.trim();
    if(!text){toast("Вставь текст");return;}
    bkSent=text.match(/[^.!?]+[.!?]*/g)||[text];
    bkIdx=0;bkPlaying=true;
    drawBk();readBk();
  });
  document.getElementById("bk-stop").addEventListener("click",()=>{bkPlaying=false;speechSynthesis.cancel();document.getElementById("bk-live").innerHTML="";});
  function drawBk(){
    document.getElementById("bk-live").innerHTML=bkSent.map((s,i)=>'<span data-s="'+i+'" class="'+(i===bkIdx?"cur-sent":"")+'" style="cursor:pointer">'+s.trim()+"</span>").join(" ");
    document.querySelectorAll("#bk-live [data-s]").forEach(sp=>sp.addEventListener("click",()=>{bkIdx=+sp.dataset.s;bkPlaying=true;drawBk();readBk();}));
  }
  function readBk(){
    if(!bkPlaying||bkIdx>=bkSent.length)return;
    const u=new SpeechSynthesisUtterance(bkSent[bkIdx]);
    u.lang="en-US";u.rate=.95;
    const v=pickVoice();if(v)u.voice=v;
    u.onend=()=>{bkIdx++;drawBk();setTimeout(readBk,250);};
    speechSynthesis.speak(u);
  }
})();

/* ================= ЧТЕНИЕ: СВОИ КНИГИ ================= */
if(!S.myBooks)S.myBooks=[];
if(!S.customGloss)S.customGloss={};
let myStoryIdx=0; /* 0..STORIES.length-1 встроенные, дальше свои */
function allBooks(){return STORIES.concat(S.myBooks);}
function renderStoryTabs2(){
  const tabs=document.getElementById("story-tabs");tabs.innerHTML="";
  allBooks().forEach((s,i)=>{
    const b=document.createElement("button");
    b.className="btn small "+(i===myStoryIdx?"":"ghost");
    b.textContent=s.title+" · "+(s.lvl||"моё");
    b.addEventListener("click",()=>{myStoryIdx=i;renderStory2();});
    tabs.appendChild(b);
  });
  const add=document.createElement("button");
  add.className="btn small ghost";add.textContent="+ своя книга";
  add.addEventListener("click",showBookForm);
  tabs.appendChild(add);
}
function showBookForm(){
  let f=document.getElementById("my-book-form");
  if(f){f.hidden=!f.hidden;return;}
  f=document.createElement("div");
  f.id="my-book-form";f.className="card";f.style.marginBottom="14px";
  f.innerHTML='<p class="eyebrow">Своя книга</p><div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px"><input id="mb-title" placeholder="Название" style="flex:1;min-width:160px;padding:10px 12px;border-radius:var(--r-md);border:1px solid var(--line2);background:var(--raise)"><label class="btn ghost small" style="cursor:pointer">Файл .txt<input type="file" id="mb-file" accept=".txt,text/plain" hidden></label></div><textarea id="mb-text" rows="6" placeholder="Или вставь текст здесь…" style="width:100%;padding:12px;border-radius:var(--r-md);border:1px solid var(--line2);background:var(--raise);color:var(--ink);font-size:14px"></textarea><div style="margin-top:10px"><button class="btn small" id="mb-save">Сохранить книгу</button></div>';
  document.getElementById("scr-reading").insertBefore(f,document.getElementById("story-tabs").nextSibling);
  document.getElementById("mb-file").addEventListener("change",e=>{
    const file=e.target.files[0];if(!file)return;
    file.text().then(t=>{document.getElementById("mb-text").value=t;if(!document.getElementById("mb-title").value)document.getElementById("mb-title").value=file.name.replace(/\.txt$/,"");});
  });
  document.getElementById("mb-save").addEventListener("click",()=>{
    const title=document.getElementById("mb-title").value.trim()||"Моя книга";
    const text=document.getElementById("mb-text").value.trim();
    if(!text){toast("Нужен текст книги");return;}
    S.myBooks.push({title,text});save();
    f.hidden=true;
    myStoryIdx=allBooks().length-1;
    renderStory2();toast("Книга добавлена");
  });
}
function renderStory2(){
  renderStoryTabs2();
  const s=allBooks()[myStoryIdx];if(!s)return;
  closePop();
  document.getElementById("story-title").textContent=s.title;
  document.getElementById("story-text").innerHTML=s.text.split(/(\s+)/).map(tok=>{
    if(/^\s+$/.test(tok)||!tok)return tok;
    const clean=tok.replace(/[^a-zA-Z']/g,"").toLowerCase();
    if(!clean)return tok;
    return'<span class="w'+(S.deck[clean]?" saved":"")+'" data-w="'+clean+'" role="button" tabindex="0">'+tok+"</span>";
  }).join("");
}
window.renderStory=renderStory2;
/* попап со своим переводом для незнакомых слов */
(function patchPop(){
  const origShow=window.showWordPop;
  window.showWordPop=function(el){
    const w=el.dataset.w;
    if(GLOSSARY[w]||W[w])return origShow(el);
    closePop();
    const tr=S.customGloss[w];
    const popEl=document.createElement("div");
    popEl.className="word-pop";
    popEl.innerHTML='<b translate="no">'+w+'</b><div class="tr">'+(tr||"перевода пока нет")+'</div><input id="wp-tr" placeholder="Твой перевод" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--line2);background:var(--surface);color:var(--ink);font-size:13px" value="'+(tr||"").replace(/"/g,"&quot;")+'"><div style="display:flex;gap:8px;margin-top:8px"><button class="btn small" data-act="save">Запомнить</button><button class="btn small ghost" data-act="say">🔊</button></div>';
    document.body.appendChild(popEl);
    pop=popEl;
    const r=el.getBoundingClientRect();
    popEl.style.left=Math.min(Math.max(8,r.left),window.innerWidth-278)+"px";
    let y=r.bottom+8;if(y+150>window.innerHeight)y=r.top-150;
    popEl.style.top=y+"px";
    popEl.querySelector('[data-act="say"]').addEventListener("click",()=>say(w));
    popEl.querySelector('[data-act="save"]').addEventListener("click",()=>{
      const v=document.getElementById("wp-tr").value.trim();
      if(!v)return;
      S.customGloss[w]=v;
      S.deck[w]=S.deck[w]||{ease:2.5,interval:0,due:Date.now(),reps:0,lapses:0};
      save();addXP(4,"своё слово: "+w);
      el.classList.add("saved");closePop();renderStats();
    });
  };
})();

/* ================= СТАРТ ДОПОЛНЕНИЙ ================= */
renderGoals();
console.log("extend.js готов: 30 дней, цели, сложность, популярность времён, тест речи, перевод на слух, audiokniga, свои книги");