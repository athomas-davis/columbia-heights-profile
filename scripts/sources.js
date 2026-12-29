/* Reads new releases straight from the Census Bureau and the Bureau of Labor Statistics. None of these need a key.
   Runs only in the scheduled job (Node); visitors' browsers never call them. */
const UA = { 'user-agent': 'columbia-heights-profile (community.columbiaheightsdata.com)' }, wait = ms => new Promise(r => setTimeout(r, ms));
const fs = require('fs'), path = require('path'), CACHE = path.join(__dirname, '../.cache');   // finished downloads, so a run that is cut short picks up where it stopped
async function kept(name, f) { const at = path.join(CACHE, name.replace(/[^\w.-]/g, '_') + '.json'); try { return JSON.parse(fs.readFileSync(at)); } catch (e) {} const v = await f(); if (v) { fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(at, JSON.stringify(v)); } return v; }
const TABLES = { demo: 'DP05', econ: 'DP03', house: 'DP04', social: 'DP02' };

async function get(url, tries = 12, ms = 45000) {   // the text, or null when the address does not exist
  let last; for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) }), t = await r.text(); if (r.status === 404) return null; if (r.status === 400 && /no table/i.test(t)) return null; if (r.ok && t) return t; last = 'HTTP ' + r.status; } catch (e) { last = e.message; }   // an empty answer means the table is still being put together
    await wait(Math.min(60000, 1500 * Math.pow(1.7, i)));   // the Census site has bad spells of a few minutes
  }
  throw new Error(url + ': ' + last);
}
const number = v => { const n = v == null || v === '' ? NaN : +v; return isNaN(n) || n <= -1e8 ? null : n; };

// One survey table for one place. set is '1Y2025' or '5Y2024'. null means it has not been released.
const table = (set, code, geo) => kept(set + '-' + code + '-' + geo, () => readTable(set, code, geo));
async function readTable(set, code, geo) {
  await wait(400);
  const t = await get('https://data.census.gov/api/access/data/table?id=ACSDP' + set + '.' + code + '&g=' + geo); if (!t) return null;
  const d = JSON.parse(t).response.data; if (!d || d.length < 2) throw new Error('No row for ' + geo + ' in ' + set);
  const o = {}; d[0].forEach((k, i) => { if (/^DP\d+_\d+P?[EM]$/.test(k)) o[k] = number(d[1][i]); else if (k === 'NAME' || k === 'GEO_ID') o[k] = d[1][i]; }); return o;
}
// The Bureau's wording for every line, in the shape census.js looks for
const labels = set => kept('labels-' + set, () => readLabels(set));
async function readLabels(set) {
  const [, span, year] = set.match(/^(\d)Y(\d{4})$/), t = await get('https://api.census.gov/data/' + year + '/acs/acs' + span + '/profile/variables.json', 8, 90000); if (!t) throw new Error('No labels for ' + set);
  const v = JSON.parse(t).variables, out = {}; Object.keys(TABLES).forEach(k => { out[k] = []; });
  Object.keys(v).forEach(n => { const k = Object.keys(TABLES).find(k => n.indexOf(TABLES[k] + '_') === 0); if (k && /^DP\d+_\d+P?E$/.test(n)) out[k].push({ name: n, label: v[n].label.split('!!').slice(1).join('; ') }); });
  Object.keys(out).forEach(k => out[k].sort((a, b) => a.name < b.name ? -1 : 1)); return out;
}
module.exports = { get, table, labels, number, wait, TABLES };
