package com.lemnt.product.application.product.executor;

import com.lemnt.product.application.product.cmd.ProductCommentReplyCmd;
import com.lemnt.product.application.product.converter.ProductCommentDTOConverter;
import com.lemnt.product.application.product.dto.ProductCommentDTO;
import com.lemnt.product.application.product.service.ProductCommentService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 商家回复执行器。
 */
@Component
@RequiredArgsConstructor
public class ProductCommentReplyCmdExe {
    private final ProductCommentService productCommentService;

    /**
     * 执行评价写入并返回应用结果。
     */
    public ProductCommentDTO execute(ProductCommentReplyCmd value) {
        return ProductCommentDTOConverter.toDTO(productCommentService.reply(value));
    }
}
