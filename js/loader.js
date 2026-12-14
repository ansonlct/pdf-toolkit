// Lazy loader for third-party libraries.
//
// Libraries are fetched only when a tool that needs them is opened, instead
// of blocking first paint with eight CDN scripts. Every entry is pinned to an
// exact version and verified with Subresource Integrity, so a compromised or
// altered CDN file is refused by the browser.
const LIBS = {
  pdfLib: {
    src: 'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js',
    integrity: 'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI',
    global: 'PDFLib'
  },
  pdfEncrypt: {
    src: 'https://cdn.jsdelivr.net/npm/@pdfsmaller/pdf-encrypt@1.2.0/dist/pdf-encrypt.umd.js',
    integrity: 'sha384-2hwSGXr8axN0+sSOKhag0nzBhyxPSfoSu++CGxImIikMbN3Ox0kRlKwKTq0zCYie',
    global: 'PDFEncrypt'
  },
  jszip: {
    src: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
    integrity: 'sha384-+mbV2IY1Zk/X1p/nWllGySJSUN8uMs+gUAN10Or95UBH0fpj6GfKgPmgC5EXieXG',
    global: 'JSZip'
  },
  sortable: {
    src: 'https://cdnjs.cloudflare.com/ajax/libs/Sortable/1.15.6/Sortable.min.js',
    integrity: 'sha384-HZZ/fukV+9G8gwTNjN7zQDG0Sp7MsZy5DDN6VfY3Be7V9dvQpEpR2jF2HlyFUUjU',
    global: 'Sortable'
  },
  mammoth: {
    src: 'https://unpkg.com/mammoth@1.8.0/mammoth.browser.min.js',
    integrity: 'sha384-/cXAMbzovUIKbBERjPmR3SnPTh8siWr5lsvFYj1Uq4XP0yaJUZJmsh0YXyGv5P0y',
    global: 'mammoth'
  },
  xlsx: {
    src: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
    integrity: 'sha384-vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw',
    global: 'XLSX'
  },
  html2pdf: {
    src: 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.2/html2pdf.bundle.min.js',
    integrity: 'sha384-aBc0BOllaGWrQx51DYt978St/L7B+21jzNGc4N/jnGD0NxGwj8S/ftRgW0AkXIak',
    global: 'html2pdf'
  },
  marked: {
    src: 'https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js',
    integrity: 'sha384-/TQbtLCAerC3jgaim+N78RZSDYV7ryeoBCVqTuzRrFec2akfBkHS7ACQ3PQhvMVi',
    global: 'marked'
  }
};

const pending = new Map();

function loadLib(name) {
  const lib = LIBS[name];
  if (!lib) return Promise.reject(new Error(`Unknown library: ${name}`));
  if (window[lib.global]) return Promise.resolve(window[lib.global]);
  if (pending.has(name)) return pending.get(name);

  const promise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = lib.src;
    script.integrity = lib.integrity;
    script.crossOrigin = 'anonymous';
    script.async = true;
    script.onload = () => {
      if (window[lib.global]) resolve(window[lib.global]);
      else {
        pending.delete(name);
        reject(new Error(`${name} 已下載但未能初始化`));
      }
    };
    script.onerror = () => {
      pending.delete(name);
      script.remove();
      reject(new Error(`${name} 載入失敗，請檢查網絡後再試`));
    };
    document.head.appendChild(script);
  });
  pending.set(name, promise);
  return promise;
}

// Load every library a tool needs, in parallel. Safe to call repeatedly:
// already-loaded libraries resolve immediately.
export async function loadLibs(names = []) {
  await Promise.all(names.map(loadLib));
}

export const LIB_NAMES = Object.keys(LIBS);
