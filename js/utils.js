// Pure helpers shared across tools. No DOM state, no globals.

export function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

export function sanitizeHtml(html){
  const tpl=document.createElement('template');
  tpl.innerHTML=String(html??'');
  const blocked=new Set(['SCRIPT','IFRAME','OBJECT','EMBED','FORM','BASE','META','LINK','TITLE','FRAME','FRAMESET','APPLET','AUDIO','VIDEO','SOURCE','TRACK']);
  tpl.content.querySelectorAll('*').forEach(el=>{
    if(blocked.has(el.tagName)){el.remove();return}
    for(const attr of [...el.attributes]){
      const name=attr.name.toLowerCase(),value=attr.value.trim();
      if(name.startsWith('on')||name==='srcdoc'||name==='formaction'||name==='xlink:href'){
        el.removeAttribute(attr.name);continue
      }
      if((name==='href'||name==='src'||name==='action'||name==='background')&&/^(javascript|vbscript|data\s*:\s*text\/html)/i.test(value)){
        el.removeAttribute(attr.name)
      }
    }
    if(el.tagName==='A'){el.setAttribute('rel','noopener noreferrer')}
  });
  return tpl.innerHTML
}

export function bytes(n){const u=['B','KB','MB','GB'];let i=0,v=n||0;while(v>=1024&&i<3){v/=1024;i++}return `${v.toFixed(i?1:0)} ${u[i]}`}

export function baseName(n){return n.replace(/\.[^.]+$/,'').replace(/[^\w\u3400-\u9fff-]+/g,'_').slice(0,70)||'document'}

export function bytesContainPdfHeader(bytes){
  const sig=[0x25,0x50,0x44,0x46,0x2d]; // %PDF-
  outer:for(let i=0;i<=bytes.length-sig.length;i++){
    for(let j=0;j<sig.length;j++)if(bytes[i+j]!==sig[j])continue outer;
    return true
  }
  return false
}

export function parsePages(text,max){const out=[];for(const raw of text.split(',')){const p=raw.trim();if(!p)continue;if(p.includes('-')){const[a,b]=p.split('-').map(Number);if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||b<a||b>max)throw new Error(`無效範圍：${p}`);for(let i=a;i<=b;i++)out.push(i-1)}else{const n=Number(p);if(!Number.isInteger(n)||n<1||n>max)throw new Error(`無效頁碼：${p}`);out.push(n-1)}}return out}

export function uniquePageIndexes(arr){const seen=new Set(),out=[];for(const n of arr){if(!seen.has(n)){seen.add(n);out.push(n)}}return out}

export function pageIndexesToRangeString(arr){
  const pages=uniquePageIndexes(arr).map(x=>x+1).sort((a,b)=>a-b);
  if(!pages.length)return '';
  const out=[];let start=pages[0],prev=pages[0];
  for(let i=1;i<=pages.length;i++){
    const cur=pages[i];
    if(cur===prev+1){prev=cur;continue}
    out.push(start===prev?String(start):`${start}-${prev}`);
    start=cur;prev=cur
  }
  return out.join(',')
}

export function splitFileSuffix(range,idx){
  const clean=String(range).replace(/\s+/g,'');
  const m=clean.match(/^(\d+)-(\d+)$/);
  if(m)return `page${m[1]}-${m[2]}`;
  if(/^\d+$/.test(clean))return `page${clean}`;
  if(idx?.length){
    const first=idx[0]+1,last=idx[idx.length-1]+1;
    return first===last?`page${first}`:`page${first}-${last}`;
  }
  return 'pages';
}
