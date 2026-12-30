{
/* Feedback forms: every <form data-fb="kind"> posts to Liam's Google script, which emails him. */
const SEND_URL = 'https://script.google.com/macros/s/AKfycbz0mb8IHbjmk5zIaDjLPmQd0djb_59rYbc4WEE_QRV_tpYzNT7A6pcyB12NzG4oSjUt/exec';

document.querySelectorAll('form[data-fb]').forEach(f => {
  let answer = '';
  const blank = f.innerHTML;
  f.reset0 = () => { if (f.querySelector('.ok')) { f.innerHTML = blank; answer = ''; } };
  f.addEventListener('click', e => {
    const b = e.target.closest('.opt'); if (!b) return;
    answer = b.dataset.v;
    f.querySelectorAll('.opt').forEach(x => x.setAttribute('aria-pressed', x === b));
    const more = f.querySelector('.more-q'); if (more) more.hidden = false;
  });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const val = n => (f.querySelector(`[name=${n}]`) || {}).value || '';
    const msg = val('message').trim();
    const err = f.querySelector('.err');
    if (!msg && (!answer || 'note' in f.dataset)) { err.hidden = false; err.textContent = f.dataset.need || 'Add a note first.'; return; }
    err.hidden = true;
    const go = f.querySelector('button[type=submit]'); go.disabled = true; const label = go.textContent; go.textContent = 'Sending…';
    const payload = {kind: 'feedback', form: f.dataset.fb, page: location.pathname, answer, message: msg,
      name: val('name').trim(), email: val('email').trim(), website: val('website')};
    let ok = false;
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 30000);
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

/* "Help me make this better" dialog: footer link and Yumi */
const dlg = document.getElementById('fixdlg');
document.querySelectorAll('[data-open-fix]').forEach(b => b.addEventListener('click', () => {
  if (dlg && dlg.showModal) { dlg.querySelector('form').reset0(); dlg.showModal(); } else location.href = 'mailto:liamsoper@gmail.com';
}));
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => dlg && dlg.close()));
if (dlg) dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

/* Comments under posts. They come from Liam's comments script, which checks each one before it shows up. */
const COMMENTS_URL = 'https://script.google.com/macros/s/AKfycbwpz3dTqn2eUGlp7QfoI9ihFNTInoZhol0JnB4UJ1yWCGpnsndJUudrmyP_3fl0dj8_aw/exec', COMMENTS_ON = false;
document.querySelectorAll('[data-comments]').forEach(box => {
  const send = window.commentsDemo || ((page, body) => {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 30000);
    return fetch(COMMENTS_URL + (body ? '' : '?page=' + encodeURIComponent(page)), body ? {method: 'POST', body: JSON.stringify(body), signal: ctl.signal} : {signal: ctl.signal})
      .then(r => r.json()).finally(() => clearTimeout(t));
  });
  if (!window.commentsDemo && !(COMMENTS_URL && (COMMENTS_ON || location.hash === '#try-comments'))) return; // not switched on yet: the section stays hidden
  const page = box.dataset.comments, list = box.querySelector('.cm-list'), f = box.querySelector('form'), err = f.querySelector('.err'), note = f.querySelector('.ok');
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text) x.textContent = text; return x; };
  const add = c => {
    const li = el('li'), who = el('div', 'cm-who'), day = new Date(c.at);
    who.append(el('b', '', c.name), el('span', '', day.toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric'})));
    li.append(who, el('p', 'cm-text', c.text));
    if (c.reply) {
      const r = el('div', 'cm-reply'), w = el('div', 'cm-who'), i = el('img');
      i.src = (document.body.dataset.root || '') + 'assets/img/liam-avatar.jpg'; i.alt = '';
      w.append(i, el('b', '', 'Liam')); r.append(w, el('p', 'cm-text', c.reply)); li.append(r);
    }
    list.append(li); list.hidden = false;
  };
  box.hidden = false;
  send(page).then(d => { if (d.ok) d.comments.forEach(add); }).catch(() => {}); // if they can't load, the box still works
  let began = 0;
  f.addEventListener('input', () => { began = began || Date.now(); note.textContent = ''; });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const v = n => f.elements[n].value.trim(), go = f.querySelector('button');
    err.textContent = note.textContent = '';
    const miss = !v('text') ? ['text', 'Write a comment first.'] : !v('name') ? ['name', 'Add your name first.'] : v('email') && !/^\S+@\S+\.\S+$/.test(v('email')) ? ['email', 'That email looks off. Fix it, or leave it blank.'] : null;
    if (miss) { err.textContent = miss[1]; f.elements[miss[0]].focus(); return; }
    const c = {page, name: v('name'), text: v('text'), email: v('email'), website: f.elements.website.value, seconds: began ? (Date.now() - began) / 1000 : null};
    go.disabled = true; go.textContent = 'Posting…';
    let d = {}; try { d = await send(page, c); } catch (x) {}
    go.disabled = false; go.textContent = 'Post comment';
    if (!d.ok) { err.innerHTML = 'That didn’t post, but your words are still here. Try again, or email <a href="mailto:liamsoper@gmail.com">liamsoper@gmail.com</a>.'; return; }
    if (d.status === 'published') { add({name: c.name, text: c.text, at: Date.now()}); note.textContent = 'It’s up. Thank you!'; }
    else note.textContent = 'Got it, thank you. I read this one before it goes up.';
    f.elements.text.value = ''; began = 0;
  });
});

