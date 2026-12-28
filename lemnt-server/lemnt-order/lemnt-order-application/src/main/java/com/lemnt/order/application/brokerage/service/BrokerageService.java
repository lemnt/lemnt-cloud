package com.lemnt.order.application.brokerage.service;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.common.domain.model.PageResult;
import com.lemnt.order.application.brokerage.dto.BrokerageRecordDTO;
import com.lemnt.order.application.brokerage.dto.BrokerageUserDTO;
import com.lemnt.order.application.brokerage.qry.BrokerageRecordPageQry;
import com.lemnt.order.application.brokerage.qry.BrokerageUserPageQry;
import com.lemnt.order.application.order.service.OrderPersistenceService;
import com.lemnt.order.domain.aftersale.model.AfterSale;
import com.lemnt.order.domain.brokerage.gateway.BrokerageMemberGateway;
import com.lemnt.order.domain.brokerage.gateway.BrokerageRecordGateway;
import com.lemnt.order.domain.brokerage.gateway.BrokerageUserGateway;
import com.lemnt.order.domain.brokerage.model.*;
import com.lemnt.order.domain.config.gateway.TradeConfigGateway;
import com.lemnt.order.domain.config.model.TradeConfig;
import com.lemnt.order.domain.order.model.TradeOrder;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/** 分销关系与佣金：绑定校验、订单佣金、退款取消、到期解冻和提现扣减。 */
@Slf4j
@Component
@RequiredArgsConstructor
@Transactional(rollbackFor = Exception.class)
public class BrokerageService {
    public static final int BIZ_ORDER = 1;
    public static final int BIZ_WITHDRAW = 2;
    public static final int BIZ_WITHDRAW_REJECT = 3;
    public static final int BIZ_ORDER_REFUND = 4;
    public static final int STATUS_WAIT = 0;
    public static final int STATUS_SETTLED = 1;
    public static final int STATUS_CANCEL = 2;
    public static final int ENABLED_ALL = 1;
    public static final int BIND_OVERRIDE = 3;
    private static final BigDecimal ZERO = new BigDecimal("0.00");

    private final TradeConfigGateway configs;
    private final BrokerageUserGateway users;
    private final BrokerageRecordGateway records;
    private final BrokerageMemberGateway members;
    private final OrderPersistenceService orders;
    private final BrokerageSettlementService settlement;
    private final OrderCommissionService commission;

    private void require(boolean condition, String message) {
        if (!condition) {
            throw new ServiceException(message, 400);
        }
    }

    private TradeConfig config() {
        var value = configs.get();
        require(value != null && Boolean.TRUE.equals(value.brokerageEnabled()), "分销功能未启用");
        return value;
    }

    /** 人人分销时自动开通；指定分销时保留未开通状态，但仍保存绑定关系。 */
    public BrokerageUser ensure(Long memberId) {
        require(memberId != null && memberId > 0, "会员编号不合法");
        var value = users.find(memberId);
        if (value != null) {
            return value;
        }
        var config = configs.get();
        boolean enabled =
                config != null
                        && Boolean.TRUE.equals(config.brokerageEnabled())
                        && Integer.valueOf(ENABLED_ALL).equals(config.brokerageEnabledCondition());
        return users.save(
                new BrokerageUser(
                        memberId,
                        null,
                        null,
                        enabled,
                        enabled ? LocalDateTime.now() : null,
                        ZERO,
                        ZERO,
                        ZERO));
    }

    /** 修改资格和关系前读取并锁定最新账户，避免覆盖并发佣金变动。 */
    public BrokerageUser lockUser(Long memberId) {
        ensure(memberId);
        return users.lock(memberId);
    }

    public BrokerageUserDTO appUser(Long memberId) {
        return dto(ensure(memberId), false);
    }

