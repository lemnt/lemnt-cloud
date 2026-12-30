package com.lemnt.product.application.product.service;

import com.lemnt.product.domain.product.gateway.ProductSpuGateway;
import com.lemnt.product.domain.product.model.ProductRelationSpu;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** 会员的名称、图片和最低价同 SQL 判断可见性；后台可单独查看非公开商品的留存关系。 */
final class ProductRelationProjection {
    private ProductRelationProjection() {}

    static Map<Long, ProductRelationSpu> load(
            ProductSpuGateway gateway, List<Long> ids, boolean memberView) {
        var visible = gateway.publicRelations(ids);
        if (memberView) return visible;
        var all = new HashMap<>(visible);
        for (var spu : gateway.findSpus(ids)) {
            all.putIfAbsent(
                    spu.id(), new ProductRelationSpu(spu.id(), spu.name(), spu.image(), null));
        }
        return all;
    }
}
