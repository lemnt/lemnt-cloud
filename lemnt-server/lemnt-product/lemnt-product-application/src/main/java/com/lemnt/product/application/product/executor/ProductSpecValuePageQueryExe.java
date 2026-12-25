package com.lemnt.product.application.product.executor;

import com.lemnt.common.domain.model.PageResult;
import com.lemnt.product.application.product.converter.ProductSpecDTOConverter;
import com.lemnt.product.application.product.dto.ProductSpecValueDTO;
import com.lemnt.product.application.product.dto.ProductSpecValueSummaryDTO;
import com.lemnt.product.application.product.qry.ProductSpecValuePageQry;
import com.lemnt.product.domain.product.gateway.ProductSpecValueGateway;
import com.lemnt.product.domain.product.model.ProductCatalogValidation;
import com.lemnt.product.domain.product.model.ProductSpecFilter;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.util.List;

/** 规格字典分页查询。 */
@Component
@RequiredArgsConstructor
public class ProductSpecValuePageQueryExe {
    private final ProductSpecValueGateway productSpecValueGateway;

    /** 分页查询字典，可供规格选择器按关键词筛选。 */
    public PageResult<ProductSpecValueDTO> execute(ProductSpecValuePageQry qry) {
        if (qry == null
                || qry.pageNum() < 1
                || qry.pageNum() > 1000000
                || qry.pageSize() < 1
                || qry.pageSize() > 100) {
            throw new IllegalArgumentException("分页参数不合法");
        }
        if (qry.specId() != null) {
            ProductCatalogValidation.id(qry.specId());
        }
        String name =
                qry.name() == null || qry.name().isBlank()
                        ? null
                        : ProductCatalogValidation.text(qry.name(), 100, "名称");
        var page =
                productSpecValueGateway.page(
                        new ProductSpecFilter(
                                name, qry.specId(), qry.pageNum(), qry.pageSize(), null, null));
        return PageResult.of(
                page.getRecords().stream().map(ProductSpecDTOConverter::value).toList(),
                page.getTotal());
    }

    /** 仅查询明确指定的规格项，数量与预览来自同一次数据库查询。 */
    public List<ProductSpecValueSummaryDTO> summaries(List<Long> specIds) {
        if (specIds == null
                || specIds.isEmpty()
                || specIds.size() > 100
                || specIds.stream().anyMatch(id -> id == null || id <= 0)) {
            throw new IllegalArgumentException("规格编号列表须包含1至100个有效编号");
        }
        return productSpecValueGateway.summaries(specIds.stream().distinct().toList()).stream()
                .map(
                        value ->
                                new ProductSpecValueSummaryDTO(
                                        value.specId(), value.valueCount(), value.previewValues()))
                .toList();
    }
}
