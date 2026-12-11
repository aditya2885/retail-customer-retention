import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const db = new DatabaseSync(':memory:');
db.exec(`CREATE TABLE lines(invoice_no TEXT, quantity INT, invoice_time TEXT, price_mills INT, customer_id TEXT);
INSERT INTO lines VALUES
 ('A',1,'2011-01-01 12:00:00',10000,'1'),('A',2,'2011-01-01 12:00:00',5000,'1'),
 ('B',1,'2011-04-01 12:00:00',7000,'1'),('C1',-1,'2011-01-20 12:00:00',5000,'1'),
 ('D',1,'2011-01-01 12:00:00',1000,'2'),('E',1,'2011-04-01 12:01:00',5000,'2'),
 ('F',1,'2011-01-02 10:00:00',2000,'3'),('C2',-1,'2011-01-03 10:00:00',2000,'3'),
 ('C3',-1,'2011-01-10 00:00:00',1000,'4'),('G',1,'2011-06-01 00:00:00',5000,'5'),
 ('H',1,'2011-07-31 00:00:00',1000,NULL);`);
db.exec(readFileSync(new URL('./analysis.sql',import.meta.url),'utf8'));
assert.deepEqual(db.prepare('SELECT * FROM cohort_summary').all().map(r=>({...r})),
  [{cohort:'2011-01-01',customers:3,repeat_30:0,repeat_60:0,repeat_90:1,revenue_gbp:23}]);
console.log('Passed invoice grain, cancellation, unidentified customer, exact 90-day boundary and eligibility checks.');