/* Light and dark: the choice is remembered, and the booking page reads the same one */
const tgl = document.querySelector('.tgl'), page = document.documentElement;
const drawTheme = () => {
  const d = page.classList.contains('dark');
  if (tgl) tgl.setAttribute('aria-label', d ? 'Switch to light mode' : 'Switch to dark mode');
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = d ? '#1a1c1f' : '#0f1729';
};
if (tgl) tgl.addEventListener('click', () => {
  const d = page.classList.toggle('dark');
  try { localStorage.setItem('meet-mode', d ? 'dark' : 'light'); } catch (e) {}
  drawTheme(); document.dispatchEvent(new Event('themechange'));
});
/* Going back, or a second open tab, picks up a change made on another page */
const syncTheme = () => {
  let m = null; try { m = localStorage.getItem('meet-mode'); } catch (e) { return; }
  if (page.classList.contains('dark') === (m === 'dark')) return;
  page.classList.toggle('dark', m === 'dark'); drawTheme(); document.dispatchEvent(new Event('themechange'));
};
addEventListener('pageshow', e => { if (e.persisted) syncTheme(); });
addEventListener('storage', e => { if (e.key === 'meet-mode') syncTheme(); });
drawTheme();

/* Home: header turns solid once you scroll past the hero's top */
if (document.body.classList.contains('home')) {
  const onScroll = () => document.body.classList.toggle('solid', scrollY > 40);
  addEventListener('scroll', onScroll, {passive: true}); onScroll();
}

/* Phones: the header slides away while you scroll down and comes back as soon as you scroll up */
const hd = document.querySelector('.hd');
if (hd) {
  let last = scrollY;
  addEventListener('scroll', () => {
    const y = Math.max(0, scrollY);
    if (Math.abs(y - last) < 8) return;
    hd.classList.toggle('away', y > last && y > 120); last = y;
  }, {passive: true});
  hd.addEventListener('focusin', () => hd.classList.remove('away'));
}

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

