-- 管理后台对照补齐：范围明确的缓存维护与只读配送地区，不自动授予任何角色。
BEGIN;
SET @system_root=(SELECT menu_id FROM sys_menu WHERE parent_id=0 AND path='system' AND menu_type='M' ORDER BY menu_id LIMIT 1);
INSERT INTO sys_menu(menu_name,parent_id,order_num,path,component,is_frame,is_cache,menu_type,visible,status,perms,icon,create_by,create_time)
SELECT '缓存维护',@system_root,24,'cache','system/cache/index',1,0,'C','0','1','','system','migration',CURRENT_TIMESTAMP
WHERE @system_root IS NOT NULL AND NOT EXISTS (SELECT 1 FROM sys_menu WHERE parent_id=@system_root AND path='cache' AND menu_type='C');
-- 缓存维护页面分别检查原有 system:config:remove 与 system:dict:remove；无两项权限不可操作。
SET @trade_root=(SELECT menu_id FROM sys_menu WHERE parent_id=0 AND path='trade' AND menu_type='M' ORDER BY menu_id LIMIT 1);
INSERT INTO sys_menu(menu_name,parent_id,order_num,path,component,is_frame,is_cache,menu_type,visible,status,perms,icon,create_by,create_time)
SELECT '配送地区',@trade_root,25,'delivery-areas','trade/delivery/areas/index',1,0,'C','0','1','trade:delivery-template:list','shopping','migration',CURRENT_TIMESTAMP
WHERE @trade_root IS NOT NULL AND NOT EXISTS (SELECT 1 FROM sys_menu WHERE parent_id=@trade_root AND path='delivery-areas' AND menu_type='C');
SET @mall_root=(SELECT menu_id FROM sys_menu WHERE parent_id=0 AND path='mall' AND menu_type='M' ORDER BY menu_id LIMIT 1);
SET @promotion_root=(SELECT menu_id FROM sys_menu WHERE parent_id=@mall_root AND path='promotion' AND menu_type='M' ORDER BY menu_id LIMIT 1);
INSERT INTO sys_menu(menu_name,parent_id,order_num,path,component,is_frame,is_cache,menu_type,visible,status,perms,icon,create_by,create_time)
SELECT '文章分类',@promotion_root,14,'article-category','mall/promotion/article-category/index',1,0,'C','0','1','mall:promotion:list','list','migration',CURRENT_TIMESTAMP
WHERE @promotion_root IS NOT NULL AND NOT EXISTS (SELECT 1 FROM sys_menu WHERE parent_id=@promotion_root AND path='article-category' AND menu_type='C');
INSERT INTO sys_menu(menu_name,parent_id,order_num,path,component,is_frame,is_cache,menu_type,visible,status,perms,icon,create_by,create_time)
SELECT '分销配置',@trade_root,29,'brokerage-config','trade/brokerage/config',1,0,'C','0','1','trade:config:query','setting','migration',CURRENT_TIMESTAMP
WHERE @trade_root IS NOT NULL AND NOT EXISTS (SELECT 1 FROM sys_menu WHERE parent_id=@trade_root AND path='brokerage-config' AND menu_type='C');
COMMIT;
