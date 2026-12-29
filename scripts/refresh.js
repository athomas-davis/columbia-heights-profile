/* Adds up the newest Census figures and saves them to data/profile.json.  node scripts/refresh.js */
const fs = require('fs'), path = require('path'), out = path.join(__dirname, '../data/profile.json'), cfg = require('../js/config.js'), { build } = require('../js/census.js');
build(cfg, m => console.log(m)).then(d => {
  if (d.census[2020].people < 15000 || d.census[2020].people > 27000 || d.tracts.length < 5 || !(d.m.income.here[0] > 20000)) throw new Error('These figures look wrong, so nothing was saved.');
  let old = null; try { old = JSON.parse(fs.readFileSync(out)); } catch (e) {}
  if (old && JSON.stringify(Object.assign({}, old, { made: 0 })) === JSON.stringify(Object.assign({}, d, { made: 0 }))) return console.log('Nothing new.');
  if (old && old.then && !d.then) throw new Error('The earlier tables did not load, so nothing was saved.');
  if (!cfg.margins[d.vintage]) console.log('::warning::New survey years (' + d.vintage + '). Add their margins of error to js/config.js.');
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(d)); console.log('Saved ' + d.vintage);
}).catch(e => { console.error(e); process.exit(1); });
