package com.lemnt.product.domain.product.model;

import java.io.Serializable;
import java.util.HashSet;
import java.util.List;

/** 面向消费者的有序参数快照；仅作说明，不参与 SKU 组合、售价或订单权益。 */
public record ProductParameter(String name, String value) implements Serializable {
    public ProductParameter {
        if (name == null || value == null) throw new IllegalArgumentException("商品参数名和值不能为空");
        name = name.strip();
        value = value.strip();
        if (name.isEmpty() || name.length() > 40 || value.isEmpty() || value.length() > 200)
            throw new IllegalArgumentException("商品参数名限 1 至 40 字，参数值限 1 至 200 字");
    }

    /** null 表示旧客户端未提供；显式空数组清空；顺序即显示顺序。 */
    public static List<ProductParameter> checked(List<ProductParameter> parameters) {
        if (parameters == null) return null;
        if (parameters.size() > 30) throw new IllegalArgumentException("最多填写 30 个商品参数");
        var seen = new HashSet<String>();
        for (var parameter : parameters) {
            if (parameter == null || !seen.add(parameter.name()))
                throw new IllegalArgumentException("商品参数为空或名称重复");
        }
        return List.copyOf(parameters);
    }
}
