/* Shared helpers for browser tests that drive the real app (index.html) inside an iframe. */
(function () {
  'use strict';

  window.sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /**
   * Loads index.html in an iframe of the given size and waits until saved work is restored.
   * @returns {Promise<{w: Window, d: Document, frame: HTMLIFrameElement, errors: string[]}>}
   */
  window.openApp = async function (width = 1300, height = 850, query = '') {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'width:' + width + 'px;height:' + height + 'px;border:0;position:absolute;left:0;top:0;';
    document.getElementById('fixtures').appendChild(frame);
    await new Promise((res) => {
      frame.onload = res;
      frame.src = '../index.html' + query;
    });
    const w = frame.contentWindow;
    const errors = [];
    w.addEventListener('error', (e) => errors.push(e.message));
    w.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
    for (let i = 0; i < 100 && !(w.PGApp && w.PGApp.restored); i++) await sleep(20);
    await w.PGApp.restored;
    // wait for the splash to fade, as a player would
    const splash = frame.contentDocument.getElementById('splash');
    for (let i = 0; i < 100 && splash && !splash.classList.contains('hidden'); i++) await sleep(20);
    await sleep(450);
    return { w, d: frame.contentDocument, frame, errors };
  };

  /** Fires a pointer event at client (x, y) inside an app window. */
  window.appPointer = function (w, type, x, y, id = 1, extra = {}) {
    const t = w.document.elementFromPoint(x, y) || w.document.body;
    t.dispatchEvent(new w.PointerEvent(type, Object.assign({ clientX: x, clientY: y, pointerId: id, bubbles: true, isPrimary: id === 1, button: 0, buttons: type === 'pointerup' ? 0 : 1, pointerType: 'touch' }, extra)));
  };

  window.rectOk = (el, minW, minH) => {
    const r = el.getBoundingClientRect();
    return r.width >= minW - 0.5 && r.height >= minH - 0.5;
  };
})();
