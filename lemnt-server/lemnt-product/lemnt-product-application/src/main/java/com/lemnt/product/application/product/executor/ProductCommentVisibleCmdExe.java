package com.lemnt.product.application.product.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.product.application.product.cmd.ProductCommentVisibleCmd;
import com.lemnt.product.domain.product.gateway.ProductCommentGateway;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** 商品评价显示管理。 */
@Component
@RequiredArgsConstructor
public class ProductCommentVisibleCmdExe {
    private final ProductCommentGateway productCommentGateway;

    /** 显示状态不影响评价正文和评分。 */
    @Transactional(rollbackFor = Exception.class)
    public boolean execute(ProductCommentVisibleCmd cmd) {
        if (cmd == null || cmd.id() == null || cmd.id() <= 0) {
            throw new ServiceException("评价编号不合法", 400);
        }
        if (cmd.visible()) {
            var comment = productCommentGateway.lock(cmd.id());
            if (comment == null) throw new ServiceException("评价不存在", 404);
            if (!comment.buyerSourced()) throw new ServiceException("无会员购买来源的评价仅供后台审计", 409);
        }
        if (!productCommentGateway.visible(cmd.id(), cmd.visible())) {
            throw new ServiceException("评价不存在", 404);
        }
        return true;
    }
}
