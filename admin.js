const PASS = '3yh7iofferyhoffical.comms'; // visible to anyone who reads this file — see chat note
let adminOpen = false;
const a = id => document.getElementById(id);

function checkHash() {
  const want = location.hash === '#Panel1231234';
  a('gate').hidden = !want || adminOpen;
  if (want && !adminOpen) a('code').focus();
  if (!want) { adminOpen = false; a('admin').hidden = true; render(); }
}
a('gateForm').onsubmit = e => {
  e.preventDefault();
  if (a('code').value === PASS) { adminOpen = true; a('gate').hidden = true; a('code').value = ''; openAdmin(); }
  else a('gateMsg').textContent = 'Wrong code.';
};

let tab = 'review', atab = 'scripts';
function strikeOf(uid) { const u = Store.data.users.find(x => x.by === uid); return u ? u.strikes || 0 : 0; }
function userDoc(uid) { return Store.data.users.find(x => x.by === uid) || {}; }
function strike(uid, sid) {
  Store.change('users', uid, old => {
    const strikes = (old.strikes || 0) + 1;
    const out = { ...old, strikes };
    if (strikes >= 3) out.bannedUntil = Date.now() + 2 * 86400000;
    return out;
  }, openAdmin);
  if (strikeOf(uid) + 1 >= 3) setPrivate(uid, sid, true);
}
function setStatus(uid, sid, status) { Store.change('scripts', uid, l => l.map(s => s.id === sid ? { ...s, status } : s), openAdmin); }
function setPrivate(uid, sid, priv) { Store.change('scripts', uid, l => l.map(s => s.id === sid ? { ...s, private: priv } : s), openAdmin); }
function removeScript(uid, sid) { Store.change('scripts', uid, l => l.filter(s => s.id !== sid), openAdmin); }
function unban(uid) { Store.change('users', uid, old => ({ ...old, bannedUntil: 0 })); }
function banManual(uid) { Store.change('users', uid, old => ({ ...old, bannedUntil: Date.now() + 2 * 86400000 })); openAdmin(); }
function toggleVerified(uid) { Store.change('users', uid, old => ({ ...old, verified: !old.verified })); openAdmin(); }
function toggleMaint() { Store.change('site', 'status', old => ({ maintenance: !old.maintenance }), openAdmin); }

function row(s) {
  const r = el('div', 'arow');
  r.append(el('b', '', s.title));
  if (s.status !== 'published') r.append(el('span', 'dot dot-y'), el('small', '', 'Pending review'));
  r.append(el('small', '', `${s.game} · by ${s.by} · strikes ${strikeOf(s.by)}${s.private ? ' · private' : ''}${userDoc(s.by).verified ? ' · verified' : ''}`));
  const actions = el('div', 'row');
  const mk = (label, fn) => { const b = el('button', 'btn', label); b.onclick = fn; return b; };
  if (s.status !== 'published') actions.append(mk('Approve', () => setStatus(s.by, s.id, 'published')));
  if (s.status === 'published') actions.append(mk('Unpublish', () => setStatus(s.by, s.id, 'review')));
  actions.append(mk(s.private ? 'Make public' : 'Make private', () => setPrivate(s.by, s.id, !s.private)));
  actions.append(mk('Strike author', () => strike(s.by, s.id)));
  actions.append(mk(userDoc(s.by).verified ? 'Unverify author' : 'Verify author', () => toggleVerified(s.by)));
  actions.append(mk('Delete', () => removeScript(s.by, s.id)));
  r.append(actions);
  return r;
}
function openAdmin() {
  a('admin').hidden = false;
  a('adminTabsMain').replaceChildren(...['scripts', 'members'].map(t => {
    const b = el('button', '', t[0].toUpperCase() + t.slice(1));
    b.setAttribute('aria-pressed', t === atab); b.onclick = () => { atab = t; openAdmin(); };
    return b;
  }));
  a('maintBtn').textContent = Store.data.site.maintenance ? 'Turn maintenance off' : 'Turn maintenance on';
  if (atab === 'scripts') {
    a('membersPane').hidden = true; a('scriptsPane').hidden = false;
    const list = Store.data.scripts;
    const tabs = { requests: list, published: list.filter(s => s.status === 'published'), review: list.filter(s => s.status === 'review') };
    a('adminTabs').replaceChildren(...Object.keys(tabs).map(t => {
      const b = el('button', '', t[0].toUpperCase() + t.slice(1));
      b.setAttribute('aria-pressed', t === tab); b.onclick = () => { tab = t; openAdmin(); };
      return b;
    }));
    a('adminList').replaceChildren(...(tabs[tab].length ? tabs[tab].map(row) : [el('p', 'meta', 'Nothing here.')]));
  } else {
    a('membersPane').hidden = false; a('scriptsPane').hidden = true;
    a('visits').textContent = Store.data.stats.length;
    const linked = Store.data.users.filter(u => u.robloxUsername);
    a('linkedCount').textContent = linked.length;
    a('linkedList').replaceChildren(...(linked.length ? linked.map(u => el('div', 'arow', u.robloxUsername)) : [el('p', 'meta', 'No linked accounts yet.')]));
    const banned = Store.data.users.filter(u => u.bannedUntil && u.bannedUntil > Date.now());
    a('bannedCount').textContent = banned.length;
    a('verifiedCount').textContent = Store.data.users.filter(u => u.verified).length;
    a('adminBanned').replaceChildren(...(banned.length ? banned.map(u => {
      const r = el('div', 'arow'); r.append(el('b', '', u.by), el('small', '', 'until ' + new Date(u.bannedUntil).toLocaleString()));
      const btn = el('button', 'btn', 'Lift suspension'); btn.onclick = () => { unban(u.by); openAdmin(); }; r.append(btn); return r;
    }) : [el('p', 'meta', 'No suspended accounts.')]));
  }
}
a('siteForm').onsubmit = async e => {
  e.preventDefault();
  const b = a('bannerFile').files[0], l = a('logoFile').files[0];
  const patch = {};
  if (b) patch.banner = await Store.image(b, 1600, 500);
  if (l) patch.logo = await Store.image(l, 200, 200);
  if (Object.keys(patch).length) Store.change('site', 'status', old => ({ ...old, ...patch }), openAdmin);
};
a('banForm').onsubmit = e => { e.preventDefault(); const id = a('banId').value.trim(); if (id) banManual(id); a('banId').value = ''; };
addEventListener('hashchange', checkHash);
a('maintBtn').onclick = toggleMaint;
checkHash();
