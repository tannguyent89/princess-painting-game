/**
 * script.js — App entry point. Wires the UI panels to the core modules and the stage.
 * All game logic lives in js/core (pure) and js/ui (DOM); this file only connects them.
 */
(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  // —— small persistence helpers (never throw: private mode / file:// quirks) ——
  const storage = PG.GalleryStore.safeLocalStorage();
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

  function renderHome() {
    $('#home-cards').replaceChildren(...PG.Registry.all().map((def) => PG.Panels.h('button', {
      class: 'home-card',
      title: def.bio,
      onclick: () => {
        select(def.id);
        closeHome();
        PG.Sound.play('success');
      },
    }, PG.Panels.thumbnail(def), PG.Panels.h('strong', {}, def.name), PG.Panels.h('small', {}, def.role))));
  }

  function openHome() {
    renderHome();
    $('#home').classList.add('open');
  }

  function closeHome() {
    $('#home').classList.remove('open');
  }

  // —— character selection ——

  /** Loads a character onto the stage and updates the shell. */
  function select(id) {
    const def = PG.Registry.byId(id);
    if (!def) return;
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

  /** data-action → handler. Extended by later features via PGApp.actions. */
  const actions = {
    'toggle-gallery': () => document.body.classList.toggle('drawer-open'),
    'close-gallery': () => document.body.classList.remove('drawer-open'),
    'close-gallery-backdrop': () => document.body.classList.remove('drawer-open'),
    home: () => {
      openHome();
      PG.Sound.play('click');
    },
    play: () => {
      closeHome();
      PG.Sound.play('success');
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
  };

  function onClick(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    const fn = actions[btn.dataset.action];
    if (fn) fn(btn, e);
  }

  // —— boot ——

  function init() {
    stage = new PG.Stage($('#stage'), { onChange, onAction });
    window.PGApp = { stage, app, actions, select, renderPalette, renderGallery, openHome, closeHome, setTool };
    stage.setTool(app.tool);
    stage.setSize(app.size);
    stage.setColor(app.color);
    $('#stage').dataset.tool = app.tool;
    stage.bindKeyboard(document, (t) => {
      app.tool = t;
      $('#stage').dataset.tool = t;
      renderTools();
    });
    $('#stage').addEventListener('pointerdown', (e) => (app.lastPointer = { x: e.clientX, y: e.clientY }));
    buildThemes();
    renderBackgrounds();
    renderHome();
    select(PG.Registry.all()[0].id);
    renderPalette();
    renderTools();
    syncMute();
    document.addEventListener('click', onClick);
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
