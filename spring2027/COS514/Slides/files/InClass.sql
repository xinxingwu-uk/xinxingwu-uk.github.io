-- COS 514 | SQLite checks for the in-class activities
-- Open data/cafe.sqlite from the extracted course files folder.
-- Run the block for your week, or enter .read InClass.sql in the SQLite shell.
-- The small Week 2 example is temporary and does not change the course tables.

-- Week 1 | Rush Hour Rescue
SELECT period, COUNT(*) AS orders, SUM(late='Yes') AS late_orders,
       ROUND(100.0*AVG(late='Yes'),2) AS late_pct
FROM orders GROUP BY period;

-- Week 2 | The Double Scan
DROP TABLE IF EXISTS temp.demo_lines;
CREATE TEMP TABLE demo_lines(line_id TEXT,order_id TEXT,product_id TEXT,qty INTEGER);
INSERT INTO demo_lines VALUES
 ('S01','A01','P1',2),('S02','A01','P2',1),('S02','A01','P2',1),
 ('S03','A02','P3',0),('S04','A03','P1',3),('S05','A04','P4',-1),
 ('S06','A05','P2',2),('S07','A06','P3',NULL),('S08','A07','P6',1),
 ('S09','A08','P5',1);
SELECT * FROM demo_lines WHERE qty IS NULL OR qty <= 0;
SELECT line_id,order_id,product_id,qty,COUNT(*) AS copies
FROM demo_lines GROUP BY line_id,order_id,product_id,qty HAVING COUNT(*) > 1;
WITH stage AS (SELECT DISTINCT * FROM demo_lines WHERE qty > 0)
SELECT COUNT(*) AS retained, SUM(qty) AS units FROM stage;

-- Week 3 | The Ghost on Receipt 5
WITH stage AS (SELECT DISTINCT * FROM raw_lines WHERE qty > 0)
SELECT s.line_id,s.order_id,s.product_id,s.qty,p.item,p.price,s.qty*p.price AS amount,o.total
FROM stage s LEFT JOIN products p USING(product_id)
JOIN orders o USING(order_id) WHERE s.order_id='O0005';

-- Week 4 | April at the Register
SELECT site,month,ROUND(SUM(revenue),2) AS sales
FROM sales_view GROUP BY site,month ORDER BY site,month;
SELECT site,category,ROUND(SUM(revenue),2) AS sales
FROM sales_view WHERE month='04-Apr' GROUP BY site,category ORDER BY site,category;

-- Week 5 | Chips on the Side
WITH b AS (SELECT order_id, MAX(item='Sandwich') AS a, MAX(item='Chips') AS b
           FROM sales_view GROUP BY order_id)
SELECT COUNT(*) AS baskets,SUM(a) AS sandwich,SUM(b) AS chips,SUM(a*b) AS both,
       AVG(a*b) AS support,1.0*SUM(a*b)/SUM(a) AS confidence,
       AVG(a*b)/(AVG(a)*AVG(b)) AS lift FROM b;

-- Week 6 | The 30-Guest Preview
SELECT customer_id,COUNT(*) AS visits,ROUND(AVG(total),4) AS avg_total,
       ROUND(AVG(channel='App'),4) AS app_share
FROM orders WHERE customer_id='C003' GROUP BY customer_id;

-- Week 7 | The Buddy Test
SELECT customer_id,visits,avg_total,app_share
FROM profiles WHERE customer_id IN ('C014','C024');

-- Week 10 | The Two-Question Tree
SELECT late,COUNT(*) AS n FROM orders WHERE date_id<'D0401' GROUP BY late;

-- Week 11 | False Alarm Friday
WITH trial(model,fn,fp) AS (VALUES('A',10,5),('B',3,18))
SELECT model,fn,fp,4*fn+fp AS staff_minutes,fn+fp AS equal_cost FROM trial;

-- Week 12 | The March Dress Rehearsal
SELECT COUNT(*) AS training_rows,AVG(wait_min) AS constant_minutes
FROM orders WHERE date_id<'D0301';
SELECT COUNT(*) AS march_rows FROM orders WHERE date_id>='D0301' AND date_id<'D0401';

-- Week 13 | The Echo in the Order
SELECT order_id,comment FROM reviews WHERE order_id='O0131';

-- Week 14 | Who Left a Note?
SELECT o.channel,COUNT(*) AS orders,COUNT(r.comment) AS reviews,
       ROUND(100.0*COUNT(r.comment)/COUNT(*),2) AS coverage_pct
FROM orders o LEFT JOIN reviews r USING(order_id) GROUP BY o.channel;

-- Week 15 | The April Time Capsule
SELECT CASE WHEN date_id<'D0401' THEN 'Jan-Mar' ELSE 'April' END AS period_name,
       COUNT(*) AS n,SUM(late='Yes') AS late_orders,
       ROUND(100.0*AVG(late='Yes'),2) AS late_pct
FROM orders GROUP BY period_name;
