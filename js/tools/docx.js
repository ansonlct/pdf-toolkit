// docx tool module. Shared app state and helpers arrive via ctx.
import {sanitizeHtml,baseName} from '../utils.js';

export function createDocxTool(ctx){
const {state,els,paperControls,htmlElementToPdf,$}=ctx;

async function setupDocx(){els.workspace.innerHTML='<div class="hint">Basic conversion：複雜 Word 排版、浮動物件、SmartArt、Track Changes 等可能與 Microsoft Word 不一致。</div>'+paperControls()+'<div id="officePreview" class="office-preview">正在解析 DOCX…</div>';try{if(!window.mammoth)throw new Error('Mammoth library 未載入');const res=await mammoth.convertToHtml({arrayBuffer:await state.files[0].arrayBuffer()});$('#officePreview').innerHTML=sanitizeHtml(res.value)||'<p>沒有可顯示內容</p>';els.actions.innerHTML='<button id="runDocx" class="primary">轉換 PDF</button>';$('#runDocx').onclick=()=>htmlElementToPdf($('#officePreview'),`${baseName(state.files[0].name)}_from_docx.pdf`)}catch(e){$('#officePreview').textContent=e.message}}

return {setup: setupDocx};
}
