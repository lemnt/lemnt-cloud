package com.lemnt.auth.adapter.admin.auth;

import com.lemnt.auth.adapter.admin.auth.converter.LoginConverter;
import com.lemnt.auth.adapter.admin.auth.converter.UnLockConverter;
import com.lemnt.auth.adapter.admin.auth.req.LoginReq;
import com.lemnt.auth.adapter.admin.auth.req.UnLockReq;
import com.lemnt.auth.adapter.admin.auth.res.LoginRes;
import com.lemnt.auth.application.auth.executor.LoginCmdExe;
import com.lemnt.auth.application.auth.executor.LogoutCmdExe;
import com.lemnt.auth.application.auth.executor.RefreshCmdExe;
import com.lemnt.auth.application.auth.executor.UnLockCmdExe;
import com.lemnt.common.adapter.utils.ServletUtils;
import com.lemnt.common.core.domain.R;
import com.lemnt.common.core.utils.StringUtils;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * 认证管理 Controller（CQRS 新架构）
 *
 * @author wangxx
 */
@Tag(name = "认证管理")
@RestController
@RequestMapping("/sessions")
@RequiredArgsConstructor
public class AuthController {
    private final LoginCmdExe loginCmdExe;
    private final LogoutCmdExe logoutCmdExe;
    private final RefreshCmdExe refreshCmdExe;
    private final UnLockCmdExe unlockCmdExe;

    @Operation(summary = "登录")
    @PostMapping("login")
    public R<LoginRes> login(@RequestBody LoginReq req) {
        var result = loginCmdExe.execute(LoginConverter.toCmd(req));
        return R.ok(LoginConverter.toRes(result));
    }

    @Operation(summary = "退出登录")
    @DeleteMapping("logout")
    public R<Boolean> logout(HttpServletRequest request) {
        String token = ServletUtils.getToken(request);
        if (StringUtils.isEmpty(token)) {
            return R.ok(Boolean.FALSE);
        }
        return R.ok(logoutCmdExe.execute(token, ServletUtils.getIpAddr()));
    }

    @Operation(summary = "刷新令牌有效期")
    @PostMapping("refresh")
    public R<Boolean> refresh(HttpServletRequest request) {
        String token = ServletUtils.getToken(request);
        if (StringUtils.isEmpty(token)) {
            return R.ok(Boolean.FALSE);
        }
        return R.ok(refreshCmdExe.execute(token));
    }

    @Operation(summary = "解锁屏幕")
    @PostMapping("/screen-unlocks")
    public R<Boolean> unlockScreen(@RequestBody UnLockReq req) {
        return R.ok(unlockCmdExe.execute(UnLockConverter.toCmd(req)));
    }
}
