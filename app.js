/* ============================================================
   app.js — "mesin" render generik untuk semua Test Mode (TOEFL iBT).
   Semua soal datang dari window.TEST_BANK.<modeKey>, di data/*.js
   ============================================================ */

let currentMode = null;
let modeData = null;
let mcqRegistry = [];

/* ================= MODE SELECT ================= */
(function initModeSelect(){
  const list = document.getElementById('modePickList');
  const emptyNote = document.getElementById('modeEmptyNote');
  const keys = Object.keys(window.TEST_BANK || {});
  if(keys.length === 0){ emptyNote.style.display = 'block'; return; }
  keys.forEach(key=>{
    const mode = window.TEST_BANK[key];
    const btn = document.createElement('button');
    btn.className = 'modebtn';
    btn.innerHTML = `${mode.label || key}<span class="sub">Reading · Listening · Speaking · Writing</span>`;
    btn.onclick = ()=>startMode(key);
    list.appendChild(btn);
  });
})();

function startMode(key){
  currentMode = key;
  modeData = window.TEST_BANK[key];
  document.getElementById('startScreen').style.display = 'none';
  document.getElementById('appRoot').style.display = 'block';
  document.getElementById('examModeTitle').textContent = 'TOEFL iBT Practice — ' + (modeData.label || key);

  renderReading(modeData.reading);
  renderListening(modeData.listening);
  renderSpeaking(modeData.speaking);
  renderWriting(modeData.writing);
  setupTabs();
  initTimers();
  startTimers();
}

/* ================= TABS ================= */
function setupTabs(){
  document.querySelectorAll('.tab').forEach(tab=>{
    tab.addEventListener('click', ()=>{
      document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
      document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('panel-'+tab.dataset.tab).classList.add('active');
      if(sectionRemaining.hasOwnProperty(tab.dataset.tab)){
        currentSection = tab.dataset.tab;
        renderTimers();
      }
    });
  });
}

/* ================= DUAL TIMER (Global + Section) ================= */
const sectionDurations = { reading: 35*60, listening: 36*60, speaking: 16*60, writing: 30*60 };
let sectionRemaining = {};
let globalRemaining = 0;
let currentSection = 'reading';
let timerHandle = null;

function initTimers(){
  sectionRemaining = { ...sectionDurations };
  globalRemaining = Object.values(sectionDurations).reduce((a,b)=>a+b, 0);
  currentSection = 'reading';
  renderTimers();
}
function fmtTime(s){
  if(s < 0) s = 0;
  const m = Math.floor(s/60), r = s%60;
  return String(m).padStart(2,'0')+':'+String(r).padStart(2,'0');
}
function renderTimers(){
  document.getElementById('timerGlobalVal').textContent = fmtTime(globalRemaining);
  document.getElementById('timerVal').textContent = fmtTime(sectionRemaining[currentSection]);
}
function tickTimer(){
  if(globalRemaining > 0) globalRemaining--;
  if(sectionRemaining[currentSection] > 0) sectionRemaining[currentSection]--;
  renderTimers();
}
function startTimers(){
  clearInterval(timerHandle);
  timerHandle = setInterval(tickTimer, 1000);
}

/* ================= GENERIC MCQ MAKER ================= */
function makeMCQ(containerId, questions, prefix){
  const container = document.getElementById(containerId);
  questions.forEach((item, i)=>{
    const card = document.createElement('div');
    card.className = 'qcard';
    card.innerHTML = `<p class="qtext"><span class="qnum">${i+1}</span>${item.q}</p>`;
    item.opts.forEach((opt, oi)=>{
      const label = document.createElement('label');
      label.className = 'opt';
      label.innerHTML = `<input type="radio" name="${prefix}${i}" value="${oi}"><span>${String.fromCharCode(65+oi)}. ${opt}</span>`;
      label.querySelector('input').onchange = ()=>{
        card.querySelectorAll('.opt').forEach(o=>o.classList.remove('selected'));
        label.classList.add('selected');
      };
      card.appendChild(label);
    });
    container.appendChild(card);
  });
  mcqRegistry.push({containerId, questions, prefix});
}

