package com.lemnt.member.application.dubbo;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.common.core.utils.JsonUtils;
import com.lemnt.member.application.growth.cmd.MemberTradeAssetCmd;
import com.lemnt.member.application.growth.service.MemberGrowthService;
import com.lemnt.member.client.MemberGrowthClient;
import com.lemnt.member.client.bo.MemberTradeAssetBo;
import com.lemnt.member.client.dto.MemberPointConfigDTO;
import com.lemnt.member.domain.event.gateway.MessageInboxGateway;
import com.lemnt.member.domain.growth.gateway.MemberConfigGateway;

import org.apache.dubbo.config.annotation.DubboService;

import lombok.RequiredArgsConstructor;

/**
 * 远程契约转换为成长应用命令，不跨服务共享会员事务。
 */
@DubboService
@RequiredArgsConstructor
public class MemberGrowthClientImpl implements MemberGrowthClient {
    private final MemberGrowthService growth;
    private final MemberConfigGateway configGateway;
    private final MessageInboxGateway inbox;

    @Override
    public MemberPointConfigDTO getPointConfig() {
        var config = configGateway.config();
        if (config == null) {
            throw new ServiceException("会员积分配置未设置", 409);
        }
        return new MemberPointConfigDTO(
                config.pointTradeDeductEnable(),
                config.pointTradeDeductUnitPrice(),
                config.pointTradeDeductMaxPrice(),
                config.pointTradeGivePoint());
    }

    @Override
    public void applyTrade(MemberTradeAssetBo value) {
        if (value == null || value.refundRuleVersion() != null) {
            throw new IllegalArgumentException("冻结退款必须使用专用协议入口");
        }
        apply(value);
    }

    @Override
    public void applyFrozenRefund(MemberTradeAssetBo value) {
        if (value == null
                || !"REFUND".equals(value.operation())
                || !Integer.valueOf(1).equals(value.refundRuleVersion())
                || value.deductGivePoint() == null) {
            throw new IllegalArgumentException("冻结退款协议不合法");
        }
        apply(value);
    }

    /**
     * 两种协议统一映射完整字段，业务规则由成长领域执行。
     */
    private void apply(MemberTradeAssetBo v) {
        // 与事件处理器同名：占不到凭证说明该订单（或该售后单）已应用过，直接跳过。
        // 仅支付与退款写标记，CREATE 阶段与源侧一致不落标记；关单由成长领域按业务键幂等。
        String marker = marker(v.operation());
        if (marker != null
                && !inbox.begin(
                        marker,
                        businessKey(v),
                        type(v.operation()),
                        businessKey(v),
                        JsonUtils.toJsonStr(v))) {
            return;
        }
        growth.tradeAsset(
                new MemberTradeAssetCmd(
                        v.memberId(),
                        v.operation(),
                        v.orderNo(),
                        v.refundNo(),
                        v.usePoint(),
                        v.givePoint(),
                        v.paidFen(),
                        v.refundFen(),
                        v.fullRefund(),
                        v.refundPoint(),
                        v.deductGivePoint(),
                        v.refundRuleVersion()));
    }

    /** 支付与冻结退款的幂等凭证命名空间，沿用事件处理器的键以保证探针读取一致。 */
    private static String marker(String operation) {
        return switch (operation) {
            case "PAID" -> "member.order_paid.v1";
            case "REFUND" -> "member.after_sale_completed.v1";
            default -> null;
        };
    }

    private static String type(String operation) {
        return "PAID".equals(operation) ? "ORDER_PAID" : "AFTER_SALE_COMPLETED";
    }

    /** 支付按订单号占位，退款按售后单号占位，保证同单多次退款互不覆盖。 */
    private static String businessKey(MemberTradeAssetBo v) {
        return v.refundNo() == null ? v.orderNo() : v.refundNo();
    }
}
