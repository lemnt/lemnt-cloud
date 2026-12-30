package com.lemnt.pay.application.payment.executor;

import com.lemnt.common.core.utils.JsonUtils;
import com.lemnt.pay.application.payment.cmd.PayChannelUpdateCmd;
import com.lemnt.pay.application.payment.support.PayConfigRules;
import com.lemnt.pay.application.payment.support.ChannelDefinitions;
import com.lemnt.pay.domain.channel.gateway.PayChannelConfigGateway;
import com.lemnt.pay.domain.channel.model.PayChannelConfig;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;

/**
 * 修改支付渠道配置，渠道编码保持不变。
 */
@Component
@RequiredArgsConstructor
public class PayChannelUpdateCmdExe {
    private final PayChannelConfigGateway channels;

    @Transactional(rollbackFor = Exception.class, isolation = Isolation.READ_COMMITTED)
    public boolean execute(PayChannelUpdateCmd cmd) {
        if (cmd == null || cmd.id() == null || cmd.id() <= 0) {
            throw new IllegalArgumentException("渠道配置编号不合法");
        }
        var existing = channels.lock(cmd.id());
        if (existing == null) {
            throw new IllegalArgumentException("渠道配置不存在");
        }
        PayConfigRules.status(cmd.status());
        String custom = ChannelDefinitions.validate(existing.code(), cmd.customFields(), existing.customFields());
        String config = PayConfigRules.config(existing.code(), cmd.config(), existing.config(), cmd.status(), custom);
        // 历史渠道交易按编码关联配置。未经专门的密钥版本切换，不能覆盖原商户参数。
        if (channels.referenced(existing.code())
                && !Objects.equals(
                        protectedConfig(existing.config()), protectedConfig(config))) {
            throw new IllegalStateException("已有历史支付单，禁止覆盖原渠道参数；请走专项商户配置迁移");
        }
        var value =
                new PayChannelConfig(
                        existing.id(),
                        PayConfigRules.optional(cmd.alias(), 64, "渠道别名"),
                        PayConfigRules.icon(cmd.iconUrl()),
                        custom,
                        PayConfigRules.url(cmd.orderNotifyUrl(), "支付业务通知地址"),
                        PayConfigRules.url(cmd.refundNotifyUrl(), "退款业务通知地址"),
                        existing.code(),
                        cmd.status(),
                        PayConfigRules.feeRate(cmd.feeRate()),
                        PayConfigRules.optional(cmd.remark(), 255, "备注"),
                        config,
                        existing.createTime());
        return channels.update(value);
    }

    /** 回调路由可按发布顺序调整；原商户身份、密钥和其他渠道参数不可替换。 */
    private Map<String, Object> protectedConfig(String value) {
        var fields = new LinkedHashMap<>(JsonUtils.toMap(value == null || value.isBlank() ? "{}" : value));
        fields.remove("payNotifyUrl");
        fields.remove("refundNotifyUrl");
        return fields;
    }
}
