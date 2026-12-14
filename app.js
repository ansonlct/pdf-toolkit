import {esc,sanitizeHtml,bytes,baseName,bytesContainPdfHeader,parsePages,uniquePageIndexes,pageIndexesToRangeString,splitFileSuffix} from './js/utils.js';
import {loadLibs} from './js/loader.js';
import {createPagesTool} from './js/tools/pages.js';
import {createMergeTool} from './js/tools/merge.js';
import {createSplitTool} from './js/tools/split.js';
import {createWatermarkTool} from './js/tools/watermark.js';
import {createProtectTool} from './js/tools/protect.js';
import {createUnlockTool} from './js/tools/unlock.js';
import {createImg2pdfTool} from './js/tools/img2pdf.js';
import {createPdf2imgTool} from './js/tools/pdf2img.js';
import {createDocxTool} from './js/tools/docx.js';
import {createXlsxTool} from './js/tools/xlsx.js';
import {createTextTool} from './js/tools/text.js';
import {createOfficeTool} from './js/tools/office.js';
import {createInfoTool} from './js/tools/info.js';

const VERSION='1';
const VISUAL_SPLIT_THRESHOLD=20;
const CAT_LABELS={ORGANIZE:'整理 PDF',EDIT:'編輯 PDF',SECURITY:'PDF 安全',CONVERT:'文件轉換',UTILITY:'其他工具'};
const CAT_ORDER=['ORGANIZE','EDIT','SECURITY','CONVERT','UTILITY'];
const TOOLS=[
{id:'pages',icon:'▦',name:'管理 PDF 頁面',cat:'ORGANIZE',accept:'.pdf,application/pdf',multiple:false,c:'#2563eb'},
{id:'merge',icon:'⤧',name:'合併 PDF',cat:'ORGANIZE',accept:'.pdf,application/pdf',multiple:true,c:'#0ea5e9'},
{id:'split',icon:'✂',name:'分割 PDF',cat:'ORGANIZE',accept:'.pdf,application/pdf',multiple:false,c:'#7c3aed'},
{id:'watermark',icon:'◒',name:'文字水印',cat:'EDIT',accept:'.pdf,application/pdf',multiple:false,c:'#db2777'},
{id:'protect',icon:'⌾',name:'PDF 加密',cat:'SECURITY',accept:'.pdf,application/pdf',multiple:false,c:'#b45309'},
{id:'unlock',icon:'◉',name:'移除 PDF 密碼',cat:'SECURITY',accept:'.pdf,application/pdf',multiple:false,c:'#c2410c'},
{id:'img2pdf',icon:'▧',name:'圖片 → PDF',cat:'CONVERT',accept:'image/jpeg,image/png,.jpg,.jpeg,.png',multiple:true,c:'#16a34a'},
{id:'pdf2img',icon:'▤',name:'PDF → 圖片',cat:'CONVERT',accept:'.pdf,application/pdf',multiple:false,c:'#0891b2'},
{id:'docx',icon:'W',name:'DOCX → PDF',cat:'CONVERT',accept:'.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document',multiple:false,c:'#2563eb'},
{id:'xlsx',icon:'X',name:'XLSX → PDF',cat:'CONVERT',accept:'.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',multiple:false,c:'#15803d'},
{id:'markdown',icon:'M↓',name:'Markdown → PDF',cat:'CONVERT',accept:'.md,.markdown,text/markdown,text/plain',multiple:false,c:'#475569'},
{id:'html',icon:'<>',name:'HTML → PDF',cat:'CONVERT',accept:'.html,.htm,text/html',multiple:false,c:'#ea580c'},
{id:'txt',icon:'Tt',name:'TXT → PDF',cat:'CONVERT',accept:'.txt,text/plain',multiple:false,c:'#64748b'},
{id:'info',icon:'i',name:'PDF 資料',cat:'UTILITY',accept:'.pdf,application/pdf',multiple:false,c:'#059669'}
];

