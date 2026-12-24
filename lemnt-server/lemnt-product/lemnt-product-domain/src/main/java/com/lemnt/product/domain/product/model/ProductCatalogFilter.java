package com.lemnt.product.domain.product.model;

/** 商品管理查询过滤。名称旧契约保持不变，通用关键词匹配名称、编码或精确编号。 */
public record ProductCatalogFilter(
        String name,
        String status,
        int offset,
        int limit,
        Long categoryId,
        Long brandId,
        ProductStockStatus stockStatus,
        String keyword,
        Long keywordId) {

    public ProductCatalogFilter(
            String name,
            String status,
            int offset,
            int limit,
            Long categoryId,
            Long brandId,
            ProductStockStatus stockStatus) {
        this(name, status, offset, limit, categoryId, brandId, stockStatus, null);
    }

    public ProductCatalogFilter(
            String name,
            String status,
            int offset,
            int limit,
            Long categoryId,
            Long brandId,
            ProductStockStatus stockStatus,
            String keyword) {
        this(
                name,
                status,
                offset,
                limit,
                categoryId,
                brandId,
                stockStatus,
                keyword,
                exactId(keyword));
    }

    private static Long exactId(String keyword) {
        if (keyword == null || !keyword.matches("[1-9][0-9]{0,18}")) {
            return null;
        }
        try {
            return Long.valueOf(keyword);
        } catch (NumberFormatException ignored) {
            // 超出 Long 的数字编码仍然作为普通编码查找，不转换为编号。
            return null;
        }
    }
}
