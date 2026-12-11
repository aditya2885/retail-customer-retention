-- UTC-independent transaction timestamps. Revenue is signed invoice-line value in GBP.
CREATE INDEX customer_invoices ON lines(customer_id, invoice_no);
CREATE TEMP TABLE invoices AS
SELECT customer_id, invoice_no, MIN(invoice_time) AS at, SUM(quantity * price_mills) AS value_mills,
       MAX(invoice_no NOT LIKE 'C%' AND quantity > 0 AND price_mills > 0) AS purchase
FROM lines WHERE customer_id IS NOT NULL GROUP BY customer_id, invoice_no;
CREATE INDEX invoice_history ON invoices(customer_id, at);
CREATE TEMP VIEW customers AS
SELECT customer_id, MIN(at) AS first_at, date(MIN(at), 'start of month') AS cohort
FROM invoices WHERE purchase GROUP BY customer_id;

CREATE TEMP VIEW customer_results AS
SELECT c.customer_id, c.cohort,
       MIN(CASE WHEN i.purchase AND i.at > c.first_at THEN
           julianday(i.at) - julianday(c.first_at) END) AS repeat_days,
       SUM(i.value_mills) AS value_mills
FROM customers c JOIN invoices i ON i.customer_id = c.customer_id
 AND i.at BETWEEN c.first_at AND datetime(c.first_at, '+90 days')
WHERE datetime(c.cohort, '+1 month', '+90 days') <= (SELECT MAX(invoice_time) FROM lines)
GROUP BY c.customer_id, c.cohort;

CREATE TEMP VIEW cohort_summary AS
SELECT cohort, COUNT(*) AS customers,
       COUNT(*) FILTER (WHERE repeat_days <= 30) AS repeat_30,
       COUNT(*) FILTER (WHERE repeat_days <= 60) AS repeat_60,
       COUNT(repeat_days) AS repeat_90,
       ROUND(SUM(value_mills) / 1000.0, 2) AS revenue_gbp
FROM customer_results GROUP BY cohort ORDER BY cohort;

