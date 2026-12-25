// scripts/<u>={list:[{id,title,game,exec,badExec[],key,desc,code,status,private,by}]}
// stats/<u>={likes:[],views:[]}  users/<u>={strikes,bannedUntil,verified,robloxUsername}
// comments/<u>={list:[...]}  site/status={maintenance,banner,logo}
const Store = {
  db: null, assets: null, me: 'local', owner: false,
  data: { scripts: [], stats: [], users: [], comments: [], site: {} },
  local(k) { try { return JSON.parse(localStorage.getItem('yh-' + k)) || []; } catch (e) { return []; } },
  async start(onData) {
    const offline = () => {
      this.db = null; this.me = 'local';
      const s = this.local('stats')[0], u = this.local('users')[0], c = this.local('comments')[0];
      this.data = { scripts: this.local('scripts'), stats: s ? [s] : [], users: u ? [u] : [], comments: c ? [c] : [], site: this.local('site')[0] || {} };
      onData();
    };
    try {
      if (!window.claude) return offline();
      const user = await claude.use('user');
      this.db = await claude.use('db');
      if (!this.db || !user) return offline();
      this.me = await user.id();
      this.owner = user.isOwner ? await user.isOwner() : false;
      this.assets = await claude.use('assets');
      const sub = (col, key) => this.db.collection(col).onSnapshot(snap => {
        this.data[key] = snap.docs.map(d => ({ ...d.data(), by: d.id }));
        if (key === 'scripts') this.data.scripts = snap.docs.flatMap(d => (d.data().list || []).map(s => ({ ...s, by: d.id })));
        onData();
      }, () => {});
      sub('scripts', 'scripts'); sub('stats', 'stats'); sub('users', 'users'); sub('comments', 'comments');
      this.db.doc('site/status').onSnapshot(s => { this.data.site = s.exists ? s.data() : {}; onData(); }, () => {});
    } catch (e) { offline(); }
  },
  queue: Promise.resolve(),
  change(kind, uid, fn, onData) {
    const job = this.queue.then(async () => {
      if (!this.db) {
        const old = kind === 'site' ? [this.data.site] : this.local(kind);
        const next = (kind === 'scripts' || kind === 'comments') ? fn(old) : [fn(old[0] || {})];
        localStorage.setItem('yh-' + kind, JSON.stringify(next));
        if (kind === 'site') this.data.site = next[0]; else this.data[kind] = next;
        return onData();
      }
      const ref = this.db.doc(kind + '/' + uid), snap = await ref.get();
      const old = snap.exists ? { ...snap.data() } : {};
      await ref.set((kind === 'scripts' || kind === 'comments') ? { list: fn([...(old.list || [])]) } : fn(old));
    });
    this.queue = job.catch(() => {});
    return job;
  },
  async image(file, w, h) {
    const bmp = await createImageBitmap(file), c = document.createElement('canvas');
    c.width = w; c.height = h;
    const k = Math.max(w / bmp.width, h / bmp.height), iw = bmp.width * k, ih = bmp.height * k;
    c.getContext('2d').drawImage(bmp, (w - iw) / 2, (h - ih) / 2, iw, ih);
    if (!this.db) return c.toDataURL('image/jpeg', 0.7);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
    return (await this.assets.upload(blob)).url;
  }
};
