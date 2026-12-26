INSERT INTO product_brand (name, sort, status)
SELECT '无品牌', 0, 'ENABLED'
WHERE NOT EXISTS (SELECT 1 FROM product_brand WHERE name = '无品牌');
