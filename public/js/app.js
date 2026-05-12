// DevBoard UI helpers — no external deps.
function $(sel, root){ return (root||document).querySelector(sel); }
function $$(sel, root){ return Array.from((root||document).querySelectorAll(sel)); }

async function api(method, url, body, opts){
  opts = opts || {};
  const init = { method, headers: {} };
  if (body !== undefined) {
    if (opts.raw) {
      init.body = body;
      if (opts.contentType) init.headers['Content-Type'] = opts.contentType;
    } else {
      init.body = JSON.stringify(body);
      init.headers['Content-Type'] = 'application/json';
    }
  }
  const r = await fetch(url, init);
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json().catch(()=>null) : await r.text();
  return { ok: r.ok, status: r.status, data };
}

function toast(msg, kind){
  let host = $('#toast');
  if (!host){ host = document.createElement('div'); host.id='toast'; host.style.cssText='position:fixed;right:18px;bottom:18px;display:flex;flex-direction:column;gap:8px;z-index:9999'; document.body.appendChild(host); }
  const el = document.createElement('div');
  el.className = 'flash ' + (kind==='err'?'err':'ok');
  el.style.minWidth='260px';
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(()=>el.remove(), 4500);
}

window.DB = { api, toast, $, $$ };
