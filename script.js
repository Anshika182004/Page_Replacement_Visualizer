// Page Replacement Visualizer — boxes input version (updated Start behavior)
const refBoxesContainer = document.getElementById('refBoxesContainer');
const addBoxBtn = document.getElementById('addBoxBtn');
const removeBoxBtn = document.getElementById('removeBoxBtn');
const fillExampleBtn = document.getElementById('fillExampleBtn');
const clearBoxesBtn = document.getElementById('clearBoxesBtn');

const framesInput = document.getElementById('framesInput');
const algoSelect = document.getElementById('algoSelect');
const speedInput = document.getElementById('speedInput');
const framesArea = document.getElementById('framesArea');
const refStrip = document.getElementById('refStrip');
const timeline = document.getElementById('timeline');
const statusText = document.getElementById('statusText');
const processedEl = document.getElementById('processed');
const faultsEl = document.getElementById('faults');
const hitsEl = document.getElementById('hits');
const frateEl = document.getElementById('frate');

const startBtn = document.getElementById('startBtn');
const stepBtn = document.getElementById('stepBtn');
const playBtn = document.getElementById('playBtn');
const resetBtn = document.getElementById('resetBtn');
const clearBtn = document.getElementById('clearBtn');

let refs = [];
let frames = [];
let frameCount = 3;
let idx = 0;
let faults = 0, hits = 0;
let running = false, intervalId = null;

// create initial set of boxes (8 empty by default)
function createBox(value='') {
  const wrap = document.createElement('div');
  wrap.className = 'refbox';
  const inp = document.createElement('input');
  inp.type = 'text';
  inp.maxLength = 3; // allow up to 3 chars per box (e.g., 12)
  inp.value = value;
  inp.placeholder = '';
  // accept only digits
  inp.addEventListener('input', (e) => {
    const cleaned = e.target.value.replace(/[^0-9]/g, '');
    if (cleaned !== e.target.value) e.target.value = cleaned;
  });
  wrap.appendChild(inp);
  refBoxesContainer.appendChild(wrap);
  return inp;
}

function addBox(value='') {
  createBox(value).focus();
}

function removeBox() {
  const last = refBoxesContainer.lastElementChild;
  if (last) refBoxesContainer.removeChild(last);
}

function clearBoxes(){
  const boxes = Array.from(refBoxesContainer.querySelectorAll('input'));
  boxes.forEach(b => b.value = '');
}

function fillExample(){
  // example 7 0 1 2 0 3 0 4
  refBoxesContainer.innerHTML = '';
  ['7','0','1','2','0','3','0','4'].forEach(v => createBox(v));
}

function readBoxes(){
  const boxes = Array.from(refBoxesContainer.querySelectorAll('input'));
  // return array of non-empty trimmed values
  return boxes.map(b => b.value.trim()).filter(x => x !== '');
}

// initialize empty boxes (8)
(function initBoxes(){
  refBoxesContainer.innerHTML = '';
  for(let i=0;i<8;i++) createBox('');
})();

/* --- core page replacement logic below --- */

function prepareRun(){
  // Prepare simulation state but do NOT process any reference.
  stopAuto();
  refs = readBoxes();
  if(refs.length === 0){
    // nothing to prepare
    statusText.textContent = 'No references — fill boxes or press Fill Example';
    renderRefStrip(); // clear
    return false;
  }
  frameCount = Math.max(1, parseInt(framesInput.value) || 3);
  frames = Array(frameCount).fill(null);
  idx = 0; faults=0; hits=0;
  processedEl.textContent = '0'; faultsEl.textContent='0'; hitsEl.textContent='0'; frateEl.textContent='0%';
  timeline.innerHTML='';
  renderFrames(); renderRefStrip();
  statusText.textContent = 'Prepared — press Step or Play to start';
  return true;
}

function resetAll(){
  stopAuto();
  // Note: do NOT auto-read boxes here for the visible refStrip until user presses Start.
  refs = []; // clear prepared refs
  frameCount = Math.max(1, parseInt(framesInput.value) || 3);
  frames = Array(frameCount).fill(null);
  idx = 0; faults=0; hits=0;
  processedEl.textContent = '0'; faultsEl.textContent='0'; hitsEl.textContent='0'; frateEl.textContent='0%';
  timeline.innerHTML='';
  renderFrames(); renderRefStrip(); // refStrip will show nothing
  statusText.textContent='Idle — enter inputs and click Start';
}

function renderFrames(highlight=-1){
  framesArea.innerHTML='';
  for(let i=0;i<frameCount;i++){
    const d=document.createElement('div'); d.className='frame';
    d.textContent = frames[i]===null? '—' : frames[i];
    if(i===highlight) d.style.boxShadow='inset 0 0 0 3px rgba(255,138,0,0.12)';
    framesArea.appendChild(d);
  }
}

function renderRefStrip(){
  refStrip.innerHTML='';
  // if refs is empty, nothing shows
  refs.forEach((r,i)=>{
    const el = document.createElement('div'); el.className='ref'; el.textContent=r;
    if(i===idx) el.classList.add('current');
    refStrip.appendChild(el);
  });
}

