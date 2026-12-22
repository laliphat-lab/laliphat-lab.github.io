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
  function relock(focus = false) {
    sequence++;
    title.textContent = '';
    content.replaceChildren();
    input.value = '';
    resetVisibility();
    submit.disabled = false;
    input.disabled = false;
    status.textContent = '';
    open.hidden = true;
    locked.hidden = false;
    if (focus) input.focus();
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
    if (payload.researchPapers) content.appendChild(renderResearch(payload.researchPapers));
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
    const all = new Map();
    const categories = archive.categories.filter(c => typeof c.id === 'string' && Array.isArray(c.papers));
    const prepared = categories.map(c => {
      const papers = c.papers.filter(p => Number.isInteger(p.year) && p.year >= archive.startYear && p.year <= archive.endYear &&
        (p.rankings?.scopus?.quartile === 'Q1' || p.rankings?.jcr?.quartile === 'Q1') && !/elsevier|mdpi/i.test(p.publisher || '') && !/^10\.(1016|3390)\//i.test(p.doi || '') && typeof p.title === 'string' && typeof p.doi === 'string');
      const preparedPapers = papers.map(p => ({
        ...p, needle: [p.title, p.journal, p.publisher, p.doi, p.year, p.summary?.en, p.summary?.th, ...(Array.isArray(p.topics) ? p.topics : []), ...(Array.isArray(p.correspondingAuthors) ? p.correspondingAuthors : []), local(c.label)].join(' ').toLocaleLowerCase()
      }));
      preparedPapers.forEach(p => all.set(p.doi.toLowerCase(), p));
      return {...c, papers:preparedPapers};
    });
    const countBlock = create('div', 'papers-total');
    countBlock.append(create('strong', '', all.size.toLocaleString()), create('span', '', t('unique papers','บทความไม่ซ้ำ')));
    heading.append(intro, countBlock);
    archiveSection.append(heading);
    const note = create('p', 'papers-note', t(
      'Expanded, partial collection; excludes Elsevier and MDPI. At least one Q1 is required. Scopus (CiteScore) and JCR (JIF) show the best publicly verifiable journal quartile for the rank year shown, not the publication year. Linked public ranking sources are not direct subscription exports. Updated ' + archive.updated + '.',
      'คลังฉบับขยาย (ยังไม่ครอบคลุมทั้งหมด) ไม่รวม Elsevier และ MDPI คัดวารสารที่เป็น Q1 อย่างน้อยหนึ่งฐาน แสดงควอไทล์ที่ดีที่สุดของ Scopus (CiteScore) และ JCR (JIF) ตามปีอันดับที่ตรวจสอบได้ ไม่ใช่อันดับในปีตีพิมพ์ อ้างอิงข้อมูลอันดับสาธารณะ ไม่ใช่ผลส่งออกโดยตรงจากฐานสมาชิก อัปเดต ' + archive.updated + '.'
    ));
    archiveSection.append(note);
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
    const area = create('div', 'papers-results');
    const controls = create('div', 'papers-controls');
    const searchWrap = create('label','papers-field');
    searchWrap.append(create('span','',t('Search papers','ค้นหาบทความ')));
    const search = create('input','');
    search.type = 'search';
    search.placeholder = t('Title, journal, DOI, corresponding author or topic','ชื่อเรื่อง วารสาร DOI ชื่อ Corresponding Author หรือหัวข้อ');
    searchWrap.append(search);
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
    controls.append(searchWrap,yearWrap,rankWrap,publisherWrap,journalWrap,clear);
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
      const query = search.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
      const selectedYear = years.value;
      const rankMatch = (p) => {
        const scopus = p.rankings?.scopus?.quartile === 'Q1', jcr = p.rankings?.jcr?.quartile === 'Q1';
        return rankSelect.value==='both' ? scopus && jcr : rankSelect.value==='scopus' ? scopus : rankSelect.value==='jcr' ? jcr : scopus || jcr;
      };
      const matches = p=>rankMatch(p) && (!selectedYear || String(p.year)===selectedYear) && (!publisherSelect.value || p.publisher===publisherSelect.value) && (!journalSelect.value || p.journal===journalSelect.value) && query.every(word=>p.needle.includes(word));
      const results = selected.papers.filter(matches);
      for(const group of groups) buttons.get(group.id)?.querySelector('.papers-category-count')?.replaceChildren(String(group.papers.filter(matches).length));
      for(const b of quickButtons){
        const active=b.dataset.filterKey==='publisher' ? publisherSelect.value===b.dataset.filterValue&&!journalSelect.value : journalSelect.value===b.dataset.filterValue;
        b.setAttribute('aria-pressed',String(active));
      }
      pageCount = Math.max(1,Math.ceil(results.length/pageSize));
      page = Math.min(pageCount,Math.max(page,1));
      selectedTitle.textContent = local(selected.label);
      count.textContent = t(results.length.toLocaleString()+' matching papers · Newest first', 'พบ '+results.length.toLocaleString()+' บทความ · เรียงปีใหม่ไปเก่า');
      const fragment = document.createDocumentFragment();
      if (!results.length) fragment.append(create('p','papers-empty',t('No papers match these filters. Adjust your selection or clear the filters.','ไม่พบบทความที่ตรงกับตัวกรอง ลองเปลี่ยนเงื่อนไขหรือล้างตัวกรอง')));
      let lastYear = null;
      for (const paper of results.slice((page-1)*pageSize,page*pageSize)) {
        if (paper.year!==lastYear) {
          fragment.append(create('h4','papers-year',String(paper.year)));
          lastYear=paper.year;
        }
        const article = create('article','papers-card');
        const title = create('h5','papers-card-title');
        const titleLink=external(paper.url,paper.title,'');
        if (titleLink) title.append(titleLink); else title.textContent=paper.title;
        const meta = create('div','papers-meta');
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
        article.append(title,meta,summaryNode);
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
    function resetFilters(){
      search.value=''; years.value=''; rankSelect.value=''; publisherSelect.value=''; updateJournals(); journalSelect.value='';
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
    years.addEventListener('change',()=>{page=1;render();});
    rankSelect.addEventListener('change',()=>{page=1;render();});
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
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!input.value || submit.disabled) return;
    const attempt = ++sequence;
    let secret = new TextEncoder().encode(input.value);
    input.value = '';
    resetVisibility();
    input.disabled = true;
    submit.disabled = true;
    status.textContent = root.dataset.checking;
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
      renderVault(payload);
      locked.hidden = true;
      open.hidden = false;
      status.textContent = '';
      title.focus();
    } catch (error) {
      if (attempt === sequence) {
        title.textContent = '';
        content.replaceChildren();
        status.textContent = stage === 'decrypt' && error?.name === 'OperationError' ? root.dataset.wrong : root.dataset.error;
        locked.hidden = false;
        open.hidden = true;
      }
    } finally {
      secret.fill(0);
      if (attempt === sequence) {
        input.disabled = false;
        submit.disabled = false;
        if (!locked.hidden) input.focus();
      }
    }
  });
  root.querySelector('[data-relock]').addEventListener('click', () => relock(true));
  window.addEventListener('pagehide', () => relock(false));
  form.hidden = false;
})();
