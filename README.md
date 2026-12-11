# Retail customer retention

Across nine complete monthly cohorts, **1,570 of 3,317 identifiable customers (47.33%)** placed another purchase within 90 days of their first observed order. Together these customers generated **£2,733,329.83** in net transaction revenue over their individual 90-day windows, including first orders.

![Customer retention heatmap showing nine cohorts and cumulative return rates by 30, 60 and 90 days](retention.svg)

## What the cohort comparison shows

December 2010 had the highest observed 90-day repeat rate at **526 of 885 customers (59.44%)**. It is also the first month in the source, so some customers counted as newly observed could already have shopped with the retailer. Among later complete cohorts, January had the highest rate at **202 of 417 (48.44%)**. May and June were close to 38%.

By day 30, 733 customers had purchased again. Another 837 made their first repeat purchase between days 30 and 90. A campaign worth testing is a reminder for customers who have placed just one order by day 30. Randomly assign eligible customers to reminder and holdout groups, then compare 90-day repeat rates and net revenue per assigned customer. The historical analysis measures purchasing behaviour. Campaign lift requires the experiment.

## Open the report

Download and extract **RetailRetention-PowerBI.zip**. Open **RetailRetention.pbip** in Power BI Desktop with Power BI project and enhanced report format support. Select **Refresh** to load the included nine-row snapshot. The editable report contains a monthly cohort table, cumulative day-30/60/90 measures with conditional colouring, customer counts and net revenue. The source data for the report is embedded in the semantic model so it needs no local file path or credentials. Open **cohorts.csv** for the exact values or view the heatmap above directly on GitHub.

## Reproduce the analysis

Use Node.js 24 or later with built-in SQLite and Windows PowerShell 5.1 for the workbook importer. Download the UCI Online Retail workbook and extract **Online Retail.xlsx** in the project directory. Run from that directory:

```powershell
powershell.exe -NoProfile -File .\import-workbook.ps1 -Workbook '.\Online Retail.xlsx' -Output transactions.csv
node analyze.mjs transactions.csv
node check.mjs
node build-report.mjs
```

The importer reads the original workbook's invoice number, quantity, timestamp, unit price and customer ID. The analysis runs **analysis.sql** and writes **cohorts.csv** and **audit.json**. The report builder regenerates the Power BI project folder and **retention.svg** from the CSV. The source workbook and customer-level transactions are excluded from the published materials.

## Metric definitions

- One cohort contains all identifiable customers whose earliest observed qualifying purchase was in that month. A qualifying invoice has at least one positive-quantity, positive-price line and its invoice number does not begin with C.
- SQL groups product lines by customer and invoice before comparing timestamps. At least one distinct purchase at a strictly later timestamp through exactly day 90 counts as a repeat. Separate invoices tied at the acquisition timestamp do not establish a later visit.
- Cumulative day-30, day-60 and day-90 rates use the same original cohort denominator. The overall rate is calculated from total customer counts.
- Revenue includes signed line amounts from the first purchase timestamp through day 90, including credits posted within that window. Refunds recorded later fall outside the window. Calculate money in integer thousandths of a pound and round cohort outputs to pennies. Original line rows are preserved because the workbook lacks unique line identifiers.
- Include a month only if its next month boundary plus 90 days is within the data. December 2010 through August 2011 qualify. Anonymous rows contribute to the observation-end check and are excluded from customer metrics.
- The workbook contains 541,909 lines, including 135,080 with missing customer IDs. Results describe identifiable customers. Source history starts on 1 December 2010 and ends on 9 December 2011.

## Validation and source

The regression fixture exercises multi-item invoices, refunds, a cancellation-only account, an anonymous row, incomplete follow-up and purchases at day 90 and one minute beyond it. The full analysis also checks that cumulative customer counts increase or stay level and never exceed cohort size.

Dataset: Daqing Chen, *Online Retail*, UCI Machine Learning Repository, 2015. Cohort aggregates and heatmap derived from the original transactions. [UCI dataset and CC BY 4.0 licence](https://archive.ics.uci.edu/dataset/352/online+retail) · [DOI](https://doi.org/10.24432/C5BW33)