/* ================= READING ================= */
function renderReading(reading){
  const wrap = document.getElementById('readingWrap');
  wrap.innerHTML = '';

  const ptabs = document.createElement('div');
  ptabs.className = 'ptabs';
  wrap.appendChild(ptabs);

  reading.passages.forEach((item, idx)=>{
    const tabBtn = document.createElement('div');
    tabBtn.className = 'ptab' + (idx===0 ? ' active' : '');
    tabBtn.textContent = `Passage ${idx+1} — ${item.title}`;
    tabBtn.onclick = ()=>showPassage(idx);
    ptabs.appendChild(tabBtn);

    const split = document.createElement('div');
    split.className = 'split';
    split.id = 'readingSplit'+idx;
    split.style.display = idx===0 ? 'grid' : 'none';
    split.style.marginBottom = '18px';
    split.innerHTML = `
      <div class="pane passage"><h2>${item.title}</h2>${item.paragraphs.map(p=>`<p>${p}</p>`).join('')}</div>
      <div class="pane" id="readingQs${idx}"></div>`;
    wrap.appendChild(split);
    makeMCQ('readingQs'+idx, item.questions, 'r'+idx+'q');
  });

  window.showPassage = function(n){
    reading.passages.forEach((it, idx)=>{
      document.getElementById('readingSplit'+idx).style.display = idx===n ? 'grid' : 'none';
    });
    ptabs.querySelectorAll('.ptab').forEach((t,idx)=>t.classList.toggle('active', idx===n));
  };
}

/* ================= LISTENING ================= */
function renderListening(listening){
  const wrap = document.getElementById('dialoguesWrap');
  wrap.innerHTML = '';
  listening.dialogues.forEach((item, idx)=>{
    const id = 'dlg'+idx;
    const roles = [...new Set(item.turns.map(t=>t.role))];
    const block = document.createElement('div');
    block.className = 'taskblock';
    block.innerHTML = `
      <div class="taskkicker">${item.kind || ('Listening Item '+(idx+1))}</div>
      <div class="row">
        <button class="playbtn" id="play-${id}">▶ Play audio</button>
        <span class="speakerlbl" id="status-${id}">Not played yet</span>
        <button class="revealbtn" id="reveal-${id}">Show transcript</button>
      </div>
      ${roles.length>1 ? `<div class="speakerstage" id="stage-${id}">${roles.map(r=>`<div class="avatar ${r}" id="avatar-${id}-${r}">${r}</div>`).join('')}<div class="stagelabel" id="stagelabel-${id}">Press play to begin.</div></div>` : ''}
      <div class="transcript" id="t-${id}"></div>
      <div id="${id}Qs" style="margin-top:20px;"></div>`;
    wrap.appendChild(block);

    document.getElementById('t-'+id).innerHTML = item.turns.map(t=>`<p><span class="sp ${t.role}">${t.speaker}:</span> ${t.text}</p>`).join('');
    document.getElementById('reveal-'+id).onclick = ()=>{
      document.getElementById('t-'+id).classList.toggle('show');
    };
    document.getElementById('play-'+id).addEventListener('click', ()=>playDialogue(id, item.turns));
    makeMCQ(id+'Qs', item.questions, id+'_');
  });
}

/* ================= SPEAKING ================= */
const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
let micPermissionGranted = false;
let sharedRecog = null;
let activeWidgetHandlers = null;
let currentRunningStop = null;

function getSharedRecog(){
  if(!sharedRecog){
    sharedRecog = new SpeechRecognitionCtor();
    sharedRecog.interimResults = true;
    sharedRecog.onresult = (e)=>{ if(activeWidgetHandlers && activeWidgetHandlers.onresult) activeWidgetHandlers.onresult(e); };
    sharedRecog.onerror = (e)=>{ if(activeWidgetHandlers && activeWidgetHandlers.onerror) activeWidgetHandlers.onerror(e); };
    sharedRecog.onend = ()=>{ if(activeWidgetHandlers && activeWidgetHandlers.onend) activeWidgetHandlers.onend(); };
  }
  return sharedRecog;
}

