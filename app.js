const $ = id => document.getElementById(id);
const EXECUTORS = ['Delta', 'Xeno', 'Synapse X', 'Fluxus', 'Arceus X', 'Evon', 'Codex', 'Vega X', 'Wave', 'Krnl'];
const samples = [['Welcome Script', 'Demo Game'], ['Hello World', 'Obby'], ['Greeting Box', 'Tycoon'], ['Print Test', 'Simulator'], ['Starter Template', 'Racing'], ['First Steps', 'Demo Game']]
  .map(([title, game], i) => ({ id: 's' + i, title, game, exec: ['Delta'], badExec: [], key: 'Keyless', status: 'published', sample: true, desc: 'Sample entry. It only prints a message.', code: `print("${title} from Your Hub")` }));
let current, game = 'All games', loaded = false;

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
const banned = uid => { const u = Store.data.users.find(x => x.by === uid); return u && u.bannedUntil && u.bannedUntil > Date.now(); };
const verified = uid => { const u = Store.data.users.find(x => x.by === uid); return u && u.verified; };
const publicList = () => {
  const real = Store.data.scripts.filter(s => s.status === 'published' && !s.private && !banned(s.by)).sort((a, b) => b.id - a.id);
  return real.length < 6 ? [...real, ...samples] : real;
};
const count = (field, id) => Store.data.stats.filter(u => (u[field] || []).includes(id)).length;
const mine = () => Store.data.stats.find(u => u.by === Store.me || !Store.db) || {};
const commentsOf = id => Store.data.comments.flatMap(u => (u.list || []).filter(c => c.scriptId === id)).sort((a, b) => a.at - b.at);

function raw(s) { return `https://yourhub.example/raw/${s.id}.lua`; } // placeholder host for the real deployment
function thumb(box, s) {
  const h = 100 + [...s.game].reduce((a, c) => a + c.charCodeAt(0), 0) % 140;
  box.style.background = `linear-gradient(135deg,hsl(${h} 70% 30%),#04120b 90%)`;
  box.replaceChildren(el('span', '', s.game));
  if (/^(\/_blob\/|data:image\/)/.test(s.img || '')) { const img = el('img'); img.src = s.img; img.alt = ''; box.append(img); }
  box.append(el('i', '', s.sample ? 'Sample' : (s.exec || [])[0] || ''));
}
function card(s) {
  const b = el('button', 'card'), t = el('span', 'thumb'), info = el('span', 'info');
  thumb(t, s);
  const title = el('b', '', s.title + (verified(s.by) ? ' ✓' : ''));
  info.append(title, el('small', '', `${count('views', s.id)} views, ${count('likes', s.id)} likes`));
  b.append(t, info); b.onclick = () => open(s);
  return b;
}
function likeLabel() { $('like').textContent = `${(mine().likes || []).includes(current.id) ? 'Liked' : 'Like'} (${count('likes', current.id)})`; }
function stat(field, id, toggle) {
  return Store.change('stats', Store.me, old => {
    const set = new Set(old[field] || []);
    toggle && set.has(id) ? set.delete(id) : set.add(id);
    return { likes: old.likes || [], views: old.views || [], [field]: [...set].slice(-500) };
  }, render);
}
function renderComments() {
  const list = commentsOf(current.id);
  $('vComments').replaceChildren(...(list.length ? list.map(c => {
    const p = el('p', 'comment'); p.append(el('b', '', c.by === Store.me ? 'You' : 'User'), document.createTextNode(': ' + c.text)); return p;
  }) : [el('p', 'meta', 'No comments yet.')]));
}
$('cForm').onsubmit = e => {
  e.preventDefault();
  const text = $('cText').value.trim(); if (!text) return;
  Store.change('comments', Store.me, l => [...l, { id: String(Date.now()), scriptId: current.id, text, by: Store.me, at: Date.now() }], () => { renderComments(); render(); });
  $('cText').value = '';
};
function open(s) {
  current = s;
  thumb($('vThumb'), s);
  $('vTitle').textContent = s.title + (verified(s.by) ? ' ✓' : '');
  $('vMeta').textContent = `${s.game} · works on: ${(s.exec || []).join(', ') || '—'}${(s.badExec || []).length ? ' · broken on: ' + s.badExec.join(', ') : ''} · ${s.key}`;
  $('vDesc').textContent = s.desc || '';
  $('vCode').textContent = `loadstring(game:HttpGet("${raw(s)}"))()`;
  $('copy').textContent = 'Copy loadstring';
  $('del').textContent = 'Delete';
  $('del').hidden = s.sample || !(s.by === Store.me || Store.owner || !Store.db);
  likeLabel(); renderComments();
  $('view').showModal();
  if (!(mine().views || []).includes(s.id)) stat('views', s.id).catch(() => {});
}
function render() {
  if (typeof adminOpen !== 'undefined' && adminOpen) return;
  const list = publicList(), q = $('q').value.trim().toLowerCase();
  const games = ['All games', ...new Set(list.map(s => s.game))];
  if (!games.includes(game)) game = 'All games';
  $('games').replaceChildren(...games.map(g => {
    const b = el('button', '', g); b.setAttribute('aria-pressed', g === game);
    b.onclick = () => { game = g; render(); }; return b;
  }));
  const found = list.filter(s => (game === 'All games' || s.game === game) && (s.title + ' ' + s.game).toLowerCase().includes(q));
  const score = s => count('likes', s.id) * 3 + count('views', s.id);
  $('trendBox').hidden = Boolean(q) || game !== 'All games';
  $('trend').replaceChildren(...[...list].sort((a, b) => score(b) - score(a)).slice(0, 8).map(card));
  $('listTitle').textContent = q ? 'Results' : game === 'All games' ? 'New scripts' : game;
  $('list').replaceChildren(...(found.length ? found.map(card) : [el('p', 'meta', 'No scripts match. Try another search.')]));
  if ($('view').open) likeLabel();
  if (loaded) $('note').textContent = Store.db ? '' : 'Local mode: uploads stay on this device.';
  $('maint').hidden = !(Store.data.site && Store.data.site.maintenance);
  document.querySelector('header').hidden = !$('maint').hidden;
  document.querySelector('.layout').hidden = !$('maint').hidden;
  const site = Store.data.site || {};
  $('hero').style.backgroundImage = site.banner ? `url(${site.banner})` : '';
  $('logoImg').src = site.logo || '';
  $('logoImg').hidden = !site.logo;
  $('logoTxt').hidden = Boolean(site.logo);
}
function myList() { return Store.data.scripts.filter(s => s.by === Store.me); }
function renderMine() {
  $('mine').replaceChildren(...(myList().length ? myList().map(s => {
    const r = el('div', 'arow');
    r.append(el('b', '', s.title));
    const dot = el('span', 'dot ' + (s.status === 'published' ? 'dot-g' : 'dot-y'));
    r.append(dot, el('small', '', s.status === 'published' ? 'Published' : 'Pending review'));
    return r;
  }) : [el('p', 'meta', 'You have not uploaded anything yet.')]));
}
$('mineBtn').onclick = () => { renderMine(); $('mineDlg').showModal(); };
$('linkBtn').onclick = () => {
  $('rbName').value = (Store.data.users.find(u => u.by === Store.me) || {}).robloxUsername || '';
  $('linkDlg').showModal();
};
$('linkForm').onsubmit = e => {
  e.preventDefault();
  Store.change('users', Store.me, old => ({ ...old, robloxUsername: $('rbName').value.trim() }), () => { $('linkDlg').close(); });
};

