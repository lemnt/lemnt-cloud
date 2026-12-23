package com.lemnt.system.application.org.executor;

import cn.hutool.core.collection.CollUtil;
import com.lemnt.common.core.exception.ServiceException;
import org.apache.commons.lang3.StringUtils;
import com.lemnt.common.security.utils.SecurityUtils;
import com.lemnt.system.domain.auth.gateway.UserGateway;
import com.lemnt.system.domain.org.gateway.DeptGateway;
import com.lemnt.system.domain.org.model.Dept;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 删除部门命令执行器
 *
 * @author wangxx
 */
@Component
@RequiredArgsConstructor
public class DeptDeleteCmdExe {
    private final UserGateway userGateway;
    private final DeptGateway deptGateway;

    /**
     * 执行删除部门
     *
     * @param deptId 部门ID
     * @return 结果
     */
    public Boolean execute(Long deptId) {
        if (deptGateway.hasChildByDeptId(deptId)) {
            throw new ServiceException("存在下级部门,不允许删除");
        }
        if (userGateway.checkDeptExistUser(deptId)) {
            throw new ServiceException("部门存在用户,不允许删除");
        }
        // 数据权限校验
        Dept condition = new Dept();
        condition.setDeptId(deptId);
        if (!SecurityUtils.isAdmin()
                && CollUtil.isEmpty(deptGateway.selectDeptList(condition))) {
            throw new ServiceException("没有权限访问部门数据！");
        }
        return deptGateway.deleteDeptById(deptId);
    }
}
