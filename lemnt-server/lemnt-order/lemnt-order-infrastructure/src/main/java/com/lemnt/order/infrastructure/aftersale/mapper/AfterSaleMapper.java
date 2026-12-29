package com.lemnt.order.infrastructure.aftersale.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.lemnt.order.domain.aftersale.model.AfterSaleFilter;
import com.lemnt.order.domain.aftersale.model.AfterSaleStatusCount;
import com.lemnt.order.domain.aftersale.model.AfterSaleSummary;
import com.lemnt.order.infrastructure.aftersale.dataobject.AfterSaleDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

/**
 * 售后单持久化与汇总查询。
 */
@Mapper
public interface AfterSaleMapper extends BaseMapper<AfterSaleDO> {
    /** 分页读取订单及其下单时的商品快照。 */
    Page<AfterSaleDO> pageWithOrder(Page<AfterSaleDO> page, @Param("filter") AfterSaleFilter filter);

    /** 按售后单号查询。 */
    AfterSaleDO byNo(@Param("no") String no);

    /** 查询订单对应的全部有效售后。 */
    List<AfterSaleDO> byOrder(@Param("orderNo") String orderNo);

    /** 复用同一订单的幂等申请。 */
    AfterSaleDO byRequest(@Param("orderNo") String orderNo, @Param("requestNo") String requestNo);

    /**
     * 锁定业务单号对应的售后。
     */
    AfterSaleDO lockByNo(@Param("no") String no);

    /** 分组统计所有售后状态，忽略页签和分页。 */
    List<AfterSaleStatusCount> statusCounts(@Param("filter") AfterSaleFilter filter);

    /** 按售后列表条件汇总，不分页。 */
    AfterSaleSummary summary(@Param("filter") AfterSaleFilter filter);

    /** 使用唯一索引检查当前是否有进行中的售后。 */
    boolean activeRefund(@Param("orderNo") String orderNo);

    /** 查询已退款事实，供订单展示部分退款标识。 */
    boolean hasRefunded(@Param("orderNo") String orderNo);
}
