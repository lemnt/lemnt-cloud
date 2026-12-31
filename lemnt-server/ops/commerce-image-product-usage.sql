-- Read-only diagnostic on a product DB replica. Bind @asset_url to the exact URL from sys_commerce_image.
-- Records are matches, not a global reference count. Include recycled and historical rows where retained.
SELECT kind, id FROM (
 SELECT 'SPU' AS kind, id FROM product_spu
 WHERE BINARY image=BINARY @asset_url OR JSON_CONTAINS(IF(JSON_VALID(slider_pic_urls),slider_pic_urls,'[]'),JSON_QUOTE(@asset_url))
 UNION ALL SELECT 'SKU',id FROM product_sku WHERE BINARY main_image=BINARY @asset_url
 UNION ALL SELECT 'CATEGORY',id FROM product_category WHERE BINARY pic_url=BINARY @asset_url
 UNION ALL SELECT 'BRAND',id FROM product_brand WHERE BINARY pic_url=BINARY @asset_url
) matches ORDER BY kind,id;
