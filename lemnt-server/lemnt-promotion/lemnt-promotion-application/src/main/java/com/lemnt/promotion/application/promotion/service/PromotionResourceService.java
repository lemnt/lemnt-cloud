package com.lemnt.promotion.application.promotion.service;

import com.lemnt.common.core.utils.JsonUtils;
import com.lemnt.promotion.application.coupon.service.CouponLifecycleService;
import com.lemnt.promotion.application.coupon.service.GiftObligationService;
import com.lemnt.promotion.application.promotion.cmd.CombinationRecordCreateCmd;
import com.lemnt.promotion.client.bo.PromotionLockBo;
import com.lemnt.promotion.client.dto.PromotionLockDTO;
import com.lemnt.promotion.domain.coupon.gateway.CouponGateway;
import com.lemnt.promotion.domain.coupon.gateway.CouponTemplateGateway;
import com.lemnt.promotion.domain.coupon.model.CouponOrderReference;
import com.lemnt.promotion.domain.order.gateway.PromotionOrderGateway;
import com.lemnt.promotion.domain.order.model.PromotionOrderResources;
import com.lemnt.promotion.domain.promotion.gateway.CombinationRecordGateway;
import com.lemnt.promotion.domain.promotion.gateway.PromotionResourceReceiptGateway;
import com.lemnt.promotion.domain.promotion.model.CombinationRecord;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.util.Locale;
import java.util.Objects;
import java.util.Set;

/**
 * 资源锚点及各动作凭证与本库券/活动写入同事务，终止凭证防止延迟锁定。
 */
@Component
@RequiredArgsConstructor
@Transactional(rollbackFor = Exception.class, isolation = Isolation.READ_COMMITTED)
public class PromotionResourceService {
    private final PromotionOrderGateway orders;
    private final GiftObligationService giftObligations;
    private final PromotionResourceReceiptGateway receipts;
    private final CouponGateway coupons;
    private final CouponTemplateGateway templates;
    private final CouponLifecycleService couponLifecycle;
    private final SeckillStockService seckill;
    private final PointActivityManagementService point;
    private final BargainActivityManagementService bargain;
    private final BargainRecordService bargainRecords;
    private final CombinationRecordService combination;
    private final CombinationRecordGateway combinationRecords;

    public PromotionLockDTO lock(PromotionLockBo input) {
        if (input == null) throw new IllegalArgumentException("资源冻结请求不能为空");
        var plan = plan(input.orderNo());
        if (!frozen(plan).equals(input)) throw new IllegalStateException("资源请求与原订单不一致");
        fence(plan);
        if (has("rollback", plan.orderNo())) return state(plan);
        if (has("lock", plan.orderNo())) return state(plan);
        if (!Set.of("RESERVING", "PENDING_PAYMENT").contains(plan.status()))
            throw new IllegalStateException("订单状态不允许首次冻结资源");
        if (plan.couponId() != null) {
            var coupon = coupons.coupon(plan.memberId(), plan.couponId(), true);
            var now = templates.now();
            if (coupon == null
                    || giftObligations.recalling(coupon)
                    || coupon.terms() == null
                    || !"AVAILABLE".equals(coupon.status())
                    || now.isBefore(coupon.terms().validFrom())
                    || !now.isBefore(coupon.terms().validUntil())) {
                throw new IllegalStateException("原优惠券不可锁定；存量冻结资源缺失凭证时须先审核迁移");
            }
            coupons.lockCoupon(plan.memberId(), plan.couponId(), plan.orderNo());
        }
        if ("COMBINATION".equals(plan.activityType())) {
            if (plan.lines().size() != 1) throw new IllegalStateException("拼团订单商品行不唯一");
            var line = plan.lines().get(0);
            combination.reserve(new CombinationRecordCreateCmd(plan.memberId(), line.spuId(),
                    plan.activityId(), plan.headId(), line.skuId(), line.quantity()),
                    plan.orderId(), plan.activityPrice());
        } else if ("SECKILL".equals(plan.activityType())) {
            if (plan.lines().size() != 1) throw new IllegalStateException("秒杀订单商品行不唯一");
            var line = plan.lines().get(0);
            seckill.reserve(plan.orderNo(), plan.memberId(), plan.activityId(), line.skuId(), line.quantity());
        } else if (plan.activityType() != null) {
            for (var line : plan.lines())
                decrease(plan.activityType(), plan.activityId(), line.skuId(), line.quantity());
            if ("BARGAIN".equals(plan.activityType()))
                bargainRecords.bindOrder(plan.activityRecordId(), plan.orderId());
        }
        action("lock", plan);
        return state(plan);
    }

