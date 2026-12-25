package com.lemnt.promotion.domain.coupon.model;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.stream.Stream;

/** 管理员预览与发券时必须采用同一份有效模板规则。 */
public final class CouponBatchIssueRules {
    public static final int MAX_MEMBERS = 20;
    public static final int MAX_PER_MEMBER = 10;
    public static final int MAX_COUPONS = 100;

    private CouponBatchIssueRules() {}

    public static boolean available(CouponTemplate template, LocalDateTime now) {
        return template != null
                && template.enabled()
                && "ADMIN".equals(template.takeType())
                && (!"DATE".equals(template.validityType()) || template.validUntil().isAfter(now));
    }

    /** 计数会随其他交易实时变化，不应使已确认的权益规则失效。 */
    public static String fingerprint(CouponTemplate template) {
        try {
            var digest = MessageDigest.getInstance("SHA-256");
            Stream.of(
                            template.id(),
                            template.code(),
                            template.name(),
                            template.kind(),
                            template.threshold(),
                            template.fixedAmount(),
                            template.discountPercent(),
                            template.discountLimit(),
                            template.totalCount(),
                            template.validFrom(),
                            template.validUntil(),
                            template.enabled(),
                            template.description(),
                            template.takeType(),
                            template.takeLimitCount(),
                            template.productScope(),
                            template.productScopeValues(),
                            template.validityType(),
                            template.fixedStartTerm(),
                            template.fixedEndTerm())
                    .forEach(
                            value -> {
                                if (value == null) {
                                    digest.update(ByteBuffer.allocate(4).putInt(-1).array());
                                } else {
                                    var bytes = value.toString().getBytes(StandardCharsets.UTF_8);
                                    digest.update(
                                            ByteBuffer.allocate(4).putInt(bytes.length).array());
                                    digest.update(bytes);
                                }
                            });
            return HexFormat.of().formatHex(digest.digest());
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("无法校验优惠券模板规则", ex);
        }
    }
}
