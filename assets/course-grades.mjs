// Online grade checking reads one result from the existing Apps Script service.
// The website exposes only the online student-ID lookup.
const gradePattern = /^(?:[ABCD][+-]?|F|[SIWUPRXTN]|NP|IP|AU|NG|NA|[0-3](?:\.\d{1,2})?|4(?:\.0{1,2})?)$/i;
const idPattern = /(?<!\d)\d{6,15}(?!\d)/g;
const clean = value => String(value ?? '').normalize('NFC')
  .replace(/[\u200b\u200c\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim();
export const normalizeID = value => clean(value).replace(/[๐-๙]/g, n => String(n.charCodeAt(0) - 0x0e50));
const stripSerial = value => clean(value).replace(/^\d{1,4}[.)]?\s+/, '').replace(/^\d{1,4}[.)]?$/, '');
const stripDelimiter = value => clean(value).replace(/^[\s|;,:]+|[\s|;,:]+$/g, '');

export function parseGradeLines(lines) {
  const records = [], warnings = [], accepted = new Map();
  for (let raw of lines) {
    // Use the same numeral normalization for an ID written with Thai digits.
    const line = normalizeID(raw);
    if (!line) continue;
    if (/[\u0000-\u0008\u000e-\u001f\ufffd]/.test(line)) { warnings.push(line.replace(/[\u0000-\u0008\u000e-\u001f]/g, '�')); continue; }
    const ids = [...line.matchAll(idPattern)];
    if (!ids.length) continue; // headings, page numbers and blank lines
    if (ids.length !== 1) { warnings.push(line); continue; }
    const id = ids[0][0], at = ids[0].index;
    let left = stripSerial(stripDelimiter(line.slice(0, at)));
    let right = stripDelimiter(line.slice(at + id.length));
    // PDF text may be name | ID | grade or ID | name | grade.
    const last = right.match(/(?:^|[\s|;,])([^\s|;,]+)$/);
    if (!last || !gradePattern.test(last[1])) { warnings.push(line); continue; }
    const grade = last[1].toUpperCase();
    right = stripDelimiter(right.slice(0, last.index));
    const name = stripDelimiter([left, right].filter(Boolean).join(' '));
    if ((left && right) || !name || !/\p{L}/u.test(name) || /\d/.test(name)) {
      warnings.push(line); continue;
    }
    const previous = accepted.get(id);
    const record = { id, name, grade };
    if (previous) {
      if (previous.name !== name || previous.grade !== grade) warnings.push(line);
      continue;
    }
    accepted.set(id, record); records.push(record);
  }
  return { records, warnings };
}

export function textItemsToLines(items) {
  const rows = [];
  for (const item of items) {
    if (!item.str || !item.transform) continue;
    const [x, y] = item.transform.slice(4), height = Math.abs(item.height || item.transform[3] || 10);
    const row = rows.find(r => Math.abs(r.y - y) <= Math.max(1.5, Math.min(3, height * 0.24)));
    const token = { x, width: Number(item.width) || 0, text: item.str };
    if (row) row.items.push(token); else rows.push({ y, items: [token] });
  }
  return rows.sort((a, b) => b.y - a.y).map(row => {
    let out = '', end = -Infinity;
    for (const item of row.items.sort((a, b) => a.x - b.x)) {
      // Preserve adjacent Thai/Latin glyph chunks but separate actual columns.
      if (out && item.x - end > 1.5 && !/\s$/.test(out) && !/^\s/.test(item.text)) out += ' ';
      out += item.text; end = item.x + item.width;
    }
    return clean(out);
  });
}

export async function readGradePDF(file) {
  if (!file || file.size > 15 * 1024 * 1024 || !/\.pdf$/i.test(file.name)) throw new Error('file');
  const pdfjs = await import('./vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  let doc;
  const data = new Uint8Array(await file.arrayBuffer());
  try {
    doc = await pdfjs.getDocument({ data, isEvalSupported:false, useWasm:false,
      disableFontFace:true, useSystemFonts:true, stopAtErrors:true, useWorkerFetch:false }).promise;
    if (doc.numPages > 100) throw new Error('file');
    const lines = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), content = await page.getTextContent();
      lines.push(...textItemsToLines(content.items)); page.cleanup();
    }
    return parseGradeLines(lines);
  } finally {
    if (doc) await doc.destroy();
  }
}

