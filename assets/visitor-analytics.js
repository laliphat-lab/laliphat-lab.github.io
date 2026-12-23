/* Consent-based, page-view-only Google Analytics for public pages. */
(() => {
  'use strict';
  if (location.protocol !== 'https:' || location.hostname !== 'laliphat-lab.github.io' ||
      /(?:^|\/)internal(?:\.html)?\/?$/i.test(location.pathname) || document.querySelector('[data-internal-page]')) return;
  const id = 'G-ZN74SVHTDL', key = 'mrl.analyticsConsent.v1';
  const th = document.documentElement.lang === 'th';
  const t = (en, thai) => th ? thai : en;
  const text = (tag, value) => { const e = document.createElement(tag); e.textContent = value; return e; };
  const read = () => { try { return localStorage.getItem(key); } catch { return null; } };
  const save = (value) => { try { localStorage.setItem(key, value); } catch {} };
  let consent = read(), loaded = false, panel;
  const privacySignal = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
  function start() {
    if (loaded || consent !== 'yes' || privacySignal) return;
    loaded = true;
    window['ga-disable-' + id] = false;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    gtag('js',new Date());
    let referrer = '';
    try { const r = new URL(document.referrer);
      if (r.origin !== location.origin) referrer = r.origin;
      else if (!/(?:^|\/)internal(?:\.html)?\/?$/i.test(r.pathname)) referrer = r.origin+r.pathname;
    } catch {}
    gtag('config',id,{allow_google_signals:false,allow_ad_personalization_signals:false,send_page_view:false,
      page_location:location.origin+location.pathname,page_referrer:referrer});
    gtag('event','page_view',{page_location:location.origin+location.pathname,page_referrer:referrer,page_title:document.title});
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id='+id;
    document.head.appendChild(script);
  }
  function choose(value) {
    consent = value; save(value);
    window['ga-disable-' + id] = value !== 'yes' || privacySignal;
    if (value === 'yes') {
      if (loaded && !privacySignal) { window.dataLayer?.push((function(){return arguments;})('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'})); }
      else start();
    }
    else if (loaded) {
      window.dataLayer?.push((function(){return arguments;})('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'}));
      for (const cookie of document.cookie.split(';')) {
        const name = cookie.split('=')[0].trim();
        if (name === '_ga' || name.startsWith('_ga_')) {
          document.cookie = name+'=; Max-Age=0; path=/; SameSite=Lax; Secure';
          document.cookie = name+'=; Max-Age=0; path=/; domain=laliphat-lab.github.io; SameSite=Lax; Secure';
        }
      }
    }
    panel?.remove(); panel = undefined;
  }
  function show() {
    if (panel || privacySignal) return;
    panel = document.createElement('aside');
    panel.setAttribute('aria-label',t('Website analytics preferences','การตั้งค่าสถิติเข้าชมเว็บไซต์'));
    panel.style.cssText='position:fixed;bottom:16px;left:16px;right:16px;max-width:580px;margin-inline:auto;z-index:1000;background:#fff;color:#252525;border:1px solid #aaa;border-radius:10px;box-shadow:0 4px 20px #0002;padding:14px;font-size:14px;line-height:1.5';
    const p = text('p',t('We use Google Analytics only with your permission to count visits and report approximate countries. Google uses analytics cookies and processes visit data. No advertising tracking or Lab Internal activity. You can change your choice at any time.','เราใช้ Google Analytics เมื่อได้รับความยินยอมเท่านั้น เพื่อวัดจำนวนเข้าชมและประเทศโดยประมาณ Google ใช้คุกกี้สถิติและประมวลผลข้อมูลเข้าชม ไม่ติดตามเพื่อโฆษณาหรือกิจกรรมใน Lab Internal เปลี่ยนการตั้งค่าได้ตลอดเวลา'));
    p.style.margin='0 0 8px';
    const link = text('a',t('How Google processes data','การประมวลผลข้อมูลโดย Google'));
    link.href='https://policies.google.com/technologies/partner-sites'; link.target='_blank'; link.rel='noopener noreferrer';
    link.style.cssText='display:inline-block;color:#235a83;text-decoration:underline;margin-bottom:8px';
    const actions = document.createElement('div'); actions.style.cssText='display:flex;gap:8px;flex-wrap:wrap';
    for (const [value,label] of [['yes',t('Allow analytics','อนุญาตการวัดสถิติ')],['no',t('Decline','ไม่อนุญาต')]]) {
      const button=text('button',label);button.type='button';
      button.style.cssText='border:1px solid #555;background:#fff;color:#252525;font:inherit;font-weight:600;border-radius:6px;padding:8px 14px;cursor:pointer';
      button.addEventListener('click',()=>choose(value)); actions.append(button);
    }
    panel.append(p,link,actions);document.body.append(panel);
  }
  const footer=document.querySelector('.footer-base div');
  if(footer) {
    const button=text('button',t('Analytics preferences','การตั้งค่าสถิติเข้าชม'));
    button.type='button'; button.style.cssText='border:0;background:none;color:inherit;font:inherit;text-decoration:underline;cursor:pointer;padding:0';
    button.addEventListener('click',()=>{if(privacySignal){alert(t('Your browser privacy preference disables analytics.','เบราว์เซอร์ของคุณปิดการวัดสถิติไว้'));}else show();});
    footer.append(button);
  }
  if(privacySignal) { window['ga-disable-'+id]=true; return; }
  if(consent==='yes')start();else if(consent!=='no')show();
})();
