"""Regenerate the English and Thai site. Uses only the Python standard library."""
import json
import posixpath
from html import escape
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
def read(name):
    return json.loads((ROOT / 'content' / (name + '.json')).read_text(encoding='utf-8'))

SITE = read('site')
AREAS = read('areas')
RECORDS = read('contributions')
FACILITIES = read('facilities')
COURSES = read('courses')
GRADE_ANNOUNCEMENT = read('grade-announcement')
FUNDING = read('funding')
MAP_URL = 'https://maps.app.goo.gl/FVNMxugChLLVTq3D8'
BY_ID = {r['id']: r for r in RECORDS}
TYPES = {'journal': ('Journal articles', 'บทความวารสาร'), 'conference': ('Conferences', 'งานประชุมวิชาการ'), 'prototype': ('Patents & prototypes', 'สิทธิบัตรและต้นแบบ')}
SINGULAR = {'journal': ('Journal article', 'บทความวารสาร'), 'conference': ('Conference', 'งานประชุมวิชาการ'), 'prototype': ('Patents & prototypes', 'สิทธิบัตรและต้นแบบ')}
MAIL = 'mailto:' + SITE['email']
CC = 'https://creativecommons.org/licenses/by/4.0/'
def e(value):
    return escape(str(value), quote=True)
def research_image(area_id):
    return 'micro-nanorobotics-swarm-3d.webp' if area_id == 'micro-nanorobotics' else area_id + '-color.webp'
def arrow(direction='right'):
    return '<span aria-hidden="true" class="arrow">' + {'right':'→','down':'↓','out':'↗','left':'←'}[direction] + '</span>'
def link(url,label,cls='',direction=None):
    return f'<a class="{e(cls)}" href="{e(url)}">{e(label)}{(" " + arrow(direction)) if direction else ""}</a>'

