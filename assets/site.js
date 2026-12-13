{
/* Feedback forms: every <form data-fb="kind"> posts to Liam's Google script, which emails him. */
const SEND_URL = 'https://script.google.com/macros/s/AKfycbz0mb8IHbjmk5zIaDjLPmQd0djb_59rYbc4WEE_QRV_tpYzNT7A6pcyB12NzG4oSjUt/exec';

document.querySelectorAll('form[data-fb]').forEach(f => {
  let answer = '';
  f.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => {
    answer = b.dataset.v;
    f.querySelectorAll('.opt').forEach(x => x.setAttribute('aria-pressed', x === b));
    const more = f.querySelector('.more-q'); if (more) more.hidden = false;
  }));
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const val = n => (f.querySelector(`[name=${n}]`) || {}).value || '';
    const msg = val('message').trim();
    const err = f.querySelector('.err');
    if (!answer && !msg) { err.hidden = false; err.textContent = f.dataset.need || 'Add a note first.'; return; }
    err.hidden = true;
    const go = f.querySelector('button[type=submit]'); go.disabled = true; const label = go.textContent; go.textContent = 'Sending…';
    const payload = {kind: 'feedback', form: f.dataset.fb, page: location.pathname, answer, message: msg,
      name: val('name').trim(), email: val('email').trim(), website: val('website')};
    let ok = false;
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 12000);
      const r = await fetch(SEND_URL, {method: 'POST', body: JSON.stringify(payload), signal: ctl.signal});
      clearTimeout(t); ok = !!(await r.json()).ok;
    } catch (x) { ok = false; }
    go.disabled = false; go.textContent = label;
    if (ok) {
      f.innerHTML = `<p class="ok">${f.dataset.thanks || 'Got it, thank you. I read every one of these.'}</p>`;
    } else {
      err.hidden = false;
      err.innerHTML = 'That didn’t send. You can email it to <a href="mailto:liamsoper@gmail.com">liamsoper@gmail.com</a> instead.';
    }
  });
});

/* "Suggestions? Tell me what to fix" dialog in the footer */
const dlg = document.getElementById('fixdlg');
document.querySelectorAll('[data-open-fix]').forEach(b => b.addEventListener('click', () => {
  if (dlg && dlg.showModal) dlg.showModal(); else location.href = 'mailto:liamsoper@gmail.com';
}));
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => dlg && dlg.close()));

/* Home: header turns solid once you scroll past the hero's top */
if (document.body.classList.contains('home')) {
  const onScroll = () => document.body.classList.toggle('solid', scrollY > 40);
  addEventListener('scroll', onScroll, {passive: true}); onScroll();
}

/* Recs: album and podcast artwork from Apple's public lookup (JSONP), favicons for newsletters.
   Each tile keeps its initials if an image can't load. */
const arts = [...document.querySelectorAll('[data-itunes-tile]')].map(t => [t.dataset.itunesTile, t, null])
  .concat([...document.querySelectorAll('[data-pod]')].map(t => [t.dataset.pod, t, t.dataset.match]));
if (arts.length) {
  window.__art = res => {
    for (const r of (res && res.results) || []) {
      const id = String(r.collectionId || r.trackId);
      for (const [want, tile, match] of arts) {
        if (want !== id || tile.querySelector('img')) continue;
        if (match && !String(r.collectionName || '').toLowerCase().includes(match)) continue;
        const url = (r.artworkUrl600 || r.artworkUrl100 || '').replace(/\/\d+x\d+bb\./, '/600x600bb.');
        if (!/^https:\/\//.test(url)) continue;
        const img = new Image(); img.alt = ''; img.loading = 'lazy'; img.onload = () => tile.appendChild(img); img.src = url;
      }
    }
  };
  const sc = document.createElement('script');
  sc.src = 'https://itunes.apple.com/lookup?id=' + arts.map(a => a[0]).join(',') + '&callback=__art';
  document.body.appendChild(sc);
}
document.querySelectorAll('[data-book]').forEach((t, n) => {
  const cb = '__book' + n;
  window[cb] = res => {
    const r = ((res && res.results) || []).find(x => String(x.trackName || '').toLowerCase().includes(t.dataset.match));
    const url = r && String(r.artworkUrl100 || '').replace(/\/\d+x\d+bb\./, '/400x400bb.');
    if (!url || !/^https:\/\//.test(url)) return;
    const img = new Image(); img.alt = ''; img.onload = () => t.appendChild(img); img.src = url;
  };
  const sc = document.createElement('script');
  sc.src = 'https://itunes.apple.com/search?entity=ebook&limit=5&term=' + encodeURIComponent(t.dataset.book) + '&callback=' + cb;
  document.body.appendChild(sc);
});
document.querySelectorAll('[data-fav]').forEach(t => {
  const img = new Image(); img.alt = '';
  img.onload = () => { if (img.naturalWidth >= 32) { t.classList.add('fav'); t.appendChild(img); } };
  img.src = 'https://www.google.com/s2/favicons?sz=128&domain=' + encodeURIComponent(t.dataset.fav);
});

/* Search: Cmd/Ctrl+K or the header button. Index is built with the site (assets/search.json). */
const sd = document.getElementById('srch'), sq = document.getElementById('sq'), sr = document.getElementById('sres');
const root = document.body.dataset.root || '';
let idx = null, sel = 0;
const escH = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function openSearch() {
  if (!sd || !sd.showModal) return;
  sd.showModal(); sq.value = ''; sq.focus(); draw('');
  if (!idx) { try { idx = await (await fetch(root + 'assets/search.json')).json(); } catch (e) { idx = []; } draw(sq.value); }
}
function draw(q) {
  if (!idx) { sr.innerHTML = '<li class="none">Loading\u2026</li>'; return; }
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = idx.map(p => { const hay = (p.t + ' ' + p.d + ' ' + p.x).toLowerCase(); let sc = 0;
    for (const w of words) { if (!hay.includes(w)) return null; sc += (p.t.toLowerCase().includes(w) ? 5 : 0) + 1; } return [sc, p]; })
    .filter(Boolean).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  sel = 0;
  sr.innerHTML = hits.length ? hits.map((p, i) => `<li><a href="${root}${p.u}"${i === 0 ? ' class="on"' : ''}><b>${escH(p.t)}</b><span>${escH(p.d)}</span></a></li>`).join('') : '<li class="none">Nothing matches that yet.</li>';
}
document.querySelectorAll('[data-search]').forEach(b => b.addEventListener('click', openSearch));
document.querySelectorAll('[data-close-s]').forEach(b => b.addEventListener('click', () => sd.close()));
addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); } });
if (sq) {
  sq.addEventListener('input', () => draw(sq.value));
  sq.addEventListener('keydown', e => {
    const links = [...sr.querySelectorAll('a')]; if (!links.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : links.length - 1)) % links.length; links.forEach((l, i) => l.classList.toggle('on', i === sel)); links[sel].scrollIntoView({block: 'nearest'}); }
    if (e.key === 'Enter') { e.preventDefault(); links[sel].click(); }
  });
}
}
