package com.lemnt.promotion.application.promotion.service;

import com.lemnt.promotion.domain.promotion.gateway.FailedGroupDispatchGateway;
import com.lemnt.promotion.domain.promotion.gateway.FailedGroupTaskGateway;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.UUID;

/** 各 SQL 步骤独立提交，RPC 不占营销事务；重启后凭数据库时间重领。 */
@Component
@RequiredArgsConstructor
public class FailedGroupDispatchService {
    private final FailedGroupTaskGateway tasks;
    private final FailedGroupDispatchGateway orders;
    private static final Set<String> WAIT =
            Set.of("WAIT_ORDER", "WAIT_APPROVAL", "WAIT_FUNDS", "WAIT_EFFECTS", "NEXT_LINE");
    private static final Set<String> REVIEW =
            Set.of(
                    "REVIEW_PROOF",
                    "REVIEW_ORDER",
                    "REVIEW_FULFILLED",
                    "REVIEW_PAYMENT",
                    "REVIEW_SNAPSHOT",
                    "REVIEW_EXISTING",
                    "REVIEW_DECISION",
                    "REVIEW_LINE",
                    "REVIEW_DISPATCH");

    public void execute() {
        int errors = 0;
        for (long id : tasks.due()) {
            var lease = UUID.randomUUID().toString();
            if (tasks.claim(id, lease) != 1) continue;
            try {
                // 不下发金额，也不把“尚未成团”当作失败事实。
                var result = orders.advance(id, lease);
                if ("DONE".equals(result)) tasks.finish(id, lease, "DONE", "DONE", 0);
                else if (result != null && WAIT.contains(result))
                    tasks.finish(id, lease, "WAITING", result, "NEXT_LINE".equals(result) ? 1 : 60);
                else if (result != null && REVIEW.contains(result))
                    tasks.finish(id, lease, "REVIEW", result, 0);
                else throw new IllegalStateException("未知的订单任务回执");
            } catch (RuntimeException ex) {
                tasks.failed(id, lease);
                errors++;
            }
        }
        // 不记录租约、远端参数或敏感业务数据。
        if (errors > 0) throw new IllegalStateException("失败团售后投递需重试：" + errors);
    }
}