async function requestMicPrimer(){
  const btn = document.getElementById('mic-primer-btn');
  const lbl = document.getElementById('mic-primer-lbl');
  const status = document.getElementById('mic-primer-status');
  if(!SpeechRecognitionCtor){
    status.innerHTML = "<span style='color:var(--incorrect)'>Browser ini tidak mendukung speech-to-text. Gunakan Desktop Google Chrome atau Edge.</span>";
    return;
  }
  btn.disabled = true;
  lbl.textContent = 'Requesting...';
  try{
    const recog = getSharedRecog();
    await new Promise((resolve, reject)=>{
      let settled = false;
      activeWidgetHandlers = {
        onresult: ()=>{},
        onerror: (err)=>{
          if(!settled && (err.error === 'not-allowed' || err.error === 'service-not-allowed')){
            settled = true; reject(err);
          }
        },
        onend: ()=>{ if(!settled){ settled = true; resolve(); } }
      };
      recog.onstart = ()=>{ if(!settled){ settled = true; resolve(); } recog.stop(); };
      try{ recog.start(); }catch(e){ reject(e); }
    });
    recog.onstart = null;
    activeWidgetHandlers = null;
    micPermissionGranted = true;
    btn.classList.add('idle');
    lbl.textContent = '✓ Microphone Enabled';
    status.innerHTML = "Izin mikrofon aktif. Kalau nanti pop-up browser sempat muncul lagi sekali di soal berikutnya, pilih <b>\"Allow while visiting the site\"</b> — setelah itu dijamin nggak nanya lagi sampai selesai.";
  }catch(err){
    btn.disabled = false;
    lbl.textContent = 'Enable Microphone Access';
    const reason = err && err.error ? ` (${err.error})` : '';
    status.innerHTML = "<span style='color:var(--incorrect)'>Akses ditolak"+reason+". Cek pengaturan mikrofon di browser kamu (klik ikon 🔒/ⓘ di address bar), lalu klik tombol ini lagi. Ingat: mic hanya bisa diakses lewat HTTPS atau localhost.</span>";
  }
}

function buildMicWidget(container, {onFinalText, continuous, maxSeconds} = {}){
  container.innerHTML = `<div class="micbar">
      <button type="button" class="micbtn idle" id="${container.id}-btn"><span class="micdot"></span><span id="${container.id}-btnlbl">Start recording</span></button>
      <span class="livecaption" id="${container.id}-live"></span>
    </div>
    <div class="transcriptbox" id="${container.id}-final" style="display:none;"></div>`;
  const btn = container.querySelector('#'+container.id+'-btn');
  const btnlbl = container.querySelector('#'+container.id+'-btnlbl');
  const live = container.querySelector('#'+container.id+'-live');
  const finalBox = container.querySelector('#'+container.id+'-final');
  if(!SpeechRecognitionCtor){
    container.innerHTML = `<div class="nosupport">Browser ini tidak mendukung speech-to-text. Gunakan Desktop Google Chrome atau Edge.</div>`;
    return null;
  }
  let running = false, finalText = '', autoStopHandle = null;
  function start(){
    if(running || btn.disabled) return;
    if(!micPermissionGranted){
      live.innerHTML = "<span style='color:var(--incorrect)'>Klik dulu tombol \"Enable Microphone Access\" di bagian atas Speaking Section.</span>";
      return;
    }
    if(currentRunningStop){ currentRunningStop(); }
    const recog = getSharedRecog();
    recog.lang = 'en-US'; recog.continuous = !!continuous;
    finalText = ''; live.textContent = ''; finalBox.style.display = 'none';
    activeWidgetHandlers = {
      onresult: (e)=>{
        let interim = '';
        for(let i=e.resultIndex;i<e.results.length;i++){
          const t = e.results[i][0].transcript;
          if(e.results[i].isFinal) finalText += t+' '; else interim += t;
        }
        live.textContent = interim;
      },
      onerror: (err)=>{
        if(err.error === 'not-allowed') live.innerHTML = "<span style='color:var(--incorrect)'>Access denied. Check microphone permissions.</span>";
      },
      onend: ()=>{
        running = false; btn.classList.add('idle'); btnlbl.textContent = 'Start recording';
        live.textContent = '';
        finalBox.style.display = finalText.trim() ? 'block' : 'none';
        if(finalText.trim()) finalBox.innerHTML = `<b>Transcript:</b> ${finalText.trim()}`;
        if(onFinalText) onFinalText(finalText.trim());
        if(autoStopHandle){ clearTimeout(autoStopHandle); autoStopHandle = null; }
        if(currentRunningStop === stop) currentRunningStop = null;
      }
    };
    try{ recog.start(); }catch(e){ /* already started elsewhere; ignored */ }
    running = true;
    currentRunningStop = stop;
    btn.classList.remove('idle'); btnlbl.textContent = 'Stop recording';
    if(maxSeconds){ autoStopHandle = setTimeout(()=>{ if(running) stop(); }, maxSeconds*1000); }
  }
  function stop(){ if(running) getSharedRecog().stop(); }
  btn.onclick = ()=>{ if(!btn.disabled) running ? stop() : start(); };
  return { start, stop };
}