    public Boolean bind(Long memberId, Long bindUserId) {
        var config = config();
        require(bindUserId != null && bindUserId > 0 && !bindUserId.equals(memberId), "不能绑定自己为推广员");
        var user = lockUser(memberId);
        if (user.bindUserId() != null) {
            if (user.bindUserId().equals(bindUserId)) {
                return true;
            }
            require(
                    Integer.valueOf(BIND_OVERRIDE).equals(config.brokerageBindMode()),
                    "已绑定推广员，不能重复绑定");
        }
        var target = users.lock(bindUserId);
        require(target != null && Boolean.TRUE.equals(target.brokerageEnabled()), "推广员不存在或未开通分销资格");
        validateNoCycle(memberId, target);
        users.save(
                new BrokerageUser(
                        user.id(),
                        bindUserId,
                        LocalDateTime.now(),
                        user.brokerageEnabled(),
                        user.brokerageTime(),
                        user.brokeragePrice(),
                        user.frozenPrice(),
                        user.recoveryPrice()));
        return true;
    }

    /** 管理端修改推广员，不受绑定模式限制，但仍禁止自绑和环。 */
    public Boolean adminBind(Long memberId, Long bindUserId) {
        var user = lockUser(memberId);
        if (bindUserId == null) {
            require(users.clearBind(user.id()), "清除推广员失败");
            return true;
        }
        require(!bindUserId.equals(memberId), "不能绑定自己为推广员");
        var target = users.lock(bindUserId);
        require(target != null && Boolean.TRUE.equals(target.brokerageEnabled()), "推广员不存在或未开通分销资格");
        validateNoCycle(memberId, target);
        users.save(
                new BrokerageUser(
                        user.id(),
                        bindUserId,
                        LocalDateTime.now(),
                        user.brokerageEnabled(),
                        user.brokerageTime(),
                        user.brokeragePrice(),
                        user.frozenPrice(),
                        user.recoveryPrice()));
        return true;
    }

    private void validateNoCycle(Long memberId, BrokerageUser target) {
        var visited = new HashSet<Long>();
        visited.add(memberId);
        // 持有整条上级链的行锁至事务结束，同时拒绝接入已存在的环。
        for (var cursor = target; cursor != null; ) {
            require(visited.add(cursor.id()), "推广关系不能形成环");
            cursor = cursor.bindUserId() == null ? null : users.lock(cursor.bindUserId());
        }
    }

    public Boolean setEnabled(Long memberId, Boolean enabled) {
        require(enabled != null, "分销资格状态不能为空");
        var user = lockUser(memberId);
        users.save(
                new BrokerageUser(
                        user.id(),
                        user.bindUserId(),
                        user.bindUserTime(),
                        enabled,
                        enabled ? LocalDateTime.now() : null,
                        user.brokeragePrice(),
                        user.frozenPrice(),
                        user.recoveryPrice()));
        return true;
    }

    public PageResult<BrokerageUserDTO> pageUsers(BrokerageUserPageQry qry) {
        page(qry == null ? 0 : qry.pageNum(), qry == null ? 0 : qry.pageSize());
        require(qry.userId() == null || qry.userId() > 0, "会员编号不合法");
        require(qry.bindUserId() == null || qry.bindUserId() > 0, "推广员编号不合法");
        var result =
                users.page(
                        new BrokerageUserFilter(
                                qry.userId(),
                                qry.bindUserId(),
                                qry.brokerageEnabled(),
                                qry.pageNum(),
                                qry.pageSize()));
        return PageResult.of(
                result.getRecords().stream().map(value -> dto(value, true)).toList(),
                result.getTotal());
    }

    public PageResult<BrokerageRecordDTO> pageRecords(BrokerageRecordPageQry qry) {
        page(qry == null ? 0 : qry.pageNum(), qry == null ? 0 : qry.pageSize());
        require(
                qry.bizType() == null
                        || List.of(BIZ_ORDER, BIZ_WITHDRAW, BIZ_WITHDRAW_REJECT, BIZ_ORDER_REFUND)
                                .contains(qry.bizType()),
                "佣金业务类型不合法");
        require(
                qry.status() == null
                        || List.of(STATUS_WAIT, STATUS_SETTLED, STATUS_CANCEL)
                                .contains(qry.status()),
                "佣金状态不合法");
        var result =
                records.page(
                        new BrokerageRecordFilter(
                                qry.userId(),
                                qry.bizType(),
                                qry.status(),
                                qry.pageNum(),
                                qry.pageSize()));
        return PageResult.of(
                result.getRecords().stream().map(this::recordDto).toList(), result.getTotal());
    }

