package com.lemnt.product.application.product.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.product.application.product.cmd.ProductCommentSelfCreateCmd;

import org.springframework.stereotype.Component;

/** 保留旧接口以便客户端迁移，不再替会员创作评价。旧行只供后台审计。 */
@Component
public class ProductCommentSelfCreateCmdExe {
    public Long execute(ProductCommentSelfCreateCmd ignored) {
        throw new ServiceException("后台自评已停用；买家请从本人订单评价", 410);
    }
}
