/* =========================================================
   올인원 비서실 · app.js
   - 데모(로컬) 모드 / Firebase Realtime Database(실시간) 모드
   ========================================================= */
(function () {
  'use strict';

  /* ================= 0. 유틸 ================= */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const debounce = (fn, ms) => { let t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; };

  function fmtTime(ts) {
    const d = new Date(ts || Date.now());
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  function relTime(ts) {
    if (!ts) return '';
    const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 15) return '방금 전';
    if (s < 60) return s + '초 전';
    const m = Math.round(s / 60);
    if (m < 60) return m + '분 전';
    const h = Math.round(m / 60);
    if (h < 24) return h + '시간 전';
    return Math.round(h / 24) + '일 전';
  }
  function normalizeDbUrl(u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    return u.replace(/\/+$/, '');
  }

  /* ================= 1. 설정 ================= */
  const CFG = Object.assign({ FIREBASE_DATABASE_URL: '', USER_NAME: '나영재' }, window.PICKLE_CONFIG || {});
  const LS_KEY = 'pickleOffice.v1';

  function loadPrefs() {
    try { return JSON.parse(localStorage.getItem(LS_KEY)) || {}; } catch (e) { return {}; }
  }
  function savePrefs(patch) {
    Object.assign(prefs, patch);
    try { localStorage.setItem(LS_KEY, JSON.stringify(prefs)); } catch (e) { /* 사생활 보호 모드 등 */ }
  }
  const prefs = loadPrefs();
  const params = new URLSearchParams(location.search);

  const user = { name: (prefs.userName || CFG.USER_NAME || '나영재').slice(0, 12) };

  let bootDbUrl = normalizeDbUrl(
    params.get('db') || (Object.prototype.hasOwnProperty.call(prefs, 'dbUrl') ? prefs.dbUrl : CFG.FIREBASE_DATABASE_URL)
  );
  if (/^(1|true|yes)$/i.test(params.get('demo') || '')) {
    bootDbUrl = '';
  }
  if (params.get('db')) savePrefs({ dbUrl: normalizeDbUrl(params.get('db')) });

  /* ================= 2. 색 · 상태 · 자음 글리프 ================= */
  const COLORS = {
    lilac:  { main: '#a78bfa', soft: '#efe8ff' },
    mint:   { main: '#5fd0a8', soft: '#e2f8f0' },
    peach:  { main: '#ffa982', soft: '#ffefe7' },
    sky:    { main: '#7cc0f7', soft: '#e6f3fe' },
    butter: { main: '#ffcb54', soft: '#fff5dc' },
    rose:   { main: '#ff9db1', soft: '#ffe9ee' },
  };
  const colorOf = name => COLORS[name] || COLORS.lilac;

  const STATES = {
    idle:    { label: '대기',    icon: '☁️', zone: 'desk' },
    work:    { label: '작업 중', icon: '💻', zone: 'board' },
    meeting: { label: '회의 중', icon: '💬', zone: 'meeting' },
    rest:    { label: '휴식',    icon: '☕', zone: 'lounge' },
  };
  const stateKey = s => (STATES[s] ? s : 'idle');
  const stateLabel = s => STATES[stateKey(s)].label;
  const zoneForState = s => STATES[stateKey(s)].zone;

  /* 자음 모양: 100x100 좌표계, 획 두께 13 기준 */
  const GLYPHS = {
    'ㅇ': { s: [{ t: 'c', cx: 50, cy: 50, r: 32 }], f: { x: 50, y: 47, sp: 9, my: 61 } },
    'ㅁ': { s: [{ t: 'r', x: 19, y: 18, w: 62, h: 64, rx: 15 }], f: { x: 50, y: 48, sp: 9, my: 62 } },
    'ㄷ': { s: [{ t: 'p', d: 'M72 22 H34 V80 H72' }], f: { x: 54, y: 50, sp: 8.6, my: 63 } },
    'ㄴ': { s: [{ t: 'p', d: 'M32 20 V78 H74' }], f: { x: 56, y: 46, sp: 8, my: 58 } },
    'ㄱ': { s: [{ t: 'p', d: 'M30 24 H70 V82' }], f: { x: 44, y: 54, sp: 7.6, my: 66 } },
    'ㅅ': { s: [{ t: 'p', d: 'M50 20 L26 80' }, { t: 'p', d: 'M50 20 L74 80' }], f: { x: 50, y: 52, sp: 6.6, my: 64 } },
    'ㅎ': { s: [{ t: 'p', d: 'M30 15 H70' }, { t: 'p', d: 'M37 31 H63' }, { t: 'c', cx: 50, cy: 64, r: 21 }], f: { x: 50, y: 62, sp: 5.8, my: 70 } },
    'ㅂ': { s: [{ t: 'p', d: 'M34 18 V82' }, { t: 'p', d: 'M66 18 V82' }, { t: 'p', d: 'M34 42 H66' }, { t: 'p', d: 'M34 66 H66' }], f: { x: 50, y: 30, sp: 5.6, my: 36 } },
    'ㅈ': { s: [{ t: 'p', d: 'M28 18 H72' }, { t: 'p', d: 'M50 34 L26 82' }, { t: 'p', d: 'M50 34 L74 82' }], f: { x: 50, y: 56, sp: 6.6, my: 67 } },
    'ㅊ': { s: [{ t: 'p', d: 'M43 12 H57' }, { t: 'p', d: 'M27 28 H73' }, { t: 'p', d: 'M50 44 L29 84' }, { t: 'p', d: 'M50 44 L71 84' }], f: { x: 50, y: 61, sp: 5.6, my: 71 } },
    'ㅋ': { s: [{ t: 'p', d: 'M28 22 H70 V84' }, { t: 'p', d: 'M28 52 H70' }], f: { x: 41, y: 37, sp: 6, my: 44 } },
    'ㅌ': { s: [{ t: 'p', d: 'M70 20 H32 V80 H70' }, { t: 'p', d: 'M32 50 H64' }], f: { x: 52, y: 48, sp: 6.6, my: 58 } },
    'ㅍ': { s: [{ t: 'p', d: 'M26 24 H74' }, { t: 'p', d: 'M30 24 V72' }, { t: 'p', d: 'M70 24 V72' }, { t: 'p', d: 'M26 72 H74' }], f: { x: 50, y: 48, sp: 8, my: 60 } },
    'ㄹ': { s: [{ t: 'p', d: 'M30 20 H70 V48 H30 V76 H70' }], f: { x: 50, y: 34, sp: 7.6, my: 44 } },
  };
  const JAMO_MAP = { 'ㄲ': 'ㄱ', 'ㄸ': 'ㄷ', 'ㅃ': 'ㅂ', 'ㅆ': 'ㅅ', 'ㅉ': 'ㅈ' };
  const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

  function jamoOf(p) {
    const raw = String((p && p.jamo) || 'ㅇ').trim();
    if (!raw) return 'ㅇ';
    const ch = raw.charAt(0);
    const code = ch.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) {
      const idx = Math.floor((code - 0xAC00) / 588);
      const cho = CHO[idx] || 'ㅇ';
      return JAMO_MAP[cho] || cho;
    }
    const alt = JAMO_MAP[ch] || ch;
    return GLYPHS[alt] ? alt : 'ㅇ';
  }

  function strokeMarkup(glyph) {
    return glyph.s.map(st => {
      if (st.t === 'c') return '<circle cx="' + st.cx + '" cy="' + st.cy + '" r="' + st.r + '"/>';
      if (st.t === 'r') return '<rect x="' + st.x + '" y="' + st.y + '" width="' + st.w + '" height="' + st.h + '" rx="' + st.rx + '"/>';
      return '<path d="' + st.d + '"/>';
    }).join('');
  }

  function glyphSVG(p) {
    const g = GLYPHS[jamoOf(p)];
    const c = colorOf(p.color);
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="' + c.main +
      '" stroke-width="15" stroke-linecap="round" stroke-linejoin="round">' + strokeMarkup(g) + '</g></svg>';
  }

  function charSVG(p) {
    const g = GLYPHS[jamoOf(p)];
    const c = colorOf(p.color);
    const f = g.f;
    const strokes = strokeMarkup(g);
    const eye = dx => '<g class="eye"><circle cx="' + (f.x + dx) + '" cy="' + f.y + '" r="4.6" fill="#2b2540"/>' +
      '<circle cx="' + (f.x + dx - 1.5) + '" cy="' + (f.y - 1.6) + '" r="1.4" fill="#fff" opacity=".92"/></g>';
    return '<svg class="char-svg" viewBox="0 0 100 100" aria-hidden="true">' +
      '<g fill="none" stroke="' + c.main + '" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" opacity=".16">' + strokes + '</g>' +
      '<g fill="none" stroke="' + c.main + '" stroke-width="13" stroke-linecap="round" stroke-linejoin="round">' + strokes + '</g>' +
      '<g class="eyes">' + eye(-f.sp) + eye(f.sp) + '</g>' +
      '<g class="eyes-closed" fill="none" stroke="#2b2540" stroke-width="3.4" stroke-linecap="round">' +
        '<path d="M' + (f.x - f.sp - 4) + ' ' + f.y + ' q4 3.6 8 0"/>' +
        '<path d="M' + (f.x + f.sp - 4) + ' ' + f.y + ' q4 3.6 8 0"/>' +
      '</g>' +
      '<g class="mouths" fill="none" stroke="#2b2540" stroke-width="3.4" stroke-linecap="round">' +
        '<path class="m-smile" d="M' + (f.x - 7.5) + ' ' + f.my + ' q7.5 7.5 15 0"/>' +
        '<path class="m-flat" d="M' + (f.x - 5.5) + ' ' + (f.my + 1) + ' h11"/>' +
      '</g>' +
      '<ellipse class="m-open" cx="' + f.x + '" cy="' + (f.my + 1) + '" rx="5.6" ry="6" fill="#2b2540"/>' +
      '<ellipse class="m-open-tongue" cx="' + f.x + '" cy="' + (f.my + 4) + '" rx="3" ry="2.2" fill="#ff9db1"/>' +
    '</svg>';
  }

  /* ================= 3. 데모 데이터 ================= */
  const LINES = {
    idle: ['다음 지시 기다리는 중이에요', '뭐 도와드릴까요?', '잠깐 숨 고르는 중 ☁️', '오늘은 뭐부터 할까요?'],
    work: ['지금 집중해서 작업 중!', '거의 다 됐어요 💪', '자료 정리하고 있어요', '보고서 쓰는 중이에요'],
    meeting: ['회의 중이에요, 잠시만요!', '안건 3번 이야기 중', '회의 끝나고 공유할게요', '다들 의견 주세요~'],
    rest: ['커피 한 잔 하고 올게요 ☕', '5분만 쉬었다 올게요', '잠깐 충전 중 🔋', '라운지에서 한숨 돌려요'],
  };
  const CHAT_LINES = [
    '보고서 초안 공유했어요 📄',
    '잠깐 자리 비웠다 올게요!',
    '점심 뭐 먹을까요? 🍜',
    '작업실 보드 확인 부탁드려요!',
    '회의 자료 정리 끝났습니다 ✨',
    '오늘 할 일 다 정리했어요 🙌',
  ];
  const REPLY_LINES = {
    work: ['확인하고 바로 작업할게요!', '작업실 보드에 올려 뒀어요 💪', '거의 다 됐어요, 조금만 기다려 주세요!'],
    idle: ['네! 바로 시작할게요.', '알겠습니다, 어떤 것부터 할까요?', '확인했어요 ✨'],
    meeting: ['회의 끝나고 바로 볼게요!', '안건에 올려 둘게요.', '네, 회의실에서 이야기해요!'],
    rest: ['커피 마시고 바로 갈게요 ☕', '잠깐 쉬는 중이에요, 곧 시작할게요!', '5분만 쉬고 할게요!'],
  };
  const INSTRUCTION = /해줘|해 줘|확인|정리|준비|찾아|알려|추가|검토|보내|부탁/;

  function demoSeed() {
    const now = Date.now();
    const p = {
      yangkung: { id: 'yangkung', name: '양쿵', jamo: 'ㅇ', color: 'lilac', isMain: true, state: 'work',
        bubble: '연말정산 서류 정리 중이야!', task: '연말정산 준비 서류 점검', updatedAt: now - 60 * 1000 },
      mochi: { id: 'mochi', name: '모찌', jamo: 'ㅁ', color: 'mint', state: 'work',
        bubble: '회의 자료 뽑는 중~', task: '주간 회의 자료 만들기', updatedAt: now - 3 * 60 * 1000 },
      haru: { id: 'haru', name: '하루', jamo: 'ㅎ', color: 'peach', state: 'meeting',
        bubble: '안건 3번부터 볼까요?', task: '주간 회의 진행', updatedAt: now - 8 * 60 * 1000 },
      sorong: { id: 'sorong', name: '소롱', jamo: 'ㅅ', color: 'butter', state: 'idle',
        bubble: '새 아이디어 정리해 볼게', task: '아이디어 노트 정리', updatedAt: now - 12 * 60 * 1000 },
      dubu: { id: 'dubu', name: '두부', jamo: 'ㄷ', color: 'sky', state: 'rest',
        bubble: '커피 한 잔 하고 올게요', task: '잠깐 휴식 중', updatedAt: now - 20 * 60 * 1000 },
    };
    return {
      pickles: p,
      messages: [
        { id: 'm1', author: '하루', authorId: 'haru', text: '이번 주 회의 안건 정리했어요. 확인해 주세요!', ts: now - 42 * 60 * 1000 },
        { id: 'm2', author: '양쿵', authorId: 'yangkung', text: '확인했어요. @하루 3번 안건은 제가 자료 준비할게요.', ts: now - 38 * 60 * 1000 },
        { id: 'm3', author: '모찌', authorId: 'mochi', text: '회의실 조명 바꿨더니 훨씬 좋네요 ✨', ts: now - 25 * 60 * 1000 },
        { id: 'm4', author: user.name, authorId: 'user', text: '다들 고생 많아요! 오늘 작업실 보드 정리까지 부탁해요 🙏', ts: now - 12 * 60 * 1000 },
        { id: 'm5', author: '양쿵', authorId: 'yangkung', text: '@' + user.name + ' 네! 할 일 보드에 다 올려뒀어요 💪', ts: now - 11 * 60 * 1000 },
        { id: 'm6', author: '소롱', authorId: 'sorong', text: '새 아이디어 세 개 보드에 붙여놨어요. 피드백 주세요!', ts: now - 4 * 60 * 1000 },
      ],
      tasks: [
        { id: 't1', title: '연말정산 준비 서류 점검', status: 'doing', owner: 'yangkung', ts: now - 30 * 60 * 1000 },
        { id: 't2', title: '주간 회의 자료 만들기', status: 'doing', owner: 'mochi', ts: now - 26 * 60 * 1000 },
        { id: 't3', title: '할 일 보드 정리', status: 'todo', owner: 'yangkung', ts: now - 22 * 60 * 1000 },
        { id: 't4', title: '새 아이디어 3개 검토', status: 'todo', owner: 'sorong', ts: now - 18 * 60 * 1000 },
        { id: 't5', title: '12월 구독 점검', status: 'todo', owner: 'user', ts: now - 16 * 60 * 1000 },
        { id: 't6', title: '지난주 회의록 정리', status: 'done', owner: 'haru', ts: now - 40 * 60 * 1000 },
        { id: 't7', title: '주말 장보기 목록', status: 'done', owner: 'user', ts: now - 44 * 60 * 1000 },
      ],
      agenda: [
        { id: 'a1', text: '이번 주 일정·할 일 정리', done: true, ts: now - 60 * 60 * 1000 },
        { id: 'a2', text: '연말정산 서류 확인', done: false, ts: now - 55 * 60 * 1000 },
        { id: 'a3', text: '12월 계획 세우기', done: false, ts: now - 50 * 60 * 1000 },
      ],
    };
  }

  /* ================= 4. 스토어 ================= */
  const Store = {
    mode: 'demo',          // 'demo' | 'live'
    data: demoSeed(),
    emit: function () { renderAll(); },
  };

  const Remote = {
    transport: '',         // '' | 'sdk' | 'rest'
    base: '',
    sdk: null,
    subs: [],
    timers: [],
  };

  /* ================= 5. 원격( Firebase ) ================= */
  function toArray(val) {
    if (!val) return [];
    if (Array.isArray(val)) return val.filter(v => v && typeof v === 'object').map(v => Object.assign({}, v));
    if (typeof val !== 'object') return [];
    return Object.entries(val)
      .filter(([, v]) => v && typeof v === 'object')
      .map(([id, v]) => Object.assign({ id: v.id || id }, v));
  }
  function normPickles(val) {
    const out = {};
    if (val && typeof val === 'object') {
      Object.entries(val).forEach(([id, v]) => {
        if (v && typeof v === 'object') out[id] = Object.assign({ id: id }, v);
      });
    }
    return out;
  }
  const sortByTs = arr => arr.slice().sort((a, b) => (a.ts || 0) - (b.ts || 0));

  async function remoteRead(path) {
    if (Remote.transport === 'sdk') {
      const { db, dbMod } = Remote.sdk;
      const snap = await dbMod.get(dbMod.ref(db, path));
      return snap.val();
    }
    const res = await fetch(Remote.base + '/' + path + '.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  async function remoteWrite(path, value, merge) {
    if (Store.mode !== 'live' && !Remote.transport) return;
    try {
      if (Remote.transport === 'sdk') {
        const { db, dbMod } = Remote.sdk;
        const r = dbMod.ref(db, path);
        if (merge) await dbMod.update(r, value);
        else await dbMod.set(r, value);
      } else if (Remote.transport === 'rest') {
        const res = await fetch(Remote.base + '/' + path + '.json', {
          method: merge ? 'PATCH' : 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(value),
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
      }
    } catch (err) {
      console.warn('[pickle] 원격 저장 실패:', path, err);
      setConn('error', '동기화 오류');
      showToast('실시간 저장에 실패했어요 (화면에는 반영됨)');
    }
  }

  async function remoteRemove(path) {
    try {
      if (Remote.transport === 'sdk') {
        const { db, dbMod } = Remote.sdk;
        await dbMod.remove(dbMod.ref(db, path));
      } else if (Remote.transport === 'rest') {
        const res = await fetch(Remote.base + '/' + path + '.json', { method: 'DELETE' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
      }
    } catch (err) {
      console.warn('[pickle] 원격 삭제 실패:', path, err);
    }
  }

  function withTimeout(promise, ms, label) {
    return Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error(label || '시간 초과')), ms)),
    ]);
  }

  async function connectSdk(url) {
    const appMod = await withTimeout(import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'), 8000, 'SDK 로드 시간 초과');
    const dbMod = await withTimeout(import('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js'), 8000, 'SDK 로드 시간 초과');
    const app = appMod.initializeApp({ databaseURL: url }, 'pickle-office-' + Date.now());
    const db = dbMod.getDatabase(app);
    Remote.sdk = { app: app, db: db, dbMod: dbMod, appMod: appMod };
    Remote.transport = 'sdk';

    // 읽기 권한 확인 (실패하면 예외)
    const snap = await withTimeout(dbMod.get(dbMod.ref(db, 'pickles')), 8000, 'DB 응답 시간 초과');
    Store.data.pickles = normPickles(snap.val());

    Remote.subs.push(dbMod.onValue(dbMod.ref(db, 'pickles'), s => {
      Store.data.pickles = normPickles(s.val());
      if (Store.mode === 'live') renderAll();
    }));
    Remote.subs.push(dbMod.onValue(dbMod.query(dbMod.ref(db, 'messages'), dbMod.limitToLast(150)), s => {
      Store.data.messages = sortByTs(toArray(s.val()));
      if (Store.mode === 'live') renderAll();
    }));
    Remote.subs.push(dbMod.onValue(dbMod.ref(db, 'tasks'), s => {
      Store.data.tasks = toArray(s.val());
      if (Store.mode === 'live') renderAll();
    }));
    Remote.subs.push(dbMod.onValue(dbMod.ref(db, 'agenda'), s => {
      Store.data.agenda = sortByTs(toArray(s.val()));
      if (Store.mode === 'live') renderAll();
    }));
  }

  async function connectRest(url) {
    Remote.transport = 'rest';
    const data = await withTimeout(remoteRead('pickles'), 8000, 'DB 응답 시간 초과');
    Store.data.pickles = normPickles(data);
    Remote.timers.push(setInterval(pullAll, 3000));
  }

  async function pullAll() {
    if (Remote.transport !== 'rest' || document.hidden) return;
    try {
      const [p, m, t, a] = await Promise.all([
        remoteRead('pickles'), remoteRead('messages'), remoteRead('tasks'), remoteRead('agenda'),
      ]);
      Store.data.pickles = normPickles(p);
      Store.data.messages = sortByTs(toArray(m)).slice(-150);
      Store.data.tasks = toArray(t);
      Store.data.agenda = sortByTs(toArray(a));
      if (Store.mode === 'live') renderAll();
    } catch (err) {
      console.warn('[pickle] 동기화 실패:', err);
      setConn('error', '동기화 오류');
    }
  }

  async function ensureSeeded() {
    const cur = normPickles(await remoteRead('pickles'));
    if (!Object.keys(cur).length) {
      const seed = demoSeed().pickles;
      for (const p of Object.values(seed)) {
        await remoteWrite('pickles/' + p.id, Object.assign({}, p, { updatedAt: Date.now() }));
      }
      return;
    }
    if (!Object.values(cur).some(p => p.isMain)) {
      const main = demoSeed().pickles.yangkung;
      await remoteWrite('pickles/yangkung', Object.assign({}, main, { updatedAt: Date.now() }), true);
    }
  }

  function disconnectLive() {
    Remote.subs.forEach(fn => { try { fn(); } catch (e) { /* noop */ } });
    Remote.subs = [];
    Remote.timers.forEach(t => clearInterval(t));
    Remote.timers = [];
    if (Remote.sdk && Remote.sdk.appMod) {
      try { Remote.sdk.appMod.deleteApp(Remote.sdk.app); } catch (e) { /* noop */ }
    }
    Remote.sdk = null;
    Remote.base = '';
    Remote.transport = '';
    Store.mode = 'demo';
  }

  async function connectLive(url) {
    disconnectLive();
    url = normalizeDbUrl(url);
    if (!url) throw new Error('DB 주소가 비어 있어요');
    Remote.base = url;
    setConn('connecting', '연결 중…');

    let lastErr = null;
    try {
      await connectSdk(url);
    } catch (e) {
      lastErr = e;
      console.warn('[pickle] Firebase SDK 연결 실패 → REST로 재시도합니다.', e);
      Remote.transport = '';
      if (Remote.sdk && Remote.sdk.appMod) {
        try { Remote.sdk.appMod.deleteApp(Remote.sdk.app); } catch (_) { /* noop */ }
      }
      Remote.sdk = null;
      try {
        await connectRest(url);
      } catch (e2) {
        lastErr = e2;
        console.warn('[pickle] REST 연결도 실패했습니다.', e2);
        Remote.transport = '';
        throw lastErr;
      }
    }

    Store.mode = 'live';
    try { await ensureSeeded(); } catch (e) { console.warn('[pickle] 초기 데이터 생성 실패:', e); }
    if (Remote.transport === 'rest') await pullAll();

    savePrefs({ dbUrl: url });
    renderAll();
    return Remote.transport;
  }

  /* ================= 6. 액션 ================= */
  function mainPickleId() {
    const list = Object.values(Store.data.pickles || {});
    const main = list.find(p => p.isMain);
    if (main) return main.id;
    if (Store.data.pickles.yangkung) return 'yangkung';
    return list[0] ? list[0].id : null;
  }

  function updatePickle(id, patch) {
    const prev = Store.data.pickles[id];
    if (!prev) return;
    const next = Object.assign({}, prev, patch, { updatedAt: Date.now() });
    Store.data.pickles[id] = next;
    renderAll();
    if (Store.mode === 'live') {
      remoteWrite('pickles/' + id, Object.assign({}, patch, { updatedAt: next.updatedAt }), true);
    }
  }

  function setMainState(state) {
    const id = mainPickleId();
    if (!id) return;
    const p = Store.data.pickles[id];
    if (!p) return;
    state = stateKey(state);
    const bubble = pick(LINES[state]);
    const task = state === 'rest' ? '잠깐 휴식 중'
      : state === 'meeting' ? '회의 참석 중'
        : (p.task && !/휴식|대기/.test(p.task) ? p.task : (state === 'work' ? '작업 중' : '다음 지시 대기'));
    updatePickle(id, { state: state, bubble: bubble, task: task });
  }

  function addMessage(msg, silent) {
    Store.data.messages.push(msg);
    if (Store.data.messages.length > 300) Store.data.messages.splice(0, Store.data.messages.length - 300);
    if (!silent) renderAll();
  }

  function sendMessage(text) {
    text = String(text || '').trim();
    if (!text) return;
    const msg = { id: uid(), author: user.name, authorId: 'user', text: text.slice(0, 400), ts: Date.now() };
    Store.data.messages.push(msg);
    renderAll();
    requestAnimationFrame(scrollChatToBottom);
    if (Store.mode === 'live') {
      remoteWrite('messages/' + msg.id, msg);
    } else {
      demoReply(msg);
    }
  }

  function demoReply(msg) {
    const called = Object.values(Store.data.pickles)
      .filter(p => p && p.name && !p.isMain && msg.text.indexOf('@' + p.name) !== -1);
    if (!called.length) {
      const main = Store.data.pickles[mainPickleId()];
      if (main && msg.text.indexOf('@' + main.name) !== -1) called.push(main);
    }
    called.forEach((p, i) => {
      setTimeout(() => {
        const line = pick(REPLY_LINES[stateKey(p.state)] || REPLY_LINES.idle);
        addMessage({ id: uid(), author: p.name, authorId: p.id, text: '@' + msg.author + ' ' + line, ts: Date.now() });
        requestAnimationFrame(scrollChatToBottom);
        if (INSTRUCTION.test(msg.text)) {
          const taskText = msg.text
            .replace(/@[가-힣A-Za-z0-9_]{1,12}/g, '')
            .replace(/(해줘|해 줘|부탁해|부탁드려요|주세요|해주세요)/g, '')
            .trim().slice(0, 40) || '요청한 작업';
          updatePickle(p.id, { state: 'work', bubble: line, task: taskText });
        }
      }, 900 + i * 850);
    });
  }

  function addTask(title, status) {
    title = String(title || '').trim();
    if (!title) return;
    const t = { id: uid(), title: title.slice(0, 60), status: status || 'todo', owner: 'user', ts: Date.now() };
    Store.data.tasks.push(t);
    renderAll();
    if (Store.mode === 'live') remoteWrite('tasks/' + t.id, t);
  }

  function setTaskStatus(id, status) {
    const t = Store.data.tasks.find(x => x.id === id);
    if (!t || t.status === status) return;
    t.status = status;
    t.ts = Date.now();
    renderAll();
    if (Store.mode === 'live') remoteWrite('tasks/' + id, t);
  }

  function moveTask(id, dir) {
    const order = ['todo', 'doing', 'done'];
    const t = Store.data.tasks.find(x => x.id === id);
    if (!t) return;
    const idx = clamp(order.indexOf(t.status || 'todo') + dir, 0, order.length - 1);
    setTaskStatus(id, order[idx]);
  }

  function removeTask(id) {
    Store.data.tasks = Store.data.tasks.filter(t => t.id !== id);
    renderAll();
    if (Store.mode === 'live') remoteRemove('tasks/' + id);
  }

  function addAgenda(text) {
    text = String(text || '').trim();
    if (!text) return;
    const a = { id: uid(), text: text.slice(0, 80), done: false, ts: Date.now() };
    Store.data.agenda.push(a);
    renderAll();
    if (Store.mode === 'live') remoteWrite('agenda/' + a.id, a);
  }

  function toggleAgenda(id, done) {
    const a = Store.data.agenda.find(x => x.id === id);
    if (!a) return;
    a.done = !!done;
    renderAll();
    if (Store.mode === 'live') remoteWrite('agenda/' + id, a);
  }

  function removeAgenda(id) {
    Store.data.agenda = Store.data.agenda.filter(a => a.id !== id);
    renderAll();
    if (Store.mode === 'live') remoteRemove('agenda/' + id);
  }

  /* ================= 7. 렌더 ================= */
  const charEls = new Map();
  let currentView = 'map';
  let lastMsgCount = 0;
  let unread = 0;

  const SLOTS = {
    desk:    [[0.16, 0.68], [0.46, 0.74], [0.76, 0.68], [0.31, 0.74], [0.61, 0.74]],
    board:   [[0.50, 0.88], [0.68, 0.74], [0.86, 0.88], [0.34, 0.84], [0.60, 0.92]],
    meeting: [[0.50, 0.88], [0.13, 0.54], [0.87, 0.54], [0.50, 0.12], [0.30, 0.84]],
    lounge:  [[0.40, 0.76], [0.57, 0.68], [0.72, 0.80], [0.30, 0.38], [0.55, 0.38]],
  };

  function computeSlots() {
    const map = $('#map');
    const out = {};
    if (!map) return out;
    const mr = map.getBoundingClientRect();
    if (!mr.width || !mr.height) return out;
    Object.keys(SLOTS).forEach(zone => {
      const z = map.querySelector('.zone[data-zone="' + zone + '"]');
      if (!z) return;
      const r = z.getBoundingClientRect();
      const x0 = (r.left - mr.left) / mr.width * 100;
      const y0 = (r.top - mr.top) / mr.height * 100;
      const w = r.width / mr.width * 100;
      const h = r.height / mr.height * 100;
      out[zone] = SLOTS[zone].map(pt => ({ x: x0 + w * pt[0], y: y0 + h * pt[1] }));
    });
    return out;
  }

  function sortedPickles() {
    const list = Object.values(Store.data.pickles || {}).filter(p => p && p.name);
    list.sort((a, b) => (b.isMain ? 1 : 0) - (a.isMain ? 1 : 0) || String(a.id).localeCompare(String(b.id)));
    return list;
  }

  function renderMap() {
    const layer = $('#charLayer');
    if (!layer) return;
    const slots = computeSlots();
    const list = sortedPickles();
    const used = {};
    const alive = new Set();

    list.forEach(p => {
      const zone = zoneForState(p.state);
      const i = used[zone] || 0;
      used[zone] = i + 1;
      const arr = (slots[zone] && slots[zone].length) ? slots[zone] : [{ x: 50, y: 55 }];
      const slot = arr[i % arr.length];
      const extra = Math.floor(i / arr.length);
      const x = slot.x + (extra ? (i % 2 ? 5 : -5) * Math.ceil(extra / 2) : 0);
      const y = slot.y + extra * 2.5;

      let el = charEls.get(p.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'char no-anim';
        el.dataset.id = p.id;
        el.innerHTML = '<div class="bubble"></div>' +
          '<div class="char-body"><div class="char-face"></div><span class="zzz" aria-hidden="true">z</span><span class="char-shadow"></span></div>' +
          '<div class="name-tag"><i class="dot"></i><span class="nm"></span></div>';
        layer.appendChild(el);
        charEls.set(p.id, el);
        el.addEventListener('click', function () { focusPickle(p.id); });
      }

      const sig = [p.jamo, p.color, p.name].join('|');
      if (el.dataset.sig !== sig) {
        el.querySelector('.char-face').innerHTML = charSVG(p);
        el.dataset.sig = sig;
      }
      el.dataset.state = stateKey(p.state);
      el.dataset.main = p.isMain ? '1' : '0';
      el.style.setProperty('--c', colorOf(p.color).main);

      const prev = el._pos;
      if (prev && (Math.abs(prev.x - x) > 1.2 || Math.abs(prev.y - y) > 1.2)) {
        el.classList.add('walking');
        clearTimeout(el._walkT);
        el._walkT = setTimeout(() => el.classList.remove('walking'), 1600);
      }
      el.style.left = x.toFixed(2) + '%';
      el.style.top = y.toFixed(2) + '%';
      el.style.zIndex = String(10 + Math.round(y));
      el._pos = { x: x, y: y };

      const bubble = el.querySelector('.bubble');
      const text = String(p.bubble || '').trim();
      const fresh = p.isMain || (p.updatedAt && Date.now() - p.updatedAt < 20 * 60 * 1000);
      const maxBubbles = window.innerWidth < 700 ? 1 : 2;
      const roomy = i < maxBubbles || p.isMain;
      if (bubble.textContent !== text) bubble.textContent = text;
      bubble.classList.toggle('show', !!text && !!fresh && roomy);
      el.querySelector('.nm').textContent = p.name;

      if (el.classList.contains('no-anim')) {
        requestAnimationFrame(() => el.classList.remove('no-anim'));
      }
      alive.add(p.id);
    });

    charEls.forEach((el, id) => {
      if (!alive.has(id)) { el.remove(); charEls.delete(id); }
    });
  }

  function renderRoster() {
    const el = $('#roster');
    if (!el) return;
    const list = sortedPickles();
    el.innerHTML = list.map(p => (
      '<button class="roster-chip" data-id="' + esc(p.id) + '" style="--soft:' + colorOf(p.color).soft + '">' +
        '<span class="mini">' + glyphSVG(p) + '</span>' +
        '<span><b>' + esc(p.name) + '</b><em>' + stateLabel(p.state) + ' · ' + relTime(p.updatedAt || 0) + '</em></span>' +
      '</button>'
    )).join('') || '<span class="empty" style="padding:6px 2px">아직 등록된 피클이 없어요</span>';
  }

  function ownerOf(id) {
    const p = Store.data.pickles[id];
    if (p) return { name: p.name, avatar: glyphSVG(p) };
    if (id === 'user' || !id) return { name: user.name, avatar: '<span class="me-badge">나</span>' };
    return { name: id, avatar: '<span class="me-badge">?</span>' };
  }

  function msgHTML(m) {
    const p = Store.data.pickles[m.authorId];
    const c = p ? colorOf(p.color) : { main: '#7c5cf0', soft: '#efe8ff' };
    const isMe = m.authorId === 'user';
    return '<div class="msg' + (isMe ? ' is-me' : '') + '">' +
      '<div class="msg-av" style="--c:' + c.main + ';--soft:' + c.soft + '">' +
        (p ? glyphSVG(p) : '<span class="me-dot">나</span>') +
      '</div>' +
      '<div class="msg-main">' +
        '<div class="msg-meta"><b>' + esc(m.author || '알 수 없음') + '</b>' +
          (p && p.isMain ? '<span class="tag">비서</span>' : '') +
          '<time>' + fmtTime(m.ts) + '</time></div>' +
        '<div class="msg-text">' + formatText(m.text) + '</div>' +
      '</div>' +
    '</div>';
  }

  function formatText(text) {
    const names = new Set(Object.values(Store.data.pickles || {}).map(p => p.name));
    names.add(user.name);
    let html = esc(text);
    html = html.replace(/@([가-힣A-Za-z0-9_]{1,12})/g, (m, n) => (
      names.has(n) ? '<span class="mention">@' + n + '</span>' : m
    ));
    return html.replace(/\n/g, '<br>');
  }

  function renderChat() {
    const log = $('#chatLog');
    if (!log) return;
    const msgs = sortByTs(Store.data.messages || []);
    if (currentView !== 'meet' && lastMsgCount && msgs.length > lastMsgCount) {
      unread += msgs.length - lastMsgCount;
    }
    lastMsgCount = msgs.length;

    const near = log.scrollHeight - log.scrollTop - log.clientHeight < 110;
    log.innerHTML = msgs.length
      ? msgs.map(msgHTML).join('')
      : '<div class="empty">아직 대화가 없어요.<br>@양쿵 처럼 피클을 불러 인사를 건네 보세요 👋</div>';
    if (near) log.scrollTop = log.scrollHeight;
    renderBadge();
  }

  function renderBadge() {
    const b = $('#meetBadge');
    if (!b) return;
    if (unread > 0) { b.hidden = false; b.textContent = unread > 9 ? '9+' : String(unread); }
    else b.hidden = true;
  }

  function renderMentionBar() {
    const bar = $('#mentionBar');
    if (!bar) return;
    bar.innerHTML = sortedPickles().map(p => (
      '<button type="button" data-name="' + esc(p.name) + '">@' + esc(p.name) + '</button>'
    )).join('');
  }

  function renderAgenda() {
    const ul = $('#agendaList');
    if (!ul) return;
    const items = sortByTs(Store.data.agenda || []);
    ul.innerHTML = items.length ? items.map(a => (
      '<li class="' + (a.done ? 'done' : '') + '" data-id="' + esc(a.id) + '">' +
        '<input type="checkbox" ' + (a.done ? 'checked' : '') + ' aria-label="완료 표시">' +
        '<span class="txt">' + esc(a.text) + '</span>' +
        '<button class="del" type="button" aria-label="삭제">×</button>' +
      '</li>'
    )).join('') : '<li class="empty" style="padding:18px 4px">아직 안건이 없어요</li>';
    const done = items.filter(a => a.done).length;
    $('#agendaProgress').textContent = done + ' / ' + items.length;
  }

  function cardHTML(t) {
    const owner = ownerOf(t.owner);
    return '<article class="card" draggable="true" data-id="' + esc(t.id) + '">' +
      '<p class="card-title">' + esc(t.title) + '</p>' +
      '<div class="card-foot">' +
        '<span class="owner">' + owner.avatar + '<span>' + esc(owner.name) + '</span></span>' +
        '<div class="moves">' +
          '<button type="button" data-move="-1" title="이전 단계"' + (t.status === 'todo' || !t.status ? ' disabled' : '') + '>◀</button>' +
          '<button type="button" data-move="1" title="다음 단계"' + (t.status === 'done' ? ' disabled' : '') + '>▶</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function renderBoard() {
    const tasks = (Store.data.tasks || []).slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
    ['todo', 'doing', 'done'].forEach(st => {
      const wrap = document.querySelector('[data-cards="' + st + '"]');
      const countEl = document.querySelector('[data-count="' + st + '"]');
      if (!wrap) return;
      const list = tasks.filter(t => (t.status || 'todo') === st);
      wrap.innerHTML = list.length ? list.map(cardHTML).join('') : '<p class="col-empty">아직 없어요</p>';
      if (countEl) countEl.textContent = list.length;
    });
  }

  function renderStatus() {
    const grid = $('#statusGrid');
    if (!grid) return;
    const list = sortedPickles();
    grid.innerHTML = list.map(p => {
      const st = stateKey(p.state);
      const c = colorOf(p.color);
      return '<div class="pcard">' +
        '<div class="pcard-top">' +
          '<div class="pcard-av" style="--soft:' + c.soft + '">' + glyphSVG(p) + '</div>' +
          '<div>' +
            '<div class="pcard-name">' + esc(p.name) + (p.isMain ? '<span class="me">비서</span>' : '') + '</div>' +
            '<div class="pcard-state"><span class="state-pill" data-s="' + st + '">' + STATES[st].icon + ' ' + STATES[st].label + '</span> · ' + (relTime(p.updatedAt) || '—') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pcard-task"><b>현재 작업</b>' + esc(p.task || '아직 없음') + '</div>' +
        (p.bubble ? '<p class="pcard-bubble">“' + esc(p.bubble) + '”</p>' : '') +
      '</div>';
    }).join('') || '<span class="empty" style="padding:10px">표시할 피클이 없어요</span>';
  }

  function renderStatePicker() {
    const id = mainPickleId();
    const p = id ? Store.data.pickles[id] : null;
    const st = p ? stateKey(p.state) : 'idle';
    $$('#statePicker button[data-state]').forEach(b => b.classList.toggle('is-active', b.dataset.state === st));
  }

  function renderConn() {
    const label = $('#officeLabel');
    if (Store.mode === 'live') {
      if (label) label.textContent = '실시간 오피스';
      setConn('live', Remote.transport === 'sdk' ? '실시간 연결' : 'REST 연결');
    } else {
      if (label) label.textContent = '데모 오피스';
      setConn('demo', '데모 모드');
    }
    const sync = $('#syncLabel');
    if (sync) {
      sync.textContent = Store.mode === 'live'
        ? (Remote.transport === 'sdk' ? 'Firebase 실시간 동기화' : 'Firebase REST · ' + fmtTime(Date.now()))
        : '로컬 데모';
    }
  }

  function renderMapSub() {
    const n = Object.keys(Store.data.pickles || {}).length;
    const el = $('#mapSub');
    if (el) el.textContent = n ? '피클 ' + n + '명이 함께하고 있어요 · 상태에 따라 자리를 옮겨요' : '첫 피클을 기다리고 있어요';
    const meet = $('#meetSub');
    if (meet) meet.textContent = n ? '피클 ' + n + '명 참여 중 · @이름으로 호출' : '피클들과 자유롭게 이야기해요';
  }

  function renderAll() {
    renderConn();
    renderMap();
    renderRoster();
    renderMentionBar();
    renderChat();
    renderAgenda();
    renderBoard();
    renderStatus();
    renderStatePicker();
    renderMapSub();
  }

  function setConn(kind, text) {
    const pill = $('#connPill');
    if (pill) pill.dataset.state = kind;
    const t = $('#connText');
    if (t) t.textContent = text;
  }

  function scrollChatToBottom() {
    const log = $('#chatLog');
    if (log) log.scrollTop = log.scrollHeight;
  }

  function focusPickle(id) {
    const p = Store.data.pickles[id];
    if (!p) return;
    const el = charEls.get(id);
    if (el) {
      el.classList.remove('focus');
      void el.offsetWidth;
      el.classList.add('focus');
      setTimeout(() => el.classList.remove('focus'), 1900);
    }
    showToast(p.name + ' · ' + stateLabel(p.state) + (p.task ? ' · ' + p.task : ''), 2800);
  }

  /* ================= 8. 화면 전환 ================= */
  function setView(view) {
    if (['map', 'meet', 'work'].indexOf(view) === -1) view = 'map';
    currentView = view;
    $$('.tab').forEach(b => {
      const on = b.dataset.view === view;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.view').forEach(s => s.classList.toggle('is-active', s.id === 'view-' + view));
    if (view === 'meet') {
      unread = 0;
      renderBadge();
      requestAnimationFrame(scrollChatToBottom);
    }
    if (view === 'map') requestAnimationFrame(renderMap);
    savePrefs({ view: view });
    try {
      const url = view === 'map' ? location.pathname + location.search : '#' + view;
      history.replaceState(null, '', url);
    } catch (e) { /* noop */ }
  }

  /* ================= 9. 토스트 ================= */
  let toastTimer = null;
  function showToast(msg, ms) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms || 2400);
  }

  /* ================= 10. 설정 모달 ================= */
  function setModalStatus(msg, kind) {
    const el = $('#modalStatus');
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'modal-status' + (kind ? ' ' + kind : '');
  }

  function openSettings() {
    const modal = $('#settingsModal');
    if (!modal) return;
    $('#dbUrlInput').value = Remote.base || prefs.dbUrl || CFG.FIREBASE_DATABASE_URL || '';
    $('#userNameInput').value = user.name;
    setModalStatus(Store.mode === 'live'
      ? '현재 실시간 연결 중이에요 (' + (Remote.transport === 'sdk' ? 'SDK/WebSocket' : 'REST') + ')'
      : '현재 데모 모드예요. DB 주소를 넣으면 실시간으로 연결됩니다.', '');
    modal.hidden = false;
    setTimeout(() => { try { $('#dbUrlInput').focus(); } catch (e) { /* noop */ } }, 60);
  }
  function closeSettings() {
    const modal = $('#settingsModal');
    if (modal) modal.hidden = true;
  }

  async function doConnect() {
    const url = normalizeDbUrl($('#dbUrlInput').value);
    const name = ($('#userNameInput').value || '').trim().slice(0, 12) || CFG.USER_NAME || '나';
    user.name = name;
    savePrefs({ userName: name });
    if (!url) {
      setModalStatus('DB 주소를 입력하거나 “데모로 돌아가기”를 눌러 주세요.', 'err');
      return;
    }
    const btn = $('#connectBtn');
    btn.disabled = true;
    btn.textContent = '연결 중…';
    setModalStatus('연결을 확인하고 있어요… (최대 8초)');
    try {
      const transport = await connectLive(url);
      setModalStatus('연결 완료! ' + (transport === 'sdk' ? 'WebSocket 실시간 동기화' : 'REST 폴링 동기화') + '로 함께 쓰고 있어요.', 'ok');
      showToast('실시간 연결 완료 ✨');
      renderAll();
      setTimeout(closeSettings, 700);
    } catch (err) {
      console.warn(err);
      setModalStatus('연결 실패: ' + (err && err.message ? err.message : '알 수 없는 오류') +
        '\n· 주소가 정확한지, Realtime Database 규칙이 읽기/쓰기를 허용하는지 확인해 주세요.', 'err');
      setConn('demo', '데모 모드');
    } finally {
      btn.disabled = false;
      btn.textContent = '연결하기';
    }
  }

  function doDisconnect() {
    disconnectLive();
    Store.data = demoSeed();
    savePrefs({ dbUrl: '' });
    lastMsgCount = 0;
    unread = 0;
    renderAll();
    setModalStatus('데모 모드로 돌아왔어요.', 'ok');
    showToast('데모 모드로 전환했어요');
  }

  /* ================= 11. 데모 시뮬레이션 ================= */
  let demoTimers = [];
  let chatTimer = null;

  function demoTick() {
    if (Store.mode !== 'demo') return;
    const list = Object.values(Store.data.pickles).filter(p => p && !p.isMain);
    if (!list.length) return;
    const p = pick(list);
    const st = pick(['work', 'work', 'meeting', 'rest', 'idle', 'work']);
    const taskMap = { work: '보고서 정리', idle: '다음 지시 대기', meeting: '팀 회의 참석', rest: '커피 타임' };
    Store.data.pickles[p.id] = Object.assign({}, p, {
      state: st,
      bubble: pick(LINES[st]),
      task: Math.random() < 0.5 ? taskMap[st] : (p.task || taskMap[st]),
      updatedAt: Date.now(),
    });
    renderAll();
  }

  function demoChatTick() {
    if (Store.mode === 'demo') {
      const list = Object.values(Store.data.pickles).filter(p => p && !p.isMain);
      if (list.length) {
        const p = pick(list);
        addMessage({ id: uid(), author: p.name, authorId: p.id, text: pick(CHAT_LINES), ts: Date.now() });
      }
    }
    chatTimer = setTimeout(demoChatTick, 40000 + Math.random() * 45000);
  }

  function startDemo() {
    if (demoTimers.length) return;
    demoTimers.push(setInterval(demoTick, 9000));
    chatTimer = setTimeout(demoChatTick, 25000);
  }

  /* ================= 12. 이벤트 ================= */
  function bindEvents() {
    $$('.tab').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));

    const picker = $('#statePicker');
    if (picker) {
      picker.addEventListener('click', e => {
        const btn = e.target.closest('button[data-state]');
        if (!btn) return;
        setMainState(btn.dataset.state);
        showToast('양쿵 상태를 “' + stateLabel(btn.dataset.state) + '”(으)로 바꿨어요');
      });
    }

    const chatForm = $('#chatForm');
    if (chatForm) {
      chatForm.addEventListener('submit', e => {
        e.preventDefault();
        const input = $('#chatInput');
        const text = input.value.trim();
        if (!text) return;
        sendMessage(text);
        input.value = '';
        input.focus();
      });
    }

    const mentionBar = $('#mentionBar');
    if (mentionBar) {
      mentionBar.addEventListener('click', e => {
        const btn = e.target.closest('button[data-name]');
        if (!btn) return;
        const input = $('#chatInput');
        const tag = '@' + btn.dataset.name + ' ';
        if (input.value.trim() && !/\s$/.test(input.value)) input.value += ' ';
        input.value += tag;
        input.focus();
        try { input.setSelectionRange(input.value.length, input.value.length); } catch (_) { /* noop */ }
      });
    }

    const agendaForm = $('#agendaForm');
    if (agendaForm) {
      agendaForm.addEventListener('submit', e => {
        e.preventDefault();
        const input = $('#agendaInput');
        addAgenda(input.value);
        input.value = '';
        input.focus();
      });
    }
    const agendaList = $('#agendaList');
    if (agendaList) {
      agendaList.addEventListener('change', e => {
        const cb = e.target.closest('input[type="checkbox"]');
        if (!cb) return;
        const li = cb.closest('li[data-id]');
        if (li) toggleAgenda(li.dataset.id, cb.checked);
      });
      agendaList.addEventListener('click', e => {
        const del = e.target.closest('.del');
        if (!del) return;
        const li = del.closest('li[data-id]');
        if (li) removeAgenda(li.dataset.id);
      });
    }

    const roster = $('#roster');
    if (roster) {
      roster.addEventListener('click', e => {
        const chip = e.target.closest('.roster-chip');
        if (chip) focusPickle(chip.dataset.id);
      });
    }

    const board = $('#board');
    if (board) {
      board.addEventListener('submit', e => {
        const form = e.target.closest('.card-add');
        if (!form) return;
        e.preventDefault();
        const input = form.querySelector('input');
        addTask(input.value, form.dataset.add);
        input.value = '';
      });
      board.addEventListener('click', e => {
        const btn = e.target.closest('button[data-move]');
        if (!btn) return;
        const card = btn.closest('.card');
        if (card) moveTask(card.dataset.id, Number(btn.dataset.move));
      });

      let dragId = null;
      board.addEventListener('dragstart', e => {
        const card = e.target.closest('.card');
        if (!card) return;
        dragId = card.dataset.id;
        card.classList.add('dragging');
        try {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', dragId);
        } catch (_) { /* noop */ }
      });
      board.addEventListener('dragend', e => {
        const card = e.target.closest('.card');
        if (card) card.classList.remove('dragging');
        $$('.col', board).forEach(c => c.classList.remove('dragover'));
        dragId = null;
      });
      board.addEventListener('dragover', e => {
        const col = e.target.closest('.col');
        if (!col) return;
        e.preventDefault();
        try { e.dataTransfer.dropEffect = 'move'; } catch (_) { /* noop */ }
        $$('.col', board).forEach(c => c.classList.toggle('dragover', c === col));
      });
      board.addEventListener('dragleave', e => {
        const col = e.target.closest('.col');
        if (col && !col.contains(e.relatedTarget)) col.classList.remove('dragover');
      });
      board.addEventListener('drop', e => {
        const col = e.target.closest('.col');
        if (!col) return;
        e.preventDefault();
        let id = dragId;
        try { id = id || e.dataTransfer.getData('text/plain'); } catch (_) { /* noop */ }
        if (id) setTaskStatus(id, col.dataset.status);
        col.classList.remove('dragover');
      });
    }

    const settingsBtn = $('#settingsBtn');
    if (settingsBtn) settingsBtn.addEventListener('click', openSettings);
    $$('[data-close]').forEach(el => el.addEventListener('click', closeSettings));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeSettings();
    });

    const connectBtn = $('#connectBtn');
    if (connectBtn) connectBtn.addEventListener('click', doConnect);
    const disconnectBtn = $('#disconnectBtn');
    if (disconnectBtn) disconnectBtn.addEventListener('click', () => {
      doDisconnect();
      setTimeout(closeSettings, 500);
    });
    const copyRules = $('#copyRules');
    if (copyRules) {
      copyRules.addEventListener('click', () => {
        const text = ($('#rulesSnippet') || {}).textContent || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(
            () => showToast('규칙 예시를 복사했어요'),
            () => showToast('복사에 실패했어요')
          );
        } else {
          showToast('직접 선택해서 복사해 주세요');
        }
      });
    }

    window.addEventListener('resize', debounce(() => {
      renderMap();
    }, 140));

    window.addEventListener('hashchange', () => {
      const v = (location.hash || '').replace('#', '');
      if (v && v !== currentView) setView(v);
    });
  }

  /* ================= 13. 시작 ================= */
  function boot() {
    Store.data = demoSeed();
    bindEvents();
    renderAll();
    setView(['map', 'meet', 'work'].indexOf(location.hash.replace('#', '')) !== -1
      ? location.hash.replace('#', '')
      : (['map', 'meet', 'work'].indexOf(prefs.view) !== -1 ? prefs.view : 'map'));
    startDemo();

    if (bootDbUrl) {
      connectLive(bootDbUrl).then(() => {
        renderAll();
      }).catch(err => {
        console.warn('[pickle] 자동 연결 실패:', err);
        setConn('demo', '데모 모드');
        showToast('DB 연결에 실패해 데모 모드로 시작했어요');
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Remote.transport === 'rest' && Store.mode === 'live') pullAll();
    });
  }

  boot();
})();
