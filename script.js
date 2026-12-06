/**
 * script.js — App entry point. Wires the UI panels to the core modules and the stage.
 * All game logic lives in js/core (pure) and js/ui (DOM); this file only connects them.
 */
(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  // —— small persistence helpers (never throw: private mode / file:// quirks) ——
  const storage = (() => {
    try {
      return window.localStorage || null;
    } catch (e) {
      return null;
    }
  })();
  const readJSON = (key, fallback) => {
    try {
      const v = storage && storage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch (e) {
      return fallback;
    }
  };
  const writeJSON = (key, value) => {
    try {
      if (storage) storage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* storage full or unavailable: recent colors just won't persist */
    }
  };

  /** UI state owned by the app shell (the stage owns painting state). */
  const app = {
    pages: [], // My Pictures: {id, name, w, h, createdAt, thumb} newest first
    selectToken: 0, // bumped by every character/picture choice, so a slow picture load can't win a race
    query: '',
    category: 'all',
    characterId: null,
    tool: 'fill',
    size: 12,
    color: '#ff7eb6',
    neon: false,
    background: 'white',
    recent: new PG.Colors.RecentColors(10, readJSON('pg.recent', [])),
    celebrated: new Set(),
    lastPointer: null,
    challenge: null,
  };

  const ACTION_SOUNDS = { fill: 'pop', stroke: 'brush', erase: 'brush', undo: 'undo', clear: 'click', click: 'click' };
  let stage;

  // —— rendering ——

  function renderPalette() {
    PG.Panels.renderPalette($('#palette'), {
      mode: app.neon ? 'neon' : 'normal',
      recent: app.recent.list(),
      current: app.color,
      restrict: app.challenge ? app.challenge.palette : undefined,
      compact: true,
      onPick: pickColor,
    });
  }

  function renderTools() {
    PG.Panels.renderTools($('#tools'), {
      tool: app.tool,
      size: app.size,
      color: app.color,
      slider: false,
      onTool: (t) => {
        setTool(t);
        PG.Sound.play('click');
      },
      onSize: (n) => {
        app.size = n;
        stage.setSize(n);
      },
    });
  }

  function setSize(n) {
    app.size = n;
    stage.setSize(n);
    PG.ColorScreen.renderSizes($('#screen-color'), app.size);
  }

  function setTool(t) {
    app.tool = t;
    stage.setTool(t);
    $('#stage').dataset.tool = t;
    renderTools();
  }

  function pickColor(fill) {
    app.color = fill;
    stage.setColor(fill);
    app.recent.push(fill);
    writeJSON('pg.recent', app.recent.toJSON());
    if (app.tool === 'eraser') setTool('fill');
    renderPalette();
    renderTools();
    PG.Sound.play('click');
  }

  /** The ✨ more sheet: themes, random colors, backgrounds, neon, any color, size slider. */
  function openMore() {
    PG.ColorScreen.openMore({
      page: !!stage.page,
      size: app.size,
      neon: app.neon,
      color: app.color,
      background: stage.def ? stage.snapshot().background : 'white',
      onTheme: (map) => stage.applyTheme(map),
      onRandom: () => stage.randomize(),
      onBackground: (id) => {
        stage.setBackground(id);
        PG.Sound.play('click');
      },
      onNeon: (on) => {
        app.neon = on;
        stage.setNeon(on);
        document.body.classList.toggle('neon-mode', on);
        renderPalette();
      },
      onColor: (hex) => pickColor(hex),
      onSize: (n) => setSize(n),
    });
  }

  function renderStrip() {
    PG.ColorScreen.renderStrip($('#strip'), {
      characters: PG.Registry.all(),
      currentId: app.characterId,
      onSelect: (id) => {
        select(id);
        PG.Sound.play('click');
      },
    });
  }

  let pickerUrls = [];
  function freePickerUrls() {
    pickerUrls.forEach((u) => URL.revokeObjectURL(u));
    pickerUrls = [];
  }

  /** A My Pictures card for the picker's 📷 tab. */
  function pageCard(p) {
    const url = URL.createObjectURL(p.thumb);
    pickerUrls.push(url);
    return PG.Panels.h('button', {
      class: 'char-card page-card' + (stage.def && stage.def.id === PG.PageStore.sessionId(p.id) ? ' active' : ''),
      'data-page-id': p.id,
      'aria-label': p.name,
      onclick: () => {
        PG.Sound.play('success');
        PG.Screens.show('color', { pageId: p.id });
      },
    }, PG.Panels.h('span', { class: 'thumb' }, PG.Panels.h('img', { src: url, alt: '' })));
  }

  /** Character picker screen: tap a card to start coloring. The 📷 tab lists My Pictures. */
  function renderPicker() {
    const category = app.pickerCategory || 'all';
    const mine = category === 'mine';
    freePickerUrls();
    PG.Panels.renderGallery($('#picker'), {
      extraTabs: [{ id: 'mine', label: 'My Pictures', emoji: '📷' }],
      items: mine ? app.pages.map(pageCard) : undefined,
      empty: PG.Panels.h('div', { class: 'page-empty' }, PG.Panels.h('span', {}, '📷 ➜ ⚙️'), PG.Panels.h('small', {}, 'Ask a grown-up')),
      characters: mine ? [] : PG.Registry.search('', category),
      activeId: app.characterId,
      search: false,
      query: '',
      category: app.pickerCategory || 'all',
      onSelect: (id) => {
        PG.Sound.play('success');
        PG.Screens.show('color', { characterId: id });
      },
      onQuery: () => {},
      onCategory: (c) => {
        app.pickerCategory = c;
        renderPicker();
        PG.Sound.play('click');
      },
    });
  }

  /** Back to the Home tiles (kept as openHome/closeHome for older callers and tests). */
  function openHome() {
    return PG.Screens.show('home');
  }

  function closeHome() {
    return PG.Screens.show('color');
  }

  // —— character selection ——

  /**
   * Loads a character onto the stage and updates the shell.
   * @param {string} id character id
   * @param {string} [sessionId] 'art:<entryId>' to edit a saved picture's copy; defaults to the character's own picture
   */
  function select(id, sessionId = id) {
    const pid = PG.PageStore.pageIdOf(id);
    if (pid) return selectPage(pid, sessionId);
    app.selectToken++; // a picture still loading must not replace this choice
    const def = PG.Registry.byId(id);
    if (!def) return;
    if (app.challenge && (app.challenge.characterId !== id || sessionId !== id)) {
      endChallenge();
      PG.Panels.toast('Challenge ended — you switched characters', 'info');
    }
    app.characterId = id;
    stage.load(def, sessionId);
    $('.copy-badge').hidden = !sessionId.startsWith('art:');
    $('#char-name').textContent = def.name;
    $('#char-role').textContent = def.role;
    renderStrip();
  }

  /** Autosaved My Pictures work not decoded yet: session id → load() (decoded when the picture is opened). */
  const pendingRestore = new Map();

  /** Decodes a session's autosaved work the first time it's needed, unless she has already started on it. */
  async function hydrate(sessionId) {
    const load = pendingRestore.get(sessionId);
    if (!load) return;
    pendingRestore.delete(sessionId);
    const snap = await load();
    if (stage.seed(sessionId, snap, { onlyIfUntouched: true })) lastSaved.set(sessionId, stage.sessions.get(sessionId).history.current());
  }

  /** Loaded My Pictures defs (each holds a full-size line image), at most PAGE_DEFS_KEPT. */
  const pageDefs = new Map();
  const PAGE_DEFS_KEPT = 3;

  /** @returns {Promise<object|null>} the stage def of a My Pictures page, or null if it's gone */
  async function getPageDef(pageId) {
    if (pageDefs.has(pageId)) {
      const def = pageDefs.get(pageId);
      pageDefs.delete(pageId);
      pageDefs.set(pageId, def); // most recent last
      return def;
    }
    const rec = await pageStore.get(pageId);
    if (!rec) return null;
    const bmp = await createImageBitmap(rec.ink);
    const c = document.createElement('canvas');
    c.width = rec.w;
    c.height = rec.h;
    const cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(bmp, 0, 0, rec.w, rec.h);
    if (bmp.close) bmp.close();
    const ink = cx.getImageData(0, 0, rec.w, rec.h);
    c.width = c.height = 0;
    const def = { id: PG.PageStore.sessionId(pageId), kind: 'page', name: rec.name, w: rec.w, h: rec.h, ink };
    pageDefs.set(pageId, def);
    while (pageDefs.size > PAGE_DEFS_KEPT) pageDefs.delete(pageDefs.keys().next().value);
    return def;
  }

  /**
   * Shows a My Pictures page on the stage.
   * @param {string} [sessionId] 'art:<entryId>' for a saved picture's copy; defaults to the page's own
   * @returns {Promise<boolean>} false when the picture is gone (a character stays on screen)
   */
  async function selectPage(pageId, sessionId = PG.PageStore.sessionId(pageId)) {
    const token = ++app.selectToken;
    let def = null;
    try {
      def = await getPageDef(pageId);
      await hydrate(sessionId);
    } catch (e) {
      def = def || null;
    }
    if (token !== app.selectToken) return false; // she picked something else meanwhile
    if (!def) {
      PG.Panels.toast(MISSING, 'error');
      if (!stage.def) select(PG.Registry.all()[0].id);
      return false;
    }
    if (app.challenge) {
      endChallenge();
      PG.Panels.toast('Challenge ended — you switched characters', 'info');
    }
    app.characterId = def.id;
    stage.load(def, sessionId);
    $('.copy-badge').hidden = !sessionId.startsWith('art:');
    $('#char-name').textContent = def.name;
    $('#char-role').textContent = '';
    renderStrip();
    return true;
  }

  /** ◀ ▶: through My Pictures while a picture is shown, through the characters otherwise. */
  function step(dir) {
    if (stage.page && app.pages.length) {
      const pid = PG.PageStore.pageIdOf(stage.def.id);
      const i = app.pages.findIndex((p) => p.id === pid);
      const n = app.pages.length;
      return selectPage(app.pages[(((i < 0 ? 0 : i + dir) % n) + n) % n].id);
    }
    return select(PG.Registry.neighbor(stage.page ? PG.Registry.all()[0].id : app.characterId, dir).id);
  }

  function randomCharacter() {
    const others = PG.Registry.all().filter((d) => d.id !== app.characterId);
    select(others[Math.floor(Math.random() * others.length)].id);
  }

  // —— stage callbacks ——

  function onChange(info) {
    const pct = info.completion;
    PG.ColorScreen.renderMeter($('#meter'), pct);
    $$('[data-action="undo"]').forEach((b) => (b.disabled = !info.canUndo));
    $$('[data-action="redo"]').forEach((b) => (b.disabled = !info.canRedo));
    $('#zoom-label').textContent = Math.round(info.zoom * 100) + '%';
    if (pct === 100 && !app.celebrated.has(info.characterId)) {
      app.celebrated.add(info.characterId);
      const r = $('#stage').getBoundingClientRect();
      PG.Panels.sparkleBurst(r.left + r.width / 2, r.top + r.height / 3, 28);
      PG.Sound.play('tada');
      PG.Panels.toast('Fully colored! Amazing work ✦', 'success');
    } else if (pct < 100) app.celebrated.delete(info.characterId);
    if (autosaveReady && info.sessionId) {
      const snap = stage.snapshot();
      // just looking at a character must not write a blank save (it would block a backup restore)
      const touched = stage.history.canUndo() || lastSaved.has(info.sessionId);
      if (touched && lastSaved.get(info.sessionId) !== snap) {
        lastSaved.set(info.sessionId, snap);
        autosave.schedule(info.sessionId, snap, info.characterId);
      }
    }
    if (window.PGApp && window.PGApp.afterChange) window.PGApp.afterChange(info);
  }

  function onAction(type) {
    PG.Sound.play(ACTION_SOUNDS[type] || 'click');
    if (type === 'fill' && ++fillsThisVisit === 3) maybeHint('pinch');
    if (type === 'fill' && app.lastPointer) PG.Panels.sparkleBurst(app.lastPointer.x, app.lastPointer.y, 7);
    // My Pictures: the color would spill through a gap in the outline — show where she tapped (not counted)
    if (type === 'leak' && app.lastPointer) PG.Hints.show('gap', $('#screen-color'), app.lastPointer);
  }

  // —— button actions ——

  function syncMute() {
    const m = PG.Sound.isMuted();
    const b = $('[data-action="mute"]');
    if (!b) return; // the sound switch lives in the grown-up corner
    b.setAttribute('aria-pressed', String(m));
    b.setAttribute('aria-label', m ? 'Unmute sounds' : 'Mute sounds');
    b.querySelector('use').setAttribute('href', m ? '#i-mute' : '#i-sound');
  }

  /** "Start over" asks with pictures only: the character, then ✖ (keep) or ✔ (blank page). */
  function confirmReset() {
    const def = stage.def;
    const body = PG.Panels.h('div', { class: 'confirm-pic' }, def.kind === 'page' ? pagePreview(def) : PG.Panels.thumb(def), PG.Panels.h('span', { class: 'confirm-arrow' }, '➜'), PG.Panels.h('span', { class: 'confirm-blank' }, '🧹'));
    PG.Panels.modal({
      title: '🧹',
      body,
      actions: [
        { label: '✖', kind: 'no' },
        { label: '✔', kind: 'yes', onClick: () => stage.resetCharacter() },
      ],
    });
  }

  /** A small canvas showing a page's lines (for picture-only dialogs). */
  function pagePreview(def) {
    const c = PG.Panels.h('canvas', { class: 'confirm-page', width: def.w, height: def.h });
    const cx = c.getContext('2d');
    cx.fillStyle = '#fff';
    cx.fillRect(0, 0, def.w, def.h);
    const ink = document.createElement('canvas');
    ink.width = def.w;
    ink.height = def.h;
    ink.getContext('2d').putImageData(def.ink, 0, 0);
    cx.drawImage(ink, 0, 0);
    ink.width = ink.height = 0;
    return c;
  }

  function showTab(name) {
    $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.dataset.panel === name));
  }

  // —— save / download / My Gallery ——

  /** Saved pictures (IndexedDB). Replaced with the real store once the DB opens at boot. */
  let artStore = new PG.ArtStore({ available: false });
  let db = { available: false };
  let autosave = new PG.Autosave(db);
  let autosaveReady = false;
  let hints = new PG.HintStore({ available: false });
  let pageStore = new PG.PageStore({ available: false });
  let fillsThisVisit = 0;
  const lastSaved = new Map(); // characterId → snapshot already queued, so view-only changes don't rewrite

  const SIZE = PG.Stage.SIZE;

  /** Layer PaintRef (brush or picture fill) → PNG Blob, rendered off-screen at the layer's own size. */
  function encodeLayer(ref) {
    const W = ref.W || SIZE.w;
    const H = ref.H || SIZE.h;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const cx = c.getContext('2d');
    const img = cx.createImageData(W, H);
    PG.Paint.render(ref, img.data, W, H);
    cx.putImageData(img, 0, 0);
    // toPng falls back if toBlob stalls in a background page; the canvas is freed either way
    return PG.Exporter.toPng(c).finally(() => PG.Exporter.release(c));
  }

  /** PNG Blob → PaintRef of a W×H layer */
  async function decodeLayer(blob, W = SIZE.w, H = SIZE.h) {
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(bmp, 0, 0, W, H);
    if (bmp.close) bmp.close();
    const data = cx.getImageData(0, 0, W, H).data;
    c.width = c.height = 0;
    return PG.Paint.full(W, H, data);
  }

  /** Ignores repeat calls for the same key while one is still running (double taps). */
  const inFlight = new Set();
  function once(key, fn) {
    return async (...args) => {
      if (inFlight.has(key)) return;
      inFlight.add(key);
      try {
        return await fn(...args);
      } finally {
        inFlight.delete(key);
      }
    };
  }

  const saveArtwork = once('save', async () => {
    const def = stage.def;
    try {
      const res = await artStore.save(await PG.Exporter.entry(stage, def));
      if (res.ok && res.paintDropped) PG.Panels.toast(PG.ArtStore.MESSAGES.paintDropped, 'error');
      else if (res.ok) {
        PG.Panels.toast('Saved to My Gallery ✦', 'success');
        PG.Sound.play('success');
      } else PG.Panels.toast(PG.ArtStore.MESSAGES[res.error], 'error');
    } catch (e) {
      PG.Panels.toast('Could not save this artwork', 'error');
    }
  });

  const downloadArtwork = once('download', async () => {
    const def = stage.def;
    try {
      const name = await PG.Exporter.download(stage, def);
      PG.Panels.toast('Downloaded ' + name, 'success');
      PG.Sound.play('success');
    } catch (e) {
      PG.Panels.toast('Could not create the PNG', 'error');
    }
  });

  const MISSING = "This picture's character isn't here anymore";

  /** @returns {boolean} true when a picture has any colors or brush strokes */
  const hasWork = (snap) => Object.keys(snap.fills).length > 0 || !!snap.paint || !!snap.fill;

  /** @returns {boolean} whether the character or My Pictures page a saved picture was made from still exists */
  function entryExists(entry) {
    const pid = PG.PageStore.pageIdOf(entry.characterId);
    return pid ? app.pages.some((p) => p.id === pid) : !!PG.Registry.byId(entry.characterId);
  }

  /** Opens a saved picture as its own editing copy; the character's own picture is never touched. */
  async function openEntry(entry) {
    if (!entryExists(entry)) return PG.Panels.toast(MISSING, 'error');
    await PG.Screens.show('color', { entry });
  }

  /** Shows the editing copy of a saved picture, creating it from the saved state the first time. */
  async function openCopy(entry) {
    const sid = 'art:' + entry.id;
    const pid = PG.PageStore.pageIdOf(entry.characterId);
    if (pid) {
      if (!(await selectPage(pid, sid))) return;
    } else select(entry.characterId, sid);
    const history = stage.sessions.get(sid).history;
    const fresh = !history.canUndo() && !history.canRedo() && !hasWork(history.current());
    if (!fresh) return; // continue where she left off (this session or from autosave)
    const state = entry.state || {};
    const base = { ...PG.State.empty(), fills: { ...(state.fills || {}) }, background: state.background || 'white' };
    const { W, H } = stage;
    for (const layer of ['paint', 'fill']) {
      if (!state[layer]) continue;
      try {
        const blob = state[layer] instanceof Blob ? state[layer] : await (await fetch(state[layer])).blob();
        base[layer] = await decodeLayer(blob, W, H);
      } catch (err) {
        PG.Panels.toast("Oops! That picture couldn't be opened", 'error');
      }
    }
    stage.seed(sid, base);
  }

  /** Downloads a saved artwork without touching the canvas the player is working on. */
  const downloadEntry = once('download-entry', async (entry) => {
    const pid = PG.PageStore.pageIdOf(entry.characterId);
    const def = pid ? await getPageDef(pid).catch(() => null) : PG.Registry.byId(entry.characterId);
    if (!def) return PG.Panels.toast(MISSING, 'error');
    try {
      const name = await PG.Exporter.downloadState(def, entry.state);
      PG.Panels.toast('Downloaded ' + name, 'success');
    } catch (err) {
      PG.Panels.toast('Could not create the PNG', 'error');
    }
  });

  /** Exports every picture and autosave to one file (share sheet on iPad, download elsewhere). */
  const backupArt = once('backup', async () => {
    if (!db.available) return PG.Panels.toast(PG.ArtStore.MESSAGES.unavailable, 'error');
    try {
      await autosave.flush();
      const blob = await PG.Backup.export(db);
      const d = new Date();
      const name = 'idol-hunters-backup-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.json';
      const file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await shareBackup(file);
        return;
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      PG.Panels.toast('Backup ready ✦', 'success');
    } catch (e) {
      PG.Panels.toast('Could not make a backup', 'error');
    }
  });

  /**
   * Opens the share sheet with the backup. Cancelling is quiet. If Safari refuses because the
   * tap was too long ago (building a big backup takes a moment), ask for one more tap.
   */
  async function shareBackup(file) {
    try {
      await navigator.share({ files: [file] });
      PG.Panels.toast('Backup ready ✦', 'success');
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      if (e && e.name === 'NotAllowedError') {
        PG.Panels.modal({
          title: 'Your backup is ready',
          body: PG.Panels.h('p', {}, 'Tap below to save or send the backup file.'),
          actions: [{ label: 'Cancel' }, { label: '📤 Share backup', kind: 'primary', onClick: () => { shareBackup(file); } }],
        });
        return;
      }
      PG.Panels.toast('Could not share the backup', 'error');
    }
  }

  /** Lets a grown-up pick a backup file and merges it in. */
  function restoreArt(onDone) {
    if (!db.available) return PG.Panels.toast(PG.ArtStore.MESSAGES.unavailable, 'error');
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      try {
        await autosave.flush();
        const res = await PG.Backup.import(db, file);
        if (res.ok) {
          await restoreWork(); // bring imported in-progress pictures into characters she hasn't touched
          PG.Panels.toast('Restored ' + res.added + ' picture' + (res.added === 1 ? '' : 's') + ' ✦', 'success');
        } else if (res.error === 'quota') PG.Panels.toast(PG.ArtStore.MESSAGES.quota, 'error');
        else PG.Panels.toast("That file isn't an Idol Hunters backup", 'error');
      } catch (e) {
        PG.Panels.toast('Could not restore that backup', 'error');
      }
      if (onDone) onDone();
    });
    input.click();
  }

  let artUrls = [];
  function freeArtUrls() {
    artUrls.forEach((u) => URL.revokeObjectURL(u));
    artUrls = [];
  }

  /** My Art screen: newest first; tap to keep coloring, ⬇ to download, 🗑 (with ✖/✔) to delete. */
  async function renderMyArt() {
    const entries = artStore.available ? await artStore.list() : [];
    freeArtUrls();
    PG.MyArt.render($('#myart-grid'), {
      entries,
      available: artStore.available,
      urlFor: (blob) => {
        const u = URL.createObjectURL(blob);
        artUrls.push(u);
        return u;
      },
      onOpen: (e) => {
        PG.Sound.play('success');
        openEntry(e);
      },
      onDownload: (e) => downloadEntry(e),
      onDelete: (e) => confirmDeleteArt(e),
    });
  }

  function confirmDeleteArt(entry) {
    const h = PG.Panels.h;
    const body = h('div', { class: 'confirm-pic' }, entry.thumb instanceof Blob ? h('img', { src: URL.createObjectURL(entry.thumb), alt: '' }) : '🖼️', h('span', { class: 'confirm-arrow' }, '➜'), h('span', {}, '🗑'));
    PG.Panels.modal({
      title: '🗑',
      body,
      actions: [
        { label: '✖', kind: 'no' },
        { label: '✔', kind: 'yes', onClick: () => { deleteArt(entry); } },
      ],
    });
  }

  /** Deletes a saved picture and its editing copy (session + autosave). */
  async function deleteArt(entry) {
    const sid = 'art:' + entry.id;
    const ok = await artStore.remove(entry.id);
    if (!ok) PG.Panels.toast("Couldn't delete that picture", 'error');
    else {
      PG.Sound.play('click');
      stage.sessions.clear(sid);
      lastSaved.delete(sid);
      try {
        await autosave.flush();
        await db.delete('autosave', sid);
      } catch (e) {
        /* nothing to remove */
      }
    }
    if (PG.Screens.current() === 'myart') renderMyArt();
  }

  // —— challenge mode ——

  function fmtTime(sec) {
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }

  /**
   * @param {string} [characterId] force a character (tests); otherwise a random one, preferring
   *        characters she hasn't colored yet
   */
  function startChallenge(characterId) {
    endChallenge(false);
    const blank = PG.Registry.all().filter((d) => !hasWork(stage.sessions.get(d.id).history.current()));
    const c = PG.Challenge.create(Math.random, blank.length ? blank : PG.Registry.all());
    if (characterId && PG.Registry.byId(characterId)) c.characterId = characterId;
    closeHome();
    select(c.characterId);
    // her work on this character comes back when the challenge ends
    const before = stage.sessions.get(c.characterId).history.current();
    stage.resetCharacter();
    app.challenge = Object.assign(c, { endsAt: Date.now() + c.durationSec * 1000, timer: null, before });
    if (typeof app.color !== 'string' || !c.palette.includes(app.color)) {
      app.color = c.palette[0];
      stage.setColor(app.color);
    }
    if (app.tool === 'rainbow') setTool('fill');
    const h = PG.Panels.h;
    const bar = $('#challenge-bar');
    // timer ring: a circle that empties over the 3 minutes (no clock reading needed)
    const RING = 2 * Math.PI * 24;
    const ring = h('span', { class: 'ch-ring', role: 'img', 'aria-label': 'Time left' });
    // static, trusted markup (no user content)
    ring.innerHTML = '<svg viewBox="0 0 60 60"><circle class="ring-track" cx="30" cy="30" r="24"/><circle class="ring-bar" cx="30" cy="30" r="24" stroke-dasharray="' + RING + '" stroke-dashoffset="0"/></svg><span class="ring-trophy">🏆</span>';
    const ringBar = ring.querySelector('.ring-bar');
    bar.replaceChildren(
      ring,
      h('span', { class: 'ch-swatches' }, c.palette.map((hex) => h('i', { style: 'background:' + hex }))),
      h('span', { class: 'ch-title' }, c.title),
      h('button', { class: 'icon-btn big-icon ch-finish', 'data-action': 'finish-challenge', 'aria-label': 'Finish' }, '✔'),
      h('button', { class: 'icon-btn big-icon ch-exit', 'data-action': 'exit-challenge', 'aria-label': 'Stop the challenge' }, '✖'));
    bar.hidden = false;
    document.body.classList.add('in-challenge');
    app.challenge.timer = setInterval(() => {
      const leftMs = Math.max(0, app.challenge.endsAt - Date.now());
      const left = Math.round(leftMs / 1000);
      ringBar.setAttribute('stroke-dashoffset', String(RING * (1 - leftMs / (c.durationSec * 1000))));
      ring.classList.toggle('urgent', left <= 20);
      ring.setAttribute('aria-label', fmtTime(left) + ' left');
      if (left === 0 && !app.challenge.finishing) finishChallenge();
    }, 250);
    renderPalette();
    showTab('colors');
    PG.Panels.toast('Color ' + PG.Registry.byId(c.characterId).name + ' using only these 5 colors!', 'info');
    PG.Sound.play('success');
  }

  function endChallenge(rerender = true) {
    if (!app.challenge) return;
    const c = app.challenge;
    clearInterval(c.timer);
    app.challenge = null;
    if (c.before && hasWork(c.before)) stage.seed(c.characterId, c.before);
    $('#challenge-bar').hidden = true;
    $('#challenge-bar').replaceChildren();
    document.body.classList.remove('in-challenge');
    if (rerender) renderPalette();
  }

  async function finishChallenge() {
    const c = app.challenge;
    if (!c) return;
    c.finishing = true;
    clearInterval(c.timer);
    // keep the challenge picture in My Art before her earlier work is put back
    if (stage.def && stage.def.id === c.characterId && hasWork(stage.snapshot()) && artStore.available) {
      try {
        await artStore.save(await PG.Exporter.entry(stage, PG.Registry.byId(c.characterId)));
      } catch (e) {
        /* scoring still happens even if saving failed */
      }
    }
    if (app.challenge !== c) return; // ended meanwhile
    // score the challenge character, whatever is on screen
    const def = PG.Registry.byId(c.characterId);
    const completion = PG.State.completion(stage.sessions.get(def.id).history.current(), PG.Registry.regions(def));
    const result = PG.Challenge.score({ completion, offPaletteUses: PG.Challenge.offPalette(PG.State.usedColors(stage.sessions.get(def.id).history.current()), c.palette) });
    endChallenge();
    const h = PG.Panels.h;
    const body = h('div', { class: 'result' },
      h('div', { class: 'stars' }, [0, 1, 2].map((i) => h('span', { class: i < result.stars ? 'on' : '' }, '★'))),
      h('p', { class: 'result-msg' }, result.message),
      h('p', { class: 'result-sub' }, c.title + ' · ' + completion + '% colored'));
    // never stack the result on top of another dialog: show it once that one closes
    PG.Panels.whenNoModal(() => {
      PG.Panels.modal({
        title: 'Challenge complete!',
        body,
        actions: [{ label: '🏠', kind: 'no', onClick: () => { PG.Screens.show('home'); } }, { label: '▶', kind: 'yes', onClick: () => startChallenge() }],
      });
      const r = $('#stage').getBoundingClientRect();
      PG.Panels.sparkleBurst(r.left + r.width / 2, r.top + r.height / 2, 10 + result.stars * 10);
      PG.Sound.play(result.stars >= 2 ? 'tada' : 'success');
    });
  }

  /** data-action → handler. Extended by later features via PGApp.actions. */
  const actions = {
    home: () => {
      PG.Screens.show('home');
      PG.Sound.play('click');
    },
    'go-color': () => {
      // 🎨 always opens the characters, even after the 📷 tab was used
      PG.Screens.show('picker', { category: app.pickerCategory === 'mine' ? 'all' : app.pickerCategory || 'all' });
      PG.Sound.play('click');
    },
    'dismiss-install': () => {
      $('#install-banner').hidden = true;
      saveSettings({ installHintDismissed: true });
      PG.Sound.play('click');
    },
    'install-help': () => PG.GrownUps.installGuide(),
    'go-pages': () => {
      PG.Screens.show('picker', { category: 'mine' });
      PG.Sound.play('click');
    },
    'go-myart': () => {
      PG.Screens.show('myart');
      PG.Sound.play('click');
    },
    mute: () => {
      PG.Sound.setMuted(!PG.Sound.isMuted());
      syncMute();
      PG.Sound.play('click');
    },
    'zoom-in': () => stage.zoomBy(PG.Geometry.ZOOM.step),
    'zoom-out': () => stage.zoomBy(-PG.Geometry.ZOOM.step),
    'zoom-fit': () => stage.setZoom(1),
    more: () => {
      openMore();
      PG.Sound.play('click');
    },
    undo: () => stage.undo(),
    redo: () => stage.redo(),
    clear: () => stage.clearPaint(),
    'random-colors': () => stage.randomize(),
    prev: () => step(-1),
    next: () => step(1),
    reset: () => confirmReset(),
    save: () => saveArtwork(),
    download: () => downloadArtwork(),
    challenge: () => startChallenge(),
    'finish-challenge': () => finishChallenge(),
    'exit-challenge': () => {
      endChallenge();
      PG.Panels.toast('Challenge ended', 'info');
    },
  };

  function onClick(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    const fn = actions[btn.dataset.action];
    if (fn) fn(btn, e);
  }

  // —— offline app ——

  /** Registers the service worker on http(s) so the app works offline (not on file:// or the single file). */
  function registerServiceWorker() {
    if (window.PG_SINGLE_FILE) return;
    if (!/^https?:$/.test(location.protocol) || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Offline mode unavailable:', e && e.message));
  }

  // —— screens ——

  function registerScreens() {
    PG.Screens.register('home', { el: $('#screen-home') });
    PG.Screens.register('picker', {
      el: $('#screen-picker'),
      onShow: (params) => {
        if (params && params.category) app.pickerCategory = params.category;
        renderPicker();
      },
      onHide: freePickerUrls,
    });
    PG.Screens.register('myart', { el: $('#screen-myart'), onShow: renderMyArt, onHide: freeArtUrls });
    PG.Screens.register('color', {
      el: $('#screen-color'),
      onShow: async (params) => {
        if (params && params.entry) await openCopy(params.entry);
        else if (params && params.pageId) await selectPage(params.pageId);
        else if (params && params.characterId) select(params.characterId);
        else if (!stage.def) select(PG.Registry.all()[0].id);
        await maybeHint('tap-part');
      },
      onHide: () => {
        stage.commitStroke(); // a stroke under her finger is never lost when leaving
        PG.Hints.hide($('#screen-color'));
      },
    });
  }

  // —— boot ——

  /** Grown-up settings (her name, install hint dismissed) in the progress store. */
  async function getSettings() {
    try {
      return (db.available && (await db.get('progress', 'settings'))) || { id: 'settings' };
    } catch (e) {
      return { id: 'settings' };
    }
  }
  async function saveSettings(patch) {
    const next = { ...(await getSettings()), ...patch, id: 'settings' };
    try {
      if (db.available) await db.put('progress', next);
    } catch (e) {
      /* settings just won't persist */
    }
    return next;
  }

  /** Shows the Add-to-Home-Screen banner on iPad Safari until installed or dismissed. */
  async function checkInstallHint(override) {
    const settings = await getSettings();
    const env = { ...PG.Install.currentEnv(), ...(override || {}), dismissed: !!settings.installHintDismissed };
    $('#install-banner').hidden = !PG.Install.needsHint(env);
  }

  // —— My Pictures: a grown-up's own coloring pages ——

  /** Reloads the list of pictures (without their line images) into app.pages. */
  async function refreshPages() {
    app.pages = (await pageStore.list()).map(({ id, name, w, h, createdAt, thumb }) => ({ id, name, w, h, createdAt, thumb }));
    return app.pages;
  }

  const PAGE_MESSAGES = {
    decode: "Oops! This picture couldn't be opened",
    quota: 'The iPad is out of space — delete a picture first',
    unavailable: PG.ArtStore.MESSAGES.unavailable,
  };

  /**
   * Prepares a picture as a coloring page (preview + line strength) and stores it.
   * @param {Blob} file
   * @returns {Promise<boolean>} true when a picture was added
   */
  async function addPage(file) {
    if (!pageStore.available) {
      PG.Panels.toast(PAGE_MESSAGES.unavailable, 'error');
      return false;
    }
    let image;
    try {
      image = await PG.PageImport.readImage(file);
    } catch (e) {
      PG.Panels.toast(PAGE_MESSAGES.decode, 'error');
      return false;
    }
    let added = false;
    await PG.PageImport.open(image, {
      onSave: async (rec) => {
        const res = await pageStore.add({ name: 'Picture ' + (app.pages.length + 1), ...rec });
        if (res.ok) {
          added = true;
          await refreshPages();
          if (PG.Screens.current() === 'picker') renderPicker();
          PG.Panels.toast('📷 Picture added ✦', 'success');
          PG.Sound.play('success');
        } else if (res.error === 'full') managePages(true);
        else PG.Panels.toast(PAGE_MESSAGES[res.error], 'error');
      },
    });
    return added;
  }

  /** Grown-up corner → 📷: the iPad picker (Photo Library, Take Photo, Files), or "delete one" when full. */
  async function chooseNewPage() {
    if (!pageStore.available) return PG.Panels.toast(PAGE_MESSAGES.unavailable, 'error');
    if ((await refreshPages()).length >= PG.PageStore.MAX) return managePages(true);
    const input = $('#page-file');
    input.value = '';
    input.click();
  }

  /** Grown-up corner → 🗂: every picture with a 🗑. */
  async function managePages(full = false) {
    const view = PG.GrownUps.managePages({
      pages: await refreshPages(),
      full,
      onDelete: async (id) => {
        await deletePage(id);
        view.render(app.pages);
      },
    });
    return view;
  }

  /** Deletes a picture, its autosaved coloring and its in-memory work; its saved My Art stays. */
  async function deletePage(id) {
    const sid = PG.PageStore.sessionId(id);
    await autosave.cancel(sid); // a queued save must not write the picture's work back
    lastSaved.delete(sid);
    await pageStore.remove(id);
    pendingRestore.delete(sid);
    pageDefs.delete(id);
    stage.sessions.clear(sid);
    if (stage.def && stage.def.id === sid) select(PG.Registry.all()[0].id);
    await refreshPages();
    if (PG.Screens.current() === 'picker') renderPicker();
  }

  async function openGrownUps() {
    const settings = await getSettings();
    PG.GrownUps.open({
      onAddPage: () => chooseNewPage(),
      onPages: () => managePages(),
      isMuted: PG.Sound.isMuted,
      onSound: () => PG.Sound.setMuted(!PG.Sound.isMuted()),
      onBackup: () => backupArt(),
      onRestore: () => restoreArt(() => PG.Screens.current() === 'myart' && renderMyArt()),
      onInstallHelp: () => PG.GrownUps.installGuide(),
      childName: settings.childName || '',
      onName: (name) => saveSettings({ childName: name }),
    });
  }

  /** Wordless first-time hints (each shows at most twice). */
  async function maybeHint(kind) {
    if (PG.Screens.current() !== 'color' || !(await hints.shouldShow(kind))) return;
    const r = $('#stage').getBoundingClientRect();
    PG.Hints.show(kind, $('#screen-color'), { x: r.left + r.width / 2, y: r.top + r.height * 0.45 });
    hints.markShown(kind);
  }

  /** Opens storage; the app works without it (saving then shows a friendly message). */
  async function openStorage() {
    db = await PG.DB.openDefault();
    artStore = new PG.ArtStore(db);
    autosave = new PG.Autosave(db, { encodeLayer });
    hints = new PG.HintStore(db);
    pageStore = new PG.PageStore(db);
    Object.assign(window.PGApp, { artStore, db, autosave, hints, pageStore });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    return db;
  }

  /** Brings back every character's last picture, then starts autosaving changes. */
  async function restoreWork() {
    await refreshPages();
    // My Pictures sessions are restored at their page's size; pages have no named regions
    const lookup = {
      byId: (id) => {
        const pid = PG.PageStore.pageIdOf(id);
        if (!pid) return PG.Registry.byId(id);
        const p = app.pages.find((x) => x.id === pid);
        return p && { id, kind: 'page', w: p.w, h: p.h };
      },
      regions: (def) => (def.kind === 'page' ? [] : PG.Registry.regions(def)),
    };
    // pictures' layers are ~5 MB each in memory: decode them when the picture is opened, not at launch
    const restored = await autosave.restoreAll(lookup, decodeLayer, { lazy: (sid, characterId) => !!PG.PageStore.pageIdOf(characterId) });
    for (const [sid, { snapshot, load }] of Object.entries(restored)) {
      if (load) {
        const h = stage.sessions.map.has(sid) && stage.sessions.get(sid).history;
        if (!h || (!h.canUndo() && !h.canRedo())) pendingRestore.set(sid, load);
      } else if (stage.seed(sid, snapshot, { onlyIfUntouched: true })) lastSaved.set(sid, stage.sessions.get(sid).history.current());
    }
    autosaveReady = true;
  }

  function init() {
    stage = new PG.Stage($('#stage'), { onChange, onAction });
    window.PGApp = { stage, app, actions, select, renderPalette, renderPicker, openHome, closeHome, setTool, artStore, openEntry, downloadEntry, startChallenge, backupArt, saveArtwork, checkInstallHint, openGrownUps, addPage, refreshPages, deletePage, selectPage };
    registerScreens();
    registerServiceWorker();
    window.PGApp.ready = openStorage();
    window.PGApp.restored = window.PGApp.ready.then(restoreWork).catch(() => {
      autosaveReady = true; // storage failed: painting still works, nothing to restore
    });
    PG.Home.bootSplash(window.PGApp.restored);
    PG.Panels.holdButton($('#screen-home .gear'), 2000, () => {
      PG.Sound.play('success');
      openGrownUps();
    });
    window.PGApp.ready.then(() => checkInstallHint()).catch(() => {});
    $('#page-file').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) addPage(file);
    });
    const flushNow = () => autosave.flush();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushNow();
    });
    window.addEventListener('pagehide', flushNow);
    stage.setTool(app.tool);
    stage.setSize(app.size);
    stage.setColor(app.color);
    $('#stage').dataset.tool = app.tool;
    stage.bindKeyboard(document, (t) => {
      app.tool = t;
      $('#stage').dataset.tool = t;
      renderTools();
    }, PG.Panels.anyOverlayOpen);
    $('#stage').addEventListener('pointerdown', (e) => (app.lastPointer = { x: e.clientX, y: e.clientY }));
    select(PG.Registry.all()[0].id);
    renderPalette();
    renderTools();
    syncMute();
    document.addEventListener('click', onClick);
    PG.Home.guardGestures(document);
    $('#screen-color').addEventListener('click', (e) => {
      const b = e.target.closest('[data-size]');
      if (b) {
        setSize(Number(b.dataset.size));
        PG.Sound.play('click');
      }
    });
    PG.ColorScreen.renderSizes($('#screen-color'), app.size);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