/* "Play with the rules": a made-up week that follows the same rules as the real booking page */
const rg = document.getElementById('rgrid');
if (rg) {
  const WEEK = [
    ['Mon', ['Lunch', 'work', 'Team meeting'], ['Evening']],
    ['Tue', ['Lunch'], ['Evening', 'plans', 'Date night']],
    ['Wed', ['Lunch', 'work', 'Project review'], ['Evening']],
    ['Thu', ['Lunch'], ['Evening', 'thu', 'Networking event']],
    ['Fri', ['Lunch'], null],
    ['Sat', ['Morning'], null],
    ['Sun', ['Morning', 'plans', 'Family brunch'], null]
  ];
  const on = {work: true, plans: true, thu: true, day: true, week: true};
  const sw = [...document.querySelectorAll('.rsw [data-r]')]; /* one switch per rule, or data-r="all" for every rule at once */
  const drawSw = () => sw.forEach(b => b.setAttribute('aria-checked', b.dataset.r === 'all' ? Object.values(on).every(Boolean) : on[b.dataset.r]));
  let booked = [];
  const say = document.getElementById('rsay');
  const state = (d, i, c) => {
    const id = d + i;
    if (booked.includes(id)) return ['booked', 'Booked'];
    if (c[1] && on[c[1]]) return ['shut', c[2]];
    if (on.week && booked.length >= 3) return ['shut', 'Week is full'];
    if (on.day && booked.some(b => b.slice(0, 3) === d)) return ['shut', 'One a day'];
    return ['open', 'Open'];
  };
  const drawWeek = () => {
    let open = 0, total = 0, clash = 0;
    const rows = WEEK.map(([d, ...cs]) => `<div class="rrow"><b>${d}</b>${cs.map((c, i) => {
      if (!c) return '<span></span>';
      total++; const [k, t] = state(d, i, c); if (k === 'open') open++; if (k === 'booked' && c[1]) clash++;
      const l = cs[1] ? t : `${c[0]}: ${t.charAt(0).toLowerCase() + t.slice(1)}`;
      return k === 'shut' ? `<span class="rc shut">${l}</span>` : `<button type="button" class="rc ${k}" data-id="${d + i}" aria-pressed="${k === 'booked'}" aria-label="${d} ${c[0].toLowerCase()}, ${k === 'open' ? 'open, book it' : 'booked, cancel it'}">${l}</button>`;
    }).join('')}</div>`).join('');
    rg.innerHTML = '<div class="rrow rh" aria-hidden="true"><span></span><span>Lunch</span><span>Evening</span></div>' + rows;
    const n = booked.length;
    say.textContent = clash ? `You just booked over something real. That's the problem I had.`
      : !Object.values(on).some(Boolean) ? `${open} of ${total} times open. No rules, no life.`
      : n >= 3 && on.week ? 'Three calls booked. The rest of the week is for building.'
      : n ? `${n} booked, ${open} still open.` : `${open} of ${total} times open. Tap one to book it.`;
  };
  sw.forEach(b => b.addEventListener('click', () => {
    const r = b.dataset.r;
    if (r === 'all') { const v = !Object.values(on).every(Boolean); Object.keys(on).forEach(k => { on[k] = v; }); } else on[r] = !on[r];
    drawSw(); drawWeek();
  }));
  rg.addEventListener('click', e => {
    const b = e.target.closest('[data-id]'); if (!b) return; const id = b.dataset.id;
    booked = booked.includes(id) ? booked.filter(x => x !== id) : booked.concat(id); drawWeek();
    const again = rg.querySelector(`[data-id="${id}"]`); if (again) again.focus({preventScroll: true});
  });
  document.getElementById('rreset').addEventListener('click', () => {
    booked = []; Object.keys(on).forEach(k => { on[k] = true; });
    drawSw(); drawWeek();
  });
  drawWeek();
}

/* Yumi's photos on About: tap one to see the whole picture. Arrows, arrow keys or a swipe move through them. */
const pics = [...document.querySelectorAll('.cgrid figure')];
if (pics.length && window.HTMLDialogElement) {
  const lb = document.createElement('dialog');
  lb.className = 'lb'; lb.setAttribute('aria-label', 'Yumi photos');
  const chev = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  lb.innerHTML = `<figure><img alt="" width="480" height="600"><figcaption aria-live="polite"></figcaption></figure>
    <button class="lbb lbx" type="button" aria-label="Close" autofocus>${chev('M6 6l12 12M18 6L6 18')}</button>
    <button class="lbb lbp" type="button" aria-label="Previous photo">${chev('M15 5l-7 7 7 7')}</button>
    <button class="lbb lbn" type="button" aria-label="Next photo">${chev('M9 5l7 7-7 7')}</button>`;
  document.body.append(lb);
  const big = lb.querySelector('img'), cap = lb.querySelector('figcaption');
  let at = 0, x0 = null;
  const go = i => {
    at = (i + pics.length) % pics.length;
    const im = pics[at].querySelector('img');
    big.src = im.src; big.alt = im.alt; cap.textContent = pics[at].querySelector('figcaption').textContent;
  };
  pics.forEach((f, i) => {
    const im = f.querySelector('img'), b = document.createElement('button');
    b.type = 'button'; b.className = 'zoom'; b.setAttribute('aria-label', 'View larger: ' + im.alt);
    im.replaceWith(b); b.append(im);
    b.addEventListener('click', () => { go(i); lb.showModal(); });
  });
  lb.querySelector('.lbp').addEventListener('click', () => go(at - 1));
  lb.querySelector('.lbn').addEventListener('click', () => go(at + 1));
  lb.addEventListener('click', e => { if (e.target === lb || e.target.closest('.lbx')) lb.close(); });
  lb.addEventListener('close', () => pics[at].querySelector('.zoom').focus());
  lb.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') go(at - 1); if (e.key === 'ArrowRight') go(at + 1); });
  lb.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, {passive: true});
  lb.addEventListener('touchend', e => {
    if (x0 === null) return;
    const d = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(d) > 50) go(at + (d < 0 ? 1 : -1));
  });
}

