/**
 * history.js — Bounded undo/redo stack of immutable snapshots.
 * Snapshots are stored by reference; callers always pass fresh objects.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  class History {
    /** @param {number} [limit=30] max number of steps kept (including current) */
    constructor(limit = 30) {
      this.limit = Math.max(2, limit);
      this.stack = [];
      this.index = -1;
    }
    /** Clears history and makes `snapshot` the only state. */
    reset(snapshot) {
      this.stack = [snapshot];
      this.index = 0;
    }
    /** Records a new state; drops the redo branch and the oldest beyond limit. */
    push(snapshot) {
      this.stack = this.stack.slice(0, this.index + 1);
      this.stack.push(snapshot);
      if (this.stack.length > this.limit) this.stack.splice(0, this.stack.length - this.limit);
      this.index = this.stack.length - 1;
    }
    /** @returns {object|null} the state after undoing, or null if nothing to undo */
    undo() {
      if (!this.canUndo()) return null;
      return this.stack[--this.index];
    }
    /** @returns {object|null} the state after redoing, or null if nothing to redo */
    redo() {
      if (!this.canRedo()) return null;
      return this.stack[++this.index];
    }
    current() {
      return this.stack[this.index];
    }
    canUndo() {
      return this.index > 0;
    }
    canRedo() {
      return this.index < this.stack.length - 1;
    }
  }

  PG.History = History;
})(typeof window !== 'undefined' ? window : globalThis);