    /** 订单支付后按一级、二级推广人计算佣金，同一订单同一推广人只记一次。 */
    public int addOrderCommission(String orderNo) {
        var config = configs.get();
        if (config == null || !Boolean.TRUE.equals(config.brokerageEnabled())) {
            return 0;
        }
        var order = orders.findByOrderNo(orderNo);
        if (order == null || order.totalAmount() == null) {
            return 0;
        }
        var lines = commission.lines(order.id());
        if (lines.isEmpty() && order.totalAmount().signum() <= 0) {
            return 0;
        }
        var buyer = users.find(order.memberId());
        if (buyer == null || buyer.bindUserId() == null) {
            return 0;
        }
        var first = users.find(buyer.bindUserId());
        if (first == null || !Boolean.TRUE.equals(first.brokerageEnabled())) {
            return 0;
        }
        int count =
                credit(
                        first,
                        order,
                        lines,
                        config.brokerageFirstPercent(),
                        config.brokerageFrozenDays(),
                        1,
                        order.memberId(),
                        "获得推广佣金");
        if (first.bindUserId() == null) {
            return count;
        }
        var second = users.find(first.bindUserId());
        if (second != null && Boolean.TRUE.equals(second.brokerageEnabled())) {
            count +=
                    credit(
                            second,
                            order,
                            lines,
                            config.brokerageSecondPercent(),
                            config.brokerageFrozenDays(),
                            2,
                            order.memberId(),
                            "获得二级推广佣金");
        }
        return count;
    }

    private int credit(
            BrokerageUser user,
            TradeOrder order,
            List<OrderCommissionLine> lines,
            Integer percent,
            Integer frozenDays,
            int level,
            Long sourceUserId,
            String title) {
        String orderNo = order.orderNo();
        if (records.findByBiz(user.id(), BIZ_ORDER, orderNo) != null) {
            return 0;
        }
        Map<Long, BigDecimal> amounts =
                lines.isEmpty()
                        ? Map.of()
                        : commission.amounts(lines, order.items(), level, percent);
        BigDecimal price =
                lines.isEmpty()
                        ? OrderCommissionService.percentage(order.totalAmount(), percent)
                        : amounts.values().stream().reduce(ZERO, BigDecimal::add);
        if (price.signum() <= 0) {
            return 0;
        }
        int days = frozenDays == null ? 0 : Math.max(frozenDays, 0);
        LocalDateTime now = LocalDateTime.now();
        var locked = users.lock(user.id());
        require(locked != null, "分销用户不存在");
        if (records.findByBiz(user.id(), BIZ_ORDER, orderNo) != null) {
            return 0;
        }
        var updated = days > 0 ? locked.adjust(ZERO, price) : locked.adjust(price, ZERO);
        users.save(updated);
        records.save(
                new BrokerageRecord(
                        null,
                        user.id(),
                        orderNo,
                        BIZ_ORDER,
                        title,
                        orderNo,
                        price,
                        updated.brokeragePrice().add(updated.frozenPrice()),
                        days > 0 ? STATUS_WAIT : STATUS_SETTLED,
                        days,
                        days > 0 ? now.plusDays(days) : null,
                        level,
                        sourceUserId,
                        now));
        commission.recordEarned(amounts, level);
        return 1;
    }