// SF Symbols-style stroke glyphs drawn inline (no icon font / emoji).
const ICON_PATHS={
pages:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
merge:'<path d="M6 4v5a4 4 0 0 0 4 4h8"/><path d="m14.5 9.5 3.5 3.5-3.5 3.5"/><path d="M6 20v-3"/>',
split:'<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8.2 7.8 20 19M8.2 16.2 20 5"/>',
watermark:'<path d="M5 6V4.5h14V6M12 4.5V20M9 20h6"/>',
protect:'<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/><circle cx="12" cy="15.2" r="1.4" fill="currentColor" stroke="none"/>',
unlock:'<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 6.9-.9"/><circle cx="12" cy="15.2" r="1.4" fill="currentColor" stroke="none"/>',
img2pdf:'<rect x="3.5" y="5" width="17" height="14" rx="2.2"/><circle cx="9" cy="10" r="1.7"/><path d="m5 17.5 4.5-4 3 2.6 3-3.1 3.5 3.5"/>',
pdf2img:'<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/><circle cx="10.4" cy="12.4" r="1.4"/><path d="m8 18 2.8-2.6 2 1.7 2.2-2.3 2 2"/>',
docx:'<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/><text x="12.5" y="17.6" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor" stroke="none">W</text>',
xlsx:'<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/><text x="12.5" y="17.6" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor" stroke="none">X</text>',
markdown:'<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/><path d="M9.5 17.5v-5l2.5 2.6 2.5-2.6v5"/>',
html:'<path d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4"/>',
txt:'<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/><path d="M9.8 12h5.4M9.8 15h5.4M9.8 18h3.4"/>',
info:'<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r="1.25" fill="currentColor" stroke="none"/>'
};
function toolIcon(id){return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[id]||''}</svg>`}

const state={tool:null,files:[],pdfjs:null,pdfjsDoc:null,pageItems:[],history:[],result:null,sort:null,deferredPrompt:null,wm:{x:.5,y:.5},splitPoints:new Set(),splitMode:'range',splitPageCount:0,mergeGeneration:0,mergePreview:false,splitRangeText:'',qpdfFactory:null,sourceEl:null,infoReport:null,pdf2imgSelected:new Set(),pdf2imgPageCount:0,pdf2imgMode:'all',previewPage:1,workbook:null,dialogBusy:false};
const DONATION_LINKS={
  payme:'',
  paypal:''
};
const $=s=>document.querySelector(s);const els={
  grid:$('#toolGrid'),search:$('#searchInput'),count:$('#toolCount'),
  compactTitle:$('#compactTitle'),largeTitle:$('#largeTitle'),bottomSearch:$('#bottomSearchShell'),
  themeToggle:$('#themeToggle'),searchCancel:$('#searchCancel'),themeColor:$('#themeColor'),payme:$('#paymeRow'),paypal:$('#paypalRow'),
  dialog:$('#toolDialog'),cat:$('#dialogCat'),title:$('#dialogTitle'),close:$('#closeDialog'),
  drop:$('#dropZone'),input:$('#fileInput'),dropTitle:$('#dropTitle'),summary:$('#fileSummary'),
  workspace:$('#workspace'),progressWrap:$('#progressWrap'),progress:$('#progressBar'),
  progressText:$('#progressText'),progressPct:$('#progressPct'),result:$('#resultBox'),
  resultName:$('#resultName'),resultMeta:$('#resultMeta'),download:$('#downloadBtn'),
  share:$('#shareBtn'),actions:$('#stickyActions'),toast:$('#toast')
};
function toast(s){els.toast.textContent=s;els.toast.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>els.toast.classList.remove('show'),2300)}

function syncHomeNavigationTitle(){
  if(!els.largeTitle)return;
  const headerH=document.querySelector('.app-header')?.getBoundingClientRect().height||44;
  const r=els.largeTitle.getBoundingClientRect();
  const compact=r.bottom<=headerH+5;
  document.body.classList.toggle('compact-title-visible',compact);
  if(els.compactTitle)els.compactTitle.setAttribute('aria-hidden',compact?'false':'true')
}
let homeTitleRaf=0;
function scheduleHomeNavigationSync(){
  if(homeTitleRaf)return;
  homeTitleRaf=requestAnimationFrame(()=>{
    homeTitleRaf=0;
    syncHomeNavigationTitle()
  })
}
window.addEventListener('scroll',scheduleHomeNavigationSync,{passive:true});
window.addEventListener('resize',scheduleHomeNavigationSync,{passive:true});

function applyTheme(mode,persist=true){
  const dark=mode==='dark';
  document.documentElement.dataset.theme=dark?'dark':'light';
  if(els.themeToggle)els.themeToggle.checked=dark;
  if(els.themeColor)els.themeColor.content=dark?'#000000':'#f2f2f7';
  if(persist)localStorage.setItem('theme',dark?'dark':'light')
}
function syncDonationRows(){
  if(els.payme)els.payme.hidden=!DONATION_LINKS.payme;
  if(els.paypal)els.paypal.hidden=!DONATION_LINKS.paypal
}
function openDonation(kind){
  const url=DONATION_LINKS[kind];
  if(!url){
    toast(`${kind==='payme'?'PayMe':'PayPal'} 支持開發連結尚未設定`);
    return
  }
  window.open(url,'_blank','noopener,noreferrer')
}

function renderTools(q=''){
  q=q.trim().toLowerCase();
  const list=TOOLS.filter(t=>!q||`${t.name} ${CAT_LABELS[t.cat]||t.cat}`.toLowerCase().includes(q));
  els.count.textContent=`${list.length} 個`;
  els.grid.innerHTML=list.length?CAT_ORDER.map(cat=>{
    const items=list.filter(t=>t.cat===cat);if(!items.length)return'';
    return `<section class="settings-section">
      <div class="settings-section-title">${CAT_LABELS[cat]}</div>
      <div class="settings-list">${items.map(t=>`
        <button class="settings-row" data-id="${t.id}" style="--toolc:${t.c}" type="button">
          <span class="settings-icon" aria-hidden="true">${toolIcon(t.id)}</span>
          <span class="settings-label">${t.name}</span>
          <span class="settings-chevron" aria-hidden="true">›</span>
        </button>`).join('')}</div>
    </section>`
  }).join(''):'<div class="empty">搵唔到相關工具。</div>';
  els.grid.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>openTool(b.dataset.id,b))
}
async function getPdfjs(){if(state.pdfjs)return state.pdfjs;state.pdfjs=await import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs');state.pdfjs.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';return state.pdfjs}
function clearResult(){if(state.result?.url)URL.revokeObjectURL(state.result.url);state.result=null;els.result.hidden=true}
function clearState(){clearResult();if(state.sort){state.sort.destroy();state.sort=null}if(state.pdfjsDoc){try{state.pdfjsDoc.destroy()}catch{}state.pdfjsDoc=null}state.pageItems=[];state.history=[];state.wm={x:.5,y:.5};state.splitPoints=new Set();state.splitMode='range';state.splitPageCount=0;state.mergeGeneration++;state.mergePreview=false;state.splitRangeText='';state.infoReport=null;state.pdf2imgSelected=new Set();state.pdf2imgPageCount=0;state.pdf2imgMode='all';els.workspace.innerHTML='';els.actions.innerHTML='';els.summary.hidden=true;els.summary.textContent='';clearProgress()}
function prefersReducedMotion(){return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches}
function setRouteActive(active){
  document.body.classList.toggle('tool-route-active',!!active)
}
async function animateToolOpen(){
  setRouteActive(true);
  if(prefersReducedMotion())return;
  const sheet=els.dialog.querySelector('.sheet');
  if(!sheet)return;
  const a=sheet.animate([
    {transform:'translate3d(100%,0,0)'},
    {transform:'translate3d(0,0,0)'}
  ],{
    duration:390,
    easing:'cubic-bezier(.32,.72,0,1)',
    fill:'both'
  });
  try{await a.finished}catch{}
  a.cancel()
}
async function closeToolAnimated(fromX=0){
  if(!els.dialog.open)return;

  // Restore the home screen FIRST. The tool page then slides away on top of
  // an already-visible home screen, preventing a blank frame during pop.
  setRouteActive(false);

  if(prefersReducedMotion()){
    els.dialog.close();
    clearState();
    return
  }

  const sheet=els.dialog.querySelector('.sheet');
  if(!sheet){
    els.dialog.close();
    clearState();
    return
  }

  // Prevent accidental interaction while the pushed route is leaving.
  els.dialog.style.pointerEvents='none';

  const a=sheet.animate([
    {transform:`translate3d(${fromX}px,0,0)`},
    {transform:'translate3d(100%,0,0)'}
  ],{
    duration:Math.max(140,320*(1-fromX/Math.max(1,window.innerWidth))),
    easing:'cubic-bezier(.32,.72,0,1)',
    fill:'both'
  });

  try{await a.finished}catch{}

  els.dialog.close();
  a.cancel();
  els.dialog.style.pointerEvents='';
  clearState()
}
function openTool(id,sourceEl){
  els.dialog.style.pointerEvents='';
  clearState();
  state.sourceEl=sourceEl||null;
  state.tool=TOOLS.find(t=>t.id===id);
  if(!state.tool)return;
  state.files=[];
  els.cat.textContent=CAT_LABELS[state.tool.cat]||state.tool.cat;
  els.title.textContent=state.tool.name;
  els.input.accept=state.tool.accept;
  els.input.multiple=state.tool.multiple;
  els.dropTitle.textContent=state.tool.multiple?'選擇一個或多個檔案':'選擇一個檔案';
  els.dialog.showModal();
  renderInitial();
  requestAnimationFrame(()=>animateToolOpen())
}
function renderInitial(){if(['markdown','html','txt'].includes(state.tool.id)){els.workspace.innerHTML='<div class="hint">你可以選擇檔案，或直接在下方貼上內容。</div>'+field('內容',`<textarea id="textSource" placeholder="貼上內容…"></textarea>`)+paperControls();els.actions.innerHTML='<button class="primary" id="convertText">轉換 PDF</button>';$('#convertText').onclick=tools.text.convert;return}els.workspace.innerHTML='';els.actions.innerHTML=''}
function field(label,html,help=''){return `<label class="field"><span>${label}</span>${html}${help?`<small>${help}</small>`:''}</label>`}
function paperControls(){return `<div class="inline" style="margin-top:10px">${field('紙張','<select id="paper"><option value="a4">A4</option><option value="letter">Letter</option></select>')}${field('方向','<select id="orientation"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select>')}</div>`}
function renderFileSummary(){if(!state.files.length){els.summary.hidden=true;els.summary.textContent='';return}els.summary.hidden=false;const total=state.files.reduce((s,f)=>s+f.size,0);if(state.tool?.id==='merge'){els.summary.innerHTML=`<b>${state.files.length} 份 PDF</b> · ${bytes(total)}`;return}els.summary.innerHTML=state.files.map(f=>`<b>${esc(f.name)}</b> · ${bytes(f.size)}`).join('<br>')}

async function looksLikePdf(file){
  if(!/\.pdf$/i.test(file.name||''))return false;
  try{
    const scan=Math.min(file.size,64*1024);
    const head=new Uint8Array(await file.slice(0,scan).arrayBuffer());
    return bytesContainPdfHeader(head)
  }catch{return false}
}
async function validateSelectedFile(file,tool){
  const pdfTool=/application\/pdf|\.pdf/i.test(tool.accept||'');
  if(pdfTool){
    if(!/\.pdf$/i.test(file.name||''))return {ok:false,msg:`${file.name} 不是 .pdf 檔案`};
    // Unlock deliberately lets QPDF be the final parser. Some real-world encrypted
    // PDFs have unusual leading bytes/wrappers, so do not reject them before QPDF.
    if(tool.id==='unlock')return {ok:true};
    if(!(await looksLikePdf(file)))return {ok:false,msg:`${file.name} 不是有效 PDF`};
    return {ok:true};
  }
  const ext=(file.name.match(/(\.[^.]+)$/)||['',''])[1].toLowerCase();
  const accepted=(tool.accept||'').toLowerCase().split(',').map(x=>x.trim());
  const mime=(file.type||'').toLowerCase();
  const ok=accepted.some(a=>a===mime||a===ext||(a==='image/jpeg'&&['.jpg','.jpeg'].includes(ext))||(a==='image/png'&&ext==='.png'));
  return ok?{ok:true}:{ok:false,msg:`不支援檔案：${file.name}`};
}
async function addFiles(files){
  let arr=[...files];
  if(!state.tool.multiple&&arr.length>1)arr=arr.slice(0,1);
  const valid=[];
  for(const f of arr){
    const check=await validateSelectedFile(f,state.tool);
    if(check.ok) valid.push(f); else toast(check.msg);
  }
  if(!valid.length){renderFileSummary();return}
  const nextFiles=state.tool.multiple?[...state.files,...valid]:valid;
  const total=nextFiles.reduce((s,f)=>s+f.size,0);
  if(total>200*1024*1024){toast('檔案總大小超過 200 MB 安全上限');return}
  state.files=nextFiles;
  renderFileSummary();clearResult();await setupTool()
}
// Tool modules receive shared state/helpers through ctx; each tool's
// implementation lives in its own file under js/tools/.
const toolCtx={state,els,$,toast,field,paperControls,setProgress,clearProgress,saveResult,loadPdfPreview,getPdfjs,renderFileSummary,VISUAL_SPLIT_THRESHOLD,loadLibs};
toolCtx.htmlElementToPdf=createOfficeTool(toolCtx).htmlElementToPdf;
const tools={
  pages:createPagesTool(toolCtx),merge:createMergeTool(toolCtx),split:createSplitTool(toolCtx),
  watermark:createWatermarkTool(toolCtx),protect:createProtectTool(toolCtx),unlock:createUnlockTool(toolCtx),
  img2pdf:createImg2pdfTool(toolCtx),pdf2img:createPdf2imgTool(toolCtx),docx:createDocxTool(toolCtx),
  xlsx:createXlsxTool(toolCtx),text:createTextTool(toolCtx),info:createInfoTool(toolCtx)
};
const TOOL_LIBS={
  pages:['pdfLib','sortable'],merge:['pdfLib','sortable'],split:['pdfLib','jszip'],
  watermark:['pdfLib'],protect:['pdfEncrypt'],unlock:[],img2pdf:['pdfLib'],
  pdf2img:['jszip'],docx:['mammoth','html2pdf'],xlsx:['xlsx','html2pdf'],
  markdown:[],html:[],txt:[],info:['pdfLib']
};
async function setupTool(){await loadLibs(TOOL_LIBS[state.tool.id]||[]);const id=state.tool.id;if(id==='pages')return tools.pages.setup();if(id==='watermark')return tools.watermark.setup();if(id==='protect')return tools.protect.setup();if(id==='unlock')return tools.unlock.setup();if(id==='docx')return tools.docx.setup();if(id==='xlsx')return tools.xlsx.setup();if(id==='markdown'||id==='html'||id==='txt'){const text=await state.files[0].text();$('#textSource').value=text;return}if(id==='merge')return tools.merge.setup();if(id==='split')return tools.split.setup();if(id==='img2pdf')return tools.img2pdf.setup();if(id==='pdf2img')return tools.pdf2img.setup();if(id==='info')return tools.info.setup()}
async function loadPdfPreview(file){const pdfjs=await getPdfjs();const data=new Uint8Array(await file.arrayBuffer());return pdfjs.getDocument({data}).promise}
function setProgress(p,t='處理中…'){els.progressWrap.hidden=false;els.progress.value=p;els.progressText.textContent=t;els.progressPct.textContent=`${Math.round(p)}%`}
function clearProgress(){els.progressWrap.hidden=true;els.progress.value=0}
function saveResult(blob,name){
  clearProgress();clearResult();
  const url=URL.createObjectURL(blob);
  state.result={blob,name,url};
  els.resultName.textContent=name;
  els.resultMeta.textContent=`${bytes(blob.size)} · 本機完成`;
  els.result.hidden=false;
  const f=new File([blob],name,{type:blob.type||'application/octet-stream'});
  els.share.hidden=!(navigator.canShare&&navigator.canShare({files:[f]}));
  setProgress(100,'完成');
  setTimeout(clearProgress,650);
  requestAnimationFrame(()=>els.result.scrollIntoView({behavior:prefersReducedMotion()?'auto':'smooth',block:'nearest'}))
}
function downloadResult(){if(!state.result)return;const a=document.createElement('a');a.href=state.result.url;a.download=state.result.name;document.body.appendChild(a);a.click();a.remove()}
async function shareResult(){if(!state.result)return;try{const f=new File([state.result.blob],state.result.name,{type:state.result.blob.type});await navigator.share({files:[f],title:state.result.name})}catch(e){if(e.name!=='AbortError')toast('此 browser 未能分享文件')}}
els.search.oninput=e=>renderTools(e.target.value);
els.close.onclick=()=>{if(state.dialogBusy)return;closeToolAnimated()};

// Important: <input type="file"> also fires a bubbling "cancel" event when the
// native file picker is dismissed without choosing a file. Only treat a
// cancel whose target is the dialog itself as an Escape/dialog dismissal.
els.dialog.addEventListener('cancel',e=>{
  if(e.target!==els.dialog)return;
  e.preventDefault();
  closeToolAnimated()
});
els.input.addEventListener('cancel',e=>{
  e.stopPropagation();
  // Stay inside the current tool and preserve all current tool state.
});

els.drop.onclick=()=>els.input.click();
els.drop.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();els.input.click()}};
els.input.onchange=e=>{
  if(e.target.files?.length)addFiles(e.target.files);
  e.target.value=''
};
['dragenter','dragover'].forEach(ev=>els.drop.addEventListener(ev,e=>{e.preventDefault();els.drop.classList.add('dragging')}));
['dragleave','drop'].forEach(ev=>els.drop.addEventListener(ev,e=>{e.preventDefault();els.drop.classList.remove('dragging')}));
els.drop.addEventListener('drop',e=>addFiles(e.dataTransfer.files));
els.download.onclick=downloadResult;
els.share.onclick=shareResult;

// Remove Safari/iPhone persistent focus rectangle from the back control after touch.
els.close.addEventListener('pointerup',()=>requestAnimationFrame(()=>els.close.blur()));

const pref=localStorage.getItem('theme')||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');
applyTheme(pref,false);
els.themeToggle?.addEventListener('change',e=>applyTheme(e.target.checked?'dark':'light',true));
els.payme?.addEventListener('click',()=>openDonation('payme'));
els.paypal?.addEventListener('click',()=>openDonation('paypal'));
syncDonationRows();

// Browser zoom is intentionally left enabled for accessibility.

if('serviceWorker' in navigator){
  window.addEventListener('load',async()=>{
    try{
      const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
      await reg.update();
    }catch{}
  });
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(sessionStorage.getItem('pdfToolkitSwReloaded')==='1')return;
    sessionStorage.setItem('pdfToolkitSwReloaded','1');
    location.reload();
  });
}

// iOS search: 取消 button slides in while searching.
function syncSearchCancel(){
  document.body.classList.toggle('searching',document.activeElement===els.search||!!els.search.value)
}
els.search.addEventListener('focus',syncSearchCancel);
els.search.addEventListener('blur',()=>setTimeout(syncSearchCancel,120));
els.searchCancel?.addEventListener('click',()=>{
  els.search.value='';renderTools('');els.search.blur();syncSearchCancel()
});

// iOS interactive pop: drag from the left edge to go back, with the
// home screen parallaxing underneath exactly like UINavigationController.
(function installEdgeSwipeBack(){
  let drag=null;
  const sheet=()=>els.dialog.querySelector('.sheet');
  els.dialog.addEventListener('pointerdown',e=>{
    if(!els.dialog.open||state.dialogBusy||e.clientX>28||e.pointerType==='mouse'&&e.buttons!==1)return;
    drag={id:e.pointerId,x0:e.clientX,y0:e.clientY,x:e.clientX,t:performance.now(),vx:0,active:false};
  });
  els.dialog.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x0,dy=e.clientY-drag.y0;
    if(!drag.active){
      if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>10){drag=null;return}
      if(dx<8)return;
      drag.active=true;
      setRouteActive(false);
      els.dialog.setPointerCapture?.(e.pointerId);
    }
    const now=performance.now();
    if(now>drag.t)drag.vx=(e.clientX-drag.x)/(now-drag.t);
    drag.x=e.clientX;drag.t=now;
    const w=window.innerWidth,p=Math.min(1,Math.max(0,dx/w));
    const s=sheet();if(s)s.style.transform=`translate3d(${Math.max(0,dx)}px,0,0)`;
    document.querySelectorAll('.app-header,.app-main,.app-footer').forEach(el=>{
      el.style.transition='none';
      el.style.transform=`translate3d(${-10*(1-p)}%,0,0)`;
      el.style.opacity=String(.88+.12*p);
    });
  });
  const finish=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const wasActive=drag.active,dx=Math.max(0,e.clientX-drag.x0),vx=drag.vx;
    drag=null;
    if(!wasActive)return;
    const s=sheet();
    document.querySelectorAll('.app-header,.app-main,.app-footer').forEach(el=>{
      el.style.transition='';el.style.transform='';el.style.opacity='';
    });
    if(dx>window.innerWidth*.35||vx>.55){
      if(s)s.style.transform='';
      closeToolAnimated(dx);
    }else{
      setRouteActive(true);
      if(s&&!prefersReducedMotion()){
        const a=s.animate([{transform:`translate3d(${dx}px,0,0)`},{transform:'translate3d(0,0,0)'}],
          {duration:300,easing:'cubic-bezier(.32,.72,0,1)',fill:'both'});
        a.finished.catch(()=>{}).finally(()=>{s.style.transform='';a.cancel()});
      }else if(s)s.style.transform='';
    }
  };
  els.dialog.addEventListener('pointerup',finish);
  els.dialog.addEventListener('pointercancel',finish);
})();

renderTools();
requestAnimationFrame(syncHomeNavigationTitle);