    public PromotionLockDTO confirm(String no) {
        var plan = plan(no);
        fence(plan);
        if (has("paid", no)) return state(plan);
        // 消息只允许在订单事务提交后核销，迟到的关单与支付共享资源锁。
        if (has("rollback", no)
                || !has("lock", no)
                || !Set.of("PAID", "SHIPPED", "COMPLETED").contains(plan.status()))
            throw new IllegalStateException("支付资源前置状态未完成或订单已关闭");
        if (plan.couponId() != null) {
            var coupon = coupons.byOrderNo(no);
            if (coupon == null
                    || !plan.memberId().equals(coupon.memberId())
                    || !plan.couponId().equals(coupon.id()))
                throw new IllegalStateException("原订单券绑定缺失");
        }
        couponLifecycle.useCoupon(no);
        if ("COMBINATION".equals(plan.activityType()) && recordId(plan) == null) {
            if (plan.lines().size() != 1) throw new IllegalStateException("拼团订单商品行不唯一");
            var line = plan.lines().get(0);
            combination.confirm(plan.memberId(), plan.activityId(), plan.orderId(),
                    line.skuId(), line.quantity(), plan.activityPrice());
        }
        giftObligations.register(plan, false, null);
        action("paid", plan);
        return state(plan);
    }

    /** Late/repeated delivery may only seed real paid order facts, never new caller supplied gifts. */
    public void verifyPaidGifts(Long memberId, String no, java.util.Map<Long, Integer> claims) {
        var plan = plan(no);
        if (!Objects.equals(memberId, plan.memberId()) || !Objects.equals(claims, plan.giftCounts()))
            throw new IllegalStateException("赠券请求与原支付订单不一致");
        reconcilePaidSnapshot(plan, 0L);
    }

    /** Audit one known order only. Never accepts caller-supplied identities, quantities or terms. */
    public int reconcileHistoricalGifts(String no, long operator) {
        if (operator <= 0 || no == null || no.isBlank() || no.length() > 40)
            throw new IllegalArgumentException("缺少原订单号或核对人");
        var plan = plan(no.trim());
        reconcilePaidSnapshot(plan, operator);
        return plan.giftCounts().values().stream().mapToInt(Integer::intValue).sum();
    }

    private void reconcilePaidSnapshot(PromotionOrderResources plan, long source) {
        if (!Set.of("PAID", "SHIPPED", "COMPLETED", "REFUNDED").contains(plan.status()))
            throw new IllegalStateException("原订单并非已支付订单");
        fence(plan);
        if (!has("paid", plan.orderNo()) || has("rollback", plan.orderNo()))
            throw new IllegalStateException("原支付权益尚未核销");
        // A missing row on a post-PAID replay predates this ledger. Preserve existing LIVE rows.
        giftObligations.register(plan, false, source);
    }

    public void rollback(String no) {
        var plan = plan(no);
        fence(plan);
        if (!"CLOSED".equals(plan.status())) throw new IllegalStateException("仅已关闭订单可释放营销资源");
        if (has("paid", no)) throw new IllegalStateException("订单已核销支付资源，不能按关单释放");
        if (has("rollback", no)) return;
        if (has("lock", no)) {
            if ("COMBINATION".equals(plan.activityType())) {
                combination.cancel(plan.memberId(), plan.activityId(), plan.orderId());
            } else if ("SECKILL".equals(plan.activityType())) {
                if (plan.lines().size() != 1) throw new IllegalStateException("秒杀订单商品行不唯一");
                var line = plan.lines().get(0);
                seckill.release(plan.orderNo(), plan.memberId(), plan.activityId(), line.skuId(), line.quantity());
            } else {
                for (var line : plan.lines())
                    restore(plan.activityType(), plan.activityId(), line.skuId(), line.quantity());
                if ("BARGAIN".equals(plan.activityType()))
                    bargainRecords.releaseOrder(plan.activityRecordId(), plan.orderId());
            }
            var coupon = coupons.byOrderNo(no);
            if (coupon != null)
                coupons.releaseCoupon(new CouponOrderReference(plan.memberId(), coupon.id(), no));
        }
        action("rollback", plan);
    }

    @Transactional(readOnly = true)
    public boolean combinationFulfillable(Long memberId, Long activityId, Long orderId, Long recordId) {
        return combination.combinationFulfillable(memberId, activityId, orderId, recordId);
    }

    public boolean refundApplied(String afterSaleNo) {
        return receipts.existsByBizKey(afterSaleNo, "AFTER_SALE");
    }

    /** 已成团保留成交事实，仍在进行中的记录需由全退事件撤销。 */
    public boolean combinationReleased(Long memberId, Long activityId, Long orderId) {
        var record = combinationRecords.participation(memberId, activityId, orderId);
        return record != null && (record.status() == 1 || record.status() == 2);
    }

    public PromotionLockDTO query(String no) {
        var plan = plan(no);
        receipts.matchSnapshot(no, snapshot(plan));
        return state(plan);
    }

