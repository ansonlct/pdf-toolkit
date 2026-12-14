// merge tool module. Shared app state and helpers arrive via ctx.
import {esc,bytes,baseName} from '../utils.js';

export function createMergeTool(ctx){
const {state,els,toast,setProgress,clearProgress,saveResult,loadPdfPreview,renderFileSummary,$}=ctx;

async function setupMerge(){
  if(state.sort){state.sort.destroy();state.sort=null}
  const snapshot=[...state.files],generation=++state.mergeGeneration,show=state.mergePreview;
  els.workspace.innerHTML=`<div class="merge-toolbar"><label class="toggle-row"><input id="mergePreviewToggle" type="checkbox" ${show?'checked':''}><span>顯示首頁預覽</span></label><span class="history-note">拖拉 ≡ 改變合併次序</span></div><div id="mergeList" class="merge-list">${snapshot.map((f,i)=>`<div class="merge-card ${show?'has-preview':''}" data-i="${i}">${show?'<div class="merge-thumb"><span>載入…</span></div>':''}<div class="merge-info"><b>${esc(f.name)}</b><small class="merge-meta">${bytes(f.size)}</small></div><div class="merge-actions"><button class="remove-merge" data-remove="${i}" type="button" aria-label="移除">×</button><span class="merge-handle" aria-label="拖拉排序">≡</span></div></div>`).join('')}</div><button id="addMoreMerge" class="secondary wide-btn" type="button">＋ 加入 PDF</button>`;
  els.actions.innerHTML='<button id="runMerge" class="primary">合併 PDF</button>';
  $('#mergePreviewToggle').onchange=e=>{state.mergePreview=e.target.checked;setupMerge()};
  $('#addMoreMerge').onclick=()=>els.input.click();
  $('#mergeList').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{const idx=Number(b.dataset.remove);state.files.splice(idx,1);renderFileSummary();if(!state.files.length){els.workspace.innerHTML='';els.actions.innerHTML='';return}setupMerge()});
  if(window.Sortable){state.sort=new Sortable($('#mergeList'),{animation:180,handle:'.merge-handle',delay:140,delayOnTouchOnly:true,touchStartThreshold:4,onEnd:()=>{const order=[...$('#mergeList').children].map(el=>Number(el.dataset.i));state.files=order.map(i=>snapshot[i]);renderFileSummary();setupMerge()}})}
  if(show)renderMergePreviews(snapshot,generation);
  $('#runMerge').onclick=runMerge;
}
async function renderMergePreviews(files,generation){for(let i=0;i<files.length;i++){if(generation!==state.mergeGeneration)return;const host=document.querySelector(`.merge-card[data-i="${i}"] .merge-thumb`);const meta=document.querySelector(`.merge-card[data-i="${i}"] .merge-meta`);if(!host)continue;try{const pdf=await loadPdfPreview(files[i]);const page=await pdf.getPage(1),vp0=page.getViewport({scale:1}),scale=Math.min(150/vp0.width,180/vp0.height),vp=page.getViewport({scale}),c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(vp.width));c.height=Math.max(1,Math.ceil(vp.height));await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;if(generation!==state.mergeGeneration){c.width=1;c.height=1;page.cleanup();await pdf.destroy();return}host.innerHTML='';host.appendChild(c);meta.textContent=`${pdf.numPages} 頁 · ${bytes(files[i].size)}`;page.cleanup();await pdf.destroy()}catch(e){host.innerHTML='<span>預覽失敗</span>';meta.textContent=bytes(files[i].size)}}}
async function runMerge(){try{if(state.files.length<2)throw new Error('請至少加入 2 份 PDF');const {PDFDocument}=PDFLib,out=await PDFDocument.create();for(let i=0;i<state.files.length;i++){setProgress(5+80*(i+1)/state.files.length,`合併 ${i+1}/${state.files.length}`);const src=await PDFDocument.load(await state.files[i].arrayBuffer()),pages=await out.copyPages(src,src.getPageIndices());pages.forEach(p=>out.addPage(p))}saveResult(new Blob([await out.save()],{type:'application/pdf'}),`${baseName(state.files[0].name)}_merged.pdf`)}catch(e){clearProgress();toast(e.message)}}

return {setup: setupMerge};
}
