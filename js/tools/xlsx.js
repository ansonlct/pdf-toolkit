// xlsx tool module. Shared app state and helpers arrive via ctx.
import {esc,sanitizeHtml,baseName} from '../utils.js';

export function createXlsxTool(ctx){
const {state,els,paperControls,htmlElementToPdf,$}=ctx;

async function setupXlsx(){els.workspace.innerHTML='<div class="hint">Basic conversion：原生 chart、pivot、VBA、精確 Microsoft 分頁不保證。</div>'+paperControls()+'<div id="sheetControls" class="conversion-tabs"></div><div id="officePreview" class="office-preview">正在解析 XLSX…</div>';try{if(!window.XLSX)throw new Error('SheetJS library 未載入');state.workbook=XLSX.read(await state.files[0].arrayBuffer(),{type:'array'});$('#sheetControls').innerHTML=state.workbook.SheetNames.map((n,i)=>`<button class="smallbtn" data-sheet="${esc(n)}">${esc(n)}</button>`).join('');const show=n=>{$('#officePreview').innerHTML=sanitizeHtml(XLSX.utils.sheet_to_html(state.workbook.Sheets[n],{editable:false}))};show(state.workbook.SheetNames[0]);$('#sheetControls').querySelectorAll('[data-sheet]').forEach(b=>b.onclick=()=>show(b.dataset.sheet));els.actions.innerHTML='<button id="runXlsx" class="primary">轉換目前工作表 PDF</button>';$('#runXlsx').onclick=()=>htmlElementToPdf($('#officePreview'),`${baseName(state.files[0].name)}_from_xlsx.pdf`)}catch(e){$('#officePreview').textContent=e.message}}

return {setup: setupXlsx};
}
