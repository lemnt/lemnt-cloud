package com.lemnt.pay.application.payment.qry;

import java.io.Serializable;
import java.time.LocalDate;

/**
 * 支付统计区间查询。
 *
 * @param from 起始自然日，含
 * @param until 结束自然日，不含；适配器展开为时间边界
 */
public record PaymentStatisticsQry(LocalDate from, LocalDate until) implements Serializable {}
