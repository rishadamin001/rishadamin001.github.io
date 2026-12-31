'use strict';
const result = document.querySelector('#result'), save = document.querySelector('#save');
function read() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('research-atlas');
    r.onupgradeneeded = () => { r.transaction.abort(); resolve(undefined); };
    r.onblocked = r.onerror = reject;
    r.onsuccess = () => {
      const db = r.result;
      try {
        const tx = db.transaction('workspace','readonly');
        const current = tx.objectStore('workspace').get('projects');
        tx.oncomplete = () => resolve(current.result);
        tx.onabort = reject;
      } catch (e) { reject(e); } finally { db.close(); }
    };
  });
}
function ordered(s) {
  if (!s || typeof s !== 'object') return JSON.stringify(s);
  if (Array.isArray(s)) return '[' + s.map(ordered).join(',') + ']';
  return '{' + Object.keys(s).sort().map(k => JSON.stringify(k)+':'+ordered(s[k])).join(',') + '}';
}
document.querySelector('#check').onclick = async function () {
  this.disabled = true;
  if (save.href) URL.revokeObjectURL(save.href);
  save.hidden = true;
  result.textContent = 'Checking…';
  try {
    if (location.origin !== 'https://rishadamin001.github.io' || self !== top) throw Error();
    const data = await read();
    if (data === undefined) { result.textContent = 'No saved workspace here. Try the original device and browser profile.'; return; }
    const { projects, plans, retained, bookmarks, manager } = data;
    if (!Array.isArray(projects) || !Number.isInteger(data.schemaVersion) || data.schemaVersion<1 || data.schemaVersion>11) throw Error();
    const detailed = projects.some(p=>p.researchPlan?.budget?.version===2);
    const backupVersion = plans?.length ? 8 : detailed ? 7 : manager ? 6 : bookmarks?.length ? 5 : retained?.length ? 4 : 3;
    const payload = JSON.parse(JSON.stringify({format:'research-atlas-backup',schemaVersion:1,backupVersion,
      appVersion:'legacy-export-1',sourceOrigin:location.origin,createdAt:new Date().toISOString(),
      projectCount:projects.length,projects,manager,plans:plans?.length?plans:undefined,
      retained:retained?.length?retained:undefined,bookmarks:bookmarks?.length?bookmarks:undefined}));
    const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ordered(payload)));
    payload.checksum = 'sha256:'+Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
    const file = new Blob([JSON.stringify(payload)],{type:'application/json'});
    save.download = 'research-atlas-recovery.json';
    save.href = URL.createObjectURL(file);
    save.hidden = false;
    result.textContent = projects.length+' project(s) found.'+(file.size>10000000?' File exceeds the import limit. Keep the file and contact support.':'');
  } catch { result.textContent = 'Could not read a supported workspace. Keep your browser data and contact support.'; }
  finally { this.disabled=false; }
};