// pdf2img tool module. Shared app state and helpers arrive via ctx.
import {baseName,parsePages,uniquePageIndexes,pageIndexesToRangeString} from '../utils.js';

export function createPdf2imgTool(ctx){
const {state,els,toast,field,setProgress,clearProgress,saveResult,loadPdfPreview,$}=ctx;

function getPdf2imgSelectedIndexes(){
  if(state.pdf2imgMode==='all')return Array.from({length:state.pdf2imgPageCount},(_,i)=>i);
  const input=$('#pdf2imgPages');
  if(input && input.value.trim()){
    return uniquePageIndexes(parsePages(input.value.trim(),state.pdf2imgPageCount))
  }
  return uniquePageIndexes([...state.pdf2imgSelected]).sort((a,b)=>a-b)
}
function syncPdf2imgInput(){
  const input=$('#pdf2imgPages');
  if(input && state.pdf2imgMode==='custom'){
    input.value=pageIndexesToRangeString([...state.pdf2imgSelected].sort((a,b)=>a-b))
  }
}
function renderPdf2imgSelectionSummary(){
  const badge=$('#pdf2imgSelectionBadge');
  if(!badge)return;
  const count=state.pdf2imgMode==='all'?state.pdf2imgPageCount:state.pdf2imgSelected.size;
  badge.textContent=state.pdf2imgMode==='all'
    ? `已選全部 ${state.pdf2imgPageCount} 頁`
    : (count?`已選 ${count} 頁`:'尚未選擇頁面');
}
function renderPdf2imgChips(){
  const host=$('#pdf2imgChipGrid');
  if(!host)return;
  const custom=state.pdf2imgMode==='custom';
  host.innerHTML=Array.from({length:state.pdf2imgPageCount},(_,i)=>{
    const selected=custom && state.pdf2imgSelected.has(i);
    return `<button type="button" class="page-chip ${selected?'active':''}" data-page="${i+1}" ${custom?'':'disabled'}>${i+1}</button>`
  }).join('');
  host.querySelectorAll('[data-page]').forEach(btn=>btn.onclick=()=>{
    if(state.pdf2imgMode!=='custom')return;
    const idx=Number(btn.dataset.page)-1;
    if(state.pdf2imgSelected.has(idx))state.pdf2imgSelected.delete(idx);
    else state.pdf2imgSelected.add(idx);
    btn.classList.toggle('active',state.pdf2imgSelected.has(idx));
    syncPdf2imgInput();
    renderPdf2imgSelectionSummary();
  })
}
function updatePdf2imgModeUI(){
  const custom=state.pdf2imgMode==='custom';
  $('#pdf2imgCustomWrap')?.toggleAttribute('hidden',!custom);
  $('#pdf2imgChipTools')?.toggleAttribute('hidden',!custom || state.pdf2imgPageCount>20);
  $('#pdf2imgChipGrid')?.toggleAttribute('hidden',!custom || state.pdf2imgPageCount>20);
  renderPdf2imgSelectionSummary();
  renderPdf2imgChips();
}

async function setupPdf2img(){
  try{
    setProgress(3,'讀取 PDF…');
    state.pdfjsDoc=await loadPdfPreview(state.files[0]);
    state.pdf2imgPageCount=state.pdfjsDoc.numPages;
    state.pdf2imgMode='all';
    state.pdf2imgSelected=new Set(Array.from({length:Math.min(state.pdf2imgPageCount,20)},(_,i)=>i));
    els.workspace.innerHTML=`
      <div class="controls">
        <div class="inline">
          ${field('格式','<select id="imgFmt"><option value="png">PNG</option><option value="jpeg">JPEG</option></select>')}
          ${field('清晰度','<select id="imgScale"><option value="1">1×</option><option value="1.5" selected>1.5×</option><option value="2">2×</option><option value="3">3×</option></select>')}
        </div>
        <div class="inline" style="margin-top:10px">
          ${field('頁面選擇','<select id="pdf2imgMode"><option value="all">全部頁面</option><option value="custom">自訂頁面</option></select>')}
          ${field('輸出方式','<select id="pdf2imgOutput"><option value="auto">自動（1頁=單張；多頁=ZIP）</option><option value="zip">永遠輸出 ZIP</option></select>')}
        </div>
        <div class="hint" style="margin-top:10px">PDF 共 <b>${state.pdf2imgPageCount}</b> 頁。可輸出全部頁面，或自訂頁碼如 <b>1,3,5-7</b>。</div>
        <div class="pdf2img-selection-badge" id="pdf2imgSelectionBadge"></div>
        <div id="pdf2imgCustomWrap" hidden>
          ${field('頁碼範圍','<input id="pdf2imgPages" type="text" placeholder="例如 1,3,5-7">','支援以逗號分隔頁碼及範圍。')}
        </div>
        <div id="pdf2imgChipTools" class="merge-toolbar" hidden>
          <button id="pdf2imgSelectAll" type="button" class="smallbtn">全選</button>
          <button id="pdf2imgClearAll" type="button" class="smallbtn">清除</button>
          <span class="history-note">點按頁碼選取</span>
        </div>
        <div id="pdf2imgChipGrid" class="page-chip-grid" hidden></div>
      </div>`;
    els.actions.innerHTML='<button id="runPdfImg" class="primary">轉換圖片</button>';

    $('#pdf2imgMode').onchange=e=>{
      state.pdf2imgMode=e.target.value;
      if(state.pdf2imgMode==='custom' && !state.pdf2imgSelected.size){
        state.pdf2imgSelected=new Set(Array.from({length:Math.min(state.pdf2imgPageCount,Math.min(5,state.pdf2imgPageCount))},(_,i)=>i));
      }
      updatePdf2imgModeUI();
      syncPdf2imgInput();
    };
    $('#pdf2imgPages').addEventListener('input',e=>{
      const val=e.target.value.trim();
      if(!val){state.pdf2imgSelected.clear();renderPdf2imgChips();renderPdf2imgSelectionSummary();return}
      try{
        state.pdf2imgSelected=new Set(uniquePageIndexes(parsePages(val,state.pdf2imgPageCount)));
        e.target.setCustomValidity('');
      }catch(err){
        e.target.setCustomValidity(err.message||'範圍格式錯誤');
      }
      renderPdf2imgChips();
      renderPdf2imgSelectionSummary();
    });
    $('#pdf2imgSelectAll').onclick=()=>{
      state.pdf2imgSelected=new Set(Array.from({length:state.pdf2imgPageCount},(_,i)=>i));
      syncPdf2imgInput();renderPdf2imgChips();renderPdf2imgSelectionSummary();
    };
    $('#pdf2imgClearAll').onclick=()=>{
      state.pdf2imgSelected.clear();
      syncPdf2imgInput();renderPdf2imgChips();renderPdf2imgSelectionSummary();
    };
    updatePdf2imgModeUI();
    clearProgress();
    $('#runPdfImg').onclick=runPdf2img
  }catch(e){
    clearProgress();
    toast(e.message)
  }
}
async function runPdf2img(){
  try{
    const pdf=state.pdfjsDoc||await loadPdfPreview(state.files[0]);
    const fmt=$('#imgFmt').value,mime=fmt==='png'?'image/png':'image/jpeg',ext=fmt==='png'?'png':'jpg';
    const scale=Number($('#imgScale').value),outputMode=$('#pdf2imgOutput').value;
    const pageIndexes=getPdf2imgSelectedIndexes();
    if(!pageIndexes.length)throw new Error('請選擇至少 1 頁');
    const pageSuffix=pageIndexesToRangeString(pageIndexes).replace(/,/g,'_');
    const makeBlob=canvas=>new Promise(r=>canvas.toBlob(r,mime,fmt==='png'?undefined:.9));
    if(outputMode==='auto' && pageIndexes.length===1){
      const n=pageIndexes[0]+1,p=await pdf.getPage(n),vp=p.getViewport({scale}),c=document.createElement('canvas');
      c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);
      const ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
      await p.render({canvasContext:ctx,viewport:vp}).promise;
      const blob=await makeBlob(c);
      c.width=1;c.height=1;p.cleanup();
      saveResult(blob,`${baseName(state.files[0].name)}_page${n}.${ext}`);
      return
    }
    const zip=new JSZip();
    for(let i=0;i<pageIndexes.length;i++){
      const n=pageIndexes[i]+1,p=await pdf.getPage(n),vp=p.getViewport({scale}),c=document.createElement('canvas');
      c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);
      const ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
      await p.render({canvasContext:ctx,viewport:vp}).promise;
      const blob=await makeBlob(c);
      zip.file(`page_${String(n).padStart(3,'0')}.${ext}`,blob);
      c.width=1;c.height=1;p.cleanup();
      setProgress(5+70*(i+1)/pageIndexes.length,`轉換 ${i+1}/${pageIndexes.length}`)
    }
    const blob=await zip.generateAsync({type:'blob'},m=>setProgress(78+m.percent*.19,'建立 ZIP…'));
    saveResult(blob,`${baseName(state.files[0].name)}_pages_${pageSuffix||'all'}_images.zip`)
  }catch(e){
    clearProgress();
    toast(e.message)
  }
}

return {setup: setupPdf2img};
}
