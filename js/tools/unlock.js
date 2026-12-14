// unlock tool module. Shared app state and helpers arrive via ctx.
import {baseName,bytesContainPdfHeader} from '../utils.js';

export function createUnlockTool(ctx){
const {state,els,toast,field,setProgress,clearProgress,saveResult,$}=ctx;

async function getQpdfFactory(){
  if(state.qpdfFactory)return state.qpdfFactory;
  const mod=await import('https://cdn.jsdelivr.net/npm/qpdf-wasm-esm-embedded@1.1.1/qpdf.mjs');
  state.qpdfFactory=mod.default||mod;
  return state.qpdfFactory
}
function setupUnlock(){els.workspace.innerHTML=`<div class="controls unlock-controls">${field('PDF 開啟密碼','<input id="unlockPassword" type="password" autocomplete="current-password" placeholder="如 PDF 要求密碼才輸入">')}<label class="check-row"><input id="showUnlockPassword" type="checkbox"> 顯示密碼</label><div class="unlock-status"><i></i><span>輸入正確開啟密碼後，會建立一份不再要求密碼的新 PDF；原始檔案不會被修改。</span></div></div>`;$('#showUnlockPassword').onchange=e=>$('#unlockPassword').type=e.target.checked?'text':'password';els.actions.innerHTML='<button id="runUnlock" class="primary">移除 PDF 密碼</button>';$('#runUnlock').onclick=runUnlock}
function explainQpdfUnlockFailure(logs,exitCode){
  const detail=logs.join('\n').trim();
  if(/invalid password|incorrect password|password.*incorrect|supplied password is incorrect|requires a password/i.test(detail))
    return '密碼不正確';
  if(/not a pdf|can't find pdf header|unable to find trailer|xref.*not found/i.test(detail))
    return 'QPDF 無法解析此檔案為 PDF；檔案可能使用非標準封裝或結構';
  if(/unsupported.*encryption|unsupported encryption|unknown encryption|encryption.*not supported/i.test(detail))
    return '此 PDF 的加密方式目前不受 browser 解密引擎支援';
  if(/operation not permitted|permission denied/i.test(detail))
    return '解密引擎無法建立輸出檔案';
  if(detail)return `QPDF 解密失敗（code ${exitCode}）：${detail.slice(0,240)}`;
  return `QPDF 解密失敗（code ${exitCode}）。請確認密碼正確，再用其他 PDF 測試以判斷是否屬特定加密相容性問題`
}
async function runUnlock(){try{
  if(!state.files[0])throw new Error('請先選擇 PDF');
  setProgress(5,'載入 PDF 解密引擎…');
  const createModule=await getQpdfFactory(),logs=[];
  let qpdf;
  try{
    qpdf=await createModule({
      noInitialRun:true,
      print:t=>logs.push(String(t)),
      printErr:t=>logs.push(String(t))
    })
  }catch(e){
    throw new Error(`QPDF 解密引擎載入失敗：${e?.message||e}`)
  }
  setProgress(22,'準備 PDF…');
  const input=new Uint8Array(await state.files[0].arrayBuffer());
  const FS=qpdf.FS,work='work';
  try{FS.mkdir(work)}catch{}
  for(const p of [`${work}/input.pdf`,`${work}/output.pdf`]){
    try{FS.unlink(p)}catch{}
  }
  FS.writeFile(`${work}/input.pdf`,input);

  const password=$('#unlockPassword').value||'';
  // Match qpdf-wasm's browser example: infile first, then options, then outfile.
  const args=[`${work}/input.pdf`];
  if(password)args.push(`--password=${password}`);
  args.push('--decrypt',`${work}/output.pdf`);

  setProgress(45,'驗證密碼及移除加密…');
  let exitCode=0;
  try{
    const rc=qpdf.callMain(args);
    exitCode=Number.isFinite(rc)?rc:0
  }catch(e){
    exitCode=Number.isFinite(e?.status)?e.status:-1;
    if(e?.message)logs.push(String(e.message))
  }

  let output=null;
  try{output=FS.readFile(`${work}/output.pdf`)}catch{}
  if(!output||!output.length||(exitCode!==0&&exitCode!==3)){
    throw new Error(explainQpdfUnlockFailure(logs,exitCode))
  }

  // Final output sanity check. Do not use pdf-lib here: pdf-lib does not decrypt PDFs.
  const copy=new Uint8Array(output.length);copy.set(output);
  if(!bytesContainPdfHeader(copy.subarray(0,Math.min(copy.length,64*1024))))
    throw new Error('QPDF 已執行，但輸出沒有有效 PDF header；已停止下載以避免產生錯誤檔案');

  setProgress(88,'建立未加密 PDF…');
  for(const p of [`${work}/input.pdf`,`${work}/output.pdf`]){
    try{FS.unlink(p)}catch{}
  }
  saveResult(new Blob([copy],{type:'application/pdf'}),`${baseName(state.files[0].name)}_unlocked.pdf`)
}catch(e){
  clearProgress();
  toast(e.message||'移除 PDF 密碼失敗')
}}

return {setup: setupUnlock};
}
