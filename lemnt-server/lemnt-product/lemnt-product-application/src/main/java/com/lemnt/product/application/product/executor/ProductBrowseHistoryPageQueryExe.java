package com.lemnt.product.application.product.executor;

import com.lemnt.common.domain.model.PageResult;
import com.lemnt.product.application.product.dto.ProductBrowseHistoryDTO;
import com.lemnt.product.application.product.qry.ProductBrowseHistoryPageQry;
import com.lemnt.product.application.product.service.ProductBrowseHistoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * BrowseHistorypage执行器。
 */
@Component
@RequiredArgsConstructor
public class ProductBrowseHistoryPageQueryExe {
    private final ProductBrowseHistoryService service;

    /**
     * 委托领域应用服务完成本次用例。
     */
    public PageResult<ProductBrowseHistoryDTO> execute(ProductBrowseHistoryPageQry value) {
        return service.page(value);
    }
}
