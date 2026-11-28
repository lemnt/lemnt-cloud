package com.lemnt.member.adapter.app.user;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.utils.SecurityUtils;
import com.lemnt.member.adapter.app.user.converter.SocialReqConverter;
import com.lemnt.member.adapter.app.user.converter.SocialResConverter;
import com.lemnt.member.adapter.app.user.req.SocialBindReq;
import com.lemnt.member.adapter.app.user.req.SocialUnbindReq;
import com.lemnt.member.adapter.app.user.req.SocialWxaQrcodeReq;
import com.lemnt.member.adapter.app.user.res.SocialUserRes;
import com.lemnt.member.application.user.executor.SocialBindCmdExe;
import com.lemnt.member.application.user.executor.SocialSubscribeTemplateQueryExe;
import com.lemnt.member.application.user.executor.SocialUnbindCmdExe;
import com.lemnt.member.application.user.executor.SocialUserQueryExe;
import com.lemnt.member.application.user.executor.SocialWxaQrcodeQueryExe;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * 会员社交账号接口，对齐源侧 app 社交能力。
 *
 * <p>会员编号一律取登录上下文，不接受请求传入。绑定关系存 {@code member_social_user}，
 * 由网关 {@code /member/**} 规则转发，本服务不再单独配置路由。
 */
@Tag(name = "会员社交账号")
@Validated
@RestController
@RequestMapping("/app/social")
@RequiredArgsConstructor
public class AppSocialUserController {

    private final SocialBindCmdExe socialBindCmdExe;
    private final SocialUnbindCmdExe socialUnbindCmdExe;
    private final SocialUserQueryExe socialUserQueryExe;
    private final SocialWxaQrcodeQueryExe socialWxaQrcodeQueryExe;
    private final SocialSubscribeTemplateQueryExe socialSubscribeTemplateQueryExe;

    @PostMapping("/bind")
    @Operation(summary = "用渠道一次性凭证绑定社交账号，同类型重复绑定覆盖原标识")
    public R<Boolean> bind(@Valid @RequestBody SocialBindReq req) {
        return R.ok(
                socialBindCmdExe.execute(
                        SocialReqConverter.toBindCmd(SecurityUtils.getUserId(), req)));
    }

    @DeleteMapping("/unbind")
    @Operation(summary = "解除指定类型绑定，未绑定时返回false")
    public R<Boolean> unbind(@Valid @RequestBody SocialUnbindReq req) {
        return R.ok(
                socialUnbindCmdExe.execute(
                        SocialReqConverter.toUnbindCmd(SecurityUtils.getUserId(), req)));
    }

    @GetMapping("/get")
    @Operation(summary = "查询指定类型的社交绑定，未绑定时data为空")
    public R<SocialUserRes> get(
            @Parameter(description = "社交类型：wechat_mini、wechat_mp")
                    @RequestParam
                    @NotBlank(message = "社交类型不能为空")
                    @Size(max = 32)
                    String type) {
        return R.ok(
                SocialResConverter.toRes(
                        socialUserQueryExe.execute(
                                SocialReqConverter.toQry(SecurityUtils.getUserId(), type))));
    }

    @PostMapping("/wxa-qrcode")
    @Operation(summary = "生成不限制数量的小程序码，返回PNG的Base64内容")
    public R<String> wxaQrcode(@Valid @RequestBody SocialWxaQrcodeReq req) {
        return R.ok(socialWxaQrcodeQueryExe.execute(SocialReqConverter.toQrcodeCmd(req)));
    }

    @GetMapping("/get-subscribe-template-list")
    @Operation(summary = "读取已配置的小程序订阅消息模板编号列表")
    public R<List<String>> subscribeTemplates() {
        return R.ok(socialSubscribeTemplateQueryExe.execute());
    }
}
