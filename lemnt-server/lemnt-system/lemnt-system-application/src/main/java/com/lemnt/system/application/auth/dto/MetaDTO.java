package com.lemnt.system.application.auth.dto;

import com.lemnt.common.core.constant.Constants;
import org.apache.commons.lang3.StringUtils;

import lombok.Data;

import java.io.Serial;
import java.io.Serializable;

/**
 * 路由显示信息
 *
 * @author wangxx
 */
@Data
public class MetaDTO implements Serializable {
    @Serial private static final long serialVersionUID = 5294520182945761933L;

    /**
     * 设置该路由在侧边栏和面包屑中展示的名字
     */
    private String title;

    /**
     * 设置该路由的图标，对应路径src/assets/icons/svg
     */
    private String icon;

    /**
     * 设置为true，则不会被 <keep-alive>缓存
     */
    private boolean noCache;

    /**
     * 内链地址（http(s)://开头）
     */
    private String link;

    public MetaDTO() {}

    public MetaDTO(String title, String icon) {
        this.title = title;
        this.icon = icon;
    }

    public MetaDTO(String title, String icon, boolean noCache) {
        this.title = title;
        this.icon = icon;
        this.noCache = noCache;
    }

    public MetaDTO(String title, String icon, String link) {
        this.title = title;
        this.icon = icon;
        this.link = link;
    }

    public MetaDTO(String title, String icon, boolean noCache, String link) {
        this.title = title;
        this.icon = icon;
        this.noCache = noCache;
        if (StringUtils.startsWithAny(link, Constants.HTTP, Constants.HTTPS)) {
            this.link = link;
        }
    }
}
