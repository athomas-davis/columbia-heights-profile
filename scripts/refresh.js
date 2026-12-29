/* Looks for anything new from the Census Bureau and saves it to data/profile.json.
     node scripts/refresh.js          add only what is newer than the saved figures
     node scripts/refresh.js --all    read everything again
   Three parts, each kept on its own: the neighborhood (5-year survey), DC and its Central area (1-year survey),
   and DC's population (yearly estimate). If one source is down, the others still save and the old figures stay. */
const fs = require('fs'), path = require('path'), out = path.join(__dirname, '../data/profile.json'), cfg = require('../js/config.js'), { build, place } = require('../js/census.js'), S = require('./sources.js');
const all = process.argv.includes('--all'), today = new Date().toISOString().slice(0, 10), year = +today.slice(0, 4);
let old = null; try { old = JSON.parse(fs.readFileSync(out)); } catch (e) {}
const years = (from, to) => { const l = []; for (let y = to; y >= from; y--) l.push(y); return l; }, say = m => console.log(m);

async function newest(span, have) {   // the latest survey year released, looking no further back than the one we have
  for (const y of years(have, year)) if (!(span === 1 && y === 2020) && await S.table(span + 'Y' + y, 'DP05', cfg.places.dc)) return y; throw new Error('No ' + span + '-year survey found');
}
async function neighborhood() {
  const have = old && old.vintage ? +old.vintage.slice(-4) : 2024, y = await newest(5, have); if (old && old.straight && y === have && !all) return null;
  const set = '5Y' + y, words = await S.labels(set);
  cfg.direct = { vintage: (y - 4) + '-' + y, labels: k => words[k], table: async (k, lv, id) => { const r = await S.table(set, S.TABLES[k], lv === 'tract' ? cfg.places.tract + id : cfg.places[lv]); if (!r) throw new Error('No table for ' + id); return r; } };
  const d = await build(cfg, say); d.straight = true;
  if (d.census[2020].people < 15000 || d.census[2020].people > 27000 || d.tracts.length < 5 || !(d.m.income.here[0] > 20000) || !(d.m.income.dc[0] > 50000) || d.dcPeople < 550000) throw new Error('The neighborhood figures look wrong.');
  if (old && old.then && !d.then) throw new Error('The earlier tables did not load.');
  return d;
}
async function survey() {   // one-year survey, with the year before it for comparison
  const had = old && old.newest && old.newest.survey, y = await newest(1, had ? had.year : 2024); if (had && had.year === y && !all) return null;
  const before = y === 2021 ? 2019 : y - 1, get = async (yr, where) => { const w = await S.labels('1Y' + yr), row = {}; for (const k of Object.keys(S.TABLES)) { row[k] = await S.table('1Y' + yr, S.TABLES[k], cfg.places[where]); if (!row[k]) throw new Error('No ' + yr + ' table for ' + where); } return place(cfg, w, row); };
  const r = { year: y, before, dc: await get(y, 'dc'), dc0: await get(before, 'dc'), area: await get(y, 'area'), area0: await get(before, 'area') };
  if (r.dc.people < 550000 || r.dc.people > 900000 || r.area.people < 60000 || r.area.people > 200000) throw new Error('The ' + y + ' survey figures look wrong.');
  say('1-year survey ' + y); return r;
}
async function population() {
  const had = old && old.newest && old.newest.pop, base = Math.floor((year - 1) / 10) * 10;
  for (const y of years(had ? had.year : base + 1, year)) {
    const t = await S.get('https://www2.census.gov/programs-surveys/popest/datasets/' + base + '-' + y + '/state/totals/NST-EST' + y + '-ALLDATA.csv'); if (!t) continue;
    const L = t.trim().split(/\r?\n/), h = L[0].split(','), row = L.map(l => l.split(',')).find(l => l[h.indexOf('NAME')] === 'District of Columbia'), v = k => { const i = h.indexOf(k), n = i < 0 ? NaN : +row[i]; if (isNaN(n)) throw new Error('No ' + k + ' in the ' + y + ' estimates'); return n; };
    const r = { year: y, base, start: v('ESTIMATESBASE' + base), counts: {}, last: { change: v('NPOPCHG_' + y), births: v('BIRTHS' + y), deaths: v('DEATHS' + y), abroad: v('INTERNATIONALMIG' + y), within: v('DOMESTICMIG' + y) } };
    for (let q = base; q <= y; q++) r.counts[q] = v('POPESTIMATE' + q);
    if (r.counts[y] < 550000 || r.counts[y] > 900000 || r.counts[y] - r.counts[y - 1] !== r.last.change) throw new Error('The ' + y + ' estimates look wrong.');
    say('Population estimates ' + y + ': ' + r.counts[y]); return r;
  }
  throw new Error('No population estimates found');
}
async function prices() {   // yearly average prices, to compare dollars across years
  const j = JSON.parse(await S.get('https://api.bls.gov/publicAPI/v1/timeseries/data/CUUR0000SA0?startyear=' + (year - 3) + '&endyear=' + year)), o = Object.assign({}, cfg.cpi, old && old.cpi);
  j.Results.series[0].data.forEach(r => { if (r.period === 'M13' && +r.value > 200) o[r.year] = +r.value; }); return o;
}

(async () => {
  let d = old ? JSON.parse(JSON.stringify(old)) : null; const bad = [], tryit = async (name, f) => { try { return await f(); } catch (e) { bad.push(name); console.log('::warning::' + name + ' did not update, so the saved figures stay. ' + e.message); return null; } };
  const n = await tryit('Neighborhood survey', neighborhood); if (n) { n.newest = d && d.newest; n.cpi = d && d.cpi; d = n; } if (!d) process.exit(1);
  const s = await tryit('One-year survey', survey), p = await tryit('Population estimates', population), c = await tryit('Prices', prices);
  d.newest = Object.assign({}, d.newest); if (s) d.newest.survey = s; if (p) d.newest.pop = p; if (c) d.cpi = c;
  if (d.cpi && !d.cpi[d.dollars]) { console.log('::warning::No price average for ' + d.dollars + ' yet, so dollar changes are left out.'); }
  const bare = x => JSON.stringify(Object.assign({}, x, { made: 0, checked: 0 })), fresh = !old || bare(old) !== bare(d);
  // Note the check itself at least once a week. GitHub turns off scheduled jobs in a repository that goes 60 days without a change.
  if (!bad.length) { if (fresh || !old.checked || Date.parse(today) - Date.parse(old.checked) >= 6 * 864e5) d.checked = today; }
  if (fresh || (d.checked !== (old && old.checked))) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(d)); console.log(fresh ? 'Saved new figures.' : 'Nothing new. Noted the check.'); } else console.log('Nothing new.');
  // A bad day at the source is quiet, since tomorrow's run tries again. Two weeks of them fails the job, and GitHub emails the owner.
  if (bad.length && (!old || !old.checked || Date.parse(today) - Date.parse(old.checked) > 14 * 864e5)) process.exitCode = 1;
})();
