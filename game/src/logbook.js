// The Vela Drift — Starfall Salvage: the ship's log.
// One job: remember what the crew found, newest first, never more than 9.

(function () {
  'use strict';

  var MAX_ENTRIES = 9;

  function Logbook() {
    this.entries = [];
  }

  // Add a discovery. The newest entry is always first; the oldest drops
  // off once the log holds MAX_ENTRIES.
  Logbook.prototype.add = function (text) {
    this.entries.unshift({ text: text, at: new Date().toISOString() });
    if (this.entries.length > MAX_ENTRIES) this.entries.length = MAX_ENTRIES;
    return this.entries.length;
  };

  Logbook.prototype.all = function () {
    return this.entries.slice();
  };

  Logbook.prototype.count = function () {
    return this.entries.length;
  };

  Logbook.prototype.clear = function () {
    this.entries = [];
  };

  globalThis.VelaLogbook = { Logbook: Logbook, MAX_ENTRIES: MAX_ENTRIES };
})();
