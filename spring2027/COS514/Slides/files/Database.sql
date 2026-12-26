-- COS 514 | Campus Café, January through April 2026 (synthetic)
-- Open data/cafe.sqlite in an SQLite client. Run one SELECT or WITH block
-- at a time. You may also read these examples and reproduce them in Orange.

-- Q1 | What does each row count?
SELECT period, COUNT(*) AS orders, SUM(late='Yes') AS late_orders,
       ROUND(100.0*AVG(late='Yes'),2) AS late_pct
FROM orders GROUP BY period;

-- Q2 | Audit keys before assuming that the first row is safe to keep.
SELECT line_id, COUNT(*) AS copies, COUNT(DISTINCT order_id) AS orders_seen,
       COUNT(DISTINCT product_id) AS products_seen, COUNT(DISTINCT qty) AS quantities
FROM raw_lines GROUP BY line_id HAVING COUNT(*) > 1;

-- Q3 | Equivalent to keeping one copy of identical rows and requiring qty > 0.
-- This DISTINCT is safe here only because duplicates match in every field.
WITH stage AS (SELECT DISTINCT * FROM raw_lines WHERE qty>0)
SELECT s.*,p.item,p.price FROM stage s
LEFT JOIN products p ON p.product_id=s.product_id WHERE p.item IS NULL;

-- Q4 | Materialize the fact grain as a query. Compare to table fact_sales.
WITH stage AS (SELECT DISTINCT * FROM raw_lines WHERE qty>0)
SELECT s.line_id,s.order_id,s.product_id,s.qty,o.customer_id,o.date_id,o.site_id,
       p.price,s.qty*p.price AS revenue
FROM stage s JOIN products p USING(product_id) JOIN orders o USING(order_id)
ORDER BY s.line_id;

-- Q5 | Every retained order must balance. Investigate any row returned.
SELECT o.order_id,o.total,SUM(f.revenue) AS line_total
FROM orders o LEFT JOIN fact_sales f USING(order_id)
GROUP BY o.order_id HAVING line_total IS NULL OR ABS(line_total-o.total)>0.005;

-- Q6 | Roll up by location and month. Add category to both clauses to drill down.
SELECT s.site,d.month,ROUND(SUM(f.revenue),2) AS revenue
FROM fact_sales f JOIN sites s USING(site_id) JOIN dates d USING(date_id)
GROUP BY s.site,d.month ORDER BY s.site,d.month;

-- Q7 | Convert lines to presence flags for two products. Compare to baskets.tab.
WITH basket AS (
 SELECT order_id,MAX(item='Sandwich') AS a,MAX(item='Chips') AS b
 FROM sales_view GROUP BY order_id
)
SELECT COUNT(*) AS n,SUM(a) AS a_orders,SUM(b) AS b_orders,SUM(a*b) AS both_orders,
       AVG(a*b) AS support,1.0*SUM(a*b)/SUM(a) AS confidence,
       AVG(a*b)/(AVG(a)*AVG(b)) AS lift FROM basket;

-- Q8 | Aggregate orders at customer grain. Try it without rounding.
SELECT customer_id,COUNT(*) AS visits,ROUND(AVG(total),4) AS avg_total,
       ROUND(AVG(channel='App'),4) AS app_share
FROM orders GROUP BY customer_id ORDER BY customer_id;

-- Q9 | Predict at checkout. This projection cannot see wait_min or comments.
SELECT order_id,site_id,channel,period,queue,staff,units,meals,total,late
FROM orders WHERE date_id < 'D0401' ORDER BY order_id;

-- Q10 | Review coverage by outcome. Includes orders with no comment.
SELECT o.late,COUNT(*) AS orders,COUNT(r.comment) AS reviews,
       ROUND(100.0*COUNT(r.comment)/COUNT(*),2) AS reviewed_pct
FROM orders o LEFT JOIN reviews r USING(order_id) GROUP BY o.late;

-- Q11 | Read the warehouse schema and audit key integrity.
SELECT type,name,sql FROM sqlite_master WHERE type IN ('table','view') ORDER BY name;
PRAGMA foreign_key_check;
