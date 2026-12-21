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
    content.replaceChildren(description, list);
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
      const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv, tagLength:128}, key, b64(vault.ciphertext));
      if (attempt !== sequence) { new Uint8Array(plain).fill(0); return; }
      stage = 'parse';
      let payload;
      try { payload = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(plain)); }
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