/* Yumi in the corner: tap her for the feedback card. "Let her nap" puts her to sleep until the next visit,
   and a bag of treats appears at the very bottom of the page. Shake it and she comes back. */
const yu = document.getElementById('yumi'), yb = document.getElementById('ybtn'), yc = document.getElementById('ycard');
if (yu) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const note = on => { try { on ? sessionStorage.setItem('yumi-nap', '1') : sessionStorage.removeItem('yumi-nap'); } catch (e) {} };
  const show = open => { yc.hidden = !open; yb.setAttribute('aria-expanded', open); };
  const eye = (x, y) => `<ellipse class="lid" cx="${x}" cy="${y}" rx="19" ry="18"/><path class="lash" d="M${x - 15} ${y + 2}q15 12 30 0"/>`;
  yb.insertAdjacentHTML('beforeend', `<svg class="yeyes" viewBox="0 0 264 336" aria-hidden="true">${eye(88.5, 161)}${eye(176.5, 165)}</svg>`);
  yu.insertAdjacentHTML('beforeend', '<span class="zz" aria-hidden="true"><i>z</i><i>z</i><i>Z</i></span>');

  const bag = document.createElement('button');
  bag.type = 'button'; bag.className = 'treats'; bag.hidden = true; bag.setAttribute('aria-label', 'Wake Yumi: shake the treats');
  bag.innerHTML = `<span>Wake Yumi</span><svg viewBox="0 0 48 56" aria-hidden="true">
    <g class="bits"><circle cx="17" cy="9" r="2.6"/><circle cx="24" cy="7" r="3"/><circle cx="31" cy="9" r="2.6"/><circle cx="27" cy="10" r="2.2"/></g>
    <path class="bg1" d="M9 12l3.75 3L16.5 12l3.75 3L24 12l3.75 3L31.5 12l3.75 3L39 12l2 37a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4z"/>
    <path class="bg2" d="M8.6 20h30.8"/>
    <path class="fish" d="M12.5 36c4-6.5 13-7.5 18.5-1.2l5-4.3c-.8 3.7-.8 7.3 0 11l-5-4.3C25.5 43.5 16.5 42.5 12.5 36z"/><circle class="fe" cx="18.5" cy="34.8" r="1.4"/></svg>`;
  const foot = document.querySelector('.ft'); if (foot) foot.append(bag);

  let busy = false;
  const asleep = () => { yu.hidden = true; yu.classList.remove('sleepy'); bag.hidden = false; busy = false; };
  const nap = e => {
    if (busy) return;
    show(false); note(true);
    const keys = e && e.detail === 0; // started from the keyboard: leave focus on the treats
    if (still.matches) { asleep(); if (keys) bag.focus({preventScroll: true}); return; }
    busy = true; yu.classList.add('sleepy');
    setTimeout(() => { asleep(); if (keys) bag.focus({preventScroll: true}); }, 4400);
  };
  const wake = e => {
    if (busy) return;
    note(false);
    const keys = e.detail === 0;
    const up = () => { bag.hidden = true; bag.classList.remove('shake', 'gone'); yu.classList.remove('waking'); busy = false; if (keys) yb.focus(); };
    if (still.matches) { yu.hidden = false; up(); return; }
    busy = true; bag.classList.add('shake');
    setTimeout(() => { yu.hidden = false; yu.classList.add('waking'); bag.classList.add('gone'); }, 850);
    setTimeout(up, 2350);
  };
  let was = null; try { was = sessionStorage.getItem('yumi-nap'); } catch (e) {}
  if (was) asleep();
  yb.addEventListener('click', () => { if (!busy) show(yc.hidden); });
  document.getElementById('ynap').addEventListener('click', nap);
  bag.addEventListener('click', wake);
  yc.querySelector('[data-open-fix]').addEventListener('click', () => show(false));
  addEventListener('click', e => { if (!yc.hidden && !yu.contains(e.target)) show(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !yc.hidden) { show(false); yb.focus(); } });
}
}
