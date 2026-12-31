package com.lemnt.order.infrastructure.aftersale.mapper;

import com.lemnt.order.domain.aftersale.gateway.FailedGroupLineGateway;

import org.apache.ibatis.annotations.*;

@Mapper
public interface FailedGroupLineMapper extends FailedGroupLineGateway {
    @Override
    @Select(
            "SELECT order_item_id, after_sale_no, (dispatch_at IS NOT NULL) AS dispatched FROM"
                + " order_failed_group_refund_line WHERE record_id=#{recordId} AND"
                + " order_id=#{orderId} ORDER BY order_item_id")
    java.util.List<Link> links(long recordId, long orderId);

    @Override
    @Select(
            "SELECT EXISTS (SELECT 1 FROM order_info WHERE id=#{orderId} AND shipment_request_no IS"
                + " NULL AND shipped_at IS NULL AND tracking_no IS NULL AND receive_time IS NULL"
                + " AND finish_time IS NULL)")
    boolean neverFulfilled(long orderId);

    @Override
    @Select(
            "SELECT EXISTS(SELECT 1 FROM order_item WHERE order_id=#{orderId}) AND NOT"
                + " EXISTS(SELECT 1 FROM order_item WHERE order_id=#{orderId} AND (pay_amount IS"
                + " NULL OR refunded_quantity IS NULL OR use_point IS NULL OR give_point IS NULL))")
    boolean frozenLinesKnown(long orderId);

    @Override
    @Insert(
            "INSERT INTO"
                + " order_failed_group_refund_line(record_id,order_id,order_item_id,after_sale_no)"
                + " VALUES(#{recordId},#{orderId},#{orderItemId},#{afterSaleNo})")
    int bind(long recordId, long orderId, long orderItemId, String afterSaleNo);

    @Override
    @Update(
            "UPDATE order_failed_group_refund_line SET dispatch_at=CURRENT_TIMESTAMP(3) WHERE"
                + " record_id=#{recordId} AND order_item_id=#{orderItemId} AND dispatch_at IS NULL")
    int dispatchOnce(long recordId, long orderItemId);
}
