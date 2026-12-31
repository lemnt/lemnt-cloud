package com.lemnt.order.domain.aftersale.gateway;

public interface FailedGroupLineGateway {
    record Link(long orderItemId, String afterSaleNo, boolean dispatched) {}

    java.util.List<Link> links(long recordId, long orderId);

    boolean neverFulfilled(long orderId);

    boolean frozenLinesKnown(long orderId);

    int bind(long recordId, long orderId, long orderItemId, String afterSaleNo);

    int dispatchOnce(long recordId, long orderItemId);
}
