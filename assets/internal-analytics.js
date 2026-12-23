/* Private GA4 dashboard. Called only after successful vault decryption. */
(() => {
  'use strict';
  const ENDPOINT = 'https://script.google.com/a/macros/engr.tu.ac.th/s/AKfycbxX2Ffi9DkPSyfFaJu1T4Cej_6k-QzNBDE5p03jTdU-OdSn0tMnaoRaAVcwClfmL5JT/exec';
  const GA_HOME = 'https://analytics.google.com/analytics/web/#/a421802809p571443691/reports/intelligenthome';
  const SALT = 'mrl:laliphat-lab.github.io:analytics:v1';
  const root = document.querySelector('[data-internal-page]');
  if (!root) return;
  const th = root.dataset.language === 'th';
  const t = (en,thai) => th ? thai : en;
  const hex = bytes => Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
  const make = (tag,cls,value) => { const el=document.createElement(tag); if(cls)el.className=cls;if(value!==undefined)el.textContent=value;return el; };
  const fmt = new Intl.NumberFormat(th ? 'th-TH' : 'en-US');
  const validCount = n => Number.isSafeInteger(n)&&n>=0;
  const originOK = origin => {
    try { const u=new URL(origin); return u.protocol==='https:' && (u.hostname==='script.google.com'||u.hostname==='script.googleusercontent.com'||/^[a-z0-9-]+-script\.googleusercontent\.com$/.test(u.hostname)); }
    catch{return false;}
  };
  const validReport = d => d && [d.total,d.today,d.views,d.users].every(validCount) && typeof d.start==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d.start) &&
    typeof d.asOf==='string' && Number.isFinite(Date.parse(d.asOf)) && Array.isArray(d.countries) && d.countries.length<=300 &&
    d.countries.every(r=>r && typeof r.country==='string' && r.country.length<=120 && validCount(r.sessions));
  let dispose=null;
  function cancel(){ if(dispose)dispose(); dispose=null; }
  async function mount(material,container,isCurrent) {
    cancel();
    let disposed=false, closeRequest=null, token='', verifier='';
    const active=()=>!disposed&&isCurrent()&&!root.querySelector('[data-unlocked-panel]').hidden;
    const panel=make('section','lab-analytics');
    panel.setAttribute('aria-label',t('Website analytics','สถิติการเข้าชมเว็บไซต์'));
    const heading=make('h2','','Website Analytics');
    const sub=make('p','lab-analytics-description',t('Public website traffic across English and Thai pages.','สถิติหน้าสาธารณะทั้งภาษาไทยและอังกฤษ'));
    const refresh=make('button','internal-lock-button',t('Refresh','อัปเดต'));refresh.type='button';refresh.disabled=true;
    const head=make('div','lab-analytics-head');head.append(heading,refresh);
    const status=make('p','lab-analytics-status',t('Loading private statistics…','กำลังโหลดสถิติ…'));status.setAttribute('role','status');
    const results=make('div','lab-analytics-results');
    const fallback=make('a','lab-analytics-link',t('Open Google Analytics (authorized Google account)','เปิด Google Analytics (เฉพาะบัญชีที่มีสิทธิ์)'));
    fallback.href=GA_HOME;fallback.target='_blank';fallback.rel='noopener noreferrer';
    const note=make('p','lab-analytics-note',t('Visits = GA4 sessions, not unique people. Consent, privacy settings, and blockers affect coverage; countries are approximate. Reports may be delayed 24–48 hours. Google sign-in with an authorized Engineering TU account is also required.','ยอดเข้าชมคือจำนวนเซสชัน GA4 ไม่ใช่จำนวนคนที่ไม่ซ้ำ ผู้ไม่ยินยอมหรือใช้ตัวบล็อกอาจไม่ถูกนับ ประเทศเป็นค่าประมาณ รายงานอาจล่าช้า 24–48 ชั่วโมง และต้องเข้าสู่บัญชี Google คณะวิศวกรรมศาสตร์ มธ. ที่ได้รับอนุญาตด้วย'));
    const connect=make('a','lab-analytics-link',t('Connect Engineering TU Google account','เชื่อมบัญชี Google คณะวิศวกรรมศาสตร์ มธ.'));
    connect.href=ENDPOINT;connect.target='_blank';connect.rel='noopener noreferrer';connect.style.marginRight='1rem';
    panel.append(head,sub,status,results,note,connect,fallback);
    container.insertBefore(panel,container.firstChild?.nextSibling || null);
    dispose=()=>{disposed=true;closeRequest?.();closeRequest=null;token='';verifier='';panel.remove();};
    function render(d) {
      const cards=make('div','lab-analytics-cards');
      for(const [name,count] of [[t('Total visits','ยอดเข้าชมสะสม'),d.total],[t("Today's visits",'ยอดเข้าชมวันนี้'),d.today],[t('Total visitors','ผู้เข้าชมสะสม'),d.users],[t('Page views','การเปิดหน้าเว็บ'),d.views]]) {
        const card=make('div','lab-analytics-card');card.append(make('span','',name),make('strong','',fmt.format(count)));cards.append(card);
      }
      const updated=make('p','lab-analytics-note',t('Since ','ตั้งแต่ ')+d.start+' · '+t('Report retrieved ','ดึงรายงาน ')+new Date(d.asOf).toLocaleString(th?'th-TH':'en-GB',{timeZone:'Asia/Bangkok'})+' (ICT)');
      const countryTitle=make('h3','',t('Visits by country','จำนวนเข้าชมแยกตามประเทศ'));
      results.replaceChildren(cards,updated,countryTitle);
      if(!d.countries.length) {
        results.append(make('p','lab-analytics-note',t('No country data has been reported yet.','ยังไม่มีข้อมูลรายประเทศในรายงาน')));
        return;
      }
      const list=make('div','lab-analytics-countries'), sum=d.countries.reduce((n,r)=>n+r.sessions,0), largest=Math.max(1,...d.countries.map(r=>r.sessions));
      const table=make('table','lab-analytics-table');
      const header=make('tr'); for(const h of [t('Country','ประเทศ'),t('Visits','เข้าชม'),t('Share','สัดส่วน')]) { const cell=make('th','',h);cell.scope='col';header.append(cell); }
      const thead=make('thead');thead.append(header);table.append(thead);
      const body=make('tbody');
      for(const r of d.countries) {
        const row=make('tr'), label=make('td'), name=make('span','',r.country==='(not set)'?t('Unknown','ไม่ทราบ'):r.country);
        const bar=make('div','lab-analytics-track'),fill=make('div','lab-analytics-fill');fill.style.width=(100*r.sessions/largest)+'%';bar.append(fill);label.append(name,bar);
        row.append(label,make('td','',fmt.format(r.sessions)),make('td','',sum?(100*r.sessions/sum).toFixed(1)+'%':'0%'));body.append(row);
      }
      table.append(body);list.append(table);results.append(list);
    }
    function request() {
      if(!active()||!token)return;
      closeRequest?.();
      refresh.disabled=true;
      status.textContent=t('Loading private statistics…','กำลังโหลดสถิติ…');
      const nonce=hex(crypto.getRandomValues(new Uint8Array(16)));
      const iframe=document.createElement('iframe');iframe.name='mrl_analytics_'+nonce;iframe.hidden=true;iframe.title='Private analytics request';iframe.referrerPolicy='no-referrer';
      const form=document.createElement('form');form.hidden=true;form.method='POST';form.action=ENDPOINT;form.target=iframe.name;
      for(const [name,value] of Object.entries({action:'stats',nonce,token})){const field=document.createElement('input');field.type='hidden';field.name=name;field.value=value;form.append(field);}
      let timer;
      function cleanup(){clearTimeout(timer);window.removeEventListener('message',handle);form.remove();iframe.remove();if(closeRequest===cleanup)closeRequest=null;}
      function fail(){
        cleanup();
        if(!active())return;
        results.replaceChildren();
        status.textContent=t('Statistics unavailable. Sign in to your Engineering TU Google account, then refresh; the private reporting service may still need activation.','ยังไม่สามารถอ่านสถิติได้ กรุณาเข้าสู่บัญชี Google คณะวิศวกรรมศาสตร์ มธ. แล้วกดอัปเดต หรือระบบรายงานอาจยังรอการเปิดใช้งาน');
        refresh.disabled=false;
      }
      function handle(event) {
        if(!originOK(event.origin))return;
        const value=event.data;
        if(!value||typeof value!=='object'||value.type!=='mrl-analytics-v1'||value.nonce!==nonce)return;
        if(!value.ok||!validReport(value.data)){fail();return;}
        cleanup();
        if(!active())return;
        render(value.data);
        status.textContent='';
        refresh.disabled=false;
      }
      closeRequest=cleanup;window.addEventListener('message',handle);
      document.body.append(iframe,form);
      timer=setTimeout(fail,18000);
      try{form.submit();form.remove();}catch{fail();}
    }
    try {
      const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(SALT),iterations:600000},material,256));
      if(!active()){bits.fill(0);return;}
      token=hex(bits);bits.fill(0);
      if(new URL(location.href).searchParams.get('analytics-setup')==='1'){
        verifier=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
        if(!active())return;
        const setup=make('div','lab-analytics-setup');
        const instructions=make('p','',t('One-time administrator setup: copy the one-way verifier below into the private Apps Script property LAB_ANALYTICS_VERIFIER_V1. Never copy the password or read token.','ตั้งค่าผู้ดูแลครั้งเดียว: คัดลอกค่า verifier แบบทางเดียวด้านล่างไปยัง Script Property ส่วนตัวชื่อ LAB_ANALYTICS_VERIFIER_V1 ห้ามคัดลอกรหัสผ่านหรือ read token'));
        const value=make('input','');value.readOnly=true;value.value=verifier;value.setAttribute('aria-label','Analytics verifier');
        const copy=make('button','internal-lock-button',t('Copy verifier','คัดลอก verifier'));copy.type='button';
        copy.addEventListener('click',async()=>{if(!active())return;try{await navigator.clipboard.writeText(verifier);copy.textContent=t('Copied','คัดลอกแล้ว');}catch{value.select();}});
        setup.append(instructions,value,copy);panel.append(setup);
      }
      refresh.addEventListener('click',request);
      request();
    } catch {
      if(active())status.textContent=t('Unable to authenticate the reporting service.','ไม่สามารถยืนยันสิทธิ์บริการรายงานได้');
    }
  }
  window.mrlPrivateAnalytics={mount,cancel};
})();
