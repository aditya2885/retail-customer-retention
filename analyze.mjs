import { DatabaseSync } from 'node:sqlite';
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';


const input = process.argv[2];
if (!input) throw Error('Usage: node analyze.mjs transactions.csv [output_directory]');
const out = resolve(process.argv[3] || '.');
const db = new DatabaseSync(':memory:');
db.exec('CREATE TABLE lines(invoice_no TEXT, quantity INTEGER, invoice_time TEXT, price_mills INTEGER, customer_id TEXT)');
const insert = db.prepare('INSERT INTO lines VALUES(?,?,?,?,?)');
db.exec('BEGIN');
let rows = 0;
for await (const line of createInterface({input: createReadStream(input), crlfDelay: Infinity})) {
  if (!rows && line.startsWith('invoice_no,')) continue;
  const [invoice, quantity, time, price, id] = line.split(',');
  if (!invoice || !time || !price || !quantity || id === undefined || !Number.isInteger(+quantity) ||
      !Number.isFinite(+price) || Math.abs(+price * 1000 - Math.round(+price * 1000)) > 0.00001)
    throw Error('Invalid transaction at row ' + (rows + 2));
  insert.run(invoice, +quantity, time, Math.round(+price * 1000), id.trim() || null);
  rows++;
}
db.exec('COMMIT');
db.exec(readFileSync(new URL('./analysis.sql', import.meta.url), 'utf8'));
const cohorts = db.prepare('SELECT * FROM cohort_summary').all();
if (!cohorts.length) throw Error('No eligible cohorts.');
for (const r of cohorts) {
  if (!(r.repeat_30 <= r.repeat_60 && r.repeat_60 <= r.repeat_90 && r.repeat_90 <= r.customers))
    throw Error('Invalid retention counts for ' + r.cohort);
}
const audit = db.prepare('SELECT COUNT(*) AS source_rows, COUNT(*) FILTER (WHERE customer_id IS NULL) AS unidentified_rows, MIN(invoice_time) AS first_record, MAX(invoice_time) AS last_record FROM lines').get();
mkdirSync(out, {recursive:true});
writeFileSync(resolve(out, 'cohorts.csv'), [Object.keys(cohorts[0]).join(','), ...cohorts.map(r => Object.values(r).join(','))].join('\n') + '\n');
writeFileSync(resolve(out, 'audit.json'), JSON.stringify(audit, null, 2) + '\n');
console.table(cohorts);
console.log(audit);