    /** 整单退款后取消该订单佣金：扣回尚未因部分退款扣减的剩余佣金。 */
    public int cancelOrderCommission(String orderNo) {
        int count = 0;
        for (var existing : records.byBiz(BIZ_ORDER, orderNo)) {
            var record = records.lock(existing.id());
            if (record == null
                    || record.status() == STATUS_CANCEL
                    || !records.updateStatus(record.id(), record.status(), STATUS_CANCEL)) {
                continue;
            }
            var user = users.lock(record.userId());
            require(user != null, "分销用户不存在");
            var reversal = records.findByBiz(record.userId(), BIZ_ORDER_REFUND, orderNo);
            BigDecimal recalled = reversal == null ? ZERO : reversal.price().negate();
            BigDecimal remaining = record.price().subtract(recalled).max(ZERO);
            deduct(user, record.status() == STATUS_WAIT, remaining);
            count++;
        }
        return count;
    }

    /** 无行快照的历史订单按累计成功退款金额比例扣回佣金。 */
    public int recallOrderCommission(
            String orderNo, BigDecimal refundedAmount, BigDecimal orderTotal) {
        if (orderNo == null
                || refundedAmount == null
                || orderTotal == null
                || refundedAmount.signum() <= 0
                || orderTotal.signum() <= 0) {
            return 0;
        }
        BigDecimal ratioBase = refundedAmount.min(orderTotal);
        return recall(
                orderNo,
                record ->
                        record.price()
                                .multiply(ratioBase)
                                .divide(orderTotal, 2, RoundingMode.DOWN));
    }

    /** 有快照的订单按各行的入账与退款快照核算，其他订单沿用历史规则。 */
    public int recallOrderCommission(
            TradeOrder order, List<AfterSale> history, BigDecimal refundedAmount) {
        var lines = commission.lines(order.id());
        if (lines.isEmpty()) {
            return recallOrderCommission(order.orderNo(), refundedAmount, order.totalAmount());
        }
        var current = orders.findByOrderNo(order.orderNo());
        return recall(
                order.orderNo(),
                record ->
                        commission.recalled(
                                lines, current.items(), history, record.sourceUserLevel()));
    }

    private int recall(String orderNo, Function<BrokerageRecord, BigDecimal> expectedAmount) {
        int count = 0;
        for (var existing : records.byBiz(BIZ_ORDER, orderNo)) {
            var record = records.lock(existing.id());
            if (record == null || record.status() == STATUS_CANCEL) {
                continue;
            }
            BigDecimal expected = expectedAmount.apply(record);
            if (expected.compareTo(record.price()) > 0) {
                throw new IllegalStateException("应扣回佣金超过原实发金额");
            }
            var reversal = records.findByBiz(record.userId(), BIZ_ORDER_REFUND, orderNo);
            BigDecimal recalled = reversal == null ? ZERO : reversal.price().negate();
            BigDecimal delta = expected.subtract(recalled);
            if (delta.signum() <= 0) {
                continue;
            }
            var user = users.lock(record.userId());
            require(user != null, "分销用户不存在");
            var target = deduct(user, record.status() == STATUS_WAIT, delta);
            // 按累计应扣金额记账，包含已转为待追缴的差额，避免退款重放重复挂账。
            BigDecimal next = expected;
            if (reversal == null) {
                records.save(
                        new BrokerageRecord(
                                null,
                                record.userId(),
                                orderNo,
                                BIZ_ORDER_REFUND,
                                "退款扣回佣金",
                                "订单退款累计扣回 " + next.toPlainString(),
                                next.negate(),
                                target.brokeragePrice().add(target.frozenPrice()),
                                STATUS_SETTLED,
                                0,
                                null,
                                record.sourceUserLevel(),
                                record.sourceUserId(),
                                LocalDateTime.now()));
            } else if (!records.updatePrice(
                    reversal.id(),
                    reversal.price(),
                    next.negate(),
                    target.brokeragePrice().add(target.frozenPrice()))) {
                throw new IllegalStateException("佣金扣回累计更新失败");
            }
            count++;
        }
        return count;
    }

    /** 冻结期退款扣原冻结额，已解冻的退款从可用余额扣除，不足部分挂账。 */
    private BrokerageUser deduct(BrokerageUser user, boolean fromFrozen, BigDecimal amount) {
        var frozen = fromFrozen ? amount.min(user.frozenPrice()) : ZERO;
        return users.save(user.adjust(frozen.subtract(amount), frozen.negate()));
    }

