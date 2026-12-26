// Online grade checking reads one result from the existing Apps Script service.
// The optional supervised PDF fallback continues to keep its records on-device.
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

const strings = {
  en: { preparing:'Reading the PDF on this device…', empty:'No valid grade rows could be extracted. Use a text-based PDF or enter the rows manually.',
    file:'Could not read this PDF. Choose a text-based PDF up to 15 MB (100 pages), or enter rows manually.',
    rows:n=>`${n} grade record${n===1?'':'s'} ready for review.`, warnings:n=>`${n} line${n===1?'':'s'} could not be interpreted. Check them and correct or add any missing rows before opening the session.`,
    confirm:'Confirm that the preview matches the PDF and all missing rows have been checked.',
    invalid:'Each row requires a unique 6–15 digit student ID, a name and a valid grade.',
    live:n=>`Grade checking is open · ${n} records loaded`, closed:'No grade session is open.',
    notFound:'No matching student ID in this session. Please check the number.',
    id:'Student ID', name:'Student name', grade:'Grade', remove:'Remove', close:'Close',
    result:'Your grade', source:'Only this device holds the loaded results.', reviewWarn:'Uninterpreted lines' },
  th: { preparing:'กำลังอ่าน PDF บนเครื่องนี้…', empty:'ไม่พบรายการที่อ่านได้ กรุณาใช้ PDF ที่เลือกข้อความได้ หรือกรอกข้อมูลเอง',
    file:'อ่าน PDF ไม่สำเร็จ กรุณาใช้ PDF ที่เลือกข้อความได้ ไม่เกิน 15 MB (100 หน้า) หรือกรอกข้อมูลเอง',
    rows:n=>`พบ ${n} รายการ กรุณาตรวจสอบก่อนเริ่ม`, warnings:n=>`อ่านไม่สำเร็จ ${n} บรรทัด กรุณาตรวจสอบและแก้ไขหรือเพิ่มรายการที่ขาดก่อนเปิดรอบ`,
    confirm:'กรุณายืนยันว่าตรวจสอบรายการกับ PDF และตรวจรายการที่ขาดแล้ว',
    invalid:'แต่ละรายการต้องมีรหัสนักศึกษาตัวเลข 6–15 หลักไม่ซ้ำ ชื่อ และเกรดที่ถูกต้อง',
    live:n=>`เปิดรอบตรวจเกรดแล้ว · ${n} รายการ`, closed:'ยังไม่ได้เปิดรอบตรวจเกรด',
    notFound:'ไม่พบรหัสนักศึกษาในรอบนี้ กรุณาตรวจสอบรหัสอีกครั้ง',
    id:'รหัสนักศึกษา', name:'ชื่อ–นามสกุล', grade:'เกรด', remove:'ลบ', close:'ปิด',
    result:'ผลการเรียน', source:'ข้อมูลผลการเรียนอยู่บนเครื่องนี้เท่านั้น', reviewWarn:'บรรทัดที่อ่านไม่สำเร็จ' }
};


const onlineGradeEndpoint = 'https://script.google.com/macros/s/AKfycbyPBGLocZXSKOe3XANXOgX9Gwe90hxFyKdZJN4hESm-dkUdK4ltnjro0KIziHZ-Xg6E/exec';
const onlineGradeCourses = new Set(['advanced-dynamics','applied-mathematics-for-mechanical-engineering','cobot-lab','engineering-mechanics-dynamics','gyroscope-lab','intelligent-system-and-road-to-robotics','introduction-to-robotics','machine-learning-for-mechanical-engineering','mechatronics','medical-engineering-seminar','miniature-robotics','robot-dynamics-and-controls','senior-project']);
function setupOnlineGrade(panel) {
  const match = location.pathname.match(/(?:^|\/)courses\/([a-z0-9-]+)\.html$/);
  const inner = panel.querySelector('.grade-panel-inner');
  if (!inner || !match || !onlineGradeCourses.has(match[1])) return;
  const th = document.documentElement.lang === 'th';
  const url = new URL(onlineGradeEndpoint);
  url.searchParams.set('course', match[1]);
  url.searchParams.set('lang', th ? 'th' : 'en');
  const section = document.createElement('section');
  const note = document.createElement('p');
  note.className = 'grade-private-note';
  note.textContent = th ? 'กรอกรหัสนักศึกษา 10 หลักเพื่อตรวจสอบเกรดออนไลน์ ไม่ต้องอัปโหลด PDF' : 'Enter your 10-digit student ID to check your grade online. No PDF upload is required.';
  const frame = document.createElement('iframe');
  frame.title = th ? 'ระบบตรวจเกรดออนไลน์' : 'Online grade lookup';
  frame.style.cssText = 'display:block;width:100%;height:345px;border:1px solid #dbe5ef;border-radius:8px;background:white';
  frame.loading = 'lazy';
  frame.referrerPolicy = 'no-referrer';
  const direct = document.createElement('a');
  direct.href = url.href;
  direct.target = '_blank';
  direct.rel = 'noopener noreferrer';
  direct.style.cssText = 'display:inline-block;margin:10px 0 16px;text-decoration:underline;font-size:14px';
  direct.textContent = th ? 'เปิดหน้าตรวจเกรดแยก หากแบบฟอร์มไม่แสดง' : 'Open grade lookup in a new tab if the form does not load';
  const local = document.createElement('details');
  const label = document.createElement('summary');
  label.style.cssText = 'cursor:pointer;font-weight:650;font-size:14px;color:#526679;margin:8px 0';
  label.textContent = th ? 'ตัวเลือกสำหรับผู้สอน: ตรวจจาก PDF บนเครื่อง' : 'Instructor option: supervised local PDF check';
  local.append(label);
  while(inner.firstChild) local.append(inner.firstChild);
  section.append(note,frame,direct);
  inner.append(section,local);
  const load = () => { if(panel.open && !frame.hasAttribute('src')) frame.src=url.href; };
  panel.addEventListener('toggle',load);
  load();
}