function startPrepResponse(id, prepSeconds, responseSeconds, onResponseStart){
  const phase = document.getElementById(id+'-phase');
  const time = document.getElementById(id+'-time');
  let t = prepSeconds;
  phase.textContent = 'Preparation';
  time.textContent = t+'s';
  const iv = setInterval(()=>{
    t--;
    if(t <= 0){
      if(phase.textContent === 'Preparation'){
        t = responseSeconds;
        phase.textContent = 'Response — speak now';
        time.textContent = t+'s';
        if(onResponseStart) onResponseStart();
      } else {
        clearInterval(iv);
        phase.textContent = 'Done';
        time.textContent = '--';
      }
    } else {
      time.textContent = t+'s';
    }
  }, 1000);
}

function renderSpeaking(speaking){
  const wrap = document.getElementById('speakingTasksWrap');
  wrap.innerHTML = '';
  speaking.tasks.forEach((task, idx)=>{
    const id = 'sp'+idx;
    const block = document.createElement('div');
    block.className = 'taskblock';

    let html = `<div class="taskkicker">${task.kind}</div>`;
    if(task.readingPassage){
      html += `<div class="prompt"><strong>${task.readingPassage.title}:</strong><br>${task.readingPassage.body}</div>`;
    }
    if(task.audioTurns){
      html += `<div class="row" style="margin-bottom:10px;">
        <button class="playbtn" id="play-${id}">▶ Play audio</button>
        <span class="speakerlbl" id="status-${id}">Not played yet</span>
        <button class="revealbtn" id="reveal-${id}">Show transcript</button>
      </div>
      <div class="transcript" id="t-${id}"></div>`;
    }
    html += `<div class="prompt" style="margin-top:14px;">${task.prompt}</div>
      <div class="row" style="margin-bottom:4px;">
        <button class="playbtn" id="prepbtn-${id}">Start Prep (${task.prepSeconds}s)</button>
        <span class="speakerlbl" id="${id}-phase">Ready</span>
        <span class="speakerlbl" id="${id}-time">--</span>
      </div>
      <div id="mic-${id}" style="margin-top:10px;"></div>
      <textarea id="ans-${id}" placeholder="Your transcribed answer will appear here as you speak, or type manually..." style="margin-top:10px;min-height:140px;"></textarea>`;

    block.innerHTML = html;
    wrap.appendChild(block);

    if(task.audioTurns){
      document.getElementById('t-'+id).innerHTML = task.audioTurns.map(t=>`<p><span class="sp ${t.role}">${t.speaker}:</span> ${t.text}</p>`).join('');
      document.getElementById('reveal-'+id).onclick = ()=>{ document.getElementById('t-'+id).classList.toggle('show'); };
      document.getElementById('play-'+id).addEventListener('click', ()=>playDialogue(id, task.audioTurns));
    }

    const micContainer = block.querySelector('#mic-'+id);
    micContainer.id = 'mic-'+id;
    const widget = buildMicWidget(micContainer, {continuous:true, maxSeconds: task.responseSeconds, onFinalText:(text)=>{
      if(text){
        const ta = document.getElementById('ans-'+id);
        ta.value = ta.value ? ta.value.trim()+' '+text : text;
      }
    }});

    document.getElementById('prepbtn-'+id).addEventListener('click', (e)=>{
      e.target.disabled = true;
      startPrepResponse(id, task.prepSeconds, task.responseSeconds, ()=>{
        if(widget) widget.start();
      });
    });
  });
}

