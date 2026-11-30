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

  function renderGallery() {
    PG.Panels.renderGallery($('#gallery'), {
      characters: PG.Registry.search(app.query, app.category),
      activeId: app.characterId,
      query: app.query,
      category: app.category,
      onSelect: (id) => {
        select(id);
        PG.Sound.play('click');
      },
      onQuery: (q) => {
        app.query = q;
        renderGallery();
      },
      onCategory: (c) => {
        app.category = c;
        renderGallery();
        PG.Sound.play('click');
      },
    });
  }

  function renderPalette() {
    PG.Panels.renderPalette($('#palette'), {
      mode: app.neon ? 'neon' : 'normal',
      recent: app.recent.list(),
      current: app.color,
      restrict: app.challenge ? app.challenge.palette : undefined,
      onPick: pickColor,
    });
  }

  function renderTools() {
    PG.Panels.renderTools($('#tools'), {
      tool: app.tool,
      size: app.size,
      color: app.color,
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

  function buildThemes() {
    $('#theme-select').replaceChildren(...PG.Colors.THEMES.map((t) => PG.Panels.h('option', { value: t.id }, t.name)));
  }

  function renderBackgrounds() {
    $('#backgrounds').replaceChildren(...PG.Backgrounds.LIST.map((b) => PG.Panels.h('button', {
      class: 'bg-chip' + (b.id === app.background ? ' active' : ''),
      'data-bg': b.id,
      title: b.name,
      'aria-pressed': String(b.id === app.background),
      onclick: () => {
        stage.setBackground(b.id);
        PG.Sound.play('click');
      },
    }, PG.Panels.h('span', { class: 'bg-swatch', style: 'background:' + b.swatch }), PG.Panels.h('span', {}, b.name))));
  }

  /** Character picker screen: tap a card to start coloring. */
  function renderPicker() {
    PG.Panels.renderGallery($('#picker'), {
      characters: PG.Registry.search('', app.pickerCategory || 'all'),
      activeId: app.characterId,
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

  /** Loads a character onto the stage and updates the shell. */
  function select(id) {
    const def = PG.Registry.byId(id);
    if (!def) return;
    if (app.challenge && app.challenge.characterId !== id) {
      endChallenge();
      PG.Panels.toast('Challenge ended — you switched characters', 'info');
    }
    app.characterId = id;
    stage.load(def);
    $('#char-name').textContent = def.name;
    $('#char-role').textContent = def.role;
    document.body.classList.remove('drawer-open');
    renderGallery();
  }

  function randomCharacter() {
    const others = PG.Registry.all().filter((d) => d.id !== app.characterId);
    select(others[Math.floor(Math.random() * others.length)].id);
  }

  // —— stage callbacks ——

  function onChange(info) {
    const pct = info.completion;
    const bar = $('#progress-bar');
    const len = 2 * Math.PI * 16;
    bar.style.strokeDasharray = len;
    bar.style.strokeDashoffset = len * (1 - pct / 100);
    $('#progress-text').textContent = pct + '%';
    $('#progress').setAttribute('aria-label', pct + '% colored');
    $('#progress').classList.toggle('done', pct === 100);
    $$('[data-action="undo"]').forEach((b) => (b.disabled = !info.canUndo));
    $$('[data-action="redo"]').forEach((b) => (b.disabled = !info.canRedo));
    $('#zoom-label').textContent = Math.round(info.zoom * 100) + '%';
    const bg = stage.def ? stage.snapshot().background : 'white';
    if (bg !== app.background) {
      app.background = bg;
      renderBackgrounds();
    }
    if (pct === 100 && !app.celebrated.has(info.characterId)) {
      app.celebrated.add(info.characterId);
      const r = $('#stage').getBoundingClientRect();
      PG.Panels.sparkleBurst(r.left + r.width / 2, r.top + r.height / 3, 28);
      PG.Sound.play('tada');
      PG.Panels.toast('Fully colored! Amazing work ✦', 'success');
    } else if (pct < 100) app.celebrated.delete(info.characterId);
    if (autosaveReady && info.characterId) {
      const snap = stage.snapshot();
      // just looking at a character must not write a blank save (it would block a backup restore)
      const touched = stage.history.canUndo() || lastSaved.has(info.characterId);
      if (touched && lastSaved.get(info.characterId) !== snap) {
        lastSaved.set(info.characterId, snap);
        autosave.schedule(info.characterId, snap);
      }
    }
    if (window.PGApp && window.PGApp.afterChange) window.PGApp.afterChange(info);
  }

  function onAction(type) {
    PG.Sound.play(ACTION_SOUNDS[type] || 'click');
    if (type === 'fill' && app.lastPointer) PG.Panels.sparkleBurst(app.lastPointer.x, app.lastPointer.y, 7);
  }

  // —— button actions ——

  function syncMute() {
    const m = PG.Sound.isMuted();
    const b = $('[data-action="mute"]');
    b.setAttribute('aria-pressed', String(m));
    b.setAttribute('aria-label', m ? 'Unmute sounds' : 'Mute sounds');
    b.querySelector('use').setAttribute('href', m ? '#i-mute' : '#i-sound');
  }

  function confirmReset() {
    const def = PG.Registry.byId(app.characterId);
    const body = PG.Panels.h('p', {}, 'Reset ' + def.name + ' back to a blank coloring page? You can still undo this.');
    PG.Panels.modal({
      title: 'Reset character?',
      body,
      actions: [
        { label: 'Cancel' },
        { label: 'Reset', kind: 'danger', onClick: () => stage.resetCharacter() },
      ],
    });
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
  const lastSaved = new Map(); // characterId → snapshot already queued, so view-only changes don't rewrite

  const SIZE = PG.Stage.SIZE;

  /** PaintRef → PNG Blob, rendered off-screen (the live canvas may show another character). */
  function encodePaint(snap) {
    const c = document.createElement('canvas');
    c.width = SIZE.w;
    c.height = SIZE.h;
    const cx = c.getContext('2d');
    const img = cx.createImageData(SIZE.w, SIZE.h);
    PG.Paint.render(snap.paint, img.data, SIZE.w, SIZE.h);
    cx.putImageData(img, 0, 0);
    // toPng falls back if toBlob stalls in a background page; the canvas is freed either way
    return PG.Exporter.toPng(c).finally(() => PG.Exporter.release(c));
  }

  /** PNG Blob → PaintRef */
  async function decodePaint(blob) {
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    c.width = SIZE.w;
    c.height = SIZE.h;
    const cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(bmp, 0, 0, SIZE.w, SIZE.h);
    if (bmp.close) bmp.close();
    const data = cx.getImageData(0, 0, SIZE.w, SIZE.h).data;
    c.width = c.height = 0;
    return PG.Paint.full(SIZE.w, SIZE.h, data);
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
    const def = PG.Registry.byId(app.characterId);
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
    const def = PG.Registry.byId(app.characterId);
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
  const hasWork = (snap) => Object.keys(snap.fills).length > 0 || !!snap.paint;

  /** Loads a saved entry onto its character as one undoable step. */
  async function openEntry(entry) {
    const def = PG.Registry.byId(entry.characterId);
    if (!def) return PG.Panels.toast(MISSING, 'error');
    select(entry.characterId);
    // never lose what she was coloring: keep it in My Art before opening the saved picture
    if (hasWork(stage.snapshot()) && artStore.available) {
      try {
        const res = await artStore.save(await PG.Exporter.entry(stage, def));
        if (res.ok) PG.Panels.toast('Your ' + def.name + ' was kept in My Gallery ✦', 'info');
      } catch (e) {
        /* keep going: opening still works, the live picture is just replaced as an undo step */
      }
    }
    try {
      await stage.restore(entry.state);
    } catch (err) {
      PG.Panels.toast("Oops! That picture couldn't be opened", 'error');
    }
  }

  /** Downloads a saved artwork without touching the canvas the player is working on. */
  const downloadEntry = once('download-entry', async (entry) => {
    const def = PG.Registry.byId(entry.characterId);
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

  function showGallery() {
    const h = PG.Panels.h;
    const grid = h('div', { class: 'saved-grid' }, h('p', { class: 'empty' }, 'Loading…'));
    let urls = [];
    const freeUrls = () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls = [];
    };
    const thumbUrl = (blob) => {
      const u = URL.createObjectURL(blob);
      urls.push(u);
      return u;
    };
    const render = async () => {
      if (!artStore.available) {
        grid.replaceChildren(h('p', { class: 'empty' }, PG.ArtStore.MESSAGES.unavailable));
        return;
      }
      const entries = await artStore.list();
      freeUrls();
      if (!entries.length) {
        grid.replaceChildren(h('p', { class: 'empty' }, 'No saved artworks yet — tap Save to keep your creations!'));
        return;
      }
      grid.replaceChildren(...entries.map((e) => h('figure', { class: 'saved' },
        e.thumb instanceof Blob
          ? h('img', { src: thumbUrl(e.thumb), alt: (e.characterName || 'Saved') + ' artwork' })
          : h('div', { class: 'saved-missing', role: 'img', 'aria-label': 'Picture unavailable' }, '🖼️'),
        h('figcaption', {}, h('strong', {}, e.characterName || 'Saved picture'), h('small', {}, e.createdAt ? new Date(e.createdAt).toLocaleString() : '')),
        h('div', { class: 'saved-actions' },
          h('button', { class: 'btn small primary', onclick: async () => { m.close(); await openEntry(e); PG.Panels.toast('Opened ' + e.characterName, 'success'); } }, 'Open'),
          h('button', { class: 'btn small', onclick: () => downloadEntry(e) }, 'Download'),
          h('button', { class: 'btn small', 'aria-label': 'Delete', onclick: async () => {
            if (await artStore.remove(e.id)) PG.Sound.play('click');
            else PG.Panels.toast("Couldn't delete that picture", 'error');
            render();
          } }, '🗑')))));
    };
    render();
    const m = PG.Panels.modal({
      title: 'My Gallery ✦',
      body: grid,
      actions: [
        { label: '💾 Back up my art', onClick: () => { backupArt(); return false; } },
        { label: '📂 Restore', onClick: () => { restoreArt(render); return false; } },
        { label: 'Close' },
      ],
      onClose: freeUrls,
    });
    m.el.classList.add('modal-wide');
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
    const time = h('span', { class: 'ch-time', id: 'challenge-time' }, fmtTime(c.durationSec));
    bar.replaceChildren(
      h('span', { class: 'ch-badge' }, '🏆 Challenge'),
      h('strong', { class: 'ch-title' }, c.title),
      h('span', { class: 'ch-swatches' }, c.palette.map((hex) => h('i', { style: 'background:' + hex }))),
      time,
      h('button', { class: 'btn small primary', 'data-action': 'finish-challenge' }, 'Finish'),
      h('button', { class: 'btn small', 'data-action': 'exit-challenge' }, 'Exit'));
    bar.hidden = false;
    document.body.classList.add('in-challenge');
    app.challenge.timer = setInterval(() => {
      const left = Math.max(0, Math.round((app.challenge.endsAt - Date.now()) / 1000));
      time.textContent = fmtTime(left);
      time.classList.toggle('urgent', left <= 20);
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
        actions: [{ label: 'Exit challenge' }, { label: 'Play again', kind: 'primary', onClick: () => startChallenge() }],
      });
      const r = $('#stage').getBoundingClientRect();
      PG.Panels.sparkleBurst(r.left + r.width / 2, r.top + r.height / 2, 10 + result.stars * 10);
      PG.Sound.play(result.stars >= 2 ? 'tada' : 'success');
    });
  }

  /** data-action → handler. Extended by later features via PGApp.actions. */
  const actions = {
    'toggle-gallery': () => document.body.classList.toggle('drawer-open'),
    'close-gallery': () => document.body.classList.remove('drawer-open'),
    'close-gallery-backdrop': () => document.body.classList.remove('drawer-open'),
    home: () => {
      PG.Screens.show('home');
      PG.Sound.play('click');
    },
    'go-color': () => {
      PG.Screens.show('picker');
      PG.Sound.play('click');
    },
    'go-myart': () => {
      showGallery(); // the My Art screen replaces this in Task 4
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
    tab: (btn) => showTab(btn.dataset.tab),
    undo: () => stage.undo(),
    redo: () => stage.redo(),
    clear: () => stage.clearPaint(),
    'apply-theme': () => {
      const t = PG.Colors.THEMES.find((x) => x.id === $('#theme-select').value);
      if (t) stage.applyTheme(t.map);
    },
    'random-colors': () => stage.randomize(),
    prev: () => select(PG.Registry.neighbor(app.characterId, -1).id),
    next: () => select(PG.Registry.neighbor(app.characterId, 1).id),
    'random-character': () => randomCharacter(),
    reset: () => confirmReset(),
    save: () => saveArtwork(),
    download: () => downloadArtwork(),
    gallery: () => {
      showGallery();
      PG.Sound.play('click');
    },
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
    PG.Screens.register('picker', { el: $('#screen-picker'), onShow: renderPicker });
    PG.Screens.register('color', {
      el: $('#screen-color'),
      onShow: (params) => {
        if (params && params.characterId) select(params.characterId);
        else if (!stage.def) select(PG.Registry.all()[0].id);
      },
      onHide: () => stage.commitStroke(), // a stroke under her finger is never lost when leaving
    });
  }

  // —— boot ——

  /** Opens storage; the app works without it (saving then shows a friendly message). */
  async function openStorage() {
    db = await PG.DB.openDefault();
    artStore = new PG.ArtStore(db);
    autosave = new PG.Autosave(db, { encodePaint });
    Object.assign(window.PGApp, { artStore, db, autosave });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    return db;
  }

  /** Brings back every character's last picture, then starts autosaving changes. */
  async function restoreWork() {
    const restored = await autosave.restoreAll(PG.Registry, decodePaint);
    for (const [id, snap] of Object.entries(restored)) {
      if (stage.seed(id, snap, { onlyIfUntouched: true })) lastSaved.set(id, stage.sessions.get(id).history.current());
    }
    autosaveReady = true;
  }

  function init() {
    stage = new PG.Stage($('#stage'), { onChange, onAction });
    window.PGApp = { stage, app, actions, select, renderPalette, renderGallery, openHome, closeHome, setTool, artStore, openEntry, downloadEntry, startChallenge, backupArt };
    registerScreens();
    registerServiceWorker();
    window.PGApp.ready = openStorage();
    window.PGApp.restored = window.PGApp.ready.then(restoreWork).catch(() => {
      autosaveReady = true; // storage failed: painting still works, nothing to restore
    });
    PG.Home.bootSplash(window.PGApp.restored);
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
    buildThemes();
    renderBackgrounds();
    select(PG.Registry.all()[0].id);
    renderPalette();
    renderTools();
    syncMute();
    document.addEventListener('click', onClick);
    PG.Home.guardGestures(document);
    $('#neon-toggle').addEventListener('change', (e) => {
      app.neon = e.target.checked;
      stage.setNeon(app.neon);
      document.body.classList.toggle('neon-mode', app.neon);
      renderPalette();
      PG.Sound.play('click');
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
