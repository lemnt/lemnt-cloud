-- 按组件定位既有页面，不改变已有按钮编号及权限。迁移前已授权的角色沿用原范围。
START TRANSACTION;
INSERT INTO sys_menu(menu_name,parent_id,order_num,path,menu_type,icon,is_cache,create_time)
SELECT '分销',0,17,'commerce/brokerage','M','peoples',0,NOW()
WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE parent_id=0 AND path='commerce/brokerage');
SET @root=(SELECT menu_id FROM sys_menu WHERE parent_id=0 AND path='commerce/brokerage');
INSERT INTO sys_menu(menu_name,parent_id,order_num,path,component,menu_type,perms,icon,is_cache,create_time)
SELECT '分销员',@root,1,'/trade/brokerage','trade/brokerage/index','C','trade:brokerage:list','user',0,NOW()
WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE component='trade/brokerage/index');
UPDATE sys_menu SET parent_id=@root,menu_name='分销员',order_num=1,path='/trade/brokerage' WHERE component='trade/brokerage/index';
INSERT INTO sys_menu(menu_name,parent_id,order_num,path,component,menu_type,perms,icon,is_cache,create_time)
SELECT '佣金记录',@root,2,'/trade/brokerage-records','trade/brokerage/records','C','trade:brokerage:list','list',0,NOW()
WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE component='trade/brokerage/records');
UPDATE sys_menu SET parent_id=@root,menu_name='佣金记录',order_num=2,path='/trade/brokerage-records' WHERE component='trade/brokerage/records';
INSERT INTO sys_menu(menu_name,parent_id,order_num,path,component,menu_type,perms,icon,is_cache,create_time)
SELECT '提现审核',@root,3,'/trade/brokerage-withdraws','trade/brokerage/withdraws','C','trade:brokerage:list','money',0,NOW()
WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE component='trade/brokerage/withdraws');
UPDATE sys_menu SET parent_id=@root,menu_name='提现审核',order_num=3,path='/trade/brokerage-withdraws' WHERE component='trade/brokerage/withdraws';
INSERT INTO sys_menu(menu_name,parent_id,order_num,path,component,menu_type,perms,icon,is_cache,create_time)
SELECT '分销配置',@root,4,'/trade/brokerage-config','trade/brokerage/config','C','trade:config:query','setting',0,NOW()
WHERE NOT EXISTS (SELECT 1 FROM sys_menu WHERE component='trade/brokerage/config');
UPDATE sys_menu SET parent_id=@root,menu_name='分销配置',order_num=4,path='/trade/brokerage-config' WHERE component='trade/brokerage/config';
SET @users=(SELECT menu_id FROM sys_menu WHERE component='trade/brokerage/index');
SET @withdraws=(SELECT menu_id FROM sys_menu WHERE component='trade/brokerage/withdraws');
UPDATE sys_menu SET parent_id=@withdraws WHERE perms='trade:brokerage:audit' AND menu_type='F';
UPDATE sys_menu SET menu_name='订单管理' WHERE component='trade/order/index';
UPDATE sys_menu SET menu_name='售后管理' WHERE component='trade/refund/index';
INSERT IGNORE INTO sys_role_menu(role_id,menu_id)
SELECT r.role_id,m.menu_id FROM sys_role_menu r JOIN sys_menu m ON m.parent_id=@root
WHERE r.menu_id=@users AND (m.component<>'trade/brokerage/config' OR EXISTS (
    SELECT 1 FROM sys_role_menu a JOIN sys_menu b ON b.menu_id=a.menu_id
    WHERE a.role_id=r.role_id AND b.perms='trade:config:query'));
INSERT IGNORE INTO sys_role_menu(role_id,menu_id)
SELECT DISTINCT r.role_id,@root FROM sys_role_menu r JOIN sys_menu m ON r.menu_id=m.menu_id WHERE m.parent_id=@root;
COMMIT;
