package com.lemnt.product.infrastructure.product.mapper;

import com.lemnt.product.infrastructure.product.dataobject.ProductSpuCreateReceiptDO;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface ProductSpuCreateReceiptMapper {
    void createIfAbsent(
            @Param("operatorId") Long operatorId,
            @Param("requestNo") String requestNo,
            @Param("fingerprint") String fingerprint);

    ProductSpuCreateReceiptDO lock(
            @Param("operatorId") Long operatorId, @Param("requestNo") String requestNo);

    int complete(
            @Param("operatorId") Long operatorId,
            @Param("requestNo") String requestNo,
            @Param("resultJson") String resultJson);
}
