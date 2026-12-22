package com.lemnt.promotion.client;

import com.lemnt.promotion.client.bo.ActivityPriceBo;
import com.lemnt.promotion.client.bo.PromotionCalculateBo;
import com.lemnt.promotion.client.dto.ActivityQuoteDTO;
import com.lemnt.promotion.client.dto.PromotionQuoteDTO;
import com.lemnt.promotion.client.exception.SeckillSoldOutException;

/**
 * 营销只生成新报价，已提交订单使用自身冻结结果，重试不重新定价。
 */
public interface PromotionCalcClient {
    PromotionQuoteDTO calculate(PromotionCalculateBo input);

    /** 报价售罄与冻结售罄使用同一业务异常，其他资格限制按请求错误返回。 */
    ActivityQuoteDTO priceActivity(ActivityPriceBo input)
            throws SeckillSoldOutException, IllegalArgumentException;
}
