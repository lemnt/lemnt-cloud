-- Read-only diagnostic on a promotion DB replica. Bind @asset_url to the exact URL from sys_commerce_image.
-- Search JSON leaves as literal strings; escape LIKE wildcard and escape marker. Do not modify historical versions.
SET @literal_image=REPLACE(REPLACE(REPLACE(CONVERT(@asset_url USING utf8mb4) COLLATE utf8mb4_bin,'!','!!'),'%','!%'),'_','!_');
SELECT kind, id, page_id, active_release FROM (
 SELECT 'BANNER' AS kind,id,NULL AS page_id,NULL AS active_release FROM promotion_banner WHERE BINARY pic_url=BINARY @asset_url
 UNION ALL SELECT 'DIY_TEMPLATE',r.id,NULL,NULL FROM promotion_diy_template r
 WHERE JSON_CONTAINS(IF(JSON_VALID(r.preview_pic_urls),r.preview_pic_urls,'[]'),JSON_QUOTE(@asset_url))
 OR JSON_SEARCH(IF(JSON_VALID(r.property),r.property,'{}'),'one',@literal_image,'!') IS NOT NULL
 UNION ALL SELECT 'DIY_PAGE',r.template_id,r.id,NULL FROM promotion_diy_page r
 WHERE JSON_CONTAINS(IF(JSON_VALID(r.preview_pic_urls),r.preview_pic_urls,'[]'),JSON_QUOTE(@asset_url))
 OR JSON_SEARCH(IF(JSON_VALID(r.property),r.property,'{}'),'one',@literal_image,'!') IS NOT NULL
 UNION ALL SELECT 'DIY_RELEASE',r.id,NULL,s.release_id IS NOT NULL FROM promotion_diy_release r
 LEFT JOIN promotion_diy_state s ON s.id=1 AND s.release_id=r.id
 WHERE JSON_CONTAINS(IF(JSON_VALID(r.preview_pic_urls),r.preview_pic_urls,'[]'),JSON_QUOTE(@asset_url))
 OR JSON_SEARCH(IF(JSON_VALID(r.property),r.property,'{}'),'one',@literal_image,'!') IS NOT NULL
 UNION ALL SELECT 'DIY_RELEASE_PAGE',r.release_id,r.page_id,s.release_id IS NOT NULL FROM promotion_diy_release_page r
 LEFT JOIN promotion_diy_state s ON s.id=1 AND s.release_id=r.release_id
 WHERE JSON_CONTAINS(IF(JSON_VALID(r.preview_pic_urls),r.preview_pic_urls,'[]'),JSON_QUOTE(@asset_url))
 OR JSON_SEARCH(IF(JSON_VALID(r.property),r.property,'{}'),'one',@literal_image,'!') IS NOT NULL
) matches ORDER BY kind,id,page_id;