    /** 提现申请成功后扣减可用佣金，并写负值佣金记录。 */
    public void deductForWithdraw(Long userId, Long withdrawId, BigDecimal price) {
        var user = users.lock(userId);
        require(user != null && Boolean.TRUE.equals(user.brokerageEnabled()), "分销用户不存在或未开通");
        require(user.brokeragePrice().compareTo(price) >= 0, "可用佣金不足");
        var updated = users.save(user.adjust(price.negate(), ZERO));
        records.save(
                new BrokerageRecord(
                        null,
                        userId,
                        String.valueOf(withdrawId),
                        BIZ_WITHDRAW,
                        "提现申请",
                        "提现申请扣除佣金 " + price.toPlainString(),
                        price.negate(),
                        updated.brokeragePrice().add(updated.frozenPrice()),
                        STATUS_SETTLED,
                        0,
                        null,
                        null,
                        null,
                        LocalDateTime.now()));
    }

    /** 提现驳回返还可用佣金。 */
    public void returnRejectedWithdraw(Long userId, Long withdrawId, BigDecimal price) {
        var user = users.lock(userId);
        require(user != null, "分销用户不存在");
        var updated = users.save(user.adjust(price, ZERO));
        records.save(
                new BrokerageRecord(
                        null,
                        userId,
                        String.valueOf(withdrawId),
                        BIZ_WITHDRAW_REJECT,
                        "提现申请驳回",
                        "提现申请驳回，返还佣金 " + price.toPlainString(),
                        price,
                        updated.brokeragePrice().add(updated.frozenPrice()),
                        STATUS_SETTLED,
                        0,
                        null,
                        null,
                        null,
                        LocalDateTime.now()));
    }

    /** 解冻到期佣金，单条失败不影响其余记录。 */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public int unfreezeDue(int limit) {
        int failed = 0;
        int processed = 0;
        for (var record : records.due(STATUS_WAIT, LocalDateTime.now(), Math.max(limit, 1))) {
            try {
                if (settlement.unfreeze(record.id())) {
                    processed++;
                }
            } catch (RuntimeException error) {
                failed++;
                log.error("佣金解冻失败，记录编号={}", record.id(), error);
                records.deferSettlement(record.id());
            }
        }
        if (failed > 0) {
            throw new ServiceException("佣金已结算 " + processed + " 笔，失败待重试 " + failed + " 笔", 500);
        }
        return processed;
    }

    private BrokerageUserDTO dto(BrokerageUser value, boolean includeProfile) {
        var profile = includeProfile ? members.find(value.id()) : null;
        var bind = value.bindUserId() == null ? null : members.find(value.bindUserId());
        long first = users.countChildren(value.id());
        long second = 0;
        for (Long child : users.childIds(value.id())) {
            second += users.countChildren(child);
        }
        return new BrokerageUserDTO(
                value.id(),
                value.bindUserId(),
                bind == null ? null : bind.nickname(),
                bind == null ? null : bind.avatar(),
                value.brokerageEnabled(),
                value.brokeragePrice(),
                value.frozenPrice(),
                value.recoveryPrice(),
                first,
                second,
                profile == null ? null : profile.nickname(),
                profile == null ? null : profile.avatar(),
                value.bindUserTime(),
                value.brokerageTime());
    }

    private BrokerageRecordDTO recordDto(BrokerageRecord value) {
        return new BrokerageRecordDTO(
                value.id(),
                value.userId(),
                value.bizId(),
                value.bizType(),
                value.title(),
                value.description(),
                value.price(),
                value.totalPrice(),
                value.status(),
                value.frozenDays(),
                value.unfreezeTime(),
                value.sourceUserLevel(),
                value.createTime(),
                value.sourceUserId());
    }

    private void page(int pageNum, int pageSize) {
        require(pageNum >= 1 && pageNum <= 1000000 && pageSize >= 1 && pageSize <= 100, "分页参数不合法");
    }
}
