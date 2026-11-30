package com.lemnt.promotion.client;

import com.lemnt.promotion.client.bo.PromotionLockBo;
import com.lemnt.promotion.client.dto.PromotionLockDTO;

/**
 * 同步冻结原券/活动资源，支付确认与释放也由本库幂等凭证保护。
 */
public interface PromotionLockClient {
    boolean refundApplied(String afterSaleNo);

    PromotionLockDTO lock(PromotionLockBo input);

    PromotionLockDTO confirm(String orderNo);

    void rollback(String orderNo);

    PromotionLockDTO query(String orderNo);

    /**
     * 售后完成后返还该商品行占用的券与活动资源。
     *
     * <p>按 {@code afterSaleNo} 幂等，重复调用不会二次返还；数量与SKU必须来自原售后冻结事实。
     *
     * @param orderNo 原订单编号
     * @param afterSaleNo 售后业务编号，幂等键
     * @param skuId 退款商品SKU编号
     * @param quantity 退款件数
     * @param full 是否整单已退完
     */
    void refund(String orderNo, String afterSaleNo, Long skuId, int quantity, boolean full);
}
