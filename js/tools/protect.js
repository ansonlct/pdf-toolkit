// protect tool module. Shared app state and helpers arrive via ctx.
import {baseName} from '../utils.js';

export function createProtectTool(ctx){
const {state,els,toast,field,setProgress,clearProgress,saveResult,$}=ctx;

function setupProtect(){
  els.workspace.innerHTML=`<div class="controls protect-controls"><div class="inline">${field('開啟密碼','<input id="openPassword" type="password" autocomplete="new-password">')}${field('確認密碼','<input id="confirmPassword" type="password" autocomplete="new-password">')}</div>${field('擁有者密碼','<input id="ownerPassword" type="password" autocomplete="new-password" placeholder="留空 = 同開啟密碼">')}<label class="check-row"><input id="showPasswords" type="checkbox"> 顯示密碼</label><div class="security-badge">AES-256</div><div class="permission-grid"><label><input id="allowPrinting" type="checkbox" checked> 列印</label><label><input id="allowCopying" type="checkbox" checked> 複製</label><label><input id="allowModifying" type="checkbox" checked> 修改</label><label><input id="allowAnnotating" type="checkbox" checked> 註解</label><label><input id="allowFillingForms" type="checkbox" checked> 填寫表格</label><label><input id="allowAssembly" type="checkbox" checked> 文件組合</label></div></div>`;
  $('#showPasswords').onchange=e=>{['openPassword','confirmPassword','ownerPassword'].forEach(id=>$('#'+id).type=e.target.checked?'text':'password')};
  els.actions.innerHTML='<button id="runProtect" class="primary">加密 PDF</button>';$('#runProtect').onclick=runProtect;
}
async function runProtect(){try{if(!window.PDFEncrypt?.encryptPDF)throw new Error('PDF 加密元件未載入');if(!window.isSecureContext||!crypto?.subtle)throw new Error('AES-256 需要 HTTPS 或 localhost');const user=$('#openPassword').value,confirm=$('#confirmPassword').value,owner=$('#ownerPassword').value||user;if(!user)throw new Error('請輸入開啟密碼');if(user!==confirm)throw new Error('兩次開啟密碼不相同');setProgress(12,'AES-256 加密中…');const input=new Uint8Array(await state.files[0].arrayBuffer());const encrypted=await PDFEncrypt.encryptPDF(input,user,{ownerPassword:owner,algorithm:'AES-256',allowPrinting:$('#allowPrinting').checked,allowCopying:$('#allowCopying').checked,allowModifying:$('#allowModifying').checked,allowAnnotating:$('#allowAnnotating').checked,allowFillingForms:$('#allowFillingForms').checked,allowAssembly:$('#allowAssembly').checked,allowExtraction:true,allowHighQualityPrint:$('#allowPrinting').checked});saveResult(new Blob([encrypted],{type:'application/pdf'}),`${baseName(state.files[0].name)}_protected.pdf`)}catch(e){clearProgress();toast(e.message)}}

return {setup: setupProtect};
}
