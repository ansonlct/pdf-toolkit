// split tool module. Shared app state and helpers arrive via ctx.
import {esc,baseName,parsePages,splitFileSuffix} from '../utils.js';

export function createSplitTool(ctx){
const {state,els,toast,field,setProgress,clearProgress,saveResult,loadPdfPreview,VISUAL_SPLIT_THRESHOLD,$}=ctx;

async function setupSplit(){
  setProgress(3,'讀取 PDF…');
  try{
    if(state.pdfjsDoc){try{await state.pdfjsDoc.destroy()}catch{}}
    state.pdfjsDoc=await loadPdfPreview(state.files[0]);state.splitPageCount=state.pdfjsDoc.numPages;state.splitPoints=new Set();state.splitMode=state.splitPageCount<=VISUAL_SPLIT_THRESHOLD?'visual':'range';
    renderSplitShell();clearProgress();
  }catch(e){clearProgress();toast(`PDF 讀取失敗：${e.message}`)}
}
function renderSplitShell(){const n=state.splitPageCount;els.workspace.innerHTML=`<div class="split-top"><div class="split-tabs"><button id="splitVisualTab" class="smallbtn ${state.splitMode==='visual'?'active-tab':''}">縮圖</button><button id="splitRangeTab" class="smallbtn ${state.splitMode==='range'?'active-tab':''}">輸入範圍</button></div><span class="history-note">${n} 頁</span></div><div id="splitModeHost"></div>`;$('#splitVisualTab').onclick=()=>{state.splitMode='visual';renderSplitShell()};$('#splitRangeTab').onclick=()=>{state.splitMode='range';renderSplitShell()};if(state.splitMode==='visual')renderVisualSplit();else renderRangeSplit();els.actions.innerHTML='<button id="runSplit" class="primary">分割 PDF</button>';$('#runSplit').onclick=runSplit}
function renderVisualSplit(){
  const n=state.splitPageCount,host=$('#splitModeHost');
  host.innerHTML=`<div id="splitSummary" class="split-summary"></div><div class="split-viewport"><div id="splitVisualList" class="split-filmstrip">${Array.from({length:n},(_,i)=>`<div class="split-page" data-page="${i+1}"><div class="split-page-head"><b>Page ${i+1}</b></div><div class="split-thumb"><span>Page ${i+1}</span></div></div>${i<n-1?`<button class="split-divider ${state.splitPoints.has(i+1)?'is-cut':''}" data-cut="${i+1}" type="button" aria-label="在第 ${i+1} 與 ${i+2} 頁之間${state.splitPoints.has(i+1)?'取消':'加入'}分割線"><span>${state.splitPoints.has(i+1)?'✂':'＋'}</span></button>`:''}`).join('')}</div><div class="split-scroll-hint"><span>← 左右滑動查看頁面 →</span><span>按 ＋ 加入分割線</span></div></div>`;
  host.querySelectorAll('[data-cut]').forEach(b=>b.onclick=()=>{
    const p=Number(b.dataset.cut);
    const active=state.splitPoints.has(p);
    active?state.splitPoints.delete(p):state.splitPoints.add(p);
    const isCut=!active;
    b.classList.toggle('is-cut',isCut);
    b.querySelector('span').textContent=isCut?'✂':'＋';
    b.setAttribute('aria-label',`在第 ${p} 與 ${p+1} 頁之間${isCut?'取消':'加入'}分割線`);
    updateSplitSummary();
  });
  updateSplitSummary();lazyRenderSplitThumbs()
}
async function lazyRenderSplitThumbs(){const cards=[...document.querySelectorAll('.split-page')],viewport=document.querySelector('.split-viewport');const obs=new IntersectionObserver(entries=>entries.forEach(async en=>{if(!en.isIntersecting)return;obs.unobserve(en.target);const n=Number(en.target.dataset.page),wrap=en.target.querySelector('.split-thumb');try{const page=await state.pdfjsDoc.getPage(n),vp0=page.getViewport({scale:1}),scale=Math.min(210/vp0.width,260/vp0.height),vp=page.getViewport({scale}),c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(vp.width));c.height=Math.max(1,Math.ceil(vp.height));await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;wrap.innerHTML='';wrap.appendChild(c);page.cleanup()}catch{wrap.innerHTML='<span>預覽失敗</span>'}}),{root:viewport,rootMargin:'0px 500px'});cards.forEach(c=>obs.observe(c))}
function splitRangesFromPoints(){const n=state.splitPageCount,cuts=[...state.splitPoints].sort((a,b)=>a-b),parts=[];let start=1;for(const c of cuts){parts.push(`${start}-${c}`);start=c+1}parts.push(`${start}-${n}`);return parts}
function updateSplitSummary(){const el=$('#splitSummary');if(!el)return;const parts=splitRangesFromPoints();el.innerHTML=`<b>${parts.length} 份</b><span>${parts.map((r,i)=>`Part ${i+1}: ${r}`).join(' · ')}</span>`}
function renderRangeSplit(){const n=state.splitPageCount,host=$('#splitModeHost');host.innerHTML=`<div class="inline">${field('每 N 頁','<select id="splitEvery"><option value="">自訂</option><option value="1">1</option><option value="2">2</option><option value="5">5</option><option value="10">10</option><option value="20">20</option></select>')}${field('','<button id="applyEvery" class="secondary field-button" type="button">套用</button>')}</div>${field('分割範圍',`<textarea id="splitRanges" placeholder="例如：1-10, 11-25, 26-${n}">${esc(state.splitRangeText||'')}</textarea>`)}`;$('#splitRanges').oninput=e=>state.splitRangeText=e.target.value;$('#applyEvery').onclick=()=>{const every=Number($('#splitEvery').value);if(!every)return toast('請選擇每 N 頁');const parts=[];for(let start=1;start<=n;start+=every)parts.push(`${start}-${Math.min(n,start+every-1)}`);$('#splitRanges').value=parts.join(', ');state.splitRangeText=$('#splitRanges').value}}

async function runSplit(){try{
  const {PDFDocument}=PDFLib,src=await PDFDocument.load(await state.files[0].arrayBuffer());
  let parts;
  if(state.splitMode==='visual'){
    if(!state.splitPoints.size)throw new Error('請至少加入 1 條分割線');
    parts=splitRangesFromPoints()
  }else{
    parts=$('#splitRanges').value.split(',').map(x=>x.trim()).filter(Boolean);
    if(parts.length<2)throw new Error('請輸入至少 2 個分割範圍')
  }
  const zip=new JSZip(),base=baseName(state.files[0].name);
  for(let i=0;i<parts.length;i++){
    const idx=parsePages(parts[i],src.getPageCount());
    if(!idx.length)throw new Error(`無效範圍：${parts[i]}`);
    const out=await PDFDocument.create(),pages=await out.copyPages(src,idx);
    pages.forEach(p=>out.addPage(p));
    zip.file(`${base}_${splitFileSuffix(parts[i],idx)}.pdf`,await out.save());
    setProgress(8+60*(i+1)/parts.length,`建立 ${i+1}/${parts.length}`)
  }
  const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE'},m=>setProgress(70+m.percent*.25,'建立 ZIP…'));
  saveResult(blob,`${base}_split.zip`)
}catch(e){clearProgress();toast(e.message)}}

return {setup: setupSplit};
}