/* ================= WRITING ================= */
function renderWriting(writing){
  const intg = writing.integrated;
  const wrapI = document.getElementById('integratedWrap');
  wrapI.innerHTML = `
    <p class="tsub">${intg.instructions} Suggested time: ${intg.durationMinutes} minutes.</p>
    <div class="pane passage" style="max-height:260px;border:1px solid var(--line);border-radius:8px;margin-bottom:16px;">
      <h2 style="font-size:17px;">${intg.readingPassage.title}</h2>
      ${intg.readingPassage.body.split('\n\n').map(p=>`<p>${p}</p>`).join('')}
    </div>
    <div class="row" style="margin-bottom:16px;">
      <button class="playbtn" id="play-wlec">▶ Play Lecture</button>
      <span class="speakerlbl" id="status-wlec">Not played yet</span>
      <button class="revealbtn" id="reveal-wlec">Show transcript</button>
    </div>
    <div class="transcript" id="t-wlec"></div>
    <textarea id="ans-w1" placeholder="Write your integrated essay here..." style="margin-top:16px;"></textarea>
    <div class="wordcount" id="wc-w1">0 words</div>`;
  document.getElementById('t-wlec').innerHTML = intg.audioTurns.map(t=>`<p><span class="sp ${t.role}">${t.speaker}:</span> ${t.text}</p>`).join('');
  document.getElementById('reveal-wlec').onclick = ()=>{ document.getElementById('t-wlec').classList.toggle('show'); };
  document.getElementById('play-wlec').addEventListener('click', ()=>playDialogue('wlec', intg.audioTurns));
  wc('ans-w1','wc-w1');

  const disc = writing.academicDiscussion;
  const wrapD = document.getElementById('discussionWrap');
  wrapD.innerHTML = `
    <p class="tsub">${disc.instructions} Suggested time: ${disc.durationMinutes} minutes.</p>
    <div class="prompt">${disc.prompt}</div>
    ${disc.posts.map(p=>`<div class="discpost"><div class="who">${p.who}</div>${p.text}</div>`).join('')}
    <textarea id="ans-w2" placeholder="Write your discussion response here..." style="min-height:160px;margin-top:10px;"></textarea>
    <div class="wordcount" id="wc-w2">0 words</div>`;
  wc('ans-w2','wc-w2');
}
function wc(id, outId){
  const el = document.getElementById(id), out = document.getElementById(outId);
  el.addEventListener('input', ()=>{
    const words = el.value.trim().split(/\s+/).filter(Boolean).length;
    out.textContent = words+' words';
  });
}

/* ================= TEXT-TO-SPEECH ================= */
let ttsVoices = {A:null, B:null, ready:false};
function setupVoices(){
  const voices = window.speechSynthesis.getVoices();
  if(!voices.length) return;
  const en = voices.filter(v=>v.lang.startsWith('en'));
  const google = en.filter(v=>/google/i.test(v.name));
  ttsVoices.A = google.find(v=>/us english/i.test(v.name))
             || google[0]
             || en.find(v=>/male|david|mark|guy/i.test(v.name))
             || en[0] || voices[0];
  ttsVoices.B = google.find(v=>v.name !== ttsVoices.A?.name && /uk|female/i.test(v.name))
             || google.find(v=>v.name !== ttsVoices.A?.name)
             || en.find(v=>/female|zira|susan|samantha/i.test(v.name) && v.name !== ttsVoices.A?.name)
             || en[1] || en[0] || voices[0];
  ttsVoices.ready = true;
}
window.speechSynthesis.onvoiceschanged = setupVoices;
setupVoices();

