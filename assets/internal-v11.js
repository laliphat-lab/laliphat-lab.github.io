(() => {
  'use strict';
  const root = document.querySelector('[data-internal-page]');
  if (!root) return;
  const form = root.querySelector('[data-unlock-form]');
  const input = root.querySelector('#lab-password');
  const submit = form.querySelector('[type="submit"]');
  const toggle = root.querySelector('[data-toggle-password]');
  const status = root.querySelector('[data-internal-status]');
  const locked = root.querySelector('[data-lock-panel]');
  const open = root.querySelector('[data-unlocked-panel]');
  const title = root.querySelector('[data-internal-title]');
  const content = root.querySelector('[data-internal-content]');
  let sequence = 0;
  const b64 = (value) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
  const resetVisibility = () => {
    input.type = 'password';
    toggle.textContent = toggle.dataset.show;
    toggle.setAttribute('aria-pressed', 'false');
  };

  // Client-side throttling shared by the EN/TH pages within this browser profile.
  // No password, device fingerprint or personal data is stored.
  const THROTTLE_KEY = 'mrl.labInternal.loginThrottle.v1';
  const ATTEMPT_LOCK = 'mrl.labInternal.unlockAttempt.v1';
  let localThrottle = {failed:0, until:0};
  let storageUsable = true;
  let isChecking = false;
  let wasPaused = false;
  let pauseTimer = null;
  const emptyThrottle = () => ({failed:0, until:0});
  function normalizeThrottle(value) {
    return {
      failed:Number.isSafeInteger(value?.failed) && value.failed>=0 ? value.failed : 0,
      until:Number.isFinite(value?.until) && value.until>=0 ? value.until : 0
    };
  }
  function readThrottle() {
    if (storageUsable) {
      try {
        const raw = window.localStorage.getItem(THROTTLE_KEY);
        localThrottle = raw===null ? emptyThrottle() : normalizeThrottle(JSON.parse(raw));
      } catch { storageUsable = false; }
    }
    return {...localThrottle};
  }
  function writeThrottle(value) {
    localThrottle = normalizeThrottle(value);
    if (storageUsable) {
      try { window.localStorage.setItem(THROTTLE_KEY, JSON.stringify(localThrottle)); }
      catch { storageUsable = false; }
    }
  }
  function recordWrongPassword(now=Date.now()) {
    const before=readThrottle();
    const failed=Math.min(Number.MAX_SAFE_INTEGER,before.failed+1);
    // "More than five" = sixth attempt; "more than ten" = eleventh.
    const duration=failed>10 ? 300000 : failed>5 ? 60000 : 0;
    writeThrottle({failed,until:Math.max(before.until,now+duration)});
  }
  function countdown(ms) {
    const seconds=Math.ceil(ms/1000);
    return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  }
  function refreshThrottle() {
    if (pauseTimer!==null) { clearTimeout(pauseTimer); pauseTimer=null; }
    if (locked.hidden) return false;
    const remaining=Math.max(0,readThrottle().until-Date.now());
    const paused=remaining>0;
    input.disabled=submit.disabled=toggle.disabled=paused||isChecking;
    if (paused) {
      wasPaused=true;
      input.value='';
      resetVisibility();
      const message=root.dataset.pause.replace('{time}',countdown(remaining));
      if (status.textContent!==message) status.textContent=message;
      pauseTimer=setTimeout(refreshThrottle,Math.min(remaining,1000));
    } else if (wasPaused) {
      wasPaused=false;
      if (!isChecking) status.textContent=root.dataset.retry;
    }
    return paused;
  }

  function relock(focus = false) {
    sequence++;
    title.textContent = '';
    content.replaceChildren();
    input.value = '';
    resetVisibility();
    isChecking = false;
    status.textContent = '';
    open.hidden = true;
    locked.hidden = false;
    const paused=refreshThrottle();
    if (focus && !paused) input.focus();
  }

  // Funding News contains exclusively public funding announcements; research archive
  // and workspace resources continue to use the original encrypted vault.
  const fundingUrl = new URL('funding-news.json', document.currentScript.src);
  function installInternalTabs(papersPanel, fundingPanel) {
    const th = root.dataset.language === 'th';
    const nav = document.createElement('div');
    nav.className = 'internal-tabs';
    nav.setAttribute('role','tablist');
    nav.setAttribute('aria-label', th ? 'หมวดพื้นที่ภายใน' : 'Lab Internal sections');
    const panels = [papersPanel, fundingPanel];
    const labels = ['Research Papers', 'Funding News'];
    const tabs = labels.map((label,i) => {
      const tab=document.createElement('button');
      tab.type='button'; tab.className='internal-tab'; tab.id='internal-tab-'+i;
      tab.setAttribute('role','tab');
      tab.setAttribute('aria-controls','internal-panel-'+i);
      tab.textContent=label;
      panels[i].id='internal-panel-'+i;
      panels[i].setAttribute('role','tabpanel');
      panels[i].setAttribute('aria-labelledby',tab.id);
      nav.append(tab); return tab;
    });
    function select(index, focus=false) {
      tabs.forEach((tab,i)=>{
        tab.setAttribute('aria-selected',String(i===index));
        tab.tabIndex=i===index?0:-1;
        panels[i].hidden=i!==index;
      });
      if (index===1) loadFundingNews(fundingPanel);
      if (focus) tabs[index].focus();
    }
    tabs.forEach((tab,i)=>{
      tab.addEventListener('click',()=>select(i));
      tab.addEventListener('keydown',(e)=>{
        const next=e.key==='ArrowRight'?(i+1)%2:e.key==='ArrowLeft'?(i+1)%2:e.key==='Home'?0:e.key==='End'?1:null;
        if(next!==null){e.preventDefault();select(next,true);}
      });
    });
    content.append(nav,...panels);
    select(0);
  }

  async function loadFundingNews(panel) {
    if(panel.dataset.loaded==='true'||panel.dataset.loading==='true') return;
    panel.dataset.loading='true';
    const th=root.dataset.language==='th';
    panel.textContent=th?'กำลังโหลดข่าวทุน…':'Loading funding news…';
    try {
      const response=await fetch(fundingUrl,{cache:'no-store', credentials:'omit'});
      if(!response.ok) throw Error('Funding news unavailable');
      const data=await response.json();
      if(!Array.isArray(data.records)||typeof data.asOf!=='string') throw Error('Invalid funding data');
      if(!panel.isConnected) return;
      renderFundingNews(panel,data);
      panel.dataset.loaded='true';
    } catch(error) {
      if(!panel.isConnected) return;
      panel.textContent=th?'ไม่สามารถโหลดข่าวทุนได้ กรุณาลองใหม่':'Funding news could not be loaded. Please try again.';
      const retry=document.createElement('button');
      retry.type='button';retry.className='internal-tab';retry.textContent=th?'ลองใหม่':'Retry';
      retry.addEventListener('click',()=>loadFundingNews(panel));
      panel.append(retry);
    } finally {delete panel.dataset.loading;}
  }

  function renderFundingNews(panel, data) {
    const th=root.dataset.language==='th';
    const make=(tag,cls,text)=>{const el=document.createElement(tag);el.className=cls;if(text)el.textContent=text;return el;};
    const title=make('h2','funding-heading','Funding News');
    const nav=make('div','funding-subtabs','');
    nav.setAttribute('role','tablist');
    nav.setAttribute('aria-label',th?'หมวดแหล่งทุน':'Funding sources');
    const sections=[data.records,Array.isArray(data.internalRecords)?data.internalRecords:[]];
    const panels=sections.map((records,i)=>{
      const section=make('section','funding-subpanel','');
      section.id='funding-subpanel-'+i;
      section.setAttribute('role','tabpanel');
      section.setAttribute('aria-labelledby','funding-subtab-'+i);
      renderFundingSection(section,{...data,records},i===1);
      return section;
    });
    const labels=['External','Internal'];
    const tabs=labels.map((label,i)=>{
      const tab=make('button','internal-tab funding-subtab',label+' ('+sections[i].length+')');
      tab.type='button';tab.id='funding-subtab-'+i;tab.setAttribute('role','tab');
      tab.setAttribute('aria-controls',panels[i].id);nav.append(tab);return tab;
    });
    function select(index,focus=false){
      tabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1;panels[i].hidden=i!==index;});
      if(focus)tabs[index].focus();
    }
    tabs.forEach((tab,i)=>{
      tab.addEventListener('click',()=>select(i));
      tab.addEventListener('keydown',e=>{const next=['ArrowRight','ArrowLeft'].includes(e.key)?1-i:e.key==='Home'?0:e.key==='End'?1:null;if(next!==null){e.preventDefault();select(next,true);}});
    });
    panel.replaceChildren(title,nav,...panels);
    select(0);
  }

  function renderFundingSection(panel, data, internal=false) {
    const th=root.dataset.language==='th';
    const tx=(en,thai)=>th?thai:en;
    const el=(tag,cls='',text='')=>{
      const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;
    };
    const records=data.records.filter(r=>r && typeof r.title==='string' && typeof r.category==='string');
    const value=(r,key)=>!th&&r.en&&typeof r.en[key]==='string'?r.en[key]:r[key];
    const types={research:tx('Direct research','ทุนวิจัยโดยตรง'),researcher:tx('Researcher development / presentation','พัฒนานักวิจัย / นำเสนอผลงาน'),innovation:tx('Innovation business','ธุรกิจนวัตกรรม'), 'award-special':tx('Awards / sector-specific support','รางวัล / ทุนเฉพาะสาขา'),related:tx('Other related schemes','ทุนเกี่ยวเนื่องอื่น')};
    const kind=r=>r.fundingType||r.scope||'related';
    const yearOf=r=>Object.prototype.hasOwnProperty.call(r,'fiscalYear')?(r.fiscalYear==null?'unknown':String(r.fiscalYear)):String(data.fiscalYear||'unknown');
    const yearName=y=>y==='unknown'?tx('Fiscal year not verified','ยังไม่ยืนยันปีงบประมาณ'):tx('FY '+y+' ('+(Number(y)-543)+')','ปีงบประมาณ '+y);
    const years=[...new Set(records.map(yearOf))].sort((a,b)=>a==='unknown'?1:b==='unknown'?-1:Number(b)-Number(a));
    const statusLabels={open:tx('Open at last check','เปิดรับ ณ วันตรวจ'),results:tx('Results published','พบประกาศผล'),pending:tx('Closed / unverified','ปิดรับ / ยังไม่ยืนยัน'),upcoming:tx('Upcoming','ยังไม่เปิด')};
    const summary=el('div','funding-summary');
    const addStat=(label,n)=>{const card=el('div','funding-stat');card.append(el('strong','',String(n)),el('span','',label));summary.append(card);};
    const research=records.filter(r=>r.scope==='research');
    addStat(internal?tx('FY2570 core schemes','กรอบทุนหลัก 2570'):tx('Research opportunities','ทุนวิจัยหลัก'),research.length);
    addStat(tx('Open at last check','เปิดรับ ณ วันตรวจ'),research.filter(r=>r.status==='open').length);
    addStat(tx('Results published','พบประกาศผล'),research.filter(r=>r.status==='results').length);
    addStat(tx('Related funding','ทุนเกี่ยวเนื่อง'),records.length-research.length);
    const heading=el('h3','funding-group-heading',internal?tx('Internal Funding','ทุนภายใน มธ. และคณะวิศวกรรมศาสตร์'):tx('External Funding','ทุนภายนอก'));
    const sub=el('p','funding-subtitle',internal?tx('Thammasat University and Faculty of Engineering · FY2570 and separately marked related schemes · Checked '+(data.internalAsOf||data.asOf),'ทุน มธ. และคณะวิศวกรรมศาสตร์ · ปีงบประมาณ 2570 และรายการเกี่ยวเนื่องที่ระบุปีแยก · ตรวจล่าสุด '+(data.internalAsOf||data.asOf)):tx('Thailand external funding · '+years.map(yearName).join(' / ')+' · Last update '+data.asOf,'ทุนภายนอกประเทศไทย · '+years.map(yearName).join(' / ')+' · อัปเดตล่าสุด '+data.asOf));
    const note=el('p','papers-note',tx('Public-source snapshot; statuses apply to the date checked, not today. Original Thai text remains available where English translation is not yet provided. Individual review dates are shown. Unverified results do not establish that no announcement exists. External funding excludes internal university or FF grants. Check the official call.','ข้อมูลจากประกาศสาธารณะ ณ วันตรวจรายรายการ ไม่ใช่สถานะสด หากไม่พบผลไม่หมายความว่ายังไม่ได้ประกาศ ไม่รวม FF หรือทุนภายในมหาวิทยาลัย ทุนเกี่ยวเนื่องแยกประเภท โปรดตรวจประกาศฉบับเต็ม'));
    if(internal){
      note.textContent=tx('Public announcements from the research administration and faculty. Dates reflect the applicable program and academic/fiscal year; check official notices and institutional deadlines. An unverified result does not mean no result was announced.','สรุปประกาศสาธารณะของ มธ. และคณะ วันส่งคณะอาจเร็วกว่าวันส่งมหาวิทยาลัย รายการที่ยังไม่ยืนยันไม่ถือว่าเปิดรับหรือยังไม่มีผล โปรดตรวจประกาศต้นฉบับ');
      const sourceLinks=el('div','funding-links');
      for(const [url,label] of [['https://research.tu.ac.th/research-grants','TU Research'],['https://engr.tu.ac.th/research/rfengr','Engineering Research'],['https://engr.tu.ac.th/research/rfform',tx('Faculty research grant forms (official index)','แบบฟอร์มทุนคณะวิศวกรรมศาสตร์ (หน้ารวมแบบฟอร์ม)')],[data.internalSourceStatus?.requested,tx('Faculty research grant forms (original link)','แบบฟอร์มทุนคณะวิศวกรรมศาสตร์ (ลิงก์เดิม)')]]){
        if(!url)continue;try{const u=new URL(url);if(u.protocol!=='https:')continue;const a=el('a','',label+' ↗');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';sourceLinks.append(a);}catch{}
      }
      note.append(sourceLinks);
      if(data.internalSourceStatus?.unavailable) note.append(el('span','',tx(' The original forms link could not be verified at the last check; use the official forms index above.',' ลิงก์แบบฟอร์มเดิมยังตรวจสอบการเข้าถึงไม่ได้ ณ รอบล่าสุด โปรดใช้หน้ารวมแบบฟอร์มทางการด้านบน')));
    }
    const controls=el('div','funding-controls');
    function field(label,control){const wrap=el('label','papers-field');wrap.append(el('span','',label),control);controls.append(wrap);return control;}
    const search=field(tx('Search','ค้นหา'),el('input'));search.type='search';search.placeholder=tx('Title, agency, partner…','ชื่อทุน หน่วยงาน พันธมิตร…');
    const year=internal?null:field(tx('Fiscal year','ปีงบประมาณ'),el('select'));const scope=field(tx('Funding type','ประเภททุน'),el('select'));const cat=field(tx('Category','หมวด'),el('select'));const status=field(tx('Status','สถานะ'),el('select'));
    const opt=(select,value,label)=>{const option=el('option','',label);option.value=value;select.append(option);};
    if(year){opt(year,'all',tx('All years','ทุกปี'));years.forEach(y=>opt(year,y,yearName(y)));}
    opt(scope,'all',tx('All','ทั้งหมด'));opt(scope,'research',types.research);opt(scope,'all-related',tx('All related schemes','ทุนเกี่ยวเนื่องทั้งหมด'));for(const k of ['researcher','innovation','award-special','related'])opt(scope,k,types[k]);
    opt(cat,'all',tx('All categories','ทุกหมวด'));
    [...new Set(records.map(r=>r.category))].sort((a,b)=>a.localeCompare(b,'th')).forEach(c=>opt(cat,c,value(records.find(r=>r.category===c),'category')||c));
    opt(status,'all',tx('All statuses','ทุกสถานะ'));Object.entries(statusLabels).forEach(([v,l])=>opt(status,v,l));
    const count=el('p','funding-count');count.setAttribute('aria-live','polite');
    const list=el('div','funding-list');
    const fieldPairs=[['budget',tx('Funding amount','วงเงินทุน')],['round',tx('Call / round','รอบสมัคร')],['opens',tx('Opens','เปิดรับ')],['closes',tx('Deadline (Thailand)','ปิดรับ (เวลาไทย)')],['endorsement',tx('Institution endorsement','รับรองต้นสังกัด')],['expected',tx('Expected result','กำหนดประกาศผล')],['statusDetail',tx('Verified result/status','ผล / สถานะที่ตรวจพบ')],['eligibility',tx('Eligibility','คุณสมบัติผู้สมัคร')],['privateSector',tx('Private sector required?','จำเป็นต้องมีเอกชนหรือไม่')],['partners',tx('Partners / co-funding','พันธมิตร / ร่วมทุน')],['reviewedAt',tx('Last reviewed','วันที่ตรวจสอบ')]];
    function card(r) {
      const article=el('article','funding-card');
      const top=el('div','funding-card-top');
      const badge=el('span','funding-badge',''+(statusLabels[r.status]||statusLabels.pending));badge.dataset.status=r.status;
      top.append(el('p','funding-meta',[value(r,'agency'),value(r,'category'),types[kind(r)]||types.related,...(!internal?[yearName(yearOf(r))]:[])].filter(Boolean).join(' · ')),badge);
      article.append(top,el('h3','',value(r,'title')));
      const details=el('dl','funding-details');
      for(const [key,label] of fieldPairs){
        const item=el('div','funding-field');
        item.append(el('dt','',label),el('dd','',String(value(r,key)||tx('Not verified','ไม่ยืนยัน'))));details.append(item);
      }
      article.append(details);
      if(value(r,'notes'))article.append(el('p','funding-extra',value(r,'notes')));
      const links=el('div','funding-links');
      if(Array.isArray(r.sources))r.sources.forEach((source,i)=>{
        try { const url=new URL(source);if(url.protocol!=='https:')return;
          const a=el('a','',tx('Source ','แหล่งประกาศ ')+String(i+1)+' ↗');a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';links.append(a);
        }catch{}
      });
      if(links.childElementCount)article.append(links);
      return article;
    }
    function draw(){
      const query=search.value.trim().toLocaleLowerCase();
      const order={open:0,upcoming:1,results:2,pending:3};
      const filtered=records.filter(r=>(!year||year.value==='all'||yearOf(r)===year.value)&&(scope.value==='all'||(scope.value==='all-related'?r.scope!=='research':kind(r)===scope.value))&&(cat.value==='all'||r.category===cat.value)&&(status.value==='all'||r.status===status.value)&&(!query||JSON.stringify(r).toLocaleLowerCase().includes(query))).sort((a,b)=>(order[a.status]??4)-(order[b.status]??4));
      count.textContent=filtered.length+' / '+records.length+' '+tx('entries','รายการ');
      list.replaceChildren(...filtered.map(card));
      if(!filtered.length)list.append(el('p','papers-empty',tx('No matching funding news.','ไม่พบทุนตามตัวกรอง')));
    }
    search.addEventListener('input',draw);[year,scope,cat,status].filter(Boolean).forEach(n=>n.addEventListener('change',draw));
    panel.replaceChildren(heading,sub,summary,note,controls,count,list);
    draw();
  }

  function renderVault(payload) {
    const data = payload[root.dataset.language] || payload.en;
    if (!data || typeof data.title !== 'string' || typeof data.description !== 'string' || !Array.isArray(data.resources)) throw new Error('Invalid workspace');
    title.textContent = data.title;
    const description = document.createElement('p');
    description.className = 'internal-lede';
    description.textContent = data.description;
    const list = document.createElement('div');
    list.className = 'internal-resources';
    for (const resource of data.resources) {
      if (typeof resource.title !== 'string') continue;
      const row = document.createElement('div');
      row.className = 'internal-resource';
      const label = document.createElement('h2');
      label.textContent = resource.title;
      row.appendChild(label);
      if (typeof resource.description === 'string') {
        const paragraph = document.createElement('p');
        paragraph.textContent = resource.description;
        row.appendChild(paragraph);
      }
      if (typeof resource.url === 'string') {
        try {
          const url = new URL(resource.url);
          if (url.protocol === 'https:') {
            const a = document.createElement('a');
            a.href = url.href;
            a.textContent = resource.linkLabel || (root.dataset.language === 'th' ? 'เปิด' : 'Open');
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            row.appendChild(a);
          }
        } catch { /* Never render an invalid or untrusted link. */ }
      }
      list.appendChild(row);
    }
    content.replaceChildren(description);
    if (data.resources.length) content.appendChild(list);
    const papersPanel = document.createElement('section');
    const fundingPanel = document.createElement('section');
    fundingPanel.className = 'funding-panel';
    if (payload.researchPapers) papersPanel.appendChild(renderResearch(payload.researchPapers));
    installInternalTabs(papersPanel, fundingPanel);
  }

  // The archive is decrypted only in the browser. Categories are memberships,
  // not exclusive folders; the DOI is the canonical paper identity.
  const ADVANCED_CONTROL = {
    id: 'advanced-control',
    label: {en:'Advanced & Learning-Based Control',th:'การควบคุมขั้นสูงและการควบคุมด้วยการเรียนรู้'}
  };
  const CONTROL_TECHNIQUES = [
    {id:'reinforcement-learning', label:{en:'Reinforcement Learning (RL / DRL)',th:'Reinforcement Learning (RL / DRL)'}, pattern:/\b(?:reinforcement learning|deep rl|drl|soft actor critic|proximal policy optimization|deep deterministic policy gradient|twin delayed ddpg)\b/},
    {id:'mpc', label:{en:'Model Predictive Control (MPC / NMPC)',th:'Model Predictive Control (MPC / NMPC)'}, pattern:/\b(?:model predictive (?:control|capture point control)|nmpc|mpc)\b/},
    {id:'adaptive-robust', label:{en:'Adaptive / Robust / Nonlinear Control',th:'Adaptive / Robust / Nonlinear Control'}, pattern:/\b(?:adaptive|robust|nonlinear|non linear|backstepping|disturbance observer|sliding mode|lyapunov constrained|lyapunov based|h infinity|passivity based)(?: (?:path following|trajectory tracking|motion control|locomotion|feedback|model based))? control\b|\b(?:sliding mode|backstepping control|lyapunov constrained|control barrier function|disturbance observer based control)\b/},
    {id:'optimal-safety', label:{en:'Optimal / Safety-Critical Control',th:'Optimal / Safety-Critical Control'}, pattern:/\b(?:optimal control|optimal trajectory control|trajectory optimization|control barrier functions?|safety critical (?:control|nmpc|mpc)|linear quadratic regulator|lqr|quadratic programming|constrained control)\b/},
    {id:'whole-body', label:{en:'Whole-Body Control',th:'Whole-Body Control'}, pattern:/\bwhole body (?:motion |force |contact |impedance |dynamic |robot |humanoid |loco manipulation |model predictive )?(?:control|motion tracking|motion generation|locomotion|manipulation)\b/},
    {id:'hierarchical', label:{en:'Hierarchical / Task-Level Control',th:'Hierarchical / Task-Level Control'}, pattern:/\b(?:hierarchical (?:control|(?:posture adaptive |cooperative |model based )?(?:navigation|locomotion control|motion planning|task planning|system))|task level control|high level (?:control|decision making)|skill sequencing|multi skill integration)\b/},
    {id:'planning', label:{en:'Autonomous Navigation / Motion Planning',th:'Autonomous Navigation / Motion Planning'}, pattern:/\b(?:path plan(?:ning|ner)|motion plan(?:ning|ner)|task planning|task and motion planning|trajectory planning|footstep planning|obstacle avoidance|autonomous navigation|autonomous motion control|autonomous exploration)\b/},
    {id:'imitation-learning', label:{en:'Imitation Learning / Learning from Demonstration',th:'Imitation Learning / Learning from Demonstration'}, pattern:/\b(?:imitation learning|learning from demonstrations?|learning from human data|behavior(?:al)? cloning|behaviour(?:al)? cloning|from one demonstration)\b/},
    {id:'diffusion-vla', label:{en:'Diffusion Policy / Vision-Language-Action',th:'Diffusion Policy / Vision-Language-Action'}, pattern:/\b(?:diffusion polic(?:y|ies)|diffusion based control|vision language action|vla model|vla polic(?:y|ies))\b/},
    {id:'data-driven', label:{en:'Neural / Data-Driven / Learning-Based Control',th:'Neural / Data-Driven / Learning-Based Control'}, pattern:/\b(?:(?:neural network|neural|learning based|machine learning based|data driven|deep learning based|model free|gaussian process|residual learning) (?:motion |trajectory |robot |feedback |predictive )?control|learn(?:ed|ing) (?:\w+ ){0,3}(?:control polic(?:y|ies)|motion polic(?:y|ies)|locomotion polic(?:y|ies)|trajectory tracking polic(?:y|ies))|liquid network policy|neural network control)\b/},
    {id:'hybrid', label:{en:'Hybrid Model-Based & Learning Control',th:'Hybrid Model-Based & Learning Control'}, pattern:/\b(?:model based (?:control|controller|planning|mpc) (?:\w+ ){0,5}(?:reinforcement learning|learning based|neural network)|(?:mpc|nmpc|model) informed reinforcement learning|residual (?:reinforcement )?learning|learning augmented (?:control|mpc))\b/}
  ];
  const normalText = value => String(value ?? '').normalize('NFKC').replace(/[\u2010-\u2015\u2212-]/g,' ').replace(/\s+/g,' ').toLowerCase();
  const canonicalDoi = value => String(value ?? '').trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,'').toLowerCase();
  const strings = value => Array.isArray(value) ? value.filter(v=>typeof v==='string' && v.trim()) : [];
  function controlTechniques(paper) {
    const title = normalText(paper.title);
    const evidence = normalText([paper.title,paper.summary?.en,...strings(paper.topics)].join(' '));
    // Do not promote a generic learning/perception/sensing paper merely because
    // ML is mentioned in indexed metadata. Require a control or action context.
    const actionContext = /\b(?:control(?:ler|ling)?|actuat(?:ion|or)|locomotion|gait|navigation|navigat(?:e|ing)|motion|path following|trajectory|manipulation|grasp(?:ing)?|balanc(?:e|ing)|planning|obstacle avoidance|robotic skills?|policy|policies|motor primitives?)\b/.test(evidence);
    const learningOnly = new Set(['reinforcement-learning','imitation-learning','diffusion-vla','data-driven','hybrid']);
    return CONTROL_TECHNIQUES.filter(rule=>rule.pattern.test(evidence) &&
      (!learningOnly.has(rule.id) || actionContext || rule.pattern.test(title) && /\b(?:policy|policies|control|motion|navigation|locomotion|manipulation)\b/.test(title))).map(rule=>rule.id);
  }

  const SMART_MATERIALS = {
    id:'smart-materials',
    label:{en:'Smart Composite & Soft Materials',th:'วัสดุผสมอัจฉริยะและวัสดุอ่อน'}
  };
  const MATERIAL_TYPES = [
    {id:'magnetic-particles', label:{en:'Magnetic particle composites',th:'วัสดุผสมอนุภาคแม่เหล็ก'}},
    {id:'mxene', label:{en:'MXene soft composites',th:'วัสดุผสมอ่อน MXene'}},
    {id:'magnetic-mxene', label:{en:'Magnetic–MXene hybrid composites',th:'วัสดุผสมไฮบริด Magnetic–MXene'}}
  ];
  function materialTypes(paper) {
    const evidence=normalText([paper.title,paper.summary?.en,...strings(paper.topics)].join(' '));
    const softMatrix=/\b(?:elastomers?|pdms|polydimethylsiloxane|ecoflex|silicone|rubber|hydrogels?|organogels?|ionogels?|(?:soft|flexible|elastic|stretchable|compliant|phase change) polymer(?:ic|s)?|polyurethane|tpu|sbs|polyacrylamide|polyvinyl alcohol|pva|alginate|gelatin|soft (?:composites?|materials?|matrix|actuators?|robots?|machines?)|stretchable (?:composites?|materials?|films?|fibers?|fibres?|fabrics?|electronics|sensors?|conductors?)|flexible (?:composites?|films?|fibers?|fibres?|fabrics?|substrates?)|conductive (?:composites?|hydrogels?|elastomers?)|textiles?|electronic skin|e skin)\b/.test(evidence);
    const magneticFiller=/\b(?:magnetic (?:micro|nano)?particles?|magnetic fillers?|ferro(?:magnetic|magnet) (?:micro|nano)?particles?|hard magnetic (?:micro|nano)?particles?|soft magnetic (?:micro|nano)?particles?|ndfeb|nd fe b|neodymium iron boron|carbonyl iron|iron oxide(?: (?:micro|nano)?particles?)?|magnetite|maghemite|fe3o4|ferrite(?: (?:micro|nano)?particles?)?|magnetic powder|magnetic (?:liquid metal|droplets?))\b/.test(evidence);
    const explicitMagneticComposite=/\b(?:magnetorheological elastomers?|magnetoactive (?:soft )?(?:elastomers?|composites?|polymers?|hydrogels?)|magnetic (?:soft )?(?:elastomers?|polymer composites?|hydrogels?|elastomer composites?|composite elastomers?)|ferromagnetic (?:soft )?(?:composites?|elastomers?)|magnetic particle (?:filled|reinforced) (?:elastomers?|polymers?))\b/.test(evidence);
    const mxene=/\b(?:mxenes?|ti3c2(?:tx)?|ti 3 c 2(?: t x)?|ti2c(?:tx)?)\b/.test(evidence);
    // A reference to a magnetic field alone, or MXene in an unrelated
    // electrochemical/bulk material, is not sufficient for this category.
    const magnetic=(magneticFiller&&softMatrix)||explicitMagneticComposite;
    const mxeneSoft=mxene&&softMatrix;
    const types=[];
    if(magnetic) types.push('magnetic-particles');
    if(mxeneSoft) types.push('mxene');
    if(magnetic&&mxeneSoft) types.push('magnetic-mxene');
    return types;
  }

  const ABSTRACT_KEYS = ['what','where','why','how'];
  const hasAbstractReview = review => {
    if (!review || typeof review.sourceUrl !== 'string' || typeof review.sourceLabel !== 'string' || !review.sourceLabel.trim() ||
        typeof review.reviewedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(review.reviewedAt)) return false;
    try { if (new URL(review.sourceUrl).protocol !== 'https:') return false; } catch { return false; }
    return ABSTRACT_KEYS.every(key => ['en','th'].every(lang => typeof review.fields?.[key]?.[lang] === 'string' && review.fields[key][lang].trim()));
  };

  // Local, transparent concept expansion: no search text or vault data leaves the browser.
  // Curated aliases are not embeddings or a generative AI model.
  const SEARCH_CONCEPTS = [["magnetic actuation",["magnetic actuation","magnetic field","magnetic robot","magnetic micro","magnetic nano","magnetic milli","magnetic soft","magnetically actuated","magnetic steering","electromagnetic actuation","magnetically driven","magnetoactive","magnetic propulsion","แม่เหล็ก","สนามแม่เหล็ก","ขับเคลื่อนด้วยแม่เหล็ก","magnetic","magnetically","magnetic microrobot","magnetic nanoparticle","magnetic microswimmer","magnetic nanorobot","magnetic millirobot"]],["miniature robots",["microrobot","micro robot","microbot","microswimmer","micro swimmer","nanorobot","nano robot","nanobot","millirobot","milli robot","miniature robot","small scale robot","ไมโครโรบอต","ไมโครโรบอท","ไมโครหุ่นยนต์","นาโนโรบอต","นาโนโรบอท","หุ่นยนต์ขนาดเล็ก","หุ่นยนต์จิ๋ว"]],["drug delivery",["drug delivery","drug transport","targeted therapy","targeted delivery","therapeutic delivery","drug carrier","liquid drug","drug payload","นำส่งยา","ส่งยา","ขนส่งยา","พายา","รักษาแบบเจาะจง","รักษาเฉพาะจุด"]],["controlled release",["drug release","controlled release","on demand release","release on demand","cargo release","payload release","squeeze to release","release mechanism","releasing drugs","ปล่อยยา","ปลดปล่อยยา","ควบคุมการปล่อย","ปล่อยสาร","ปล่อยของเหลว"]],["navigation",["autonomous navigation","path planning","motion planning","path following","path planner","trajectory planning","route planning","waypoint","obstacle avoidance","collision avoidance","นำทาง","วางแผนเส้นทาง","หลบสิ่งกีดขวาง","ติดตามเส้นทาง"]],["image feedback",["visual servoing","vision based","vision guided","visual feedback","image based","camera feedback","image feedback","microscope image","image processing","machine vision","computer vision","กล้อง","ภาพป้อนกลับ","การมองเห็น","ประมวลผลภาพ"]],["depth tracking",["depth estimation","depth feedback","axial position","3d navigation","three dimensional navigation","3d tracking","depth regulation","ความลึก","นำทางสามมิติ","ตำแหน่งสามมิติ"]],["feedback control",["closed loop","feedback control","feedback controller","closed loop control","วงปิด","ป้อนกลับ"]],["predictive control",["model predictive control","mpc","nmpc","การควบคุมเชิงทำนาย","ควบคุมแบบทำนาย"]],["reinforcement learning",["reinforcement learning","deep rl","drl","soft actor critic","proximal policy optimization","ddpg","ppo","การเรียนรู้แบบเสริมกำลัง","การเรียนรู้แบบเสริมแรง"]],["imitation learning",["imitation learning","learning from demonstration","behavior cloning","behaviour cloning","เลียนแบบ","เรียนรู้จากการสาธิต"]],["vision language action",["vision language action","vision language model","vla","vlm","diffusion policy","โมเดลภาษาและภาพ","โมเดลภาพภาษา","โมเดลภาพและภาษา"]],["legged robots",["quadruped","four legged robot","four legged","robot dog","หุ่นยนต์สี่ขา","สุนัขหุ่นยนต์","หุ่นยนต์สี่ขา"]],["humanoid robots",["humanoid","bipedal robot","biped robot","anthropomorphic robot","หุ่นยนต์ฮิวแมนนอยด์","หุ่นยนต์คล้ายมนุษย์","หุ่นยนต์สองขา"]],["robot manipulation",["manipulation","pick and place","object handling","grasping","grasp","หยิบจับ","จับวัตถุ","จัดการวัตถุ","หยิบวาง"]],["soft robot",["soft robot","soft robotics","compliant robot","soft actuator","soft machine","หุ่นยนต์อ่อนตัว","หุ่นยนต์นิ่ม","หุ่นยนต์แบบอ่อน","หุ่นยนต์อ่อน"]],["soft gripper",["soft gripper","compliant gripper","adaptive gripper","soft robotic gripper","flexible gripper","กริปเปอร์อ่อน","กริปเปอร์นิ่ม","มือจับอ่อน","อุปกรณ์จับยึดอ่อน"]],["bioinspired",["bioinspired","bio inspired","biomimetic","biomimicry","biologically inspired","animal inspired","เลียนแบบธรรมชาติ","เลียนแบบสิ่งมีชีวิต","ชีวเลียนแบบ","เลียนแบบสัตว์"]],["underwater robotics",["underwater robot","aquatic robot","underwater locomotion","aquatic locomotion","underwater swimmer","หุ่นยนต์ใต้น้ำ","ใต้น้ำ","ว่ายน้ำ"]],["swarm robotics",["swarm robotics","robot swarm","nanoparticle swarm","microrobot swarm","microswarm","collective manipulation","collective motion","ฝูงหุ่นยนต์","หุ่นยนต์ฝูง","ฝูงอนุภาค"]],["wearable sensing",["wearable","wearable sensor","electronic skin","e skin","smart textile","wearable electronics","เซนเซอร์สวมใส่","อุปกรณ์สวมใส่","ผิวหนังอิเล็กทรอนิกส์","เสื้อผ้าอัจฉริยะ"]],["edge AI",["edge ai","edge computing","tinyml","on device","embedded ai","edge intelligence","ai บนอุปกรณ์","ประมวลผลบนอุปกรณ์"]],["tactile sensing",["tactile sensing","tactile sensor","touch sensor","haptic sensing","สัมผัส","เซนเซอร์สัมผัส"]],["flexible sensing",["flexible sensor","stretchable sensor","strain sensor","pressure sensor","piezoresistive","flexible electronics","เซนเซอร์ยืดหยุ่น","เซนเซอร์ความเครียด","เซนเซอร์แรงกด"]],["MXene",["mxene","ti3c2tx","ti3c2","ti 3 c 2","เอ็มซีน"]],["magnetic composite",["magnetic composite","magnetoactive composite","magnetic particles","magnetic particle","magnetic filler","ndfeb","neodymium iron boron","fe3o4","magnetite","carbonyl iron","วัสดุผสมแม่เหล็ก","อนุภาคแม่เหล็ก"]],["elastomer matrix",["elastomer","pdms","silicone","ecoflex","rubber","hydrogel","soft polymer","ซิลิโคน","พอลิเมอร์อ่อน","ยาง","ไฮโดรเจล"]],["thrombolysis",["thrombolysis","blood clot","clot dissolution","fibrinolysis","ลิ่มเลือด","สลายลิ่มเลือด"]],["hyperthermia",["hyperthermia","magnetic heating","alternating magnetic field","amf","thermal therapy","ความร้อนแม่เหล็ก","ทำลายด้วยความร้อน","ความร้อนบำบัด"]],["ultrasound",["ultrasound","ultrasonic","acoustic actuation","acoustically driven","อัลตราซาวด์","อัลตราโซนิก"]],["rehabilitation",["rehabilitation","assistive device","exoskeleton","prosthesis","orthosis","ฟื้นฟู","อุปกรณ์ช่วยเหลือ","โครงกระดูกภายนอก"]],["medical imaging",["endoscope","endoscopic","ultrasound imaging","medical imaging","imaging feedback","fluoroscopy","mri","การถ่ายภาพทางการแพทย์","กล้องส่องตรวจ","ส่องกล้อง"]],["vision assistance",["visual impairment","visually impaired","blindness","blind people","assistive vision","ผู้พิการทางสายตา","คนตาบอด","ช่วยการมองเห็น"]],["obstacle perception",["obstacle detection","object detection","environment perception","depth camera","lidar","ตรวจจับสิ่งกีดขวาง","ตรวจจับวัตถุ","รับรู้สภาพแวดล้อม"]],["optimization",["optimization","optimisation","optimal control","trajectory optimization","inverse design","การหาค่าเหมาะสม","การออกแบบย้อนกลับ"]]];
  const searchNormalize = value => String(value??'').normalize('NFKC').toLocaleLowerCase().replace(/[\u2010-\u2015\u2212-]/g,' ').replace(/[^\p{L}\p{M}\p{N}./+]+/gu,' ').replace(/\s+/g,' ').trim();
  const aliasPatterns=new Map();
  const searchAlias = (text,alias) => {
    if (/[\u0E00-\u0E7F]/.test(alias)) return text.includes(alias);
    if(aliasPatterns.has(alias))return aliasPatterns.get(alias).test(text);
    const escaped=alias.replace(/[.*+?^${}()|[\]\\]/g,'\\  function prepareArchive(archive) {');
    const pattern=new RegExp('(?:^|[^a-z0-9])'+escaped+'(?:s|es|ed|ing)?(?=$|[^a-z0-9])','i');
    if(aliasPatterns.size<2048)aliasPatterns.set(alias,pattern);
    return pattern.test(text);
  };
  const CONCEPT_INDEX = SEARCH_CONCEPTS.map(([label,aliases]) => ({label,aliases:[...new Set([label,...aliases].map(searchNormalize))]}));
  const EN_SEARCH_STOP = new Set('a an the and or for to of on in with by from as is are be can could using use that which how what where find papers articles paper research study about related show me robot robots robotic robotics system systems methods method based approach development design novel new applications application'.split(' '));
  function compileRelatedQuery(value) {
    const text=searchNormalize(value);
    const concepts=CONCEPT_INDEX.filter(x=>x.aliases.some(a=>searchAlias(text,a)));
    // Cover known conceptual phrases, while preserving unmatched user terms for ranking.
    let residual=text;
    for(const c of concepts) for(const alias of [...c.aliases].sort((a,b)=>b.length-a.length)) {
      if (searchAlias(residual,alias)) residual=residual.replaceAll(alias,' ');
    }
    const words=[...new Set(residual.match(/[a-z0-9][a-z0-9./+]{1,}/g)||[])].filter(w=>!EN_SEARCH_STOP.has(w));
    if(!concepts.length && /[\u0E00-\u0E7F]/.test(residual)) {
      const thai=residual.match(/[\u0E00-\u0E7F]+/g)||[];
      const filler=new Set(['ที่','และ','หรือ','ของ','เกี่ยวกับ','สำหรับ','งานวิจัย','บทความ','ช่วย','สามารถ','ใช้','ต้องการ','หา','ค้นหา','หุ่นยนต์']);
      try { const seg=new Intl.Segmenter('th',{granularity:'word'}); for(const part of thai) for(const item of seg.segment(part)) if(item.isWordLike&&item.segment.length>2&&!filler.has(item.segment))words.push(item.segment); }
      catch { for(const part of thai) if(part.length>2&&!filler.has(part))words.push(part); }
    }
    return {text,concepts,words:[...new Set(words)]};
  }
  function relatedScore(paper,q) {
    if(!q.text)return 0;
    const text=paper.relatedText, title=paper.relatedTitle;
    if(!text)return -1;
    const exact=paper.needle.includes(q.text)?12:0;
    const found=q.concepts.filter(c=>paper.relatedConcepts.has(c.label));
    const literal=q.words.filter(w=>searchAlias(text,w));
    const titleHits=found.filter(c=>c.aliases.some(a=>searchAlias(title,a))).length;
    const titleWords=literal.filter(w=>searchAlias(title,w)).length;
    if(q.concepts.length) {
      const minimum=q.concepts.length<=2?q.concepts.length:Math.ceil(q.concepts.length*0.67-0.01);
      if(found.length<minimum&&!exact)return -1;
      // Core concept coverage outranks partial matches; literal terms and title hits break ties.
      return exact+found.length*20+titleHits*5+literal.length*4+titleWords*2;
    }
    if(!q.words.length)return exact?exact:-1;
    if(literal.length<Math.ceil(q.words.length*0.6)&&!exact)return -1;
    return exact+literal.length*9+titleWords*5;
  }
  function advancedKeywordMatches(needle,value) {
    // Traditional keyword AND, optional OR alternatives, NOT / -word exclusions and quotes.
    const tokens=value.match(/-?"[^"]*"|[^\s"]+/g)||[];
    let groups=[[]],exclude=false,invalid=false;
    for(let token of tokens) {
      if(token==='OR'){if(!groups[groups.length-1].length)invalid=true; groups.push([]);exclude=false;continue;}
      if(token==='AND')continue;
      if(token==='NOT'){exclude=true;continue;}
      if(token.startsWith('-')&&token.length>1){exclude=true;token=token.slice(1);}
      const term=token.replace(/^"|"$/g,'').toLocaleLowerCase();if(term)groups[groups.length-1].push({term,exclude});exclude=false;
    }
    if(invalid||exclude||groups.some(g=>!g.length)&&tokens.length)return false;
    return groups.some(g=>g.every(x=>x.exclude?!needle.includes(x.term):needle.includes(x.term)));
  }

  function prepareArchive(archive) {
    const all = new Map();
    const categories = new Map();
    const eligible = p => p && Number.isInteger(p.year) && p.year >= archive.startYear && p.year <= archive.endYear &&
      (p.rankings?.scopus?.quartile === 'Q1' || p.rankings?.jcr?.quartile === 'Q1') &&
      !/elsevier|mdpi/i.test(p.publisher || '') && !/^10\.(1016|3390)\//i.test(canonicalDoi(p.doi)) &&
      typeof p.title === 'string' && typeof p.doi === 'string' && canonicalDoi(p.doi);
    for (const category of archive.categories) {
      if (typeof category.id!=='string' || category.id==='all' || !Array.isArray(category.papers)) continue;
      if (!categories.has(category.id)) categories.set(category.id,{...category, papers:[]});
      for(const p of category.papers.filter(eligible)) {
        const id = canonicalDoi(p.doi);
        let paper = all.get(id);
        if (!paper) {
          paper = {...p, topics:strings(p.topics), categoryIds:[], techniqueIds:[], materialIds:[]};
          all.set(id,paper);
        } else {
          paper.topics = [...new Set([...paper.topics,...strings(p.topics)])];
          // Keep verified correspondence if a duplicate entry is incomplete.
          if (strings(p.correspondingAuthors).length > strings(paper.correspondingAuthors).length) {
            paper.correspondingAuthors = p.correspondingAuthors;
            paper.correspondingAuthorSource = p.correspondingAuthorSource;
          }
          if (!paper.summary?.en && p.summary?.en) paper.summary = p.summary;
          if (hasAbstractReview(p.abstract5w1h) && (!hasAbstractReview(paper.abstract5w1h) || p.abstract5w1h.reviewedAt > paper.abstract5w1h.reviewedAt)) paper.abstract5w1h = p.abstract5w1h;
        }
        if (!paper.categoryIds.includes(category.id)) paper.categoryIds.push(category.id);
      }
    }
    if (!categories.has(ADVANCED_CONTROL.id)) categories.set(ADVANCED_CONTROL.id,{...ADVANCED_CONTROL,papers:[]});
    // A saved/manual membership is retained; future archive updates are also
    // tagged automatically on every unlock without modifying the encrypted data.
    categories.get(ADVANCED_CONTROL.id).label = ADVANCED_CONTROL.label;
    if (!categories.has(SMART_MATERIALS.id)) categories.set(SMART_MATERIALS.id,{...SMART_MATERIALS,papers:[]});
    categories.get(SMART_MATERIALS.id).label=SMART_MATERIALS.label;
    for(const paper of all.values()) {
      paper.techniqueIds = controlTechniques(paper);
      if (paper.techniqueIds.length && !paper.categoryIds.includes(ADVANCED_CONTROL.id)) paper.categoryIds.push(ADVANCED_CONTROL.id);
      paper.materialIds=materialTypes(paper);
      if(paper.materialIds.length && !paper.categoryIds.includes(SMART_MATERIALS.id)) paper.categoryIds.push(SMART_MATERIALS.id);
      const materialLabels=MATERIAL_TYPES.filter(rule=>paper.materialIds.includes(rule.id)).flatMap(rule=>[rule.label.en,rule.label.th]);
      const categoryLabels = paper.categoryIds.flatMap(id=>[categories.get(id)?.label?.en,categories.get(id)?.label?.th]);
      const techniqueLabels = CONTROL_TECHNIQUES.filter(rule=>paper.techniqueIds.includes(rule.id)).flatMap(rule=>[rule.label.en,rule.label.th]);
      paper.needle = [paper.title,paper.journal,paper.publisher,paper.doi,paper.year,paper.summary?.en,paper.summary?.th,...paper.topics,...(hasAbstractReview(paper.abstract5w1h) ? ABSTRACT_KEYS.flatMap(key => [paper.abstract5w1h.fields[key].en,paper.abstract5w1h.fields[key].th]) : []),...strings(paper.correspondingAuthors),...categoryLabels,...techniqueLabels,...materialLabels].join(' ').toLocaleLowerCase();
      paper.relatedText=searchNormalize(paper.needle);
      paper.relatedTitle=searchNormalize(paper.title);
      paper.relatedConcepts=new Set(CONCEPT_INDEX.filter(c=>c.aliases.some(a=>searchAlias(paper.relatedText,a))).map(c=>c.label));
      for(const id of paper.categoryIds) categories.get(id)?.papers.push(paper);
    }
    return {all,prepared:[...categories.values()]};
  }

  function renderResearch(archive) {
    if (archive.version !== 2 || !Array.isArray(archive.categories)) throw new Error('Invalid paper archive');
    const th = root.dataset.language === 'th';
    const t = (en, thai) => th ? thai : en;
    const local = (value) => value?.[th ? 'th' : 'en'] || value?.en || '';
    const create = (tag, cls, value) => {
      const el = document.createElement(tag);
      if (cls) el.className = cls;
      if (value !== undefined) el.textContent = value;
      return el;
    };
    const external = (href, label, cls) => {
      try {
        const url = new URL(href);
        if (url.protocol !== 'https:') return null;
        const a = create('a', cls, label);
        a.href = url.href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        return a;
      } catch { return null; }
    };
    const appendLink = (parent, href, label, cls) => {
      const link = external(href, label, cls);
      if (link) parent.append(link);
    };
    const archiveSection = create('section', 'papers-archive');
    const heading = create('div', 'papers-heading');
    const intro = create('div');
    intro.append(create('h2', '', 'Research Papers'));
    intro.append(create('p', '', t('Journal research and reviews · ' + archive.startYear + '–' + archive.endYear, 'บทความวิจัยและบทความทบทวนในวารสาร · ' + archive.startYear + '–' + archive.endYear)));
    const {all,prepared} = prepareArchive(archive);
    const countBlock = create('div', 'papers-total');
    countBlock.append(create('strong', '', all.size.toLocaleString()), create('span', '', t('unique papers','บทความไม่ซ้ำ')));
    heading.append(intro, countBlock);
    archiveSection.append(heading);
    const note = create('p', 'papers-note', t(
      'Expanded, partial collection; excludes Elsevier and MDPI. At least one Q1 is required. Scopus (CiteScore) and JCR (JIF) show the best publicly verifiable journal quartile for the rank year shown, not the publication year. Linked public ranking sources are not direct subscription exports. Updated ' + archive.updated + '.',
      'คลังฉบับขยาย (ยังไม่ครอบคลุมทั้งหมด) ไม่รวม Elsevier และ MDPI คัดวารสารที่เป็น Q1 อย่างน้อยหนึ่งฐาน แสดงควอไทล์ที่ดีที่สุดของ Scopus (CiteScore) และ JCR (JIF) ตามปีอันดับที่ตรวจสอบได้ ไม่ใช่อันดับในปีตีพิมพ์ อ้างอิงข้อมูลอันดับสาธารณะ ไม่ใช่ผลส่งออกโดยตรงจากฐานสมาชิก อัปเดต ' + archive.updated + '.'
    ));
    archiveSection.append(note);
    const reviewedCount = [...all.values()].filter(p => hasAbstractReview(p.abstract5w1h)).length;
    archiveSection.append(create('p','papers-review-progress',t(
      'Take-home message: 3W1H — '+reviewedCount.toLocaleString()+' of '+all.size.toLocaleString()+' unique papers reviewed. Abstract-only summaries; not full-text reviews.',
      'Take-home message: 3W1H — '+reviewedCount.toLocaleString()+' / '+all.size.toLocaleString()+' บทความไม่ซ้ำ · สรุปจากบทคัดย่อ ไม่ใช่การอ่านฉบับเต็ม'
    )));
    if (archive.method) archiveSection.append(create('p', 'papers-note', local(archive.method)));
    if (archive.correspondingAuthorMethod) {
      const named=Array.from(all.values()).filter(p=>p.correspondingAuthors?.length).length;
      archiveSection.append(create('p','papers-author-note',local(archive.correspondingAuthorMethod)+' '+t('Correspondence metadata found for '+named.toLocaleString()+' of '+all.size.toLocaleString()+' papers.','พบข้อมูลชื่อผู้ประสานงาน '+named.toLocaleString()+' จาก '+all.size.toLocaleString()+' บทความ')));
    }
    const quick = create('div','papers-quick');
    quick.append(create('h3','papers-quick-label',t('Find by publisher or journal','เลือกตามสำนักพิมพ์หรือวารสาร')));
    const quickGrid = create('div','papers-quick-grid');
    const quickButtons = [];
    for (const [name,key,label] of [['IEEE','publisher','IEEE'],['Springer Nature','publisher','Springer Nature'],['Wiley','publisher','Wiley'],['Science Robotics','journal','Science Robotics'],['Nature Machine Intelligence','journal','Nature Machine Intelligence'],['Advanced Intelligent Systems','journal','Advanced Intelligent Systems']]) {
      const b = create('button','papers-quick-button');
      b.type='button'; b.dataset.filterKey=key; b.dataset.filterValue=name;
      const n = Array.from(all.values()).filter(p=>p[key]===name).length;
      b.append(create('span','',label),create('strong','',String(n)));
      b.setAttribute('aria-pressed','false');
      quickButtons.push(b); quickGrid.append(b);
    }
    quick.append(quickGrid); archiveSection.append(quick);
    const layout = create('div', 'papers-layout');
    const nav = create('nav', 'papers-categories');
    nav.setAttribute('aria-label', t('Research categories', 'หมวดงานวิจัย'));
    const categoryLabelById = new Map(prepared.map(c=>[c.id,c.label]));
    const techniqueWrap = create('label','papers-field papers-technique-field');
    techniqueWrap.append(create('span','',t('Control technique','เทคนิคการควบคุม')));
    const techniqueSelect = create('select','');
    for(const [id,label] of [['',t('All techniques','ทุกเทคนิค')],...CONTROL_TECHNIQUES.map(r=>[r.id,local(r.label)])]) {
      const option=create('option','',label); option.value=id; techniqueSelect.append(option);
    }
    techniqueWrap.append(techniqueSelect);
    const materialWrap=create('label','papers-field papers-technique-field papers-material-field');
    materialWrap.append(create('span','',t('Smart material type','ชนิดวัสดุผสมอัจฉริยะ')));
    const materialSelect=create('select','');
    for(const [id,label] of [['',t('All material types','วัสดุทุกชนิด')],...MATERIAL_TYPES.map(r=>[r.id,local(r.label)])]) {
      const option=create('option','',label); option.value=id; materialSelect.append(option);
    }
    materialWrap.append(materialSelect);
    const area = create('div', 'papers-results');
    const controls = create('div', 'papers-controls');
    const searchWrap = create('label','papers-field');
    searchWrap.append(create('span','',t('Search papers','ค้นหาบทความ')));
    const search = create('input','');
    search.type = 'search';
    search.placeholder = t('Title, journal, DOI, corresponding author or topic','ชื่อเรื่อง วารสาร DOI ชื่อ Corresponding Author หรือหัวข้อ');
    searchWrap.classList.add('papers-search-field');
    searchWrap.append(search);
    const modeWrap=create('label','papers-field');
    modeWrap.append(create('span','',t('Search mode','รูปแบบการค้นหา')));
    const searchMode=create('select','');
    for(const [value,label] of [['keyword',t('Keyword / Boolean','คำค้นและ Boolean')],['related',t('Semantic · related concepts','เชิงความหมาย · คำศัพท์ที่เกี่ยวข้อง')]]) {
      const option=create('option','',label);option.value=value;searchMode.append(option);
    }
    modeWrap.append(searchMode);
    const searchHint=create('p','papers-search-hint');
    searchHint.id='papers-search-hint';
    search.setAttribute('aria-describedby',searchHint.id);
    function updateSearchHint(){
      const related=searchMode.value==='related';
      search.placeholder=related?t('Example: magnetic robot for targeted drug release','เช่น หุ่นยนต์แม่เหล็กนำส่งยาและปล่อยยา'):t('Title, journal, DOI, corresponding author or topic','ชื่อเรื่อง วารสาร DOI ชื่อ Corresponding Author หรือหัวข้อ');
      searchHint.textContent=related?t('Related concepts: matches Thai/English robotics terminology and ranks by relevance. Local dictionary-based search, not an AI model. Some results may match only part of the query.','ค้นหาคำศัพท์หุ่นยนต์ที่มีความหมายใกล้เคียงทั้งไทยและอังกฤษ เรียงตามความเกี่ยวข้อง ใช้พจนานุกรมในเบราว์เซอร์ ไม่ใช่โมเดล AI บางผลลัพธ์อาจตรงเพียงบางส่วนของโจทย์'):t('All words must match. Use "exact phrase", uppercase OR, AND, NOT, or -word.','ทุกคำต้องตรงกัน ใช้ "วลีตรงกัน", OR, AND, NOT (ตัวพิมพ์ใหญ่) หรือ -คำที่ไม่ต้องการ');
    }
    updateSearchHint();
    const yearWrap = create('label','papers-field');
    yearWrap.append(create('span','',t('Publication year','ปีตีพิมพ์')));
    const years = create('select','');
    const addOption = (value, label) => {
      const o = create('option','',label);
      o.value = value;
      years.append(o);
    };
    addOption('', t('All years','ทุกปี'));
    for (let year=archive.endYear; year>=archive.startYear; year--) addOption(String(year), String(year));
    yearWrap.append(years);
    const rankWrap = create('label','papers-field');
    rankWrap.append(create('span','',t('Ranking filter','กรองอันดับวารสาร')));
    const rankSelect = create('select','');
    for(const [value,label] of [['',t('All qualifying papers','Q1 อย่างน้อยหนึ่งฐาน')],['scopus','Scopus Q1'],['jcr','JCR Q1'],['both',t('Q1 in both databases','Q1 ทั้งสองฐาน')]]) {
      const option=create('option','',label); option.value=value; rankSelect.append(option);
    }
    rankWrap.append(rankSelect);
    const publisherWrap=create('label','papers-field');
    publisherWrap.append(create('span','',t('Publisher','สำนักพิมพ์')));
    const publisherSelect=create('select','');
    publisherWrap.append(publisherSelect);
    const journalWrap=create('label','papers-field');
    journalWrap.append(create('span','',t('Journal','วารสาร')));
    const journalSelect=create('select','');
    journalWrap.append(journalSelect);
    const allPapers=Array.from(all.values());
    function fillOptions(select, values, anyLabel){
      const current=select.value;
      select.replaceChildren();
      const any=create('option','',anyLabel);any.value='';select.append(any);
      for(const value of Array.from(new Set(values)).sort((a,b)=>a.localeCompare(b))){
        const option=create('option','',value);option.value=value;select.append(option);
      }
      if(Array.from(select.options).some(o=>o.value===current)) select.value=current;
    }
    fillOptions(publisherSelect,allPapers.map(p=>p.publisher),t('All publishers','ทุกสำนักพิมพ์'));
    function updateJournals(){
      fillOptions(journalSelect,allPapers.filter(p=>!publisherSelect.value||p.publisher===publisherSelect.value).map(p=>p.journal),t('All journals','ทุกวารสาร'));
    }
    updateJournals();
    const clear = create('button','papers-clear',t('Clear filters','ล้างตัวกรอง'));
    clear.type='button';
    controls.append(searchWrap,modeWrap,searchHint,yearWrap,rankWrap,publisherWrap,journalWrap,clear);
    const resultHeading = create('div','papers-result-heading');
    const selectedTitle = create('h3','');
    const count = create('p','papers-count');
    count.setAttribute('aria-live','polite');
    resultHeading.append(selectedTitle,count);
    const list = create('div','papers-list');
    const pager = create('div','papers-pagination');
    const previous = create('button','papers-page-button',t('Previous','ก่อนหน้า'));
    previous.type='button';
    const next = create('button','papers-page-button',t('Next','ถัดไป'));
    next.type='button';
    const pageLabel = create('span','');
    pager.append(previous,pageLabel,next);
    area.append(controls,resultHeading,list,pager);
    layout.append(nav,area);
    archiveSection.append(layout);
    const sortPapers = papers => papers.slice().sort((a,b) => b.year-a.year || a.title.localeCompare(b.title));
    const groups = [{id:'all', label:{en:'All papers',th:'บทความทั้งหมด'}, papers:sortPapers(Array.from(all.values()))},
      ...prepared.map(c=>({...c,papers:sortPapers(c.papers)}))];
    const buttons = new Map();
    let selected = groups[0], page=1, pageCount=1;
    const pageSize = 25;
    function render() {
      const query=search.value.trim();
      const related=searchMode.value==='related' && Boolean(query);
      const compiled=related?compileRelatedQuery(query):null;
      const scores=new Map();
      if(related)for(const p of all.values())scores.set(canonicalDoi(p.doi),relatedScore(p,compiled));
      const selectedYear = years.value;
      const rankMatch = (p) => {
        const scopus = p.rankings?.scopus?.quartile === 'Q1', jcr = p.rankings?.jcr?.quartile === 'Q1';
        return rankSelect.value==='both' ? scopus && jcr : rankSelect.value==='scopus' ? scopus : rankSelect.value==='jcr' ? jcr : scopus || jcr;
      };
      const matches = p=>rankMatch(p) && (!techniqueSelect.value || p.techniqueIds.includes(techniqueSelect.value)) && (!materialSelect.value||p.materialIds.includes(materialSelect.value)) && (!selectedYear || String(p.year)===selectedYear) && (!publisherSelect.value || p.publisher===publisherSelect.value) && (!journalSelect.value || p.journal===journalSelect.value) && (related?scores.get(canonicalDoi(p.doi))>=0:advancedKeywordMatches(p.needle,query));
      const results = selected.papers.filter(matches);
      if(related)results.sort((a,b)=>scores.get(canonicalDoi(b.doi))-scores.get(canonicalDoi(a.doi))||b.year-a.year||a.title.localeCompare(b.title));
      for(const group of groups) buttons.get(group.id)?.querySelector('.papers-category-count')?.replaceChildren(String(group.papers.filter(matches).length));
      for(const b of quickButtons){
        const active=b.dataset.filterKey==='publisher' ? publisherSelect.value===b.dataset.filterValue&&!journalSelect.value : journalSelect.value===b.dataset.filterValue;
        b.setAttribute('aria-pressed',String(active));
      }
      pageCount = Math.max(1,Math.ceil(results.length/pageSize));
      page = Math.min(pageCount,Math.max(page,1));
      selectedTitle.textContent = local(selected.label);
      count.textContent = t(results.length.toLocaleString()+' matching papers · '+(related?'Relevance first':'Newest first'), 'พบ '+results.length.toLocaleString()+' บทความ · '+(related?'เรียงตามความเกี่ยวข้อง':'เรียงปีใหม่ไปเก่า'));
      const fragment = document.createDocumentFragment();
      if (!results.length) fragment.append(create('p','papers-empty',t('No papers match these filters. Adjust your selection or clear the filters.','ไม่พบบทความที่ตรงกับตัวกรอง ลองเปลี่ยนเงื่อนไขหรือล้างตัวกรอง')));
      let lastYear = null;
      for (const paper of results.slice((page-1)*pageSize,page*pageSize)) {
        if (!related && paper.year!==lastYear) {
          fragment.append(create('h4','papers-year',String(paper.year)));
          lastYear=paper.year;
        }
        const article = create('article','papers-card');
        const title = create('h5','papers-card-title');
        const titleLink=external(paper.url,paper.title,'');
        if (titleLink) title.append(titleLink); else title.textContent=paper.title;
        const meta = create('div','papers-meta');
        if(related)meta.append(create('span','',String(paper.year)));
        meta.append(create('span','',paper.journal));
        meta.append(create('span','papers-publisher',paper.publisher));
        for(const [system,key] of [['Scopus','scopus'],['JCR','jcr']]){
          const rank=paper.rankings?.[key];
          const badge=rank ? external(rank.url,system+' '+rank.quartile+' ('+rank.year+')','papers-rank') : null;
          if(badge){ badge.dataset.quartile=rank.quartile; badge.title=system+' · '+rank.metric+' · '+t('View ranking evidence','ดูหลักฐานอันดับ'); meta.append(badge); }
          else{const unknown=create('span','papers-rank papers-rank-unverified',system+' · '+t('Not verified','ยังไม่ยืนยัน')); meta.append(unknown);}
        }
        const summaryNode=create('p','papers-summary',local(paper.summary));
        if (paper.summaryBasis === 'indexed title/abstract topic synopsis') summaryNode.title=t('Topic synopsis derived from indexed title and available abstract; not a full-text review.','สรุปหัวข้อจากชื่อเรื่องและบทคัดย่อที่เข้าถึงได้ ไม่ใช่การอ่านฉบับเต็ม');
        const tags = create('div','papers-membership-tags');
        tags.setAttribute('aria-label',t('Research categories, control techniques and material types','หมวดงานวิจัย เทคนิคการควบคุม และชนิดวัสดุ'));
        for(const id of paper.categoryIds) tags.append(create('span','papers-category-tag',local(categoryLabelById.get(id))));
        for(const rule of CONTROL_TECHNIQUES.filter(r=>paper.techniqueIds.includes(r.id))) {
          const tag=create('span','papers-technique-tag',local(rule.label));
          tag.title=t('Inferred from indexed metadata; verify the method in the full paper.','จำแนกจากข้อมูลดัชนี ควรตรวจสอบวิธีการจากบทความฉบับเต็ม');
          tags.append(tag);
        }
        for(const rule of MATERIAL_TYPES.filter(r=>paper.materialIds.includes(r.id))) {
          const tag=create('span','papers-technique-tag',local(rule.label));
          tag.title=t('Material type inferred from indexed metadata; verify composition in the full paper.','จำแนกชนิดวัสดุจากข้อมูลดัชนี ควรตรวจสอบองค์ประกอบจากบทความฉบับเต็ม');
          tags.append(tag);
        }
        article.append(title,meta,tags,summaryNode);
        const review = paper.abstract5w1h;
        if (hasAbstractReview(review)) {
          const details = create('details','papers-abstract-review');
          details.append(create('summary','',t('Take-home message: 3W1H','Take-home message: 3W1H')));
          const fields = create('dl','papers-abstract-fields');
          const labels = [
            ['what','What · Study and key findings','What · ศึกษาอะไร / ผลสำคัญ'],
            ['where','Where · Study context','Where · บริบท / สถานที่ทดลอง'],
            ['why','Why · Problem and purpose','Why · ปัญหาและวัตถุประสงค์'],
            ['how','How · Method and evidence','How · วิธีการและหลักฐานผล']
          ];
          for (const [key,en,thai] of labels) {
            const item = create('div','papers-abstract-field');
            item.append(create('dt','',t(en,thai)),create('dd','',local(review.fields[key])));
            fields.append(item);
          }
          const source = create('p','papers-abstract-source');
          appendLink(source,review.sourceUrl,t('Abstract source: ','แหล่งบทคัดย่อ: ')+review.sourceLabel,'');
          source.append(create('span','',t(' · Reviewed ',' · ตรวจเมื่อ ')+review.reviewedAt));
          details.append(fields,source);
          article.append(details);
        } else {
          article.append(create('p','papers-abstract-pending',t('Take-home message: 3W1H · Not yet reviewed','Take-home message: 3W1H · ยังไม่ได้ตรวจทาน')));
        }
        const actions=create('div','papers-links');
        appendLink(actions,paper.url,t('DOI / Publisher','DOI / สำนักพิมพ์'),'');
        actions.append(create('span','papers-doi',paper.doi));
        const names=Array.isArray(paper.correspondingAuthors) ? paper.correspondingAuthors.filter(n=>typeof n==='string' && n.trim()) : [];
        const corresponding=create('span','papers-corresponding'+(names.length?'':' papers-corresponding-unverified'));
        const caption=names.length>1 ? 'Corresponding Authors: ' : 'Corresponding Author: ';
        const source=names.length && paper.correspondingAuthorSource?.url ? external(paper.correspondingAuthorSource.url,caption,'papers-author-source') : null;
        if (source) {
          source.title=t('View corresponding-author metadata: ','ดูแหล่งข้อมูลชื่อผู้ประสานงาน: ')+(paper.correspondingAuthorSource.label||'');
          corresponding.append(source);
        } else corresponding.append(create('strong','',caption));
        corresponding.append(create('span','papers-author-names',names.length?names.join('; '):t('Not yet verified','ยังไม่พบข้อมูลที่ยืนยันได้')));
        actions.append(corresponding);
        article.append(actions);
        fragment.append(article);
      }
      list.replaceChildren(fragment);
      previous.disabled = page<=1;
      next.disabled = page>=pageCount;
      pageLabel.textContent = t('Page '+page+' of '+pageCount,'หน้า '+page+' จาก '+pageCount);
      pager.hidden = pageCount<=1;
    }
    for(const group of groups) {
      const button=create('button','papers-category');
      button.type='button';
      button.append(create('span','',local(group.label)),create('span','papers-category-count',group.papers.length.toLocaleString()));
      button.setAttribute('aria-pressed',String(group.id==='all'));
      buttons.set(group.id,button);
      button.addEventListener('click',()=>{
        selected=group; page=1;
        for(const [id,b] of buttons) b.setAttribute('aria-pressed',String(id===group.id));
        render();
      });
      nav.append(button);
    }
    nav.append(techniqueWrap,materialWrap,create('p','papers-category-hint',t('Papers can appear in multiple categories. Totals count each DOI once. Control and material tags are inferred from indexed titles, topics and summaries; verify details in the full paper.','บทความอยู่ได้หลายหมวด ยอดรวมไม่นับ DOI ซ้ำ เทคนิคควบคุมและชนิดวัสดุจำแนกจากชื่อเรื่อง หัวข้อ และสรุปในดัชนี ควรตรวจสอบบทความฉบับเต็ม')));
    function resetFilters(){
      techniqueSelect.value=''; materialSelect.value=''; search.value=''; searchMode.value='keyword';updateSearchHint(); years.value=''; rankSelect.value=''; publisherSelect.value=''; updateJournals(); journalSelect.value='';
    }
    function showAll(){
      selected=groups[0];page=1;
      for(const [id,b] of buttons)b.setAttribute('aria-pressed',String(id==='all'));
    }
    for(const b of quickButtons)b.addEventListener('click',()=>{
      resetFilters();showAll();
      if(b.dataset.filterKey==='publisher'){publisherSelect.value=b.dataset.filterValue;updateJournals();}
      else journalSelect.value=b.dataset.filterValue;
      render();
    });
    clear.addEventListener('click',()=>{resetFilters();page=1;render();});
    publisherSelect.addEventListener('change',()=>{page=1;updateJournals();render();});
    journalSelect.addEventListener('change',()=>{page=1;render();});
    search.addEventListener('input',()=>{page=1;render();});
    searchMode.addEventListener('change',()=>{page=1;updateSearchHint();render();});
    years.addEventListener('change',()=>{page=1;render();});
    rankSelect.addEventListener('change',()=>{page=1;render();});
    techniqueSelect.addEventListener('change',()=>{page=1;render();});
    materialSelect.addEventListener('change',()=>{page=1;render();});
    previous.addEventListener('click',()=>{page--;render();selectedTitle.scrollIntoView({block:'start'});});
    next.addEventListener('click',()=>{page++;render();selectedTitle.scrollIntoView({block:'start'});});
    render();
    return archiveSection;
  }
  if (!window.isSecureContext || !window.crypto?.subtle) {
    status.textContent = root.dataset.unavailable;
    return;
  }
  toggle.addEventListener('click', () => {
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    toggle.textContent = visible ? toggle.dataset.hide : toggle.dataset.show;
    toggle.setAttribute('aria-pressed', String(visible));
    input.focus();
  });
  async function performUnlock(attempt, secret) {
    if (attempt!==sequence || refreshThrottle()) return;
    let stage = 'load';
    try {
      const response = await fetch(root.dataset.vault, {cache: 'no-store', credentials: 'omit'});
      if (!response.ok) throw new Error('Vault unavailable');
      const vault = await response.json();
      if (vault.version !== 1 || vault.kdf !== 'PBKDF2-SHA256' || vault.algorithm !== 'AES-256-GCM' || vault.iterations !== 600000) throw new Error('Unsupported vault');
      const salt = b64(vault.salt);
      const iv = b64(vault.iv);
      if (salt.length !== 16 || iv.length !== 12) throw new Error('Invalid envelope');
      const material = await crypto.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveKey']);
      secret.fill(0);
      const key = await crypto.subtle.deriveKey({name:'PBKDF2', hash:'SHA-256', salt, iterations:vault.iterations}, material, {name:'AES-GCM', length:256}, false, ['decrypt']);
      stage = 'decrypt';
      let plain = await crypto.subtle.decrypt({name:'AES-GCM', iv, tagLength:128}, key, b64(vault.ciphertext));
      if (attempt !== sequence) { new Uint8Array(plain).fill(0); return; }
      stage = 'parse';
      let payload;
      try {
        if (vault.compression === 'gzip') {
          if (typeof DecompressionStream !== 'function') throw new Error('Gzip decompression unavailable');
          plain = await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        } else if (vault.compression) { throw new Error('Unknown compression'); }
        payload = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(plain)); }
      finally { new Uint8Array(plain).fill(0); }
      if (attempt !== sequence) return;
      renderVault(payload);
      writeThrottle(emptyThrottle());
      wasPaused=false;
      locked.hidden = true;
      open.hidden = false;
      status.textContent = '';
      title.focus();
    } catch (error) {
      if (attempt === sequence) {
        title.textContent = '';
        content.replaceChildren();
        const wrong = stage === 'decrypt' && error?.name === 'OperationError';
        if (wrong) recordWrongPassword();
        status.textContent = wrong ? root.dataset.wrong : root.dataset.error;
        locked.hidden = false;
        open.hidden = true;
      }

    }
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (refreshThrottle() || isChecking || !input.value) return;
    const attempt = ++sequence;
    const secret = new TextEncoder().encode(input.value);
    input.value='';
    resetVisibility();
    isChecking=true;
    refreshThrottle();
    status.textContent=root.dataset.checking;
    try {
      // Serialize normal attempts across same-origin tabs when Web Locks is
      // available. A second tab does not get an extra attempt or queue a secret.
      if (navigator.locks?.request) {
        await navigator.locks.request(ATTEMPT_LOCK,{ifAvailable:true},async lock=>{
          if (attempt!==sequence) return;
          if (!lock) {
            status.textContent=root.dataset.otherAttempt;
            return;
          }
          await performUnlock(attempt,secret);
        });
      } else {
        await performUnlock(attempt,secret);
      }
    } catch {
      if (attempt===sequence) status.textContent=root.dataset.error;
    } finally {
      secret.fill(0);
      if (attempt===sequence) {
        isChecking=false;
        const paused=refreshThrottle();
        if (!locked.hidden && !paused) input.focus();
      }
    }
  });
  root.querySelector('[data-relock]').addEventListener('click', () => relock(true));
  window.addEventListener('storage', event=>{
    if (event.key===THROTTLE_KEY || event.key===null) refreshThrottle();
  });
  window.addEventListener('pageshow', refreshThrottle);
  window.addEventListener('focus', refreshThrottle);
  document.addEventListener('visibilitychange',()=>{if (!document.hidden) refreshThrottle();});
  window.addEventListener('pagehide', () => {
    relock(false);
    if (pauseTimer!==null) { clearTimeout(pauseTimer); pauseTimer=null; }
  });
  form.hidden = false;
  refreshThrottle();
})();