class Page:
    def __init__(self, language, route):
        self.lang = language
        self.i = int(language == 'th')
        self.route = route
        self.path = ('th/' if self.i else '') + route

    def t(self, en, th):
        return (en, th)[self.i]

    def relative(self, root_path):
        return posixpath.relpath(root_path, str(PurePosixPath(self.path).parent))

    def url(self, route, lang=None):
        base, _, fragment = route.partition('#')
        target = ('th/' if (lang or self.lang) == 'th' else '') + (base or 'index.html')
        if target == self.path and fragment:
            return '#' + fragment
        return self.relative(target) + ('#' + fragment if fragment else '')

    def asset(self, name):
        if name.startswith('https://'):
            return name
        return self.relative('assets/' + name)

    def img(self, name, alt='', cls='', lazy=True, dims=''):
        loading = 'loading="lazy"' if lazy else ''
        return f'<img class="{e(cls)}" src="{e(self.asset(name))}" alt="{e(alt)}" {dims} {loading} decoding="async">'

    def brand(self):
        return f'<a class="brand" href="{self.url("index.html")}" aria-label="Multiscale Robotics Lab">{self.img("mrl-display.webp", cls="brand-logo", lazy=False, dims='width="62" height="58" style="max-width:62px;max-height:58px;object-fit:contain"')}<span class="brand-words"><b>Multiscale<br>Robotics Lab</b></span></a>'

    def header(self):
        t = self.t
        langs = []
        for code,label in [('en','EN'),('th','ไทย')]:
            target = self.url(self.route, code)
            current = ' aria-current="true"' if code == self.lang else ''
            langs.append(f'<a class="lang-link" data-lang-link href="{target}" lang="{code}" hreflang="{code}"{current}>{label}</a>')
        navs = [('index.html#research',t('Research','งานวิจัย')),('contributions.html',t('Contributions','ผลงาน')),('people.html',t('People','ทีมวิจัย')),('facility.html',t('Facilities','เครื่องมือแล็บ')),('courses.html',t('Courses','รายวิชา')),('funding.html',t('Funding','ทุนวิจัย')),('internal.html','Lab Internal'),('index.html#contact',t('Contact','ติดต่อ'))]
        items = []
        for path,label in navs:
            active = (self.route == path or (path.endswith('#research') and self.route.startswith('research/')) or (path=='courses.html' and self.route.startswith('courses/')))
            items.append(f'<a href="{self.url(path)}"'+(' aria-current="page"' if active else '')+f'>{label}</a>')
        return f'''<a class="skip" href="#main">{t('Skip to content','ข้ามไปเนื้อหา')}</a><header class="site-head"><div class="wrap head-in">{self.brand()}
        <nav class="main-nav" id="navigation" aria-label="{t('Main navigation','เมนูหลัก')}">{''.join(items)}</nav>
        <div class="head-actions"><div class="languages" aria-label="{t('Language','ภาษา')}">{'<span aria-hidden="true">/</span>'.join(langs)}</div>
        <button class="menu-button" type="button" aria-expanded="false" aria-controls="navigation" aria-label="{t('Menu','เมนู')}"><i></i><i></i></button></div></div></header>'''

    def footer(self):
        t = self.t
        return f'''<footer id="contact"><div class="wrap footer-upper"><div><p class="eyebrow footer-kicker">{t('Contact the lab','ติดต่อแล็บ')}</p><h2>{t('Work with us','มาร่วมงานกับเรา')}</h2>
        <p>{t('Interested in graduate research or a collaboration? Tell us what you would like to work on.','หากสนใจศึกษาต่อหรือทำวิจัยร่วมกัน เขียนมาเล่าโจทย์ที่อยากทำกับเราได้ครับ')}</p>
        {link(MAIL,SITE['email'],'email-link','out')}</div>
        <div class="visit"><h3>{t('Visit our lab','เยี่ยมชมแล็บของเรา')}</h3><p>{t('Room 613 · 6th floor','ห้องแล็บ 613 ชั้น 6')}<br>{t('Department of Mechanical Engineering','ภาควิชาวิศวกรรมเครื่องกล')}<br>{t('Thammasat University, Rangsit Campus','มหาวิทยาลัยธรรมศาสตร์ ศูนย์รังสิต')}<br>{t('Pathum Thani, Thailand','จังหวัดปทุมธานี ประเทศไทย')}</p>
        <a href="{e(MAP_URL)}" class="map-link" target="_blank" rel="noopener noreferrer" aria-label="{t('Open the lab location in Google Maps','เปิดที่ตั้งแล็บใน Google Maps')}"><span class="map-pin" aria-hidden="true"></span>Let me navigate{arrow('out')}</a>
        {link(SITE['graduate'],t('Graduate admissions','การรับสมัครระดับบัณฑิตศึกษา'),'light-link','out')}</div></div>
        <div class="wrap footer-base"><span lang="en">{e(SITE['name'])}</span><div>{link(self.url('people.html#credits'),t('Image credits','ที่มาของภาพ'))}{link(self.url(SITE['legacy']),t('Contributions','ผลงานวิจัย'),'','right')}</div></div></footer>'''

    def gallery(self):
        t = self.t
        labels = SITE.get('graphicalAbstractTitles',{})
        cards_data = [{'id':r['id'],'kind':'contribution','title':labels.get(r['id'],[r['title'],r['title']]),'alt':r['graphic']['caption'],'image':r['graphic']['image'],'href':r['link'] or self.url('contributions.html#'+r['id']),'full_title':r['title']} for r in RECORDS if r.get('graphic')]
        for r in SITE.get('researchConceptGallery',[]):
            cards_data.append({**r,'kind':'concept','href':self.url('research/'+r['area']+'.html')})
        if SITE.get('includeLabGalleryPhotos'):
            for r in SITE['gallery']:
                cards_data.append({**r,'kind':'lab-photo','href':r['link']})
        groups = [cards_data[n:n+4] for n in range(0,len(cards_data),4)]
        slides = []
        for index,group in enumerate(groups):
            cards = []
            for r in group:
                short = r['title'][self.i]
                is_record = r['kind']=='contribution'
                is_concept = r['kind']=='concept'
                label = (t('Research concept','แนวคิดงานวิจัย') if is_concept else t('Lab photo','ภาพจริงจากแล็บ')) if not is_record else ''
                kind_label = f'<span class="gallery-kind">{e(label)}</span>' if label else ''
                photo = self.img(r['image'],r['alt'][self.i],cls='gallery-abstract-image',lazy=(index != 0),dims='width="760" height="500"')
                action = t('Open research area','เปิดสาขาวิจัย') if is_concept else (t('Open research source','เปิดแหล่งอ้างอิงงานวิจัย') if r['href'].startswith('https://') else t('Open contribution details','เปิดรายละเอียดผลงาน')) if is_record else t('Open source','เปิดแหล่งที่มา')
                card_arrow = '→' if is_record and not r['href'].startswith('https://') else '↗'
                cards.append(f"""<a class="gallery-abstract-card gallery-kind-{e(r['kind'])}" href="{e(r['href'])}" data-{e(r['kind'])}="{e(r['id'])}" title="{e(r.get('full_title',short))}" aria-label="{e(short + ' — ' + action)}">
                <span class="gallery-abstract-visual">{photo}{kind_label}</span><span class="gallery-abstract-caption">{e(short)}<span class="arrow" aria-hidden="true">{card_arrow}</span></span></a>""")
            slides.append(f"""<div class="gallery-slide" data-slide role="group" aria-label="{e(t('Research set','ชุดผลงาน') + f' {index+1} / {len(groups)}')}" {'hidden' if index else ''}>
            <div class="gallery-abstract-grid">{''.join(cards)}</div></div>""")
        return f"""<div class="gallery abstract-gallery" role="region" aria-label="{t('Graphical abstracts gallery','แกลเลอรีภาพสรุปงานวิจัย')}" data-gallery data-interval="3000">
        <div class="gallery-topline"><span class="gallery-heading">{t('Research gallery','ภาพงานวิจัยของแล็บ')}</span><span class="gallery-count" data-slide-count aria-live="off">01 / {len(groups):02}</span></div>
        <div class="gallery-slides" aria-live="off">{''.join(slides)}</div>
        <div class="gallery-bottomline"><a class="source-link" href="{self.url('contributions.html')}">{t('Explore all contributions','ดูผลงานทั้งหมด')}{arrow('right')}</a>
        <div class="gallery-controls" hidden>
        <button type="button" data-slide-step="-1" aria-label="{t('Previous set','ชุดก่อนหน้า')}">{arrow('left')}</button>
        <button type="button" class="gallery-play" data-slide-toggle data-pause-label="{t('Pause slideshow','หยุดภาพเลื่อนชั่วคราว')}" data-play-label="{t('Play slideshow','เล่นภาพเลื่อน')}" aria-label="{t('Pause slideshow','หยุดภาพเลื่อนชั่วคราว')}"><span data-play-icon aria-hidden="true"></span></button>
        <button type="button" data-slide-step="1" aria-label="{t('Next set','ชุดถัดไป')}">{arrow()}</button>
        </div></div></div>"""

    def home(self):
        t = self.t
        cards=[]
        for area in AREAS:
            cards.append(f'''<a class="area-card" href="{self.url('research/'+area['id']+'.html')}"><div class="area-art">{self.img(research_image(area['id']),dims='width="768" height="341"')}</div>
            <div class="area-copy"><h3>{e(area['title'][self.i])}</h3>{arrow()}<p>{e(area['short'][self.i])}</p></div></a>''')
        highlights=[
            ('risk-perception', t('How a microrobot learns to navigate risk','หุ่นยนต์จิ๋วเรียนรู้ที่จะรับมือความเสี่ยงระหว่างนำทางได้อย่างไร')),
            ('squeezing-soft-robot',t('A soft robot that squeezes to release its cargo','หุ่นยนต์อ่อนนุ่มที่พับตัวเพื่อบีบปล่อยของเหลว')),
            ('tiny-machines',t('Steering small objects in three dimensions','การควบคุมวัตถุขนาดเล็กให้เคลื่อนที่ในสามมิติ')),
            ('enzyme-swarms',t('Enzyme–magnetite nanoparticle swarms for low-dose, fast thrombolysis','ฝูงอนุภาคนาโนแมกนีไทต์ร่วมกับเอนไซม์เพื่อสลายลิ่มเลือดอย่างรวดเร็วด้วยปริมาณยาต่ำ'))]
        features=[]
        for k,name in highlights:
            r=BY_ID[k]
            venue=r['venue'].split(' · ')[0]
            features.append(f'''<a class="feature-row" href="{e(r['link'] or self.url('contributions.html#'+r['id']))}"><span class="feature-year">{r['year']}</span><div><span class="feature-venue" lang="en">{e(venue)}</span><h3>{e(name)}</h3></div>{arrow('out')}</a>''')
        if self.i:
            hero_title='<span class="thai-hero-title">หุ่นยนต์</span><em class="thai-hero-title">หลากสเกล</em>'
        else:
            hero_title='<span>Multiscale</span><em>Robotics Lab</em>'
        return f'''<section class="hero"><div class="wrap hero-grid"><div class="hero-copy"><p class="eyebrow location"><span class="blue-rule"></span>{t('Thammasat University · Thailand','มหาวิทยาลัยธรรมศาสตร์ · ประเทศไทย')}</p>
        <h1 class="hero-title">{hero_title}</h1><p class="hero-intro">{e(SITE['hero'][self.i])}</p>
        <div class="actions">{link(self.url('index.html#research'),t('Explore research','สำรวจงานวิจัย'),'button','down')}{link(self.url('contributions.html'),t('View contributions','ดูผลงานทั้งหมด'),'text-link','right')}</div></div>{self.gallery()}</div></section>
        <section id="research" class="research-section"><div class="wrap"><div class="sec-head"><h2>{t('Research areas','สาขาวิจัย')}</h2></div><div class="areas">{''.join(cards)}</div></div></section>
        <section class="highlights"><div class="wrap highlights-grid"><div class="section-aside"><h2>{t('Selected<br>publications','ผลงาน<br>ตีพิมพ์ที่คัดสรร')}</h2>
        {link(self.url('contributions.html'),t('Browse all contributions','ดูคลังผลงานทั้งหมด'),'text-link','right')}</div><div class="features">{''.join(features)}</div></div></section>'''

    def record_row(self, record):
        t = self.t
        title=record['title']
        tag=SINGULAR[record['type']][self.i]
        year=record['year'] or t('Undated','ไม่ระบุปี')
        label=t('Publisher','สำนักพิมพ์') if record['source']=='publisher' else t('IEEE proceedings','เอกสารรวมบทความ IEEE') if record['source']=='proceedings' else t('Lab archive','คลังแล็บเดิม')
        metadata=' · '.join(e(v) for v in (tag,record['venue']) if v)
        authors=f'<p class="authors" lang="en">{e(record["authors"])}</p>' if record['authors'] else ''
        summary=f'<p class="authors">{e(record["summary"][self.i])}</p>' if record.get('summary') else ''
        record_action=link(record['link'],label,'record-link','out') if record.get('link') else f'<span class="record-link">{e(label)}</span>'
        graphic=record.get('graphic')
        if graphic:
            graphic_path=self.asset(graphic['image'])
            caption=graphic['caption'][self.i]
            image=self.img(graphic['image'],caption,cls='graphical-abstract-image',dims='width="760" height="500"')
            return f'''<article class="record has-graphic" id="{e(record['id'])}" data-record data-type="{e(record['type'])}">
            <div class="record-body"><p class="record-meta"><span class="record-year">{e(year)}</span> · {metadata}</p><h2 lang="en">{e(title)}</h2>{authors}{summary}
            {record_action}</div>
            <figure class="record-graphic"><a class="graphic-open" href="{e(graphic_path)}" target="_blank" rel="noopener noreferrer" aria-label="{e(t('View graphical abstract: ','ดูภาพสรุปงานวิจัย: ')+title)}">{image}<span class="graphic-enlarge" aria-hidden="true">↗</span></a><figcaption>{e(caption)}</figcaption></figure></article>'''
        return f'''<article class="record" id="{e(record['id'])}" data-record data-type="{e(record['type'])}">
        <span class="record-year">{e(year)}</span><div><p class="record-meta">{metadata}</p><h2 lang="en">{e(title)}</h2>{authors}{summary}</div>
        {record_action}</article>'''

    def archive(self):
        t = self.t
        records=sorted(RECORDS,key=lambda x:-(x['year'] or 0))
        cats=[('all',t('All','ทั้งหมด'),len(records))]+[(key,names[self.i],sum(r['type']==key for r in records)) for key,names in TYPES.items()]
        buttons=''.join(f'<button type="button" data-filter="{key}" aria-pressed="{str(key=="all").lower()}">{e(name)} <span>{count}</span></button>' for key,name,count in cats)
        return f'''<div class="wrap inner-page" data-archive><div class="page-intro"><p class="eyebrow location"><span class="blue-rule"></span>{t('Research archive','คลังผลงานวิจัย')}</p><h1>{t('Contributions','ผลงานของแล็บ')}</h1>
        <p class="lede">{t('Journal articles, conference contributions and prototypes from the lab’s research archive.','บทความวารสาร ผลงานที่นำเสนอในงานประชุมวิชาการ และต้นแบบที่รวบรวมจากคลังผลงานของแล็บ')}</p></div>
        <div class="archive-controls" hidden><div class="search-wrap"><label for="record-search">{t('Search the archive','ค้นหาผลงาน')}</label>
        <div class="search-input"><span aria-hidden="true" class="lens"></span><input type="search" id="record-search" placeholder="{t('Title, author, venue or year','ชื่อผลงาน ผู้แต่ง วารสาร หรือปี ค.ศ.')}" autocomplete="off"></div></div>
        <div class="filters" role="group" aria-label="{t('Contribution type','ประเภทผลงาน')}">{buttons}</div></div>
        <p class="result-count" role="status" aria-live="polite" data-result-count data-one="{t('record','รายการ')}" data-many="{t('records','รายการ')}">{len(records)} {t('records','รายการ')}</p>
        <p class="graphic-note">{t('Graphical abstracts are original conceptual illustrations of the research, rather than official publisher figures.','ภาพสรุปงานวิจัยเป็นภาพแนวคิดที่สร้างขึ้นเพื่ออธิบายงาน ไม่ใช่ภาพต้นฉบับจากสำนักพิมพ์')}</p>
        <div class="records">{''.join(self.record_row(r) for r in records)}</div><div class="no-results" hidden><p>{t('No records match your search.','ไม่พบผลงานที่ตรงกับคำค้นและประเภทที่เลือก')}</p><button type="button" class="text-link" data-clear>{t('Clear search and filters','ล้างคำค้นและตัวกรอง')}</button></div></div>'''

    def area(self, item):
        t=self.t
        study=[]
        for en_name,th_name,en_text,th_text in item['methods']:
            study.append(f'<div class="method"><h3>{e(t(en_name,th_name))}</h3><p>{e(t(en_text,th_text))}</p></div>')
        more=[]
        for k in sorted(item['records'], key=lambda k: -(BY_ID[k]['year'] or 0)):
            r=BY_ID[k]
            venue=e(r["venue"])
            if r["source"]=="proceedings":
                venue+=" · "+t("IEEE proceedings","เอกสารรวมบทความ IEEE")
            summary=f'<p>{e(r["summary"][self.i])}</p>' if r.get("summary") else ""
            more.append(f'<div class="related-row"><small>{r["year"]} · {venue}</small>{link(r["link"] or self.url("contributions.html#"+r["id"]),r["title"],"related-title","out" if r["link"] else "right")}{summary}</div>')
        if item.get('link'):
            en,th,url=item['link']
            related_link = link(url if url.startswith('https://') else self.url(url),t(en,th),'related-title','out' if url.startswith('https://') else 'right') if url else f'<span class="related-title">{e(t(en,th))}</span>'
            more.append(f'<div class="related-row">{related_link}</div>')
        if item.get('course_project'):
            reference=item['course_project']
            course=next(c for c in COURSES if c['id']==reference['course_id'])
            project=next(p for p in course['term_projects'] if p['year']==reference['year'])
            url=self.url('courses/'+course['id']+'.html#term-project-'+str(project['year']))
            label=t('Watch ','ชมวิดีโอ ')+project['topic']+' — Term Project '+str(project['year'])
            more.append(f'<div class="related-row">{link(url,label,"related-title","out")}</div>')
        readings=f'<section class="readings"><h2>{t("Related work","ผลงานที่เกี่ยวข้อง")}</h2>{"".join(more)}</section>' if more else ''
        return f'''<div class="wrap inner-page"><div class="breadcrumb">{link(self.url('index.html#research'),t('Research areas','สาขาวิจัย'),'back-link')}</div><div class="area-heading">
        <div style="min-width:0"><h1>{e(item['title'][self.i])}</h1><p class="lede">{e(item['short'][self.i])}</p></div><figure class="detail-art" style="min-width:0">{self.img(research_image(item['id']),lazy=False,dims='width="768" height="341"')}<figcaption>{t('Research illustration','ภาพประกอบสาขาวิจัย')}</figcaption></figure></div>
        <div class="research-detail"><div><h2>{e(item['question'][self.i])}</h2><p>{e(item['body'][self.i])}</p></div>
        <section><h2 class="smaller">{t('How we study it','แนวทางการศึกษา')}</h2>{''.join(study)}</section></div>{readings}</div>'''

    def funding(self):
        t = self.t
        local = lambda pair: e(pair[self.i])
        supporters = ', '.join(local(name) for name in FUNDING['supporters'])
        opportunities = ''.join(f'<article class="funding-opportunity"><h3>{local(item["title"])}</h3><p>{local(item["body"])}</p></article>' for item in FUNDING['opportunities'])
        inquiry = MAIL + '?subject=Research%20funding%20and%20collaboration%20inquiry'
        return f'''<div class="wrap inner-page funding-page">
          <div class="page-intro funding-intro"><p class="eyebrow location"><span class="blue-rule"></span>{t('Thammasat University','มหาวิทยาลัยธรรมศาสตร์')}</p><h1>{t('Funding','ทุนวิจัย')}</h1>
          <p class="lede">{t('Explore the research support behind our work and opportunities to advance multiscale robotics and applied edge AI with us.','รู้จักทุนที่สนับสนุนงานวิจัยของแล็บ และร่วมสนับสนุนการพัฒนาหุ่นยนต์หลายสเกลและปัญญาประดิษฐ์บนอุปกรณ์ปลายทาง')}</p>
          {link('#support',t('Support our research','ร่วมสนับสนุนงานวิจัย'),'button','down')}</div>
          <section class="funding-section" aria-labelledby="funding-recorded"><div class="funding-section-heading"><h2 id="funding-recorded">{t('Research funding and support','ทุนวิจัยและการสนับสนุนที่ได้รับ')}</h2></div>
          <p class="funding-supporters">{supporters}</p>
          <p class="funding-gratitude">{local(FUNDING['gratitude'])}</p></section>
          <section class="funding-section" id="support" aria-labelledby="funding-support"><div class="funding-section-heading"><h2 id="funding-support">{t('Support and partner with us','ร่วมให้ทุนและเป็นพันธมิตรกับแล็บ')}</h2><p>{t('We welcome funding and collaboration from all sectors, including government agencies, industry, academic institutions, hospitals, foundations, non-profit organizations, international partners and individuals. Both financial and in-kind support are welcome.','แล็บเปิดรับทุนและความร่วมมือจากทุกภาคส่วน ทั้งหน่วยงานภาครัฐ ภาคอุตสาหกรรม สถาบันการศึกษา โรงพยาบาล มูลนิธิ องค์กรไม่แสวงหากำไร พันธมิตรต่างประเทศ และบุคคลทั่วไป ทั้งการสนับสนุนทางการเงินและทรัพยากร')}</p></div>
          <div class="funding-grid opportunity-grid">{opportunities}</div>
          <div class="funding-contact"><div><h3>{t('Discuss a funding opportunity','หารือโอกาสในการสนับสนุนทุน')}</h3><p>{t('Tell us about your organization, area of interest and proposed support. Funding arrangements can be discussed and coordinated through Thammasat University.','แจ้งข้อมูลหน่วยงาน หัวข้อที่สนใจ และรูปแบบการสนับสนุนที่เสนอ เพื่อหารือและประสานการดำเนินงานผ่านมหาวิทยาลัยธรรมศาสตร์')}</p><p class="funding-email">{e(SITE['email'])}</p></div>{link(inquiry,t('Contact the lab','ติดต่อแล็บ'),'button','out')}</div>
          {link(self.url('index.html#research'),t('Explore research areas','ดูสาขาวิจัยของแล็บ'),'text-link','right')}</section></div>'''

    def people(self):
        t=self.t
        team_names=''.join(f'<li lang="th">{e(name)}</li>' for name in SITE.get('teamRoster', []))
        photo=self.img('laliphat.webp',t('Portrait of Laliphat Manamanchaiyaporn','ภาพ รศ. ดร. ลลิต์ภัทร มานะมั่นชัยพร'),'portrait',False,dims='width="570" height="619"')
        return f'''<div class="wrap inner-page"><div class="page-intro identity-intro"><div><p class="eyebrow location"><span class="blue-rule"></span>{t('Thammasat University','มหาวิทยาลัยธรรมศาสตร์')}</p><h1>{t('People','ทีมวิจัย')}</h1></div><div class="identity-logo">{self.img("mrl-display.webp", t("Official logo of the Multiscale Robotics & Applied Edge AI Lab","โลโก้ทางการของแล็บ Multiscale Robotics & Applied Edge AI"), lazy=False,dims='width="218" height="204" style="max-width:100%;max-height:204px;height:auto;object-fit:contain"')}</div></div>
        <section class="person-feature">{photo}<div><p class="eyebrow">{t('Lab lead','หัวหน้าหน่วยวิจัย')}</p><h2>{t('Laliphat Manamanchaiyaporn','ลลิต์ภัทร มานะมั่นชัยพร')}</h2><p class="role">{t('Associate Professor of Mechanical Engineering, Principal investigator','รองศาสตราจารย์ ภาควิชาวิศวกรรมเครื่องกล, หัวหน้าโครงการวิจัย')}</p>
        <p>{t('Laliphat leads the Research Unit in Multiscale Robotics at Thammasat University. His work brings together electromagnetic actuation, robot control and applied AI. He earned his PhD in Robotics Engineering at the Shenzhen Institutes of Advanced Technology.','รศ. ดร. ลลิต์ภัทร เป็นหัวหน้าหน่วยวิจัยหุ่นยนต์หลากสเกล มหาวิทยาลัยธรรมศาสตร์ งานวิจัยเชื่อมโยงการขับเคลื่อนด้วยแม่เหล็กไฟฟ้า การควบคุมหุ่นยนต์ และ AI ประยุกต์ สำเร็จปริญญาเอกด้านวิศวกรรมหุ่นยนต์จาก Shenzhen Institutes of Advanced Technology')}</p>
        <div class="person-links">{link(SITE['faculty'],t('Faculty profile','ประวัติอาจารย์'),'text-link','out')}{link(MAIL,SITE['email'],'text-link','out')}</div></div></section>
        <div class="people-extra"><section><p class="eyebrow">{t('Research collaborator','นักวิจัยร่วม')}</p><h2 lang="en">Xiuzhen Tang</h2><p>{t('A physician and researcher working in ultrasound and magnetic micro/nanorobotics. Joint research with the lab includes soft magnetic swimmers and the use of magnetic fields to manipulate particle swarms.','แพทย์และนักวิจัยด้านอัลตราซาวนด์และหุ่นยนต์แม่เหล็กระดับไมโครและนาโน ผลงานร่วมกับแล็บครอบคลุมหุ่นยนต์ว่ายน้ำแบบอ่อนนุ่มและการควบคุมฝูงอนุภาคด้วยสนามแม่เหล็ก')}</p>
        {link(self.url(SITE['peopleArchive']),t('Lab team directory','รายชื่อทีมวิจัย'),'text-link','right')}</section>
        <section id="join-the-lab"><p class="eyebrow">{t('Research opportunities','โอกาสร่วมวิจัย')}</p><h2>{t('Join the lab','ร่วมวิจัยกับเรา')}</h2><p>{t('We welcome inquiries from candidates interested in the following research roles:','เปิดรับการติดต่อจากผู้สนใจร่วมวิจัยในตำแหน่งต่อไปนี้:')}</p><ul><li>{t('Undergraduate Research Intern','นักศึกษาระดับปริญญาตรีฝึกงานวิจัย')}</li><li>{t('Master’s Student','นักศึกษาระดับปริญญาโท')}</li><li>{t('Doctoral Student (PhD)','นักศึกษาระดับปริญญาเอก (PhD)')}</li><li>{t('Postdoctoral Researcher','นักวิจัยหลังปริญญาเอก (Postdoc)')}</li></ul><p>{t('Email a short introduction, research interests and relevant project experience. Master’s and doctoral applicants can find application rounds and scholarship information on the graduate program website.','ส่งอีเมลแนะนำตัวโดยย่อ ระบุหัวข้อวิจัยที่สนใจ และประสบการณ์โครงการที่เกี่ยวข้อง สำหรับผู้สมัครระดับปริญญาโทและเอก สามารถตรวจสอบรอบรับสมัครและข้อมูลทุนได้ที่เว็บไซต์โครงการบัณฑิตศึกษาของคณะ')}</p>
        <div class="person-links">{link(MAIL,t('Contact the lab','ติดต่อแล็บ'),'text-link','out')}{link(SITE['graduate'],t('Graduate program','โครงการบัณฑิตศึกษา'),'text-link','out')}</div></section></div>
        <section class="team-roster" aria-labelledby="team-roster-heading"><div class="team-roster-heading"><div><h2 id="team-roster-heading">{t('Lab team','สมาชิกทีมวิจัย')}</h2><p>{t('Members of our research team. Thank you for paddling our dream together for so long.','รายชื่อสมาชิกทีมวิจัยของแล็บ ขอบคุณที่ร่วมพายเรือไปสู่ความฝันของเราด้วยกันมาอย่างยาวนาน')}</p></div></div><ul class="team-roster-grid">{team_names}</ul></section>
        <details class="credits" id="credits"><summary>{t('Image credits','ที่มาของภาพ')}</summary><ul>
        <li>{t('HyBrid platform photograph and faculty portrait from the original lab website.','ภาพระบบ HyBrid และภาพหัวหน้าหน่วยวิจัยมาจากเว็บไซต์เดิมของแล็บ')} {t('Research · People','งานวิจัย · ทีมวิจัย')}</li>
        <li>{t('Humanoid photograph is a cropped still from the lab’s G1 video.','ภาพฮิวแมนนอยด์ครอบตัดจากวิดีโอ G1 ของแล็บ')} {link(SITE['gallery'][2]['link'],t('Original video','วิดีโอต้นฉบับ'))}</li>
        <li>{t('Helical swimmer inset cropped from Table 3, Energies (2020), L. Manamanchaiyaporn, T. Xu and X. Wu.','ภาพย่อยหุ่นยนต์ทรงเกลียวครอบตัดจากตารางที่ 3 วารสาร Energies (2020) โดย L. Manamanchaiyaporn, T. Xu และ X. Wu')} {link(SITE['gallery'][0]['link'],t('Article','บทความ'))} · {link(CC,'CC BY 4.0')}</li>
        <li>{t('Solenoid close-up cropped from Fig. 4, Energies (2024), L. Manamanchaiyaporn and X. Tang.','ภาพระยะใกล้ของโซลินอยด์ครอบตัดจากรูปที่ 4 วารสาร Energies (2024) โดย L. Manamanchaiyaporn และ X. Tang')} {link(SITE['gallery'][1]['link'],t('Article','บทความ'))} · {link(CC,'CC BY 4.0')}</li>
        <li>{t('The six research illustrations were created with AI for this website.','ภาพประกอบทั้งหกสาขาสร้างด้วย AI สำหรับเว็บไซต์นี้')}</li></ul></details></div>'''

    def facility(self):
        t=self.t
        groups={}
        for item in FACILITIES:
            name=item['name'][self.i]
            description=item.get('description',['',''])[self.i]
            category=item.get('category',['',''])[self.i]
            image=self.img(item['image'],name,'facility-photo',dims='width="768" height="480"') if item.get('image') else ''
            credit=item.get('image_credit',['',''])[self.i]
            attribution=link(item['image_source'],credit,'facility-credit') if image and credit and item.get('image_source') else ''
            media=f'<figure class="facility-media">{image}<figcaption>{attribution}</figcaption></figure>' if image else ''
            metadata=' · '.join(dict.fromkeys(item[k] for k in ('manufacturer','model') if item.get(k)))
            meta=f'<p class="facility-meta">{e(metadata)}</p>' if metadata else ''
            desc=f'<p class="facility-description">{e(description)}</p>' if description else ''
            specs=''.join(f'<li>{e(spec)}</li>' for spec in item.get('specifications',[[],[]])[self.i])
            specs_html=f'<ul class="facility-specs">{specs}</ul>' if specs else ''
            details=link(item['link'],t('Technical details','รายละเอียดทางเทคนิค'),'text-link','out') if item.get('link') else ''
            card=f'<article class="facility-card" id="{e(item.get("id",name))}">{media}<div class="facility-copy"><h3>{e(name)}</h3>{meta}{desc}{specs_html}{details}</div></article>'
            group=groups.setdefault(item['group'],{'title':category,'cards':[]})
            group['cards'].append(card)
        if groups:
            groups_nav = ''.join(f'<a href="#facility-{e(g)}">{e(d["title"])} <span>{len(d["cards"])}</span></a>' for g,d in groups.items())
            sections = ''.join(f'<section class="facility-section" id="facility-{e(g)}"><h2>{e(d["title"])}</h2><div class="facility-grid">{"".join(d["cards"])}</div></section>' for g,d in groups.items())
            listing=f'<nav class="facility-nav" aria-label="{t("Equipment categories","หมวดเครื่องมือ")}">{groups_nav}</nav>{sections}<p class="facility-note">{t("Product photographs are reference images unless identified as lab photographs. Specifications are manufacturer ratings; actual configurations and operating limits may differ.","ภาพผลิตภัณฑ์เป็นภาพอ้างอิง เว้นแต่ระบุว่าเป็นภาพจากแล็บ สเปกเป็นค่าพิกัดจากผู้ผลิต การจัดอุปกรณ์และข้อจำกัดใช้งานจริงอาจแตกต่างกัน")}</p>'
        else:
            listing=f'<div class="facility-empty"><h2>{t("Equipment directory","รายการเครื่องมือ")}</h2><p>{t("Equipment information will be added here as the directory is prepared.","จะทยอยเพิ่มข้อมูลและภาพเครื่องมือในหน้านี้")}</p></div>'
        return f'''<div class="wrap inner-page facility-page"><div class="page-intro"><h1>{t('Facilities','เครื่องมือแล็บ')}</h1><p class="lede">{t('Research equipment and experimental facilities at the Multiscale Robotics Lab.','เครื่องมือวิจัยและระบบทดลองของแล็บ Multiscale Robotics')}</p></div>{listing}</div>'''

    def courses(self):
        t=self.t
        entries=[]
        for item in COURSES:
            href=self.url('courses/'+item['id']+'.html')
            entries.append(f'<li><a class="course-card-link" href="{e(href)}"><span lang="en">{e(item["title"])}</span>{arrow()}</a></li>')
        return f'''<div class="wrap inner-page course-page"><div class="page-intro"><h1>{t('Courses','รายวิชา')}</h1></div><ul class="course-list">{"".join(entries)}</ul></div>'''

    def course(self,item):
        t=self.t
        if 'project_topics' in item:
            return self.project_course(item)
        topics=''.join(f'<li>{e(topic)}</li>' for topic in item['topics'][self.i])
        projects=self.term_projects(item.get('term_projects',[]))
        return f'''<article class="wrap inner-page course-detail"><div class="breadcrumb">{link(self.url('courses.html'),t('All courses','รายวิชาทั้งหมด'),'back-link')}</div>
        <header class="course-detail-heading"><h1 lang="en">{e(item['title'])}</h1></header>
        {GRADE_ANNOUNCEMENT[self.lang]}
        <div class="course-detail-grid"><section class="course-description" aria-labelledby="course-description-title"><h2 id="course-description-title">{t('Course Description','คำอธิบายรายวิชา')}</h2><p>{e(item['description'][self.i])}</p></section>
        <section class="course-topics" aria-labelledby="course-topics-title"><h2 id="course-topics-title">{t('Key Topics','หัวข้อสำคัญ')}</h2><ul>{topics}</ul></section></div>{projects}</article>'''

    def project_course(self,item):
        t=self.t
        cards=[]
        for topic in item['project_topics']:
            videos=self.project_videos(topic.get('videos',[]))
            media=''.join(videos) if videos else f'<p class="project-video-empty">{t("Project videos will be added here.","จะเพิ่มวิดีโอโครงงานในส่วนนี้")}</p>'
            gallery_class=' project-video-gallery' if videos else ''
            cards.append(f'<article class="term-project-year{gallery_class}"><h3>{e(topic["title"])}</h3><div class="term-project-videos">{media}</div></article>')
        content=f'<div class="term-project-grid">{"".join(cards)}</div>' if cards else f'<p class="project-video-empty">{t("Project topics and videos will be added here.","จะเพิ่มหัวข้อโครงงานและวิดีโอในส่วนนี้")}</p>'
        return f'''<article class="wrap inner-page course-detail"><div class="breadcrumb">{link(self.url('courses.html'),t('All courses','รายวิชาทั้งหมด'),'back-link')}</div>
        <header class="course-detail-heading"><h1 lang="en">{e(item['title'])}</h1></header>
        {GRADE_ANNOUNCEMENT[self.lang]}
        <section class="term-projects" aria-labelledby="project-topics-title"><h2 id="project-topics-title">{t('Project Topics','หัวข้อโครงงาน')}</h2>{content}</section></article>'''

    def project_videos(self,entries):
        t=self.t
        videos=[]
        for video in entries:
            title=e(video['title'])
            source=video['url']
            url=e(source if source.startswith(('https://','http://')) else self.relative(source))
            if video.get('web_video'):
                web_video=e(self.relative(video['web_video']))
                poster=e(self.relative(video['poster']))
                videos.append(f'<figure class="project-video project-video-embed"><video controls muted playsinline preload="none" poster="{poster}" src="{web_video}" aria-label="{title}"></video><figcaption><span>{title}</span><a href="{url}" target="_blank" rel="noopener noreferrer">{t("Open in Drive","เปิดใน Drive")}{arrow("out")}</a></figcaption></figure>')
            elif video.get('drive_id'):
                drive_id=e(video['drive_id'])
                videos.append(f'<figure class="project-video project-video-embed"><iframe src="https://drive.google.com/file/d/{drive_id}/preview" title="{title}" loading="lazy" allow="fullscreen" allowfullscreen></iframe><figcaption><span>{title}</span><a href="{url}" target="_blank" rel="noopener noreferrer">{t("Open in Drive","เปิดใน Drive")}{arrow("out")}</a></figcaption></figure>')
            elif source.split('?')[0].lower().endswith(('.mp4','.webm','.ogg')):
                if video.get('poster'):
                    poster=e(self.relative(video['poster']))
                    videos.append(f'<figure class="project-video project-video-embed"><video controls muted playsinline preload="none" poster="{poster}" src="{url}" aria-label="{title}"></video><figcaption><span>{title}</span></figcaption></figure>')
                else:
                    videos.append(f'<figure class="project-video"><video controls muted playsinline preload="metadata" src="{url}" aria-label="{title}"></video><figcaption>{title}</figcaption></figure>')
            else:
                videos.append(f'<a class="project-video-link" href="{url}" target="_blank" rel="noopener noreferrer">{title}{arrow("out")}</a>')
        return videos

    def term_projects(self,projects):
        if not projects:
            return ''
        t=self.t
        cards=[]
        for project in sorted(projects,key=lambda item:item['year'],reverse=True):
            year=e(project['year'])
            videos=self.project_videos(project.get('videos',[]))
            media=''.join(videos) if videos else f'<p class="project-video-empty">{t("Student project videos will be added here.","จะเพิ่มวิดีโอผลงานนักศึกษาในส่วนนี้")}</p>'
            gallery_class=' project-video-gallery' if videos else ''
            topic=f'<h4 lang="en">{e(project["topic"])}</h4>' if project.get('topic') else ''
            cards.append(f'<article class="term-project-year{gallery_class}" id="term-project-{year}"><h3>{year}</h3>{topic}<div class="term-project-videos">{media}</div></article>')
        # Cobot Lab has one video gallery; override the single-year card's narrow width only here.
        grid_style=' style="grid-template-columns:minmax(0,1fr)"' if self.route=='courses/cobot-lab.html' and len(projects)==1 and projects[0].get('videos') else ''
        return f'<section class="term-projects" id="term-project" aria-labelledby="term-project-title"><h2 id="term-project-title">{t("Term Project","Term Project (โครงงานประจำรายวิชา)")}</h2><div class="term-project-grid"{grid_style}>{"".join(cards)}</div></section>'

    def internal(self):
        t=self.t
        return f'''<section class="internal-page"><div class="wrap internal-wrap" data-internal-page data-vault="{self.asset('internal-content.v1.json')+'?v=7'}" data-language="{self.lang}" data-checking="{t('Unlocking…','กำลังปลดล็อก…')}" data-wrong="{t('Incorrect password. Please try again.','รหัสผ่านไม่ถูกต้อง กรุณาลองอีกครั้ง')}" data-error="{t('Unable to open the workspace. Please refresh and try again.','ไม่สามารถเปิดพื้นที่ภายในได้ กรุณารีเฟรชแล้วลองอีกครั้ง')}" data-unavailable="{t('A browser with HTTPS and Web Crypto support is required.','ต้องใช้เบราว์เซอร์ที่รองรับ HTTPS และ Web Crypto')}">
        <div class="internal-panel" data-lock-panel>
          <div class="internal-lock" aria-hidden="true"><span></span></div>
          <h1>Lab Internal</h1><p class="internal-lede">{t('Enter the shared lab password to access the internal workspace.','กรอกรหัสผ่านกลางของแล็บเพื่อเข้าใช้งานพื้นที่ภายใน')}</p>
          <form class="internal-form" data-unlock-form method="post" hidden>
            <label for="lab-password">{t('Shared password','รหัสผ่านกลาง')}</label>
            <div class="internal-password"><input id="lab-password" type="password" autocomplete="current-password" required spellcheck="false" autocapitalize="none" placeholder="{t('Enter password','กรอกรหัสผ่าน')}"><button type="button" data-toggle-password aria-controls="lab-password" aria-pressed="false" data-show="{t('Show','แสดง')}" data-hide="{t('Hide','ซ่อน')}">{t('Show','แสดง')}</button></div>
            <button class="internal-submit" type="submit">{t('Unlock Lab Internal','เข้าสู่ Lab Internal')}</button>
          </form>
          <p class="internal-status" role="status" aria-live="polite" data-internal-status></p>
          <noscript><p class="internal-status">{t('Enable JavaScript to decrypt the protected workspace.','เปิดใช้งาน JavaScript เพื่อถอดรหัสพื้นที่ภายใน')}</p></noscript>
        </div>
        <section class="internal-panel internal-unlocked" data-unlocked-panel hidden>
          <div class="internal-top"><h2 role="heading" aria-level="1" tabindex="-1" data-internal-title></h2><button type="button" class="internal-lock-button" data-relock>{t('Lock','ล็อก')}</button></div>
          <div data-internal-content></div>
        </section></div></section>'''

    def render(self, content, title, description):
        t=self.t
        home = self.route == 'index.html'
        theme_color = '#0c1522' if home else '#f8f8f5'
        body_class = 'home-page' if home else 'academic-page'
        internal = self.route == 'internal.html'
        internal_head = f'<meta name="robots" content="noindex, nofollow"><link rel="stylesheet" href="{self.asset("internal-research.css")+"?v=4"}"><script src="{self.asset("internal-v6.js")}" defer></script>' if internal else ''
        grade_head = f'<link rel="stylesheet" href="{self.asset("course-grades.css")}?v=1"><script type="module" src="{self.asset("course-grades.mjs")}?v=1"></script>' if self.route.startswith('courses/') else ''
        alt_links=''.join(f'<link rel="alternate" hreflang="{code}" href="{self.url(self.route,code)}">' for code in ['en','th'])
        return f'''<!doctype html>
<html lang="{self.lang}" class="no-js"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title><meta name="description" content="{e(description)}"><meta name="theme-color" content="{theme_color}">{alt_links}
<link rel="icon" href="{self.asset('mrl-icon.png')}" type="image/png"><link rel="stylesheet" href="{self.asset('site.css')+('?v=20261223-funding-thanks' if self.route=='funding.html' else '?v=20261223-funding')}"><script src="{self.asset('site.js')+('?v=20261223-home-research-gallery' if home else '')}" defer></script>{internal_head}{grade_head}</head>
<body class="{body_class}">{self.header()}<main id="main" tabindex="-1">{content}</main>{self.footer()}</body></html>'''

