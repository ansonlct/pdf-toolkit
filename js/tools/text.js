// text tool module. Shared app state and helpers arrive via ctx.
import {esc,sanitizeHtml} from '../utils.js';

export function createTextTool(ctx){
const {state,toast,clearProgress,loadLibs,htmlElementToPdf,$}=ctx;

async function convertText(){try{await loadLibs(state.tool.id==='markdown'?['marked','html2pdf']:['html2pdf']);let src=$('#textSource').value,html='';if(state.tool.id==='markdown'){if(!window.marked)throw new Error('Marked library 未載入');html=marked.parse(src)}else if(state.tool.id==='html')html=src;else html=`<pre style="white-space:pre-wrap;font-family:-apple-system,BlinkMacSystemFont,'PingFang HK','Noto Sans TC',sans-serif;line-height:1.6">${esc(src)}</pre>`;const temp=document.createElement('div');temp.className='office-preview';temp.style.position='fixed';temp.style.left='-10000px';temp.style.top='0';temp.innerHTML=sanitizeHtml(html);document.body.appendChild(temp);await htmlElementToPdf(temp,`${state.tool.id}_converted.pdf`);temp.remove()}catch(e){clearProgress();toast(e.message)}}

return {convert: convertText};
}
