/* Reads Census figures from Open Data DC and adds up the parts of each tract that lie in Columbia Heights.
   Runs in Node (scripts/refresh.js) and in a browser. */
(function (root) {
  // DC's server sometimes accepts a request and never answers, while the same request
  // sent again comes back in a second. So if there is no answer after backupMs, send
  // another and use whichever finishes first. Nothing can hang forever.
  function getJson(url, params, opt) {
    opt = opt || {};
    var tries = opt.tries || 5, backup = opt.backupMs || 3500, limit = opt.timeoutMs || 15000;
    var link = url + '?' + new URLSearchParams(Object.assign({ f: 'json' }, params || {}));
    return new Promise(function (resolve, reject) {
      var sent = 0, alive = 0, finished = false, timer = null, controls = [];
      function finish(fn, v) {
        if (finished) return;
        finished = true; clearTimeout(timer);
        controls.forEach(function (c) { c.abort(); });
        fn(v);
      }
      function send() {
        clearTimeout(timer);
        if (finished || sent >= tries) return;
        sent++; alive++;
        var ctl = new AbortController(), late = setTimeout(function () { ctl.abort(); }, limit);
        controls.push(ctl);
        timer = setTimeout(send, backup);
        fetch(link, { signal: ctl.signal }).then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        }).then(function (j) {
          if (j.error) throw new Error(j.error.message || 'DC GIS returned an error');
          clearTimeout(late); finish(resolve, j);
        }).catch(function (e) {
          clearTimeout(late); alive--;
          if (finished) return;
          if (sent < tries) { clearTimeout(timer); timer = setTimeout(send, 300 * sent); }
          else if (!alive) finish(reject, e && e.name === 'AbortError' ? new Error('DC GIS did not answer in time.') : e);
        });
      }
      send();
    });
  }

  async function rows(url, where, fields, geo) {
    var out = [], step = 1000;
    for (var at = 0; ; at += step) {
      var j = await getJson(url + '/query', { where: where, outFields: fields, returnGeometry: geo ? 'true' : 'false', outSR: 4326, geometryPrecision: 5, orderByFields: 'OBJECTID', resultOffset: at, resultRecordCount: step }, { timeoutMs: 40000, backupMs: 9000 });
      out = out.concat(j.features || []); if (!j.features || (!j.exceededTransferLimit && j.features.length < step)) return out;
    }
  }
  function inside(x, y, rings) { var on = false; rings.forEach(function (r) { for (var i = 0, k = r.length - 1; i < r.length; k = i++) if ((r[i][1] > y) !== (r[k][1] > y) && x < (r[k][0] - r[i][0]) * (y - r[i][1]) / (r[k][1] - r[i][1]) + r[i][0]) on = !on; }); return on; }
  function middle(rings) { var A = 0, X = 0, Y = 0, r = rings[0], o = r[0]; for (var i = 0; i < r.length - 1; i++) { var a = [r[i][0] - o[0], r[i][1] - o[1]], b = [r[i + 1][0] - o[0], r[i + 1][1] - o[1]], c = a[0] * b[1] - b[0] * a[1]; A += c; X += (a[0] + b[0]) * c; Y += (a[1] + b[1]) * c; } return A ? [o[0] + X / 3 / A, o[1] + Y / 3 / A] : o; }
  var plain = function (s) { return String(s).replace(/&quot;|["“”']/g, '').replace(/-/g, ' ').replace('PERCENTAGE OF FAMILIES AND PEOPLE WHOSE', 'PERCENTAGE WHOSE').toLowerCase(); }, parts = function (s) { return plain(s).split(/\s*[:;]+\s*/).map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean); }, num = function (v) { return v == null || v < -1e6 ? null : +v; };

  async function build(cfg, say) {
    say = say || function () {};
    // 1. which blocks are in the neighborhood, and what share of each tract they hold
    var smd = (await rows(cfg.districts, "SMD_ID LIKE '" + cfg.anc + "%'", 'OBJECTID,SMD_ID', true)).map(function (f) { return f.geometry.rings; });
    if (!smd.length) throw new Error('No districts');
    var census = {}, share = {}, share10 = {}, box = [180, 90, -180, -90]; smd.forEach(function (r) { r[0].forEach(function (p) { box = [Math.min(box[0], p[0]), Math.min(box[1], p[1]), Math.max(box[2], p[0]), Math.max(box[3], p[1])]; }); });
    for (var yr of [2020, 2010]) {
      var bl = await rows(cfg.blocks[yr], '1=1', 'OBJECTID,GEOID,P0010001,P0020002,P0020005,P0020006,P0020008,P0030001,H0010001,H0010002', true), c = census[yr] = { people: 0, hispanic: 0, white: 0, black: 0, asian: 0, adults: 0, homes: 0, lived: 0, dc: { people: 0, hispanic: 0, white: 0, black: 0, asian: 0, adults: 0, homes: 0, lived: 0 } };
      bl.forEach(function (f) {
        var a = f.attributes, m = middle(f.geometry.rings), here = m[0] > box[0] && m[0] < box[2] && m[1] > box[1] && m[1] < box[3] && smd.some(function (r) { return inside(m[0], m[1], r); });
        [c.dc].concat(here ? [c] : []).forEach(function (t) { t.people += a.P0010001 || 0; t.hispanic += a.P0020002 || 0; t.white += a.P0020005 || 0; t.black += a.P0020006 || 0; t.asian += a.P0020008 || 0; t.adults += a.P0030001 || 0; t.homes += a.H0010001 || 0; t.lived += a.H0010002 || 0; });
        { var set = yr === 2020 ? share : share10, id = String(a.GEOID).split('US').pop().slice(0, 11), s = set[id] = set[id] || { pop: [0, 0], hh: [0, 0] }; s.pop[1] += a.P0010001 || 0; s.hh[1] += a.H0010002 || 0; if (here) { s.pop[0] += a.P0010001 || 0; s.hh[0] += a.H0010002 || 0; } }
      });
      say(yr + ' blocks: ' + bl.length + ', people here ' + c.people + ', homes ' + c.homes);
    }
    var ids = Object.keys(share).filter(function (k) { return share[k].pop[0] > 0 || share[k].hh[0] > 0; }).sort(), W = { pop: {}, hh: {} }; ids.forEach(function (k) { ['pop', 'hh'].forEach(function (t) { W[t][k] = share[k][t][1] ? share[k][t][0] / share[k][t][1] : 0; }); });
    // 2. the survey tables
    var tab = {}, vintage = '', field = {}, straight = cfg.direct || null;   // direct: tables straight from the Census Bureau, margins included (see scripts/refresh.js)
    if (straight) {
      vintage = straight.vintage; var rings = await rows(cfg.acs.demo.tract, '1=1', 'OBJECTID,GEOID', true);   // tract outlines hold for the whole decade
      for (var kind of Object.keys(cfg.acs)) {
        var words = (await straight.labels(kind)).map(function (f) { return { name: f.name, p: parts(f.label) }; }); tab[kind] = {};
        for (var lv of ['tract', 'ward', 'dc']) {
          field[kind + lv] = words; tab[kind][lv] = [];
          for (var one1 of (lv === 'tract' ? ids : [lv])) { var ring = kind === 'demo' && lv === 'tract' && rings.filter(function (f) { return String(f.attributes.GEOID).split('US').pop().slice(0, 11) === one1; })[0]; if (kind === 'demo' && lv === 'tract' && !ring) throw new Error('No outline for tract ' + one1); tab[kind][lv].push({ id: one1, attributes: await straight.table(kind, lv, one1), geometry: ring ? ring.geometry : null }); }
        }
        say(kind + ' ' + vintage + ', straight from the Census Bureau');
      }
    } else for (var kind of Object.keys(cfg.acs)) {
      tab[kind] = {};
      for (var lv of ['tract', 'ward', 'dc']) {
        var url = cfg.acs[kind][lv], meta = await getJson(url, {}); if (lv === 'tract') { var v = String(meta.description).replace(/<[^>]+>/g, ' ').match(/Current Vintage\W*([\d]{4}\s*-\s*[\d]{4})/); v = v ? v[1].replace(/\s/g, '') : ''; if (vintage && v !== vintage) throw new Error('Tables are from different years: ' + v + ' and ' + vintage); vintage = v; }
        field[kind + lv] = meta.fields.filter(function (f) { return /E$/.test(f.name) && /^DP/.test(f.name); }).map(function (f) { return { name: f.name, p: parts(f.alias) }; });
        var got = await rows(url, '1=1', '*', lv === 'tract' && kind === 'demo');
        got.forEach(function (f) { f.id = lv === 'tract' ? String(f.attributes.GEOID).split('US').pop().slice(0, 11) : lv === 'ward' ? (String(f.attributes.NAMELSAD || f.attributes.NAME || f.attributes.WARD || f.attributes.GEOID).match(/(\d+)\D*$/) || [])[1] : 'dc'; });
        tab[kind][lv] = lv === 'tract' ? ids.map(function (k) { var r = got.filter(function (f) { return f.id === k; })[0]; if (!r) throw new Error('No row for tract ' + k); return r; }) : lv === 'ward' ? got.filter(function (f) { return +f.id === cfg.ward; }) : got;
        if (!tab[kind][lv].length) throw new Error('No ' + lv + ' row in ' + kind + ': ' + JSON.stringify(got[0] && got[0].attributes).slice(0, 200));
      }
      say(kind + ' ' + vintage);
    }
    function find(path, lv, rate) {
      var want = path.slice(1).map(function (s) { return plain(s); }), hit = field[path[0] + lv].filter(function (f) { return f.p.length === want.length && want.every(function (w, i) { var q = f.p[i].replace(/,$/, ''); return q === w || (i < 2 && q.indexOf(w) === 0); }) && /PE$/.test(f.name) === !!rate; });
      if (path[1] === 'GROSS RENT') hit = hit.filter(function (f) { return f.p[0] === 'gross rent'; });
      var exact = hit.filter(function (f) { return want.every(function (w, i) { return f.p[i].replace(/,$/, '') === w; }); }); if (exact.length) hit = exact;
      if (!hit.length) throw new Error('Not found (' + lv + '): ' + path.join(' > ')); return hit[0].name;
    }
    function cell(path, lv, i, rate) { var n = find(path, lv, rate), a = tab[path[0]][lv][i].attributes; return [num(a[n]), Math.max(0, num(a[n.replace(/E$/, 'M')]) || 0)]; }
    function sum(paths, lv, w, minus) {   // [estimate, margin]: margins combine as the root of summed squares
      var e = 0, m = 0; paths.forEach(function (p, j) { (lv === 'tract' ? ids : [0]).forEach(function (k, i) { var c = cell(p, lv, i), f = w ? W[w][k] : 1; if (c[0] == null) { if (f > 0) { var gap = new Error('withheld ' + p.slice(1).join(' > ')); gap.withheld = true; throw gap; } return; } e += (minus && j ? -1 : 1) * c[0] * f; m += Math.pow(c[1] * f, 2); }); }); return [e, Math.sqrt(m)];
    }
    function ratio(a, b) { if (!b[0]) return null; var p = a[0] / b[0], q = a[1] * a[1] - p * p * b[1] * b[1]; if (q < 0) q = a[1] * a[1] + p * p * b[1] * b[1]; return [+(p * 100).toFixed(1), +(Math.sqrt(q) / b[0] * 100).toFixed(1)]; }
    function one(paths, whole, i, minus) { var g = function (l, mn) { var e = 0, m = 0; l.forEach(function (p, j) { var c = cell(p, 'tract', i); e += (mn && j ? -1 : 1) * (c[0] || 0); m += c[1] * c[1]; }); return [e, Math.sqrt(m)]; }; return ratio(g(paths, minus), g([whole])); }
    // The Census Bureau withholds some figures for small areas. A measure with a gap is left out, never counted as zero.
    var M = {}, near = {}, withheld = [], guard = function (key, f) { try { f(); } catch (e) { if (!e.withheld) throw e; delete M[key]; withheld.push(key); say(key + ': ' + e.message); } }; ids.forEach(function (k) { near[k] = {}; });
    Object.keys(cfg.shares).forEach(function (key) { guard(key, function () {
      var s = cfg.shares[key], mn = s[3] === 'minus', a = sum(s[1], 'tract', s[0], mn), b = sum([s[2]], 'tract', s[0]);
      M[key] = { n: [Math.round(a[0]), Math.round(a[1])], of: Math.round(b[0]), here: ratio(a, b), ward: ratio(sum(s[1], 'ward', 0, mn), sum([s[2]], 'ward')), dc: ratio(sum(s[1], 'dc', 0, mn), sum([s[2]], 'dc')) };
      if (cfg.onmap.indexOf(key) >= 0) ids.forEach(function (k, i) { near[k][key] = one(s[1], s[2], i, mn); });
    }); });
    Object.keys(cfg.rates).forEach(function (key) { guard(key, function () {
      var s = cfg.rates[key], e = 0, m = 0, w = 0; ids.forEach(function (k, i) { var r = cell(s[0], 'tract', i, 1), n = (cell(s[1], 'tract', i)[0] || 0) * W.pop[k]; if (!n) return; if (r[0] == null) { var gap = new Error('withheld ' + key); gap.withheld = true; throw gap; } e += r[0] * n; m += Math.pow(r[1] * n, 2); w += n; if (cfg.onmap.indexOf(key) >= 0) near[k][key] = [r[0], r[1]]; });
      M[key] = { n: [Math.round(e / 100), Math.round(Math.sqrt(m) / 100)], of: Math.round(w), here: [+(e / w).toFixed(1), +(Math.sqrt(m) / w).toFixed(1)], ward: cell(s[0], 'ward', 0, 1), dc: cell(s[0], 'dc', 0, 1) };
    }); });
    // Margin of the middle, in points: the margin on the share of homes below the break nearest the middle
    function spread(list) { var all = sum(list.map(function (r) { return r[2]; }), 'tract', 'hh'), best = null; for (var i = 1; i < list.length; i++) { var q = ratio(sum(list.slice(0, i).map(function (r) { return r[2]; }), 'tract', 'hh'), all); if (!best || Math.abs(q[0] - 50) < Math.abs(best[0] - 50)) best = q; } return best[1]; }
    function mid(list, pts) {   // middle value of a grouped list; pts is the margin of the middle, in percentage points
      var t = list.reduce(function (s, r) { return s + r[2][0]; }, 0), at = function (q) { var run = 0; for (var i = 0; i < list.length; i++) { var r = list[i]; if (run + r[2][0] >= q * t) return r[1] ? r[0] + (r[1] - r[0]) * (q * t - run) / r[2][0] : r[0]; run += r[2][0]; } };
      var se = (pts || 0) / 100; return [Math.round(at(.5)), Math.round(at(.5 - se)), Math.round(at(.5 + se))];
    }
    Object.keys(cfg.medians).forEach(function (key) { guard(key, function () {
      var s = cfg.medians[key], c = function (lv) { var x = cell(s.said, lv, 0); return [x[0], x[1]]; }; M[key] = { here: mid(s.parts.map(function (r) { return [r[0], r[1], sum([r[2]], 'tract', 'hh')]; }), straight ? spread(s.parts) : ((cfg.margins[vintage] || {}).middle || {})[key]), ward: c('ward'), dc: c('dc'), check: mid(s.parts.map(function (r) { return [r[0], r[1], sum([r[2]], 'ward')]; }))[0] };
      ids.forEach(function (k, i) { var x = cell(s.said, 'tract', i); near[k][key] = x[0] == null ? null : x; });
    }); });
    if (straight) Object.keys(M).forEach(function (k) { if (M[k].of && M[k].here[1]) M[k].give = M[k].here[1]; });
    var gin = straight ? {} : (cfg.margins[vintage] || {}); Object.keys(M).forEach(function (k) { if (gin.share && gin.share[k] != null && M[k].of) M[k].give = gin.share[k]; });
    ids.forEach(function (k) { Object.keys((gin.tract || {})[k] || {}).forEach(function (q) { if (near[k][q]) near[k][q][1] = gin.tract[k][q]; }); });
    // 3. the same tables five years earlier, which share no survey answers with these
    var then = null; try { then = await before(); } catch (e) { say('Earlier tables: ' + e.message); }
    async function before() {
      var yrs = vintage.split('-').map(function (y) { return y - 5; }), name = yrs.join('-'), old = yrs[1] < 2020, sh = old ? share10 : share, list = Object.keys(sh).filter(function (k) { return sh[k].pop[0] > 0 || sh[k].hh[0] > 0; }).sort(), T = {}, FF = {}, out = { vintage: name, dollars: String(yrs[1]), m: {} };
      for (var kind of Object.keys(cfg.earlier.at)) {
        var svc = cfg.earlier.at[kind], idx = await getJson(svc, {}); T[kind] = {};
        for (var lv of ['tract', 'dc']) {
          var lay = idx.layers.filter(function (l) { return l.name.indexOf(name) > 0 && /1-Year|Ward|Experimental/.test(l.name) === false && /Tract/.test(l.name) === (lv === 'tract'); })[0]; if (!lay) throw new Error('no ' + kind + ' ' + lv + ' layer for ' + name);
          FF[kind + lv] = (await getJson(svc + '/' + lay.id, {})).fields.filter(function (f) { return /^DP.*E$/.test(f.name); }).map(function (f) { return { name: f.name, p: parts(f.alias) }; });
          var got = await rows(svc + '/' + lay.id, '1=1', '*'); T[kind][lv] = lv === 'dc' ? got : list.map(function (k) { return got.filter(function (f) { return String(f.attributes.GEOID).split('US').pop().slice(0, 11) === k; })[0]; });
          if (T[kind][lv].some(function (r) { return !r; })) throw new Error('missing tract in ' + kind);
        }
      }
      var F0 = field, T0 = tab, I0 = ids, W0 = W; field = FF; tab = T; ids = list; W = { pop: {}, hh: {} }; list.forEach(function (k) { ['pop', 'hh'].forEach(function (t) { W[t][k] = sh[k][t][1] ? sh[k][t][0] / sh[k][t][1] : 0; }); });
      try {
        out.people = Math.round(sum([['demo', 'SEX AND AGE', 'Total population']], 'tract', 'pop')[0]);
        cfg.earlier.keys.forEach(function (key) { try {
          if (cfg.shares[key]) { var s = cfg.shares[key]; out.m[key] = { here: ratio(sum(s[1], 'tract', s[0]), sum([s[2]], 'tract', s[0]))[0], dc: ratio(sum(s[1], 'dc'), sum([s[2]], 'dc'))[0] }; }
          else if (cfg.rates[key]) { var r = cfg.rates[key], e = 0, w = 0; ids.forEach(function (k, i) { var v = cell(r[0], 'tract', i, 1), n = (cell(r[1], 'tract', i)[0] || 0) * W.pop[k]; if (v[0] == null) return; e += v[0] * n; w += n; }); out.m[key] = { here: +(e / w).toFixed(1), dc: cell(r[0], 'dc', 0, 1)[0] }; }
          else { var d = cfg.medians[key]; out.m[key] = { here: mid(d.parts.map(function (r) { return [r[0], r[1], sum([r[2]], 'tract', 'hh')]; }))[0], dc: cell(d.said, 'dc', 0)[0] }; }
        } catch (e) { say('Earlier ' + key + ': ' + e.message); } });
      } finally { field = F0; tab = T0; ids = I0; W = W0; }
      say('earlier tables ' + name); return out;
    }
    var ppl = ['demo', 'SEX AND AGE', 'Total population'], home = ['social', 'HOUSEHOLDS BY TYPE', 'Total households'];
    return { vintage: vintage, dollars: vintage.slice(-4), made: new Date().toISOString().slice(0, 10), people: sum([ppl], 'tract', 'pop').map(Math.round), households: sum([home], 'tract', 'hh').map(Math.round), dcPeople: Math.round(sum([ppl], 'dc')[0]), census: census, m: M, then: then, withheld: withheld,
      outline: smd.map(function (r) { return r[0].map(function (p) { return [+p[0].toFixed(5), +p[1].toFixed(5)]; }); }),
      tracts: ids.map(function (k, i) { var f = tab.demo.tract[i]; return { id: k, name: String(+k.slice(5) / 100), pop: +W.pop[k].toFixed(3), hh: +W.hh[k].toFixed(3), people: share[k].pop, v: near[k], ring: f.geometry.rings[0].map(function (p) { return [+p[0].toFixed(5), +p[1].toFixed(5)]; }) }; }) };
  }
  // The same measures for one whole place: { key: [figure, 90% margin] }. words and row come from the Census Bureau.
  function place(cfg, words, row) {
    var F = {}; Object.keys(words).forEach(function (k) { F[k] = words[k].map(function (f) { return { name: f.name, p: parts(f.label) }; }); });
    var name = function (path, rate) { var want = path.slice(1).map(plain), hit = F[path[0]].filter(function (f) { return f.p.length === want.length && want.every(function (w, i) { var q = f.p[i].replace(/,$/, ''); return q === w || (i < 2 && q.indexOf(w) === 0); }) && /PE$/.test(f.name) === !!rate; }); if (path[1] === 'GROSS RENT') hit = hit.filter(function (f) { return f.p[0] === 'gross rent'; }); var exact = hit.filter(function (f) { return want.every(function (w, i) { return f.p[i].replace(/,$/, '') === w; }); }); if (exact.length) hit = exact; if (!hit.length) throw new Error('Not found: ' + path.join(' > ')); return hit[0].name; };
    var cell = function (path, rate) { var n = name(path, rate), v = num(row[path[0]][n]); if (v == null) { var gap = new Error('withheld'); gap.withheld = true; throw gap; } return [v, Math.max(0, num(row[path[0]][n.replace(/E$/, 'M')]) || 0)]; };
    var add = function (list, minus) { var e = 0, m = 0; list.forEach(function (p, j) { var c = cell(p); e += (minus && j ? -1 : 1) * c[0]; m += c[1] * c[1]; }); return [e, Math.sqrt(m)]; }, out = {}, guard = function (k, f) { try { out[k] = f(); } catch (e) { if (!e.withheld) throw e; out[k] = null; } };
    Object.keys(cfg.shares).forEach(function (k) { guard(k, function () { var s = cfg.shares[k], a = add(s[1], s[3] === 'minus'), b = cell(s[2]), p = a[0] / b[0], q = a[1] * a[1] - p * p * b[1] * b[1]; if (q < 0) q = a[1] * a[1] + p * p * b[1] * b[1]; return [+(p * 100).toFixed(1), +(Math.sqrt(q) / b[0] * 100).toFixed(1)]; }); });
    Object.keys(cfg.rates).forEach(function (k) { guard(k, function () { return cell(cfg.rates[k][0], 1); }); });
    Object.keys(cfg.medians).forEach(function (k) { guard(k, function () { return cell(cfg.medians[k].said); }); });
    out.people = cell(['demo', 'SEX AND AGE', 'Total population'])[0]; return out;
  }
  var api = { build: build, place: place }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NPData = api;
})(typeof window !== 'undefined' ? window : globalThis);
