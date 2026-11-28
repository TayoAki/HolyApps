/* Keyleaf score host (SONG-02). Runs inside a WebView (iOS, Android) or an iframe (web) with
 * OpenSheetMusicDisplay loaded. Bundled into src/score/hostSource.ts by scripts/build-score-host.mjs.
 *
 * App → host: load, cursor, mark, clearMarks, loop, select, scrollTo, svg, zoom
 * Host → app: ready, rendered, tapBar, tapNote, svg, error
 */
(function () {
  'use strict';
  var UNIT = 10;
  var osmd = null;
  var zoom = 1;
  var editMode = false;
  var measures = []; // [{ n, x, w, top, bottom, staffTop: [y0, y1] }]
  var entries = {}; // "m:beat" -> [{ pitch, staff, el, x }]
  var notes = []; // flat list of { m, beat, pitch, staff, el, cx, cy }
  var cursorEl, loopEl, wrap, holder, lastSystemTop = null;
  var colored = []; // elements currently coloured

  function send(msg) {
    var s = JSON.stringify(msg);
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) window.ReactNativeWebView.postMessage(s);
    else if (window.parent && window.parent !== window) window.parent.postMessage({ __keyleaf: true, msg: msg }, '*');
  }

  function key(m, beat) {
    return m + ':' + Math.round(beat * 1000) / 1000;
  }

  function paint(el, color) {
    if (!el) return;
    var paths = el.querySelectorAll('path, rect, ellipse');
    for (var i = 0; i < paths.length; i++) {
      paths[i].setAttribute('fill', color);
      paths[i].setAttribute('stroke', color);
    }
  }

  function setState(el, state) {
    if (!el) return;
    el.classList.remove('kl-expected', 'kl-hit', 'kl-wrong', 'kl-selected', 'kl-miss');
    if (!state || state === 'clear') {
      paint(el, '#1a1a1a');
      return;
    }
    el.classList.add('kl-' + state);
    paint(el, state === 'hit' ? '#1f9d55' : state === 'wrong' ? '#d64545' : state === 'miss' ? '#c9a227' : '#2f6bff');
    if (colored.indexOf(el) < 0) colored.push(el);
  }

  function index() {
    measures = [];
    entries = {};
    notes = [];
    var sheet = osmd.GraphicSheet;
    var scale = UNIT * zoom;
    var svg = holder.querySelector('svg');
    var svgBox = svg ? svg.getBoundingClientRect() : { left: 0, top: 0 };
    var wrapBox = wrap.getBoundingClientRect();
    var offX = svgBox.left - wrapBox.left;
    var offY = svgBox.top - wrapBox.top;
    for (var mi = 0; mi < sheet.MeasureList.length; mi++) {
      var row = sheet.MeasureList[mi];
      if (!row || !row[0]) continue;
      var top = row[0].PositionAndShape.AbsolutePosition.y * scale + offY;
      var last = row[row.length - 1];
      var bottom = (last.PositionAndShape.AbsolutePosition.y + 4) * scale + offY;
      var x = row[0].PositionAndShape.AbsolutePosition.x * scale + offX;
      var w = row[0].PositionAndShape.Size.width * scale;
      var n = mi + 1;
      measures.push({ n: n, x: x, w: w, top: top, bottom: bottom });
      for (var si = 0; si < row.length; si++) {
        var gm = row[si];
        for (var ei = 0; ei < gm.staffEntries.length; ei++) {
          var se = gm.staffEntries[ei];
          var beat = se.relInMeasureTimestamp.RealValue * 4;
          for (var vi = 0; vi < se.graphicalVoiceEntries.length; vi++) {
            var gve = se.graphicalVoiceEntries[vi];
            for (var ni = 0; ni < gve.notes.length; ni++) {
              var gn = gve.notes[ni];
              var src = gn.sourceNote;
              if (!src || src.isRest()) continue;
              var el = gn.getSVGGElement ? gn.getSVGGElement() : null;
              if (!el) continue;
              var b = el.getBoundingClientRect();
              var item = { m: n, beat: beat, pitch: src.halfTone + 12, staff: si + 1, el: el, x: b.left - wrapBox.left, cx: b.left - wrapBox.left + b.width / 2, cy: b.top - wrapBox.top + b.height / 2 };
              var k = key(n, beat);
              (entries[k] = entries[k] || []).push(item);
              notes.push(item);
            }
          }
        }
      }
    }
  }

  function systems() {
    var out = [];
    measures.forEach(function (m) {
      var s = out[out.length - 1];
      if (!s || Math.abs(s.top - m.top) > 2) out.push({ firstMeasure: m.n, top: m.top, bottom: m.bottom });
    });
    return out;
  }

  function measureOf(n) {
    for (var i = 0; i < measures.length; i++) if (measures[i].n === n) return measures[i];
    return null;
  }

  function showCursor(msg) {
    var m = measureOf(msg.measure);
    if (!m) {
      cursorEl.style.display = 'none';
      return;
    }
    var items = entries[key(msg.measure, msg.beat)] || [];
    var x = items.length ? Math.min.apply(null, items.map(function (i) { return i.x; })) - 4 : m.x + 12 + (m.w - 16) * 0.1;
    cursorEl.style.display = 'block';
    cursorEl.style.left = x + 'px';
    cursorEl.style.top = m.top - 26 + 'px';
    cursorEl.style.height = m.bottom - m.top + 52 + 'px';
    // Expected notes pulse blue (cleared when marked or when the cursor moves on).
    for (var i = 0; i < colored.length; i++) if (colored[i].classList.contains('kl-expected')) setState(colored[i], 'clear');
    colored = colored.filter(function (el) { return !el.classList.contains('kl-expected') && el.classList.length; });
    var want = msg.expected || null;
    items.forEach(function (it) {
      if (!want || want.indexOf(it.pitch) >= 0) {
        if (!it.el.classList.contains('kl-hit')) setState(it.el, 'expected');
      }
    });
    if (msg.scroll !== false && lastSystemTop !== m.top) {
      lastSystemTop = m.top;
      var y = m.top - Math.max(40, window.innerHeight * 0.18);
      window.scrollTo({ top: Math.max(0, y), behavior: msg.instant ? 'auto' : 'smooth' });
    }
  }

  function mark(msg) {
    var items = entries[key(msg.measure, msg.beat)] || [];
    items.forEach(function (it) {
      if (!msg.pitches || msg.pitches.indexOf(it.pitch) >= 0) setState(it.el, msg.state);
    });
  }

  function showLoop(msg) {
    if (!msg.from) {
      loopEl.innerHTML = '';
      return;
    }
    var html = '';
    measures.forEach(function (m) {
      if (m.n >= msg.from && m.n <= msg.to) html += '<div class="kl-band" style="left:' + m.x + 'px;top:' + (m.top - 20) + 'px;width:' + m.w + 'px;height:' + (m.bottom - m.top + 40) + 'px"></div>';
    });
    loopEl.innerHTML = html;
  }

  async function load(msg) {
    zoom = msg.zoom || 1;
    editMode = !!msg.editMode;
    if (!osmd) {
      osmd = new opensheetmusicdisplay.OpenSheetMusicDisplay(holder, {
        autoResize: false,
        backend: 'svg',
        drawTitle: false,
        drawSubtitle: false,
        drawComposer: false,
        drawLyricist: false,
        drawCredits: false,
        drawPartNames: false,
        drawPartAbbreviations: false,
        drawMeasureNumbers: true,
        drawMeasureNumbersOnlyAtSystemStart: true,
        drawMetronomeMarks: false,
        autoBeam: true,
        drawFingerings: true,
        fingeringPosition: 'above',
        pageFormat: 'Endless',
      });
    }
    try {
      await osmd.load(msg.xml);
      osmd.Zoom = zoom;
      osmd.EngravingRules.RenderFingerings = msg.fingering !== false;
      osmd.EngravingRules.RenderLyrics = msg.lyrics !== false;
      osmd.EngravingRules.RenderChordSymbols = msg.chords !== false;
      osmd.EngravingRules.MeasureNumberLabelHeight = 1.1;
      osmd.EngravingRules.MeasureNumberLabelXOffset = -0.6;
      osmd.render();
      colored = [];
      lastSystemTop = null;
      requestAnimationFrame(function () {
        index();
        send({ type: 'rendered', measures: measures.length, height: wrap.scrollHeight, systems: systems() });
        if (msg.cursor) showCursor(msg.cursor);
      });
    } catch (e) {
      send({ type: 'error', message: String((e && e.message) || e) });
    }
  }

  function onTap(ev) {
    var b = wrap.getBoundingClientRect();
    var x = ev.clientX - b.left;
    var y = ev.clientY - b.top;
    if (editMode && notes.length) {
      var best = null;
      var bd = Infinity;
      notes.forEach(function (n) {
        var d = Math.hypot(n.cx - x, (n.cy - y) * 1.2);
        if (d < bd) { bd = d; best = n; }
      });
      if (best && bd < 40) {
        send({ type: 'tapNote', measure: best.m, beat: best.beat, staff: best.staff, pitch: best.pitch });
        return;
      }
    }
    for (var i = 0; i < measures.length; i++) {
      var m = measures[i];
      if (x >= m.x && x <= m.x + m.w && y >= m.top - 30 && y <= m.bottom + 30) {
        var beatGuess = (x - m.x) / Math.max(1, m.w);
        send({ type: 'tapBar', measure: m.n, fraction: Math.round(beatGuess * 100) / 100, editMode: editMode });
        return;
      }
    }
  }

  function receive(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'load') load(msg);
    else if (!osmd) return;
    else if (msg.type === 'cursor') {
      if (msg.measure) showCursor(msg);
      else cursorEl.style.display = 'none';
    } else if (msg.type === 'mark') mark(msg);
    else if (msg.type === 'clearMarks') {
      colored.forEach(function (el) { setState(el, 'clear'); });
      colored = [];
    } else if (msg.type === 'loop') showLoop(msg);
    else if (msg.type === 'select') {
      colored.forEach(function (el) { if (el.classList.contains('kl-selected')) setState(el, 'clear'); });
      if (msg.measure) mark({ measure: msg.measure, beat: msg.beat, pitches: [msg.pitch], state: 'selected' });
    } else if (msg.type === 'edit') editMode = !!msg.enabled;
    else if (msg.type === 'scrollTo') {
      var m = measureOf(msg.measure);
      if (m) window.scrollTo({ top: Math.max(0, m.top - 60), behavior: 'smooth' });
    } else if (msg.type === 'svg') {
      var svg = holder.querySelector('svg');
      send({ type: 'svg', svg: svg ? svg.outerHTML : '' });
    }
  }

  window.__kl = { receive: receive };
  window.addEventListener('message', function (ev) {
    var d = ev.data;
    if (d && d.__keyleafToHost) receive(d.msg);
  });
  document.addEventListener('DOMContentLoaded', function () {
    wrap = document.getElementById('wrap');
    holder = document.getElementById('osmd');
    cursorEl = document.getElementById('cursor');
    loopEl = document.getElementById('loop');
    wrap.addEventListener('click', onTap);
    send({ type: 'ready' });
  });
})();
