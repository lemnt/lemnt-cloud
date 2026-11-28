-- 统计入口。可重复执行，不授予角色。
-- 三个页面的后端接口均为实时聚合；交易与商品销售统计共用 trade:statistics:query，
-- 支付概览使用独立权限，避免把支付数据授权给只需要交易报表的角色。
BEGIN;
INSERT INTO sys_menu(menu_name,parent_id,order_num,path,component,is_frame,is_cache,menu_type,visible,status,perms,icon,create_by,create_time) SELECT '交易管理',0,3,'trade',NULL,1,0,'M','0','1','','shopping','migration',CURRENT_TIMESTAMP WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE parent_id=0 AND path='trade' AND menu_type='M');
SET @trade_root=(SELECT menu_id FROM sys_menu WHERE parent_id=0 AND path='trade' AND menu_type='M' ORDER BY menu_id LIMIT 1);
INSERT INTO sys_menu(menu_name,parent_id,order_num,path,component,is_frame,is_cache,menu_type,visible,status,perms,icon,create_by,create_time) SELECT '交易统计',@trade_root,40,'statistics','trade/statistics/index',1,0,'C','0','1','trade:statistics:query','chart','migration',CURRENT_TIMESTAMP WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE parent_id=@trade_root AND path='statistics' AND menu_type='C');
INSERT INTO sys_menu(menu_name,parent_id,order_num,path,component,is_frame,is_cache,menu_type,visible,status,perms,icon,create_by,create_time) SELECT '商品销售统计',@trade_root,41,'statistics/product','trade/statistics/product/index',1,0,'C','0','1','trade:statistics:query','chart','migration',CURRENT_TIMESTAMP WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE parent_id=@trade_root AND path='statistics/product' AND menu_type='C');
INSERT INTO sys_menu(menu_name,parent_id,order_num,path,component,is_frame,is_cache,menu_type,visible,status,perms,icon,create_by,create_time) SELECT '支付概览',@trade_root,42,'statistics/pay','trade/statistics/pay/index',1,0,'C','0','1','trade:payment-statistics:query','chart','migration',CURRENT_TIMESTAMP WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE parent_id=@trade_root AND path='statistics/pay' AND menu_type='C');
COMMIT;
