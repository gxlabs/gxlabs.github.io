// The parking ticket map on /sweep-nyc/parking-ticket-map.
//
// Everything is worked out in the browser from blocks.json (written by tools/export_web.py in the
// Sweep NYC app's repository), the same way the app's RiskLayer.swift does it. Nothing is sent
// anywhere: the only requests are for the data file, the map library and the street map tiles.
(function () {
  'use strict';

  var root = document.getElementById('ticket-map');
  if (!root) return;
  var mapEl = root.querySelector('.tm-map');
  var statusEl = root.querySelector('.tm-status');
  var panelEl = root.querySelector('.tm-panel');
  var legendEl = root.querySelector('.tm-legend');
  var kindSelect = root.querySelector('.tm-kind');
  var seasonButtons = root.querySelector('.tm-season');

  // Below this zoom the blocks are too small to pick out: a click zooms in instead. Around it the
  // smooth surface of area averages fades out as the block lines fade in.
  var BLOCK_ZOOM = 12.5;
  var SURFACE_CELL = 300;    // feet: one pixel of the surface
  var SURFACE_BLUR = 2.2;    // cells: how far each block side's figure spreads
  // Traffic light: green for the fewest tickets, through yellow, to red for the most.
  var RAMP = ['#2E9E4F', '#9BC53D', '#F5C518', '#F58B1F', '#D7261E'];
  var GREY = '#8b949e';
  var LEVEL_NAMES = ['Very low', 'Low', 'Medium', 'High', 'Very high'];
  var SEASONS = ['Winter', 'Spring', 'Summer', 'Fall'];

  // ---------------------------------------------------------------- State Plane feet → lon/lat (EPSG:2263)

  var A = 6378137, F = 1 / 298.257222101, E = Math.sqrt(2 * F - F * F), FT = 3937 / 1200;
  function rad(d) { return d * Math.PI / 180; }
  function mm(p) { return Math.cos(p) / Math.sqrt(1 - E * E * Math.sin(p) * Math.sin(p)); }
  function tt(p) { return Math.tan(Math.PI / 4 - p / 2) / Math.pow((1 - E * Math.sin(p)) / (1 + E * Math.sin(p)), E / 2); }
  var LAT0 = rad(40 + 10 / 60), LON0 = rad(-74), LAT1 = rad(41 + 2 / 60), LAT2 = rad(40 + 40 / 60);
  var NN = (Math.log(mm(LAT1)) - Math.log(mm(LAT2))) / (Math.log(tt(LAT1)) - Math.log(tt(LAT2)));
  var BIG_F = mm(LAT1) / (NN * Math.pow(tt(LAT1), NN));
  var RHO0 = A * BIG_F * Math.pow(tt(LAT0), NN);
  function lonLat(x, y) {
    var dx = x / FT - 300000, dy = RHO0 - y / FT;
    var t = Math.pow(Math.sqrt(dx * dx + dy * dy) / (A * BIG_F), 1 / NN);
    var phi = Math.PI / 2 - 2 * Math.atan(t);
    for (var i = 0; i < 8; i++) {
      phi = Math.PI / 2 - 2 * Math.atan(t * Math.pow((1 - E * Math.sin(phi)) / (1 + E * Math.sin(phi)), E / 2));
    }
    return [(Math.atan2(dx, dy) / NN + LON0) * 180 / Math.PI, phi * 180 / Math.PI];
  }

  // ---------------------------------------------------------------- figures

  var D;                 // blocks.json
  var count = 0;
  var X1, Y1, X2, Y2;    // curb lines in feet
  var ends = [];         // [[lon, lat], [lon, lat]] per block side
  var days;              // cleaning days a week per block side
  var kind = 5;          // 0 street cleaning, 1…4 the other types, 5 all tickets
  var season = 0;        // 0 all year, 1…4 winter…fall
  var map, picked = -1;
  var expanded = false;   // whether the block panel shows its breakdown; kept from one block to the next

  function level(value, cuts) {
    var n = 0;
    for (var i = 0; i < cuts.length; i++) if (value >= cuts[i]) n++;
    return n;
  }

  // Tickets of every kind per week. Only street cleaning is known by season: the rest are all-year figures.
  function weeklyTotal(i, s) {
    var total = 0, known = false, rate = D.cleaning[s][i];
    if (rate >= 0) { total += rate / 100 * days[i] * D.share[s]; known = true; }
    for (var t = 0; t < D.types.length; t++) {
      if (D.types[t][i] >= 0) { total += D.types[t][i] / 100; known = true; }
    }
    return known ? total : null;
  }

  function cleaningWeekly(i, s) {
    var rate = D.cleaning[s][i];
    return rate < 0 ? null : rate / 100 * days[i] * D.share[s];
  }

  // The figure the zoomed-out surface averages for block side i, or null to leave the side out.
  function value(i, k, s) {
    if (k === 0) return D.cleaning[s][i] < 0 ? null : D.cleaning[s][i] / 100;
    if (k === 5) return weeklyTotal(i, s);
    return D.types[k - 1][i] < 0 ? null : D.types[k - 1][i] / 100;
  }

  function cuts(k) { return k === 0 ? D.cuts.cleaning : k === 5 ? D.cuts.all : D.cuts.types[k - 1]; }

  // -1 is grey: no ticket data, or almost no tickets of the kind shown.
  function blockLevel(i, k, s) {
    var v = value(i, k, s);
    if (v === null) return -1;
    if (k !== 0 && v < 0.02) return -1;
    return level(v, cuts(k));
  }

  function prop(k, s) { return k === 0 ? 'c' + s : k === 5 ? 'a' + s : 't' + k; }

  // ---------------------------------------------------------------- words

  function number(v) { return v >= 9.5 ? String(Math.round(v)) : v.toFixed(1).replace('.0', ''); }
  function count1(v) { return v === 0 ? '0' : v < 0.05 ? '<0.1' : v < 9.95 ? v.toFixed(1) : v.toFixed(0); }
  function weeklyText(weekly, brief) {
    if (weekly < 0.02) return 'almost no tickets';
    if (weekly >= 0.67) {
      var n = number(weekly);
      return (brief ? '' : 'about ') + n + ' ticket' + (n === '1' ? '' : 's') + (brief ? '/week' : ' a week');
    }
    return (brief ? '' : 'about ') + '1 ticket every ' + Math.round(1 / weekly) + ' weeks';
  }
  function clock(minute, bare) {
    var m = ((minute % 1440) + 1440) % 1440;
    if (m === 0) return ['Midnight', ''];
    if (m === 720) return ['Noon', ''];
    var h24 = Math.floor(m / 60), h = h24 % 12 === 0 ? 12 : h24 % 12, min = m % 60;
    return [(min === 0 && bare ? String(h) : h + ':' + (min < 10 ? '0' : '') + min), h24 < 12 ? 'AM' : 'PM'];
  }
  function ruleText(rule) {
    var names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], mask = rule[0], parts = [];
    for (var d = 0; d < 7; d++) if (mask & (1 << d)) parts.push(names[d]);
    var dayText = mask === 126 ? 'Mon–Sat' : mask === 62 ? 'Mon–Fri' : mask === 127 ? 'Every day'
      : parts.length === 2 ? parts.join(' & ') : parts.join(', ');
    var s = clock(rule[1], true), e = clock(rule[2], true);
    var time = s[1] === e[1] && s[1] ? s[0] + '–' + e[0] + ' ' + e[1]
      : s[0] + (s[1] ? ' ' + s[1] : '') + '–' + e[0] + (e[1] ? ' ' + e[1] : '');
    return dayText + ' ' + time;
  }
  function esc(text) {
    return String(text).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function kindName(k) { return k === 0 ? 'Street cleaning' : k === 5 ? 'All tickets' : D.typeNames[k - 1]; }

  // ---------------------------------------------------------------- map data

  function decode() {
    count = D.x.length;
    X1 = new Int32Array(count); Y1 = new Int32Array(count); X2 = new Int32Array(count); Y2 = new Int32Array(count);
    days = new Uint8Array(count);
    var x = 0, y = 0;
    for (var i = 0; i < count; i++) {
      x += D.x[i]; y += D.y[i];
      X1[i] = x; Y1[i] = y; X2[i] = x + D.dx[i]; Y2[i] = y + D.dy[i];
      ends.push([lonLat(X1[i], Y1[i]), lonLat(X2[i], Y2[i])]);
      var rule = D.rule[i] >= 0 ? D.rules[D.rule[i]] : null, n = 0;
      if (rule) for (var d = 0; d < 7; d++) if (rule[0] & (1 << d)) n++;
      days[i] = Math.max(n, 1);
    }
  }

  // Every level a block side can be drawn at is a property, so changing what the map shows only
  // changes the style: the 58,000 lines aren't sent to the map again.
  function blockFeatures() {
    var features = new Array(count);
    for (var i = 0; i < count; i++) {
      var p = { i: i };
      for (var s = 0; s < 5; s++) { p['c' + s] = blockLevel(i, 0, s); p['a' + s] = blockLevel(i, 5, s); }
      for (var k = 1; k <= D.types.length; k++) p['t' + k] = blockLevel(i, k, 0);
      features[i] = { type: 'Feature', properties: p, geometry: { type: 'LineString', coordinates: ends[i] } };
    }
    return { type: 'FeatureCollection', features: features };
  }

  // The zoomed-out view: a smooth surface of the average figure around each point, drawn as one
  // small picture laid over the city. Each block side's figure is spread to its neighbours with a
  // Gaussian blur; the average is the blurred total over the blurred count, and the picture fades
  // out where there are few block sides (water, parks, the city's edge).
  var surface = null;
  function surfaceGrid() {
    if (surface) return surface;
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, pad = SURFACE_CELL * 8;
    for (var i = 0; i < count; i++) {
      x0 = Math.min(x0, X1[i]); x1 = Math.max(x1, X1[i]); y0 = Math.min(y0, Y1[i]); y1 = Math.max(y1, Y1[i]);
    }
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    var w = Math.ceil((x1 - x0) / SURFACE_CELL), h = Math.ceil((y1 - y0) / SURFACE_CELL);
    x1 = x0 + w * SURFACE_CELL; y1 = y0 + h * SURFACE_CELL;
    var cell = new Int32Array(count);
    for (var j = 0; j < count; j++) {
      var cx = Math.floor(((X1[j] + X2[j]) / 2 - x0) / SURFACE_CELL), cy = Math.floor((y1 - (Y1[j] + Y2[j]) / 2) / SURFACE_CELL);
      cell[j] = Math.max(0, Math.min(h - 1, cy)) * w + Math.max(0, Math.min(w - 1, cx));
    }
    var kernel = [], reach = Math.ceil(SURFACE_BLUR * 3);
    for (var k = -reach; k <= reach; k++) kernel.push(Math.exp(-k * k / (2 * SURFACE_BLUR * SURFACE_BLUR)));
    var weight = kernel.reduce(function (sum, v) { return sum + v; }, 0);
    kernel = kernel.map(function (v) { return v / weight; });
    var canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    surface = {
      w: w, h: h, cell: cell, kernel: kernel, reach: reach, canvas: canvas,
      corners: [lonLat(x0, y1), lonLat(x1, y1), lonLat(x1, y0), lonLat(x0, y0)]
    };
    return surface;
  }

  function blur(values, g) {
    var w = g.w, h = g.h, r = g.reach, kernel = g.kernel, pass = new Float32Array(w * h), out = new Float32Array(w * h), x, y, k, sum;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      sum = 0;
      for (k = -r; k <= r; k++) if (x + k >= 0 && x + k < w) sum += values[y * w + x + k] * kernel[k + r];
      pass[y * w + x] = sum;
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      sum = 0;
      for (k = -r; k <= r; k++) if (y + k >= 0 && y + k < h) sum += pass[(y + k) * w + x] * kernel[k + r];
      out[y * w + x] = sum;
    }
    return out;
  }

  var RAMP_RGB = RAMP.map(function (hex) {
    return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  });

  // A picture of the surface for ticket kind k and season s, as a data URL.
  function surfaceImage(k, s) {
    var g = surfaceGrid(), n = g.w * g.h, totals = new Float32Array(n), counts = new Float32Array(n), c = cuts(k);
    for (var i = 0; i < count; i++) {
      var v = value(i, k, s);
      if (v === null) continue;
      totals[g.cell[i]] += v; counts[g.cell[i]] += 1;
    }
    totals = blur(totals, g); counts = blur(counts, g);
    // The five colours sit at the middle of the five levels, and blend in between.
    var anchors = [0, c[0], c[1], c[2], c[3], c[3] + (c[3] - c[2]) * 1.5];
    var context = g.canvas.getContext('2d'), image = context.createImageData(g.w, g.h), data = image.data;
    for (var p = 0; p < n; p++) {
      // Counts are block sides per cell after blurring: one or two in Manhattan, a few tenths where
      // blocks are long or only some streets have signs.
      var alpha = Math.max(0, Math.min(1, (counts[p] - 0.04) / 0.22));
      if (alpha <= 0) continue;
      var average = totals[p] / counts[p], t = 5;
      for (var a = 0; a < 5; a++) {
        if (average < anchors[a + 1]) { t = a + (average - anchors[a]) / (anchors[a + 1] - anchors[a]); break; }
      }
      var at = Math.max(0, Math.min(4, t - 0.5)), low = Math.min(3, Math.floor(at)), f = at - low;
      data[p * 4] = RAMP_RGB[low][0] + (RAMP_RGB[low + 1][0] - RAMP_RGB[low][0]) * f;
      data[p * 4 + 1] = RAMP_RGB[low][1] + (RAMP_RGB[low + 1][1] - RAMP_RGB[low][1]) * f;
      data[p * 4 + 2] = RAMP_RGB[low][2] + (RAMP_RGB[low + 1][2] - RAMP_RGB[low][2]) * f;
      data[p * 4 + 3] = 255 * alpha * alpha * (3 - 2 * alpha);
    }
    context.putImageData(image, 0, 0);
    return g.canvas.toDataURL();
  }

  function colorOf(name) {
    return ['match', ['get', name], 0, RAMP[0], 1, RAMP[1], 2, RAMP[2], 3, RAMP[3], 4, RAMP[4], GREY];
  }

  // Busier blocks are drawn thicker as well as darker, and everything thins out when zoomed out.
  function widthOf(name) {
    // Sides with no data are thin, so they read as a note under the coloured ones and not as pale bars.
    var w = ['case', ['<', ['get', name], 0], 1.6, ['+', 3.2, ['*', 0.9, ['get', name]]]];
    return ['interpolate', ['linear'], ['zoom'], 12, ['*', 0.3, w], 14, ['*', 0.6, w], 16, w, 19, ['*', 2.2, w]];
  }

  // Every line is nudged to its right, which the data file makes the side away from the middle of the
  // road: the two sides of a street part, and the street's name stays readable between them.
  var OFFSET = ['interpolate', ['linear'], ['zoom'], 12.5, 1, 14, 2.5, 16, 6, 19, 12];

  function mark(group, chosen, disabled) {
    Array.prototype.forEach.call(group.querySelectorAll('button'), function (button) {
      button.setAttribute('aria-pressed', Number(button.value) === chosen ? 'true' : 'false');
      button.disabled = disabled;
    });
  }

  function restyle() {
    var s = kind >= 1 && kind <= 4 ? 0 : season, name = prop(kind, s);
    map.setPaintProperty('tm-blocks', 'line-color', colorOf(name));
    map.setPaintProperty('tm-blocks', 'line-width', widthOf(name));
    // The lines come in as the surface goes out.
    map.setPaintProperty('tm-blocks', 'line-opacity',
      ['interpolate', ['linear'], ['zoom'], 11.6, 0, 13, ['case', ['<', ['get', name], 0], 0.9, 1]]);
    map.setLayoutProperty('tm-blocks', 'line-sort-key', ['get', name]);
    map.getSource('tm-surface').updateImage({ url: surfaceImage(kind, s), coordinates: surfaceGrid().corners });
    // Only street cleaning is known by season: for the other types the season buttons rest on "All year".
    kindSelect.value = String(kind);
    mark(seasonButtons, s, kind >= 1 && kind <= 4);
    if (picked >= 0) showBlock(picked);
  }

  function zoomChanged() {
    if (picked >= 0) fitPanel();
  }

  // ---------------------------------------------------------------- the block panel

  function bars(rows, top, marked) {
    return '<div class="tm-bars">' + rows.map(function (row, index) {
      var width = row.value > 0 ? Math.max(2, 100 * row.value / top) : 0;
      return '<div class="tm-bar' + (marked === undefined || marked === index ? '' : ' tm-dim') + '">' +
        '<span class="tm-bar-name">' + esc(row.name) + '</span>' +
        '<span class="tm-bar-track"><span style="width:' + width + '%;background:' + (row.color || RAMP[2]) + '"></span></span>' +
        '<span class="tm-bar-value">' + (row.value === null ? '–' : count1(row.value * row.times)) + '</span></div>';
    }).join('') + '</div>';
  }

  function showBlock(i) {
    picked = i;
    var s = kind >= 1 && kind <= 4 ? 0 : season;
    var from = D.names[D.from[i]], to = D.names[D.to[i]];
    var side = { N: 'North side', S: 'South side', E: 'East side', W: 'West side' }[D.side[i]] || 'Side ' + D.side[i];
    var where = side + (from && to ? ', ' + from + ' to ' + to : '');
    var rule = D.rule[i] >= 0 ? D.rules[D.rule[i]] : null;
    var html = '<button type="button" class="tm-close" aria-label="Close">×</button>' +
      '<h3>' + esc(D.names[D.street[i]]) + '</h3>' +
      '<p class="tm-where">' + esc(where) + '</p>' +
      (rule ? '<p class="tm-rule"><span>No parking</span> ' + esc(ruleText(rule)) + '</p>' : '');

    var cleaning = cleaningWeekly(i, 0);
    var types = D.types.map(function (column) { return column[i] < 0 ? null : column[i] / 100; });
    var known = cleaning !== null || types.some(function (t) { return t !== null; });
    if (!known) {
      html += '<div class="tm-box"><p class="tm-note">No ticket data for this block. The city\'s ticket records couldn\'t be matched to it.</p></div>';
    } else {
      var short = { 'No standing and bus stops': 'No standing', 'Fire hydrants': 'Hydrants' };
      var rows = [{ name: 'Street cleaning', value: cleaning, times: 52 }].concat(types.map(function (t, index) {
        return { name: short[D.typeNames[index]] || D.typeNames[index], value: t, times: 52 };
      }));
      var top = Math.max.apply(null, rows.map(function (r) { return r.value || 0; }).concat(0.1));
      var total = rows.reduce(function (sum, r) { return sum + (r.value || 0); }, 0);

      // The headline box stays short; the breakdown by type, season and time of day is one click further in.
      var lvl = blockLevel(i, kind, s), shown = kind === 0 ? cleaningWeekly(i, s) : value(i, kind, s);
      html += '<div class="tm-box">';
      if (shown !== null) {
        html += '<p class="tm-summary"><i style="background:' + (lvl < 0 ? GREY : RAMP[lvl]) + '"></i>' +
          esc(kind >= 1 && kind <= 4 ? kindName(kind) : LEVEL_NAMES[Math.max(level(value(i, kind, s), cuts(kind)), 0)] + ' risk') +
          ' · ' + esc(weeklyText(shown, true)) + (s > 0 ? ' in ' + SEASONS[s - 1].toLowerCase() : '') + '</p>';
      }
      html += '<p class="tm-year"><span>' + count1(total * 52) + ' tickets a year, all types</span>' +
        '<button type="button" class="tm-more" aria-expanded="' + expanded + '">' + (expanded ? 'Less' : 'More') + '</button></p></div>';

      if (expanded) {
        html += '<div class="tm-box"><h4>Tickets a year by type</h4>' + bars(rows, top, kind === 5 ? undefined : kind) + '</div>';
        if (cleaning !== null) {
          // Four across: the columns compare tickets per cleaning day, the numbers are tickets
          // written in that season (13 weeks).
          var rates = SEASONS.map(function (name, index) { return D.cleaning[index + 1][i] / 100; });
          var topRate = Math.max.apply(null, rates.concat(0.1));
          html += '<div class="tm-box"><h4>Street cleaning tickets by season</h4><div class="tm-seasons">' + SEASONS.map(function (name, index) {
            return '<div' + (s === 0 || s === index + 1 ? '' : ' class="tm-dim"') + '>' +
              '<span class="tm-column"><span style="height:' + Math.max(6, 100 * rates[index] / topRate) + '%;background:' +
              RAMP[level(rates[index], D.cuts.cleaning)] + '"></span></span>' +
              '<b>' + count1(cleaningWeekly(i, index + 1) * 13) + '</b><span>' + name + '</span></div>';
          }).join('') + '</div></div>';
          if (rule && D.median[i] >= 0 && D.p90[i] >= 0) {
            var half = clock(rule[1] + D.median[i]), most = clock(rule[1] + D.p90[i]);
            html += '<div class="tm-box"><h4>When street cleaning tickets are written</h4><p class="tm-note">Half by ' +
              esc(half.join(' ').trim()) + ', most by ' + esc(most.join(' ').trim()) + '.</p></div>';
          }
        }
      }
    }
    panelEl.innerHTML = html;
    panelEl.hidden = false;
    panelEl.scrollTop = 0;
    fitPanel();
    map.getSource('tm-picked').setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: ends[i] } });
  }

  // The panel stops short of the key in the bottom corner, and scrolls inside itself if it has to.
  function fitPanel() {
    panelEl.style.maxHeight = Math.max(110, legendEl.offsetTop - 20) + 'px';
  }

  function closePanel() {
    picked = -1;
    panelEl.hidden = true;
    map.getSource('tm-picked').setData({ type: 'FeatureCollection', features: [] });
  }

  function clicked(event) {
    if (map.getZoom() < BLOCK_ZOOM) {
      map.easeTo({ center: event.lngLat, zoom: 14.5 });
      return;
    }
    // The nearest line within a fingertip of the click.
    var p = event.point, reach = 18, best = -1, bestDistance = Infinity;
    var found = map.queryRenderedFeatures([[p.x - reach, p.y - reach], [p.x + reach, p.y + reach]], { layers: ['tm-blocks'] });
    found.forEach(function (feature) {
      var i = feature.properties.i, a = map.project(ends[i][0]), b = map.project(ends[i][1]);
      var dx = b.x - a.x, dy = b.y - a.y, length = dx * dx + dy * dy;
      var t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0;
      var distance = Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
      if (distance < bestDistance) { bestDistance = distance; best = i; }
    });
    if (best >= 0 && bestDistance <= reach) showBlock(best); else closePanel();
  }

  // Links in the article with data-area="Neighborhood name" move the map there.
  function goToArea(name) {
    var index = -1;
    D.areas.forEach(function (area, i) { if (area[0] === name) index = i; });
    if (index < 0) return;
    var west = 180, south = 90, east = -180, north = -90;
    for (var i = 0; i < count; i++) {
      if (D.area[i] !== index) continue;
      for (var e = 0; e < 2; e++) {
        west = Math.min(west, ends[i][e][0]); east = Math.max(east, ends[i][e][0]);
        south = Math.min(south, ends[i][e][1]); north = Math.max(north, ends[i][e][1]);
      }
    }
    closePanel();
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    map.fitBounds([[west, south], [east, north]], { padding: 30, minZoom: 13, maxZoom: 15.5 });
  }

  // ---------------------------------------------------------------- full screen

  // The library's own button needs the browser's Fullscreen API, which iPhones don't have for
  // anything but video, and its fallback leaves the map at its in-page height here. So: real full
  // screen where the browser can, and otherwise the map is lifted out of the article to fill the window.
  function fullScreenButton() {
    var button, home = null;
    var native = !!(document.fullscreenEnabled && root.requestFullscreen);

    function isFull() { return native ? document.fullscreenElement === root : root.classList.contains('tm-full'); }

    function changed() {
      var full = isFull();
      button.className = full ? 'maplibregl-ctrl-shrink' : 'maplibregl-ctrl-fullscreen';
      button.title = full ? 'Exit full screen' : 'Full screen';
      button.setAttribute('aria-label', button.title);
      // Filling the screen, there is no page to scroll: one finger moves the map.
      if (full) map.cooperativeGestures.disable(); else map.cooperativeGestures.enable();
      map.resize();
      if (picked >= 0) fitPanel();
    }

    function toggle() {
      if (native) {
        if (isFull()) document.exitFullscreen(); else root.requestFullscreen();
        return;
      }
      if (isFull()) {
        root.classList.remove('tm-full');
        document.documentElement.classList.remove('tm-locked');
        home.parentNode.insertBefore(root, home);
        home.parentNode.removeChild(home);
        home = null;
      } else {
        // Straight under <body>, so nothing in the article can clip it or hold it in place.
        home = document.createComment('ticket map');
        root.parentNode.insertBefore(home, root);
        document.body.appendChild(root);
        root.classList.add('tm-full');
        document.documentElement.classList.add('tm-locked');
      }
      changed();
    }

    return {
      onAdd: function () {
        var box = document.createElement('div');
        box.className = 'maplibregl-ctrl maplibregl-ctrl-group';
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'maplibregl-ctrl-fullscreen';
        button.title = 'Full screen';
        button.setAttribute('aria-label', 'Full screen');
        var icon = document.createElement('span');
        icon.className = 'maplibregl-ctrl-icon';
        icon.setAttribute('aria-hidden', 'true');
        button.appendChild(icon);
        button.addEventListener('click', toggle);
        box.appendChild(button);
        if (native) document.addEventListener('fullscreenchange', changed);
        document.addEventListener('keydown', function (event) {
          if (event.key === 'Escape' && !native && isFull()) toggle();
        });
        return box;
      },
      onRemove: function () {}
    };
  }

  // ---------------------------------------------------------------- start

  function fail(message) {
    statusEl.textContent = message;
    statusEl.hidden = false;
  }

  function start() {
    if (!window.maplibregl) return fail('The map could not be loaded. Try reloading the page.');
    map = new maplibregl.Map({
      container: mapEl,
      style: 'https://tiles.openfreemap.org/styles/positron',
      attributionControl: false,
      center: [-73.955, 40.735],
      zoom: 11.2,
      minZoom: 9,
      maxBounds: [[-74.6, 40.3], [-73.3, 41.1]],
      dragRotate: false,
      pitchWithRotate: false,
      // The map sits in an article: a plain scroll moves the page, not the map.
      cooperativeGestures: true
    });
    map.touchZoomRotate.disableRotation();
    // The credits open by themselves, and on a phone the legend fills the bottom.
    map.addControl(new maplibregl.AttributionControl(), window.matchMedia('(max-width: 575.98px)').matches ? 'top-left' : 'bottom-right');
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(fullScreenButton(), 'top-right');
    map.addControl(new maplibregl.GeolocateControl({ fitBoundsOptions: { maxZoom: 15.5 } }), 'top-right');

    var data = fetch(root.getAttribute('data-src')).then(function (response) {
      if (!response.ok) throw new Error(response.status);
      return response.json();
    });
    var loaded = new Promise(function (resolve) { map.on('load', resolve); });

    Promise.all([data, loaded]).then(function (results) {
      D = results[0];
      decode();
      D.typeNames.forEach(function (name, index) {
        var option = document.createElement('option');
        option.value = String(index + 1);
        option.textContent = name;
        kindSelect.appendChild(option);
      });
      root.querySelectorAll('.tm-period').forEach(function (el) { el.textContent = D.period; });

      // Under the street names, so the map stays readable.
      var labels = map.getStyle().layers.filter(function (l) { return l.type === 'symbol'; })[0];
      var before = labels ? labels.id : undefined;
      map.addSource('tm-surface', { type: 'image', url: surfaceImage(kind, 0), coordinates: surfaceGrid().corners });
      map.addSource('tm-blocks', { type: 'geojson', data: blockFeatures(), tolerance: 0, buffer: 16 });
      map.addSource('tm-picked', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      // The surface lies on the ground, under the water lines, buildings and roads.
      map.addLayer({
        id: 'tm-surface', type: 'raster', source: 'tm-surface', maxzoom: 14,
        paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 11.6, 0.8, 13.6, 0], 'raster-fade-duration': 0 }
      }, map.getLayer('waterway') ? 'waterway' : before);
      map.addLayer({
        id: 'tm-blocks', type: 'line', source: 'tm-blocks', minzoom: 11.6,
        layout: { 'line-cap': 'round' }, paint: { 'line-color': GREY, 'line-width': 2, 'line-offset': OFFSET }
      }, before);
      map.addLayer({
        id: 'tm-picked-casing', type: 'line', source: 'tm-picked',
        layout: { 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 12, 'line-offset': OFFSET }
      });
      map.addLayer({
        id: 'tm-picked-line', type: 'line', source: 'tm-picked',
        layout: { 'line-cap': 'round' }, paint: { 'line-color': '#0a7aff', 'line-width': 7, 'line-offset': OFFSET }
      });
      restyle();
      zoomChanged();
      statusEl.hidden = true;
      root.classList.add('tm-ready');

      map.on('zoom', zoomChanged);
      map.on('resize', fitPanel);
      map.on('click', clicked);
      map.on('mouseenter', 'tm-blocks', function () { if (map.getZoom() >= BLOCK_ZOOM) map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'tm-blocks', function () { if (map.getZoom() >= BLOCK_ZOOM) map.getCanvas().style.cursor = ''; });
      kindSelect.addEventListener('change', function () { kind = Number(kindSelect.value); restyle(); });
      seasonButtons.addEventListener('click', function (event) {
        if (event.target.tagName !== 'BUTTON') return;
        season = Number(event.target.value);
        restyle();
      });
      panelEl.addEventListener('click', function (event) {
        if (event.target.classList.contains('tm-close')) closePanel();
        if (event.target.classList.contains('tm-more')) { expanded = !expanded; showBlock(picked); }
      });
      document.addEventListener('click', function (event) {
        var link = event.target.closest ? event.target.closest('[data-area]') : null;
        if (!link) return;
        event.preventDefault();
        goToArea(link.getAttribute('data-area'));
      });
    }).catch(function () {
      fail('The ticket data could not be loaded. Try reloading the page.');
    });
  }

  start();
})();
