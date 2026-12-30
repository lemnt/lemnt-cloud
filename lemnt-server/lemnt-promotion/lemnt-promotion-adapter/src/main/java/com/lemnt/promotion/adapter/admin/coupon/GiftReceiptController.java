package com.lemnt.promotion.adapter.admin.coupon;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.common.security.utils.SecurityUtils;
import com.lemnt.promotion.application.coupon.executor.GiftReceiptPageQueryExe;
import com.lemnt.promotion.application.coupon.service.GiftReceiptProcessor;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;

@RestController
@RequestMapping("/mall/admin/reward-gift-receipts")
@RequiredArgsConstructor
public class GiftReceiptController {
    private final GiftReceiptPageQueryExe pages;
    private final GiftReceiptProcessor processor;

    private final com.lemnt.promotion.application.promotion.service.PromotionResourceService
            resources;

    public record Historical(@NotBlank @Size(max = 40) String orderNo) {}

    @PostMapping("/reconcile")
    @RequiresPermissions({"mall:coupon:list", "mall:coupon:issue"})
    public R<Integer> reconcile(@Valid @RequestBody Historical input) {
        return R.ok(resources.reconcileHistoricalGifts(input.orderNo(), operator()));
    }

    public record Row(
            String id,
            String orderNo,
            String memberId,
            String templateId,
            int giftSequence,
            String refundScope,
            String state,
            String reason,
            String couponId,
            int attempts,
            String decision,
            String decisionNote,
            String decisionOperator,
            LocalDateTime updateTime) {}

    public record Decision(@NotBlank String choice, @NotBlank @Size(max = 240) String note) {}

    private static String text(Long id) {
        return id == null ? null : id.toString();
    }

    @GetMapping
    @RequiresPermissions("mall:coupon:list")
    public R<Row> page(
            @RequestParam(required = false) String orderNo,
            @RequestParam(required = false) String state,
            @RequestParam(defaultValue = "1") int pageNum,
            @RequestParam(defaultValue = "20") int pageSize) {
        var result = pages.execute(orderNo, state, pageNum, pageSize);
        return R.page(
                result.getRecords().stream()
                        .map(
                                r ->
                                        new Row(
                                                text(r.id()),
                                                r.orderNo(),
                                                text(r.memberId()),
                                                text(r.templateId()),
                                                r.giftSequence(),
                                                r.refundScope(),
                                                r.state(),
                                                r.reason(),
                                                text(r.couponId()),
                                                r.attempts(),
                                                r.decision(),
                                                r.decisionNote(),
                                                text(r.decisionOperator()),
                                                r.updateTime()))
                        .toList(),
                result.getTotal());
    }

    private static Long operator() {
        Long id = SecurityUtils.getUserId();
        if (id == null || id <= 0) throw new IllegalStateException("缺少操作员身份");
        return id;
    }

    @PostMapping("/{id}/retry")
    @RequiresPermissions({"mall:coupon:list", "mall:coupon:issue"})
    public R<String> retry(@PathVariable long id) {
        return R.ok(processor.retry(id, operator(), false));
    }

    @PostMapping("/{id}/recall")
    @RequiresPermissions({"mall:coupon:list", "mall:coupon:remove"})
    public R<String> recall(@PathVariable long id) {
        return R.ok(processor.retry(id, operator(), true));
    }

    @PostMapping("/{id}/decision")
    @RequiresPermissions({"mall:coupon:list", "mall:coupon:issue"})
    public R<String> decide(@PathVariable long id, @Valid @RequestBody Decision input) {
        return R.ok(processor.decide(id, operator(), input.choice(), input.note()));
    }
}
