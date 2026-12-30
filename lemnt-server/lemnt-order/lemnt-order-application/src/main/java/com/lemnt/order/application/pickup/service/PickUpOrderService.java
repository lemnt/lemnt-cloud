package com.lemnt.order.application.pickup.service;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.order.application.fulfillment.service.CombinationFulfillmentGuard;
import com.lemnt.order.application.order.service.OrderLogService;
import com.lemnt.order.application.order.service.OrderPersistenceService;
import com.lemnt.order.application.pickup.cmd.PickUpAssignCmd;
import com.lemnt.order.application.pickup.cmd.PickUpVerifyCmd;
import com.lemnt.order.application.pickup.dto.PickUpOrderDTO;
import com.lemnt.order.domain.aftersale.gateway.AfterSaleGateway;
import com.lemnt.order.domain.delivery.gateway.PickUpStoreGateway;
import com.lemnt.order.domain.delivery.model.PickUpStore;
import com.lemnt.order.domain.order.gateway.TradeOrderGateway;
import com.lemnt.order.domain.order.model.TradeOperator;
import com.lemnt.order.domain.order.model.TradeOrder;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.security.SecureRandom;

/**
 * 自提订单：为已支付订单分配门店和核销码，店员按码核销。
 */
@Component
@RequiredArgsConstructor
@Transactional(rollbackFor = Exception.class)
public class PickUpOrderService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final OrderPersistenceService orders;
    private final TradeOrderGateway orderGateway;
    private final PickUpStoreGateway stores;
    private final AfterSaleGateway afterSales;
    private final OrderLogService logs;
    private final CombinationFulfillmentGuard groupFulfillment;

    private void require(boolean condition, String message) {
        if (!condition) {
            throw new ServiceException(message, 400);
        }
    }

    /**
     * 已支付、无处理中售后的订单才能设置为自提。
     */
    public PickUpOrderDTO assign(PickUpAssignCmd cmd) {
        require(
                cmd != null
                        && cmd.orderNo() != null
                        && !cmd.orderNo().isBlank()
                        && cmd.storeId() != null
                        && cmd.storeId() > 0,
                "自提参数不合法");
        var order = orders.findByOrderNoForUpdate(cmd.orderNo());
        require(order != null, "订单不存在");
        require("PAID".equals(order.status()), "只有已支付且未发货订单可以设置为自提");
        require(!afterSales.activeRefund(order.orderNo()), "订单有处理中售后，不能设置为自提");
        var store = stores.find(cmd.storeId());
        require(store != null && Integer.valueOf(0).equals(store.status()), "自提门店不存在或已关闭");
        require(cmd.operatorId() != null && store.verifyUserIds().contains(cmd.operatorId()),
                "当前账号不是目标门店核销店员");
        // 改派必须同时拥有原门店权限，禁止借改派绕过核销权限或重试刷新核销码。
        var delivery = order.delivery();
        if (delivery != null && Integer.valueOf(2).equals(delivery.deliveryType())) {
            if (store.id().equals(delivery.pickUpStoreId())) {
                return dto(order, store);
            }
            var original = stores.find(delivery.pickUpStoreId());
            require(original != null && original.verifyUserIds().contains(cmd.operatorId()),
                    "当前账号不是原门店核销店员");
        }
        String code = code();
        require(orderGateway.assignPickUp(order.orderNo(), store.id(), code), "订单状态已变化，请重试");
        logs.record(
                order,
                "PAID",
                "PAID",
                45,
                TradeOperator.administrator(cmd.operatorId()),
                "设置为自提，门店：" + store.name());
        return dto(orderGateway.findHeaderByPickUpCode(code), store);
    }

    public PickUpOrderDTO preview(String verifyCode, Long operatorId) {
        require(verifyCode != null && verifyCode.matches("\\d{8}"), "核销码格式不合法");
        var order = orderGateway.findHeaderByPickUpCode(verifyCode);
        require(order != null, "核销码不存在");
        var store = stores.find(order.delivery().pickUpStoreId());
        require(store != null && operatorId != null && store.verifyUserIds().contains(operatorId),
                "当前账号不是该门店核销店员");
        return dto(order, store);
    }

    /**
     * 按码查单后再锁订单，获得行锁后须能看到等待期间已提交的售后。
     */
    @Transactional(isolation = Isolation.READ_COMMITTED, rollbackFor = Exception.class)
    public PickUpOrderDTO verify(PickUpVerifyCmd cmd) {
        require(
                cmd != null
                        && cmd.verifyCode() != null
                        && cmd.verifyCode().matches("\\d{8}")
                        && cmd.operatorId() != null
                        && cmd.operatorId() > 0,
                "核销参数不合法");
        var found = orderGateway.findHeaderByPickUpCode(cmd.verifyCode());
        require(found != null, "核销码不存在");
        var order = orders.findByOrderNoForUpdate(found.orderNo());
        require(order != null && "PAID".equals(order.status()), "订单状态不允许核销");
        require(
                order.delivery() != null
                        && Integer.valueOf(2).equals(order.delivery().deliveryType())
                        && cmd.verifyCode().equals(order.delivery().pickUpVerifyCode()),
                "核销码不存在");
        var store = stores.find(order.delivery().pickUpStoreId());
        require(store != null && Integer.valueOf(0).equals(store.status()), "自提门店不存在或已关闭");
        require(store.verifyUserIds().contains(cmd.operatorId()), "当前账号不是该门店核销店员");
        require(orderGateway.paidEffectsApplied(order.orderNo()), "支付后处理尚未完成，请稍后核销");
        require(!afterSales.activeRefund(order.orderNo()), "订单有处理中售后，不能核销");
        groupFulfillment.requireReady(order);
        var now = orderGateway.databaseNow();
        require(orderGateway.completePickUp(order.orderNo(), now), "订单状态已变化，请重试");
        logs.record(
                order,
                "PAID",
                "COMPLETED",
                46,
                TradeOperator.administrator(cmd.operatorId()),
                "自提核销完成");
        return dto(orderGateway.findHeaderByPickUpCode(cmd.verifyCode()), store);
    }

    private String code() {
        for (int attempt = 0; attempt < 10; attempt++) {
            String value = String.format("%08d", RANDOM.nextInt(100_000_000));
            if (orderGateway.findHeaderByPickUpCode(value) == null) {
                return value;
            }
        }
        throw new IllegalStateException("核销码生成失败，请重试");
    }

    private PickUpOrderDTO dto(TradeOrder order, PickUpStore store) {
        var delivery = order.delivery();
        return new PickUpOrderDTO(
                order.orderNo(),
                order.status(),
                store == null ? null : store.id(),
                store == null ? null : store.name(),
                store == null ? null : store.phone(),
                store == null ? null : store.detailAddress(),
                delivery == null ? null : delivery.pickUpVerifyCode());
    }
}