def build():
    for language in ('en','th'):
        routes=[('index.html',None),('contributions.html',None),('people.html',None),('facility.html',None),('courses.html',None),('funding.html',None),('internal.html',None)] + [('research/'+a['id']+'.html',a) for a in AREAS] + [('courses/'+c['id']+'.html',c) for c in COURSES]
        for route,item in routes:
            p=Page(language,route)
            if route.startswith('courses/'):
                content=p.course(item)
                title=item['title']+' | '+SITE['name']
                description=item['description'][p.i]
            elif item:
                content = p.area(item)
                title = item['title'][p.i]+' | '+SITE['name']
                description = item['short'][p.i]
            elif route=='contributions.html':
                content=p.archive()
                title=p.t('Contributions','ผลงานของแล็บ')+' | '+SITE['name']
                description=p.t('Search the lab’s journal articles, conferences and prototypes.','ค้นหาบทความ งานประชุมวิชาการ และต้นแบบจากแล็บ')
            elif route=='people.html':
                content=p.people()
                title=p.t('People','ทีมวิจัย')+' | '+SITE['name']
                description=p.t('Meet the lab team at Thammasat University and explore graduate research.','รู้จักทีมวิจัยที่มหาวิทยาลัยธรรมศาสตร์ และแนวทางร่วมวิจัยระดับบัณฑิตศึกษา')
            elif route=='facility.html':
                content=p.facility()
                title=p.t('Facilities','เครื่องมือแล็บ')+' | '+SITE['name']
                description=p.t('Research equipment and experimental facilities at the Multiscale Robotics Lab.','เครื่องมือวิจัยและระบบทดลองของแล็บ Multiscale Robotics')
            elif route=='courses.html':
                content=p.courses()
                title=p.t('Courses','รายวิชา')+' | '+SITE['name']
                description=p.t('Courses in mechanics, dynamics, robotics, intelligent systems and machine learning.','รายวิชากลศาสตร์ พลศาสตร์ วิทยาการหุ่นยนต์ ระบบอัจฉริยะ และการเรียนรู้ของเครื่อง')
            elif route=='funding.html':
                content=p.funding()
                title=p.t('Funding','ทุนวิจัย')+' | '+SITE['name']
                description=p.t('Research grants and funding collaboration opportunities at the Multiscale Robotics Lab.','ทุนวิจัยและโอกาสสนับสนุนงานวิจัยของแล็บ Multiscale Robotics')
            elif route=='internal.html':
                content=p.internal()
                title='Lab Internal | '+SITE['name']
                description=p.t('Shared-password access to the lab workspace.','พื้นที่ภายในแล็บที่เข้าถึงด้วยรหัสผ่านกลาง')
            else:
                content=p.home()
                title=SITE['name']+' | '+p.t('Thammasat University','มหาวิทยาลัยธรรมศาสตร์')
                description=SITE['hero'][p.i]
            output = ROOT / p.path
            output.parent.mkdir(parents=True,exist_ok=True)
            output.write_text(p.render(content,title,description),encoding='utf-8')
if __name__=='__main__':
    build()
