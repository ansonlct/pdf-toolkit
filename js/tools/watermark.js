// watermark tool module. Shared app state and helpers arrive via ctx.
import {baseName} from '../utils.js';

export function createWatermarkTool(ctx){
const {state,els,toast,field,setProgress,clearProgress,saveResult,loadPdfPreview,$}=ctx;

const PATTERNS=[
  ['single','單一（可拖動位置）'],
  ['tile','整版重覆'],
  ['diagonal','斜紋重覆'],
  ['rows','橫行重覆'],
  ['corners','四角'],
  ['frame','沿邊框重覆']
];
const PATTERN_HINTS={
  single:'可以直接用手指拖動預覽上的水印位置。輸出時以頁面比例儲存位置。',
  tile:'水印會以交錯磚牆方式鋪滿整版。用「間距」調疏密。',
  diagonal:'水印沿斜線一排排重覆鋪滿整版，配合角度效果最好。',
  rows:'水印一橫行一橫行重覆，適合做防偽底紋。',
  corners:'四個角各放一個水印。',
  frame:'水印沿頁面四邊重覆，圍成一個框。'
};

// Centre points (in page units, origin top-left) for a pattern.
// w/h are the watermark image size, spacing is the slider value (40-200).
function patternCentres(pattern,W,H,w,h,spacing){
  const gap=spacing/100;
  const pts=[];
  const push=(x,y)=>{if(pts.length<500)pts.push([x,y])};
  if(pattern==='corners'){
    const mx=Math.max(w*.62,W*.09),my=Math.max(h*1.1,H*.07);
    push(mx,my);push(W-mx,my);push(mx,H-my);push(W-mx,H-my);
    return pts;
  }
  if(pattern==='frame'){
    const stepX=w*(.72+gap*.38),stepY=Math.max(h*2.1,w*.3)*(.7+gap*.45);
    const mx=w*.58,my=h*1.15;
    for(let x=mx;x<=W-mx+1;x+=stepX){push(x,my);push(x,H-my)}
    for(let y=my+stepY;y<=H-my-stepY+1;y+=stepY){push(mx,y);push(W-mx,y)}
    return pts;
  }
  if(pattern==='rows'){
    const stepX=w*(1+gap*.45),stepY=Math.max(h*3.2,H/7)*(0.55+gap*.55);
    let row=0;
    for(let y=stepY*.6;y<H;y+=stepY,row++){
      const off=row%2?stepX/2:0;
      for(let x=w*.5+off-stepX;x<W+w*.5;x+=stepX)push(x,y);
    }
    return pts;
  }
  // tile / diagonal: staggered grid covering the whole page.
  const stepX=w*(1+gap*.5);
  const stepY=(pattern==='diagonal'?Math.max(h*2.4,w*.34):Math.max(h*2.8,w*.4))*(0.6+gap*.5);
  let row=0;
  for(let y=stepY*.45;y<H+stepY*.5;y+=stepY,row++){
    const off=(row%2?stepX/2:0)+(pattern==='diagonal'?row*stepX*.22%(stepX):0);
    for(let x=w*.5+off-stepX;x<W+w*.5;x+=stepX)push(x,y);
  }
  return pts;
}

async function setupWatermark(){
  setProgress(5,'建立預覽…');
  try{
    state.pdfjsDoc=await loadPdfPreview(state.files[0]);
    els.workspace.innerHTML=`<div class="preview-layout"><div><div class="preview-box" id="wmPreview"><canvas id="wmCanvas"></canvas><div id="wmOverlay" class="wm-overlay">CONFIDENTIAL</div></div><div class="page-toolbar"><button id="prevPreview" class="smallbtn" type="button">‹</button><span id="previewLabel" class="history-note">Page 1 / ${state.pdfjsDoc.numPages}</span><button id="nextPreview" class="smallbtn" type="button">›</button></div></div><div class="controls">${field('水印文字','<input id="wmText" value="CONFIDENTIAL" maxlength="80">')}${field('圖案','<select id="wmPattern">'+PATTERNS.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')+'</select>')}<div class="inline">${field('字體大小','<input id="wmSize" type="range" min="18" max="96" value="46">')}${field('透明度','<input id="wmOpacity" type="range" min="5" max="80" value="20">')}</div><div id="wmSpacingField">${field('間距','<input id="wmSpacing" type="range" min="40" max="200" value="100">')}</div><div class="inline">${field('角度','<select id="wmAngle"><option value="-35">-35°</option><option value="0">0°</option><option value="35">35°</option></select>')}${field('顏色','<input id="wmColor" type="color" value="#9f1239">')}</div>${field('套用頁面','<select id="wmPages"><option value="all">全部頁</option><option value="odd">奇數頁</option><option value="even">偶數頁</option></select>')}<div class="hint" id="wmHint">${PATTERN_HINTS.single}</div></div></div>`;
    state.previewPage=1;
    await renderWatermarkPage();
    bindWatermarkControls();
    clearProgress();
    els.actions.innerHTML='<button class="primary" id="exportWm" type="button">輸出水印 PDF</button>';
    $('#exportWm').onclick=exportWatermark;
  }catch(e){clearProgress();toast(e.message)}
}
async function renderWatermarkPage(){
  const page=await state.pdfjsDoc.getPage(state.previewPage),host=$('#wmPreview'),canvas=$('#wmCanvas'),
    vp0=page.getViewport({scale:1}),maxW=Math.min(host.clientWidth-24,620),
    scale=Math.max(.35,Math.min(maxW/vp0.width,.95)),vp=page.getViewport({scale});
  canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);
  await page.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise;
  $('#previewLabel').textContent=`Page ${state.previewPage} / ${state.pdfjsDoc.numPages}`;
  updateOverlay();
}
function bindWatermarkControls(){
  ['wmText','wmSize','wmOpacity','wmAngle','wmColor','wmPattern','wmSpacing'].forEach(id=>$('#'+id).addEventListener('input',updateOverlay));
  $('#prevPreview').onclick=async()=>{if(state.previewPage>1){state.previewPage--;await renderWatermarkPage()}};
  $('#nextPreview').onclick=async()=>{if(state.previewPage<state.pdfjsDoc.numPages){state.previewPage++;await renderWatermarkPage()}};
  const ov=$('#wmOverlay'),host=$('#wmPreview');let drag=false;
  ov.onpointerdown=e=>{if($('#wmPattern').value!=='single')return;drag=true;ov.setPointerCapture(e.pointerId)};
  ov.onpointermove=e=>{
    if(!drag)return;
    const r=host.getBoundingClientRect();
    state.wm.x=Math.max(.05,Math.min(.95,(e.clientX-r.left)/r.width));
    state.wm.y=Math.max(.05,Math.min(.95,(e.clientY-r.top)/r.height));
    positionOverlay();
  };
  ov.onpointerup=()=>drag=false;
  updateOverlay();
}
function updateOverlay(){
  const ov=$('#wmOverlay');if(!ov)return;
  const pattern=$('#wmPattern')?.value||'single';
  const text=$('#wmText').value||' ';
  const size=Number($('#wmSize').value),angle=$('#wmAngle').value;
  ov.style.opacity=Number($('#wmOpacity').value)/100;
  ov.style.color=$('#wmColor').value;
  $('#wmSpacingField').style.display=(pattern==='single'||pattern==='corners')?'none':'';
  $('#wmHint').textContent=PATTERN_HINTS[pattern];
  ov.classList.toggle('wm-multi',pattern!=='single');
  if(pattern==='single'){
    ov.textContent=text;
    ov.style.fontSize=`${size}px`;
    positionOverlay();
    return;
  }
  // Repeated patterns: lay out miniature copies over the preview page.
  const canvas=$('#wmCanvas'),host=$('#wmPreview');
  const W=100,H=canvas&&canvas.width?100*canvas.height/canvas.width:141;
  const w=Math.min(68,34*size/46),h=w*.32;
  const pts=patternCentres(pattern,W,H,w,h,Number($('#wmSpacing').value));
  const fontPx=Math.max(9,size*(host.clientWidth/620)*.9);
  ov.style.left='0';ov.style.top='0';ov.style.transform='none';
  ov.innerHTML=pts.map(([x,y])=>
    `<span class="wm-copy" style="left:${x}%;top:${y/H*100}%;font-size:${fontPx}px;transform:translate(-50%,-50%) rotate(${angle}deg)">${text.replace(/[<>&"]/g,'')}</span>`
  ).join('');
}
function positionOverlay(){
  const ov=$('#wmOverlay');if(!ov)return;
  ov.style.left=`${state.wm.x*100}%`;
  ov.style.top=`${state.wm.y*100}%`;
  ov.style.transform=`translate(-50%,-50%) rotate(${$('#wmAngle')?.value||-35}deg)`;
}
async function watermarkPng(text,size,color){
  const c=document.createElement('canvas'),ctx=c.getContext('2d'),
    dpr=Math.min(devicePixelRatio||1,2),fs=Math.max(20,Number(size))*dpr,
    font=`900 ${fs}px -apple-system,BlinkMacSystemFont,"PingFang HK","PingFang TC","Noto Sans TC",sans-serif`;
  ctx.font=font;
  const m=ctx.measureText(text),pad=22*dpr;
  c.width=Math.ceil(m.width+pad*2);c.height=Math.ceil(fs*1.55);
  ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;
  ctx.fillText(text,c.width/2,c.height/2);
  const b=await new Promise(r=>c.toBlob(r,'image/png'));
  return new Uint8Array(await b.arrayBuffer());
}
async function exportWatermark(){
  try{
    const {PDFDocument,degrees}=PDFLib,
      doc=await PDFDocument.load(await state.files[0].arrayBuffer()),
      text=$('#wmText').value.trim();
    if(!text)throw new Error('請輸入水印文字');
    const png=await watermarkPng(text,$('#wmSize').value,$('#wmColor').value),
      img=await doc.embedPng(png),
      cssAngle=Number($('#wmAngle').value),
      // CSS rotate() is clockwise; PDF rotation is counter-clockwise.
      theta=-cssAngle*Math.PI/180,
      opacity=Number($('#wmOpacity').value)/100,
      mode=$('#wmPages').value,
      pattern=$('#wmPattern').value,
      spacing=Number($('#wmSpacing').value),
      pages=doc.getPages();
    pages.forEach((p,i)=>{
      const n=i+1;
      if(mode==='odd'&&n%2===0)return;
      if(mode==='even'&&n%2===1)return;
      const {width,height}=p.getSize(),
        sizeScale=Number($('#wmSize').value)/46,
        base=Math.min(width*.92,Math.min(width*.68,500)*sizeScale),
        // Repeated copies are smaller so the pattern reads as a texture.
        target=pattern==='single'?base:base*.62,
        h=target*(img.height/img.width),
        centres=pattern==='single'
          ?[[state.wm.x*width,state.wm.y*height]]
          :patternCentres(pattern,width,height,target,h,spacing);
      const cos=Math.cos(theta),sin=Math.sin(theta);
      for(const [cx,cyTop] of centres){
        const cy=height-cyTop;
        // pdf-lib rotates around the image origin, so offset the origin
        // such that the image centre lands on (cx,cy).
        const ox=cx-(target/2*cos-h/2*sin),oy=cy-(target/2*sin+h/2*cos);
        p.drawImage(img,{x:ox,y:oy,width:target,height:h,rotate:degrees(-cssAngle),opacity});
      }
      if(i%8===0)setProgress(8+75*(i+1)/pages.length,'加入水印…');
    });
    saveResult(new Blob([await doc.save()],{type:'application/pdf'}),`${baseName(state.files[0].name)}_watermarked.pdf`);
  }catch(e){clearProgress();toast(e.message)}
}

return {setup: setupWatermark};
}