/* Speak text sentence-by-sentence with a small natural pause between
   sentences, instead of one long rushed utterance. */
function speakSentences(text, voice, rate, pitch, onEnd){
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
  let i = 0;
  function next(){
    if(i >= sentences.length){ onEnd(); return; }
    const chunk = sentences[i].trim();
    i++;
    if(!chunk){ next(); return; }
    const u = new SpeechSynthesisUtterance(chunk);
    if(voice) u.voice = voice;
    u.rate = rate;
    u.pitch = pitch;
    u.onend = ()=>{ setTimeout(next, 140); };
    window.speechSynthesis.speak(u);
  }
  next();
}

function playDialogue(id, turns){
  window.speechSynthesis.cancel();
  const status = document.getElementById('status-'+id);
  if(status) status.textContent = 'Playing...';
  let i = 0;
  function speakNext(){
    if(i >= turns.length){ if(status) status.textContent = 'Played'; return; }
    const turn = turns[i];
    document.querySelectorAll(`[id^="avatar-${id}-"]`).forEach(a=>a.classList.remove('active'));
    const avatar = document.getElementById(`avatar-${id}-${turn.role}`);
    if(avatar) avatar.classList.add('active');
    const label = document.getElementById('stagelabel-'+id);
    if(label) label.innerHTML = `<b>${turn.speaker}</b> is speaking...`;
    const voice = turn.role === 'A' ? ttsVoices.A : ttsVoices.B;
    const pitch = turn.role === 'A' ? 1.0 : 1.06;
    speakSentences(turn.text, voice, 0.96, pitch, ()=>{ i++; speakNext(); });
  }
  speakNext();
}

/* ================= SUBMIT / SCORING ================= */
function submitTest(){
  clearInterval(timerHandle);
  let correct = 0, total = 0;
  mcqRegistry.forEach(group=>{
    group.questions.forEach((item, i)=>{
      total++;
      const name = group.isRadioList ? item.radioName : group.prefix+i;
      const selected = document.querySelector(`input[name="${name}"]:checked`);
      if(selected && Number(selected.value) === item.a) correct++;
    });
  });
  document.querySelectorAll('input, textarea, button.chip, button.micbtn').forEach(el=>el.disabled = true);
  document.getElementById('tab-results').style.display = 'block';
  document.getElementById('tab-results').click();
  document.getElementById('scoreSummary').innerHTML = `
    <div class="score-card"><h4>Reading + Listening (MCQ)</h4><div class="score-val">${correct}/${total}</div></div>
    <div class="score-card"><h4>Writing</h4><div class="score-val">Perlu dinilai manual</div></div>
    <div class="score-card"><h4>Speaking</h4><div class="score-val">Perlu dinilai manual</div></div>`;

  // --- KODE TAMBAHAN UNTUK MENGUBAH TOMBOL ---
  const submitBtn = document.getElementById('submitBtn');
  if (submitBtn) {
    submitBtn.textContent = 'Kembali ke Halaman Awal';
    submitBtn.onclick = function() {
      // Reload halaman untuk mereset seluruh state dan kembali ke layar pemilihan menu
      location.reload();
    };
  }
}

function copyAllAnswers(){
  let out = `--- ${modeData.label || currentMode} ---\n\n`;
  modeData.speaking.tasks.forEach((task, idx)=>{
    out += `--- SPEAKING: ${task.kind} ---\n` + (document.getElementById('ans-sp'+idx)?.value || '(none)') + '\n\n';
  });
  out += '--- WRITING: Integrated ---\n' + (document.getElementById('ans-w1').value || '(none)') + '\n\n';
  out += '--- WRITING: Academic Discussion ---\n' + (document.getElementById('ans-w2').value || '(none)') + '\n\n';
  navigator.clipboard.writeText(out).then(()=>{
    alert('Jawaban writing & speaking sudah dicopy ke clipboard. Paste ke chat untuk dinilai.');
  }).catch(()=>{
    alert('Gagal copy otomatis. Ini isinya:\n\n'+out);
  });
}