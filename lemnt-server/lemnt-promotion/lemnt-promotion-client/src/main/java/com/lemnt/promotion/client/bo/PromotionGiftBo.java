package com.lemnt.promotion.client.bo;

import java.io.Serializable;
import java.util.Map;

/**
 * 支付成功后的赠送券请求。
 *
 * @param memberId 会员编号
 * @param orderNo 订单业务编号，作为赠送幂等的一部分
 * @param templateCounts 模板编号到赠送张数，来自订单创建时冻结的营销事实
 */
public record PromotionGiftBo(Long memberId, String orderNo, Map<Long, Integer> templateCounts)
        implements Serializable {
}