$('q').oninput = render;
$('add').onclick = () => {
  if (banned(Store.me)) { alert('Your account is suspended and cannot publish right now.'); return; }
  $('msg').textContent = '';
  $('file').parentElement.hidden = Boolean(Store.db) && !Store.assets;
  $('new').showModal();
};
$('premiumBtn').onclick = () => $('premium').showModal();
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('vCode').textContent); $('copy').textContent = 'Copied'; }
  catch (e) { getSelection().selectAllChildren($('vCode')); $('copy').textContent = 'Copy the selected text'; }
};
$('like').onclick = () => stat('likes', current.id, true).catch(() => { $('like').textContent = 'Sign in to like'; });
$('del').onclick = async () => {
  if ($('del').textContent === 'Delete') { $('del').textContent = 'Tap again to confirm'; return; }
  const id = current.id;
  try { await Store.change('scripts', current.by, l => l.filter(s => s.id !== id), render); $('view').close(); }
  catch (e) { $('del').textContent = 'Could not delete'; }
};
$('execBox').replaceChildren(...EXECUTORS.map(x => { const l = el('label', 'chk'); l.innerHTML = `<input type="checkbox" name="exec" value="${x}">${x}`; return l; }));
$('badBox').replaceChildren(...EXECUTORS.map(x => { const l = el('label', 'chk'); l.innerHTML = `<input type="checkbox" name="badExec" value="${x}">${x}`; return l; }));
$('form').onsubmit = async e => {
  e.preventDefault();
  if (banned(Store.me)) { $('msg').textContent = 'Your account is suspended and cannot publish right now.'; return; }
  const fd = new FormData(e.target);
  $('pub').disabled = true; $('msg').textContent = 'Submitting for review…';
  try {
    const s = {
      title: fd.get('title'), game: fd.get('game'), key: fd.get('key'), desc: fd.get('desc'), code: fd.get('code'),
      exec: fd.getAll('exec'), badExec: fd.getAll('badExec'),
      id: String(Date.now()), by: Store.me, status: 'review', private: false
    };
    if ($('file').files[0]) s.img = await Store.image($('file').files[0]);
    await Store.change('scripts', Store.me, l => [s, ...l], render);
    e.target.reset(); $('new').close();
  } catch (x) { $('msg').textContent = 'Not saved. Check that you are signed in and allowed to post, then try again.'; }
  $('pub').disabled = false;
};
render();
Store.start(() => { loaded = true; render(); });