function setup(panel) {
  const tr = strings[document.documentElement.lang === 'th' ? 'th' : 'en'];
  const $ = role => panel.querySelector(`[data-grade="${role}"]`);
  const file=$('pdf'), preview=$('preview'), tbody=$('rows'), status=$('status'), error=$('error'),
    teacher=$('teacher'), student=$('student'), id=$('id'), dialog=$('dialog'), confirm=$('confirm'),
    add=$('add'), start=$('start'), end=$('end'), warning=$('warning'), warningList=$('warning-list');
  let records = new Map(), closeTimer = 0, generation = 0;
  const say = message => { status.textContent=message; };
  function hideResult() {
    clearTimeout(closeTimer);
    if (dialog.open) { if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open'); }
    $('result-name').textContent=''; $('result-id').textContent=''; $('result-grade').textContent='';
    id.value=''; error.textContent='';
  }
  function reset() {
    generation++; hideResult(); records.clear(); tbody.replaceChildren(); warningList.replaceChildren();
    warning.hidden=true; preview.hidden=true; teacher.hidden=false; student.hidden=true; end.hidden=true;
    file.value=''; confirm.checked=false; start.disabled=true; say(tr.closed);
  }
  function makeRow(record={id:'',name:'',grade:''}) {
    const row=document.createElement('tr');
    for (const key of ['id','name','grade']) {
      const cell=document.createElement('td'), input=document.createElement('input');
      input.type='text'; input.value=record[key]; input.autocomplete='off'; input.spellcheck=false;
      input.setAttribute('aria-label',tr[key]); input.dataset.column=key;
      if(key==='id') {input.inputMode='numeric';input.maxLength=15;}
      else if(key==='grade') {input.maxLength=8;}
      else input.maxLength=180;
      input.addEventListener('input',()=>{confirm.checked=false;start.disabled=true;});
      cell.append(input); row.append(cell);
    }
    const cell=document.createElement('td'), button=document.createElement('button');
    button.type='button'; button.className='grade-remove'; button.textContent=tr.remove;
    button.addEventListener('click',()=>{row.remove();confirm.checked=false;start.disabled=true;});
    cell.append(button);row.append(cell);tbody.append(row);
  }
  function renderPreview(data) {
    tbody.replaceChildren(); warningList.replaceChildren(); confirm.checked=false;start.disabled=true;
    for(const record of data.records) makeRow(record);
    for(const line of data.warnings) {const li=document.createElement('li');li.textContent=line;warningList.append(li);}
    warning.hidden=!data.warnings.length;
    $('warning-title').textContent=tr.warnings(data.warnings.length);
    preview.hidden=false; say(data.records.length ? tr.rows(data.records.length) : tr.empty);
  }
  file.addEventListener('change', async()=>{
    const request=++generation, selected=file.files?.[0];
    if (!selected) return;
    say(tr.preparing); preview.hidden=true; tbody.replaceChildren(); start.disabled=true;
    file.disabled=true;
    try { const data=await readGradePDF(selected); if(request===generation) renderPreview(data); }
    catch { if(request===generation){renderPreview({records:[],warnings:[]});say(tr.file);} }
    finally {file.disabled=false;file.value='';}
  });
  add.addEventListener('click',()=>{preview.hidden=false;makeRow();confirm.checked=false;start.disabled=true;});
  confirm.addEventListener('change',()=>{start.disabled=!confirm.checked;});
  start.addEventListener('click',()=>{
    if (!confirm.checked) {say(tr.confirm);return;}
    const next=new Map();
    for(const row of tbody.rows){
      const fields=Object.fromEntries([...row.querySelectorAll('[data-column]')].map(el=>[el.dataset.column,clean(el.value)]));
      const studentID=normalizeID(fields.id), grade=String(fields.grade).toUpperCase(),name=fields.name;
      if(!/^\d{6,15}$/.test(studentID)||!name||!gradePattern.test(grade)||next.has(studentID)){say(tr.invalid);return;}
      next.set(studentID,{id:studentID,name,grade});
    }
    if(!next.size){say(tr.empty);return;}
    records=next; tbody.replaceChildren();warningList.replaceChildren(); warning.hidden=true;
    teacher.hidden=true; preview.hidden=true; student.hidden=false; end.hidden=false; file.value='';
    say(tr.live(records.size)); id.focus();
  });
  $('form').addEventListener('submit',event=>{
    event.preventDefault(); error.textContent='';
    const key=normalizeID(id.value), record=records.get(key); id.value='';
    if(!record){error.textContent=tr.notFound;id.focus();return;}
    $('result-name').textContent=record.name;$('result-id').textContent=record.id;$('result-grade').textContent=record.grade;
    if(typeof dialog.showModal==='function') dialog.showModal(); else dialog.setAttribute('open','');
    closeTimer=setTimeout(hideResult,20000);
  });
  $('close').addEventListener('click',()=>{hideResult();id.focus();});
  dialog.addEventListener('close',()=>{clearTimeout(closeTimer);$('result-name').textContent='';$('result-id').textContent='';$('result-grade').textContent='';id.value='';if(!student.hidden)id.focus();});
  end.addEventListener('click',reset);
  window.addEventListener('pagehide',reset);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hideResult();});
  reset();
  setupOnlineGrade(panel);
}

if (typeof document !== 'undefined') document.querySelectorAll('[data-grade-panel]').forEach(setup);
