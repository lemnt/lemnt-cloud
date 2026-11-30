package com.lemnt.product.client;

import com.lemnt.product.client.bo.StockReservationQueryBo;
import com.lemnt.product.client.dto.ProductBrokeragePriceDTO;
import com.lemnt.product.client.dto.ProductFixedCommissionDTO;
import com.lemnt.product.client.dto.ProductSaleLineDTO;
import com.lemnt.product.client.dto.ProductSkuBriefDTO;
import com.lemnt.product.client.dto.ProductSnapshotDTO;
import com.lemnt.product.client.dto.ProductSpuBriefDTO;
import com.lemnt.product.client.dto.StockReservationDTO;

import java.util.List;

/**
 * 商品目录客户端。
 */
public interface ProductCatalogClient {
    /**
     * 营销管理读取当前商品，包含未上架但尚未删除的目录记录。
     */
    ProductSkuBriefDTO catalogSku(Long skuId);

    List<ProductSkuBriefDTO> catalogSkus(Long spuId);

    List<ProductSkuBriefDTO> skusBySpuIds(List<Long> spuIds);

    ProductSpuBriefDTO findSpu(Long spuId);

    List<ProductSpuBriefDTO> findSpus(List<Long> spuIds);

    /**
     * 按原业务号读取预占事实，供订单核实库存后处理完成状态。
     */
    StockReservationDTO reservationStatus(StockReservationQueryBo query);

    /**
     * 按冻结售后数量回补原已确认库存，原售后号保证幂等。
     */
    void returnStock(String orderNo, String afterSaleNo, Long skuId, Integer quantity);

    /**
     * 查找上架状态。
     */
    ProductSnapshotDTO findOnShelf(Long productId);

    /**
     * 查找批量上架状态。
     */
    List<ProductSnapshotDTO> findOnShelfBatch(List<Long> productIds);

    /** 批量读取已开启固定分佣的 SKU，未配置的固定金额按零返回。 */
    List<ProductFixedCommissionDTO> fixedCommissions(List<Long> skuIds);

    /** 只返回上架商品及上架 SKU 的分佣预估基础。 */
    List<ProductBrokeragePriceDTO> brokeragePrices(Long spuId);

    /**
     * 取消预留。
     */
    void cancelReservation(String reservationNo, Long productId, Integer quantity);

    /**
     * 预留库存。
     */
    boolean reserveStock(String reservationNo, Long productId, Integer quantity);

    /**
     * 释放库存。
     */
    void releaseStock(String reservationNo, Long productId);

    /**
     * 确认库存。
     */
    void confirmStock(String reservationNo, Long productId);

    /**
     * 支付成功后确认销量：按 SKU 累加销量并归集到所属 SPU。
     *
     * <p>幂等：以预占行的 {@code sales_recorded} 标记为去重键，重复调用不会重复计数；
     * 调用方必须传原订单号作为预占键，与 {@link #reserveStock} 使用同一编号。
     * 历史无 SPU 归属的独立 SKU 只确认库存不补造销量主体。
     *
     * @param orderNo 订单业务编号，同时作为预占键
     * @param lines 支付事实中的商品行
     */
    void confirmSales(String orderNo, List<ProductSaleLineDTO> lines);
}