    /**
     * 已冻结售后按行回补活动库存，商品库存和会员积分由各自服务处理。
     */
    public void refund(String no, String afterSaleNo, Long skuId, int quantity, boolean full) {
        // 先核实原售后，再持有本地资源锁，避免在持锁时等待跨服务回读。
        if (!orders.matchesRefund(no, afterSaleNo, skuId, quantity, full))
            throw new IllegalArgumentException("售后请求与原冻结事实不一致");
        var plan = plan(no);
        fence(plan);
        if (!has("paid", no)) throw new IllegalStateException("原支付权益尚未处理，请重试售后事件");
        if (quantity < 1
                || plan.lines().stream()
                        .noneMatch(l -> skuId.equals(l.skuId()) && quantity <= l.quantity()))
            throw new IllegalArgumentException("售后行不属于原资源计划");
        // 旧版本可能只写了售后回执。全退重放先核实退团，券与库存仍只按售后号返还一次。
        if (full && "COMBINATION".equals(plan.activityType())) {
            var record = combinationRecords.participation(plan.memberId(), plan.activityId(), plan.orderId());
            if (record == null) throw new IllegalStateException("原订单参团记录缺失");
            combination.leave(record);
        }
        // Register/cancel the promise atomically; no coupon issuance or external calls on the refund path.
        giftObligations.register(plan, true, 0L);
        if (receipts.exists(no, afterSaleNo, "AFTER_SALE")) return;
        restore(plan.activityType(), plan.activityId(), skuId, quantity);
        if (full) couponLifecycle.returnUsedCoupon(no);
        receipts.record(no, afterSaleNo, "AFTER_SALE", snapshot(plan));
    }

    public PromotionOrderResources plan(String no) {
        var plan = orders.resources(no);
        if (plan == null
                || !Objects.equals(no, plan.orderNo())
                || plan.orderId() == null
                || plan.memberId() == null
                || plan.lines() == null
                || plan.lines().isEmpty()) throw new IllegalStateException("原订单资源快照缺失");
        return plan;
    }

    private PromotionLockBo frozen(PromotionOrderResources p) {
        return new PromotionLockBo(
                p.orderId(),
                p.orderNo(),
                p.memberId(),
                p.couponId(),
                p.activityType(),
                p.activityId(),
                p.activityRecordId(),
                p.headId(),
                p.lines().stream()
                        .map(v -> new PromotionLockBo.Line(v.spuId(), v.skuId(), v.quantity()))
                        .toList());
    }

    /**
     * 以已有动作的资源快照校验本次请求，拦截订单事实变化后到达的迟到锁定或核销。
     */
    private void fence(PromotionOrderResources plan) {
        String snapshot = snapshot(plan);
        receipts.lockOrder(plan.orderNo(), snapshot);
        receipts.matchSnapshot(plan.orderNo(), snapshot);
    }

    private String snapshot(PromotionOrderResources plan) {
        return JsonUtils.toJsonStr(frozen(plan));
    }

    private boolean has(String action, String no) {
        return receipts.exists(no, no, action.toUpperCase(Locale.ROOT));
    }

    private void action(String action, PromotionOrderResources plan) {
        receipts.record(
                plan.orderNo(), plan.orderNo(), action.toUpperCase(Locale.ROOT), snapshot(plan));
    }

    private PromotionLockDTO state(PromotionOrderResources plan) {
        String status =
                has("rollback", plan.orderNo())
                        ? "RELEASED"
                        : has("paid", plan.orderNo())
                                ? "PAID"
                                : has("lock", plan.orderNo()) ? "LOCKED" : "NOT_LOCKED";
        return new PromotionLockDTO(plan.orderNo(), status, recordId(plan));
    }

    private Long recordId(PromotionOrderResources plan) {
        if (!"COMBINATION".equals(plan.activityType())) return plan.activityRecordId();
        var record = combinationRecords.participation(plan.memberId(), plan.activityId(), plan.orderId());
        return record == null || record.status() == CombinationRecord.RESERVED ? null : record.id();
    }

    /** 同一会员允许多次参团，只按订单绑定定位本次权益。 */


    private void decrease(String type, Long id, Long sku, int quantity) {
        switch (type) {
            case "SECKILL" -> seckill.decreaseStock(id, sku, quantity);
            case "POINT" -> point.decreaseStock(id, sku, quantity);
            case "BARGAIN" -> bargain.decreaseStock(id, quantity);
            case "COMBINATION" -> {}
            default -> throw new IllegalStateException("未知活动类型");
        }
    }

    private void restore(String type, Long id, Long sku, int quantity) {
        if (type == null) return;
        switch (type) {
            case "SECKILL" -> seckill.increaseStock(id, sku, quantity);
            case "POINT" -> point.increaseStock(id, sku, quantity);
            case "BARGAIN" -> bargain.increaseStock(id, quantity);
            case "COMBINATION" -> {}
            default -> throw new IllegalStateException("未知活动类型");
        }
    }
}