function appendTimeline(text){
  const it=document.createElement('div'); it.className='tlitem'; it.textContent=text; timeline.prepend(it);
}

function stopAuto(){
  running=false; playBtn.textContent='Play';
  if(intervalId) {clearInterval(intervalId); intervalId=null}
}

function autoStep(){
  const speed = Math.max(50, parseInt(speedInput.value)||700);
  if(running){ stopAuto(); return }
  // if not prepared, prepare now (so Play works even if user didn't press Start)
  if(refs.length === 0){
    const ok = prepareRun();
    if(!ok) return;
  }
  running=true; playBtn.textContent='Pause';
  intervalId = setInterval(()=>{
    if(idx>=refs.length){ stopAuto(); return }
    step();
  }, speed);
}

function start(){
  // Prepare run but don't process any reference.
  const ok = prepareRun();
  if(!ok) return;
  // do not call step() here — user must press Step or Play
}

function step(){
  // If not prepared, prepare automatically (for safety), then process first step
  if(refs.length === 0){
    const ok = prepareRun();
    if(!ok) return;
  }
  if(idx>=refs.length) { statusText.textContent='Finished'; return }
  const page = refs[idx];
  renderRefHighlight(idx);
  const algo = algoSelect.value;
  let isHit = frames.includes(page);
  processedEl.textContent = idx+1;
  if(isHit){ hits++; hitsEl.textContent=hits; appendTimeline(`Ref ${idx}: ${page} — HIT`); markRef(idx,'hit') }
  else{
    faults++; faultsEl.textContent=faults; markRef(idx,'fault');
    if(frames.includes(null)){
      const free = frames.indexOf(null); frames[free]=page; appendTimeline(`Ref ${idx}: ${page} — FAULT assigned to empty frame ${free}`);
    } else {
      let victim = 0;
      if(algo==='FIFO'){
        frames.__fifoPtr = (frames.__fifoPtr===undefined)?0:frames.__fifoPtr;
        victim = frames.__fifoPtr;
        frames.__fifoPtr = (frames.__fifoPtr+1)%frames.length;
      } else if(algo==='LRU'){
        frames.__lastAccess = frames.__lastAccess || Array(frames.length).fill(-1);
        let minIdx = 0; let minVal = frames.__lastAccess[0];
        for(let i=1;i<frames.length;i++){ if(frames.__lastAccess[i] < minVal){ minVal = frames.__lastAccess[i]; minIdx = i }}
        victim = minIdx;
      } else { // Optimal
        let farthest = -1; let farIdx = 0;
        for(let i=0;i<frames.length;i++){
          const f = frames[i];
          let next = -1;
          for(let j=idx+1;j<refs.length;j++){ if(refs[j]===f){ next=j; break }}
          if(next===-1){ farIdx=i; farthest = Infinity; break }
          if(next>farthest){ farthest = next; farIdx=i }
        }
        victim = farIdx;
      }
      appendTimeline(`Ref ${idx}: ${page} — FAULT replacing frame ${victim} (was ${frames[victim]})`);
      frames[victim]=page;
    }
    faultsEl.textContent=faults;
  }

  // update last access timestamps for LRU
  frames.__lastAccess = frames.__lastAccess || Array(frames.length).fill(-1);
  for(let i=0;i<frames.length;i++){
    if(frames[i]!==null && frames[i]===page){ frames.__lastAccess[i]=idx }
  }

  renderFrames();
  updateFaultRate();
  idx++;
  if(idx>=refs.length) statusText.textContent='Finished';
}

function markRef(i,type){
  const nodes = refStrip.children; if(nodes[i]){ nodes[i].classList.remove('hit','fault'); nodes[i].classList.add(type) }
}

function renderRefHighlight(i){
  const nodes = refStrip.children; for(let k=0;k<nodes.length;k++){ nodes[k].classList.toggle('current', k===i) }
}

function updateFaultRate(){
  const processed = Number(processedEl.textContent) || Math.max(1, idx);
  const rate = (faults / processed) * 100;
  frateEl.textContent = (isFinite(rate) ? rate.toFixed(1) : 0) + '%';
}

// Buttons wiring
addBoxBtn.addEventListener('click', ()=> addBox(''));
removeBoxBtn.addEventListener('click', ()=> removeBox());
fillExampleBtn.addEventListener('click', ()=> fillExample());
clearBoxesBtn.addEventListener('click', ()=> clearBoxes());

startBtn.addEventListener('click', ()=>{ start(); });
stepBtn.addEventListener('click', ()=>{ step(); });
playBtn.addEventListener('click', ()=>{ autoStep(); });
resetBtn.addEventListener('click', ()=>{ resetAll(); });
clearBtn.addEventListener('click', ()=>{ // clear both boxes and simulation
  clearBoxes();
  framesInput.value = 3;
  resetAll();
});

// on load: do not auto-fill or auto-start; just show empty boxes and idle UI
resetAll();