const onlineGradeEndpoint = 'https://script.google.com/macros/s/AKfycbyPBGLocZXSKOe3XANXOgX9Gwe90hxFyKdZJN4hESm-dkUdK4ltnjro0KIziHZ-Xg6E/exec';
const onlineGradeCourses = new Set(['advanced-dynamics','applied-mathematics-for-mechanical-engineering','cobot-lab','engineering-mechanics-dynamics','gyroscope-lab','intelligent-system-and-road-to-robotics','introduction-to-robotics','machine-learning-for-mechanical-engineering','mechatronics','medical-engineering-seminar','miniature-robotics','robot-dynamics-and-controls','senior-project']);
function setupOnlineGrade(panel) {
  const match = location.pathname.match(/(?:^|\/)courses\/([a-z0-9-]+)\.html$/);
  const inner = panel.querySelector('.grade-panel-inner');
  if (!inner || !match || !onlineGradeCourses.has(match[1])) return;
  const th = document.documentElement.lang === 'th';
  const tr = th ? {
    note:'กรอกรหัสนักศึกษา 10 หลักเพื่อตรวจสอบเกรดออนไลน์ ไม่ต้องล็อกอิน',
    id:'รหัสนักศึกษา', check:'ตรวจเกรด', title:'ผลการเรียน', grade:'เกรด',
    name:'ชื่อ–นามสกุล', close:'ปิด', expires:'หน้าต่างจะปิดอัตโนมัติใน 20 วินาที',
    invalid:'กรุณากรอกรหัสนักศึกษาให้ครบ 10 หลัก', wrong:'กรอกผิดแล้ว', retry:'กรุณาตรวจสอบรหัสนักศึกษาแล้วกรอกใหม่', wait:'กำลังค้นเกรด…',
    unpublished:'ยังไม่ได้ประกาศเกรดรายวิชานี้', notfound:'ไม่พบรหัสนักศึกษา',
    review:'ข้อมูลยังไม่พร้อม กรุณาติดต่ออาจารย์', busy:'ระบบกำลังทำงาน กรุณาลองอีกครั้ง',
    error:'ไม่สามารถค้นข้อมูลได้ กรุณาลองอีกครั้ง'
  } : {
    note:'Enter your 10-digit student ID to check your grade online. No sign-in required.',
    id:'Student ID', check:'Check grade', title:'Your grade', grade:'Grade',
    name:'Student name', close:'Close', expires:'This window closes automatically after 20 seconds.',
    invalid:'Enter a valid 10-digit student ID.', wrong:'Incorrect student ID', retry:'Please check your student ID and try again.', wait:'Checking grade…',
    unpublished:'Grades have not been announced for this course.', notfound:'Student ID not found.',
    review:'Grades are not ready. Please contact the instructor.', busy:'Please try again shortly.',
    error:'Lookup unavailable. Please try again.'
  };
  const section = document.createElement('section');
  section.className = 'online-grade-section';
  const note = document.createElement('p'); note.className='grade-private-note'; note.textContent=tr.note;
  const form = document.createElement('form'); form.className='grade-student-form'; form.autocomplete='off'; form.noValidate=true;
  const label = document.createElement('label'); label.textContent=tr.id;
  const input = document.createElement('input'); input.type='text'; input.inputMode='numeric'; input.maxLength=10;
  input.autocomplete='off'; input.spellcheck=false; input.required=true; input.placeholder=tr.id; label.append(input);
  const submit = document.createElement('button'); submit.type='submit'; submit.textContent=tr.check;
  form.append(label,submit);
  const status = document.createElement('p'); status.className='grade-error'; status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
  const dialog = document.createElement('dialog'); dialog.className='grade-result online-grade-result'; dialog.setAttribute('aria-label',tr.title);
  const title = document.createElement('h3'); title.textContent=tr.title;
  const grade = document.createElement('div'); grade.className='grade-result-value'; grade.setAttribute('aria-label',tr.grade);
  const fields = document.createElement('dl');
  function field(text){const wrap=document.createElement('div'), dt=document.createElement('dt'), dd=document.createElement('dd');dt.textContent=text; wrap.append(dt,dd); fields.append(wrap);return dd;}
  const name = field(tr.name), studentId=field(tr.id);
  const ttl = document.createElement('p'); ttl.className='grade-popup-note'; ttl.textContent=tr.expires;
  const close = document.createElement('button'); close.type='button'; close.textContent=tr.close;
  dialog.append(title,grade,fields,ttl,close);
  const wrongDialog=document.createElement('dialog');
  wrongDialog.className='grade-result grade-incorrect-result';
  wrongDialog.setAttribute('aria-label',tr.wrong);
  wrongDialog.style.cssText='width:400px;height:auto;min-height:210px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 24px);padding:24px;gap:12px';
  const wrongTitle=document.createElement('h3');wrongTitle.textContent=tr.wrong;
  wrongTitle.style.cssText='font-size:clamp(24px,6vw,36px);color:#a61b29;margin:0';
  const wrongMessage=document.createElement('p');wrongMessage.textContent=tr.retry;
  wrongMessage.style.cssText='font-size:16px;margin:0 0 8px;color:#52677b';
  const wrongClose=document.createElement('button');wrongClose.type='button';wrongClose.textContent=tr.close;
  wrongDialog.append(wrongTitle,wrongMessage,wrongClose);
  const hideWrong=()=>{if(wrongDialog.open){if(typeof wrongDialog.close==='function')wrongDialog.close();else wrongDialog.removeAttribute('open');}};
  const focusID=()=>{if(!document.hidden){input.focus();input.select();}};
  const showWrong=()=>{status.textContent='';if(!wrongDialog.open){if(typeof wrongDialog.showModal==='function')wrongDialog.showModal();else wrongDialog.setAttribute('open','');}};
  wrongClose.addEventListener('click',()=>{hideWrong();focusID();});
  wrongDialog.addEventListener('close',focusID);
  let timer=0, active=null, generation=0;
  const clear=()=>{clearTimeout(timer);grade.textContent='';name.textContent='';studentId.textContent='';};
  const hide=()=>{if(dialog.open){if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');}clear();};
  close.addEventListener('click',()=>{hide();input.focus();});
  dialog.addEventListener('close',clear);
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const id=normalizeID(input.value);
    if(!/^\d{10}$/.test(id)){hide();showWrong();return;}
    hide(); const request=++generation; input.value=''; submit.disabled=true; status.textContent=tr.wait;
    const controller=new AbortController();active=controller;
    const deadline=setTimeout(()=>controller.abort(),45000);
    try {
      const response=await fetch(onlineGradeEndpoint,{method:'POST',body:new URLSearchParams({course:match[1],studentID:id}),credentials:'omit',mode:'cors',redirect:'follow',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
      if(!response.ok)throw new Error('lookup');
      const data=await response.json();
      if(request!==generation)return;
      if(data.status!=='ok'){if(data.status==='notfound'||data.status==='invalid')showWrong();else status.textContent=tr[data.status]||tr.error;return;}
      if(data.id!==id||typeof data.name!=='string'||typeof data.grade!=='string'||!gradePattern.test(data.grade))throw new Error('invalid result');
      status.textContent='';grade.textContent=data.grade;name.textContent=data.name;studentId.textContent=data.id;
      if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
      timer=setTimeout(hide,20000);
    }catch{if(request===generation)status.textContent=tr.error;}
    finally{clearTimeout(deadline);if(request===generation){submit.disabled=false;active=null;if(!dialog.open&&!wrongDialog.open)input.focus();}}
  });
  const resetOnline=()=>{generation++;if(active)active.abort();active=null;hide();hideWrong();input.value='';submit.disabled=false;status.textContent='';};
  window.addEventListener('pagehide',resetOnline);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)resetOnline();});
  section.append(note,form,status,dialog,wrongDialog); inner.replaceChildren(section);
}

if (typeof document !== 'undefined') document.querySelectorAll('[data-grade-panel]').forEach(setupOnlineGrade);
