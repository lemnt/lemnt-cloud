package com.lemnt.promotion.domain.promotion.gateway;

import com.lemnt.promotion.domain.promotion.model.DiyPage;
import com.lemnt.promotion.domain.promotion.model.DiyRelease;
import com.lemnt.promotion.domain.promotion.model.DiyReleaseVersion;
import com.lemnt.promotion.domain.promotion.model.DiyTemplate;

import java.util.List;

/** 发布版本与草稿持久化隔离。所有写入必须先在同一事务中锁定发布状态行。 */
public interface DiyReleaseGateway {
    void lockPublication();

    /** 只读取当前模板编号，供列表/详情状态及删除校验复用。 */
    Long activeTemplateId();

    DiyRelease active();

    DiyRelease find(Long releaseId);

    List<DiyReleaseVersion> versions(Long templateId);

    DiyRelease publish(DiyTemplate template, List<DiyPage> pages);

    void activate(Long releaseId);

    List<DiyPage> pages(DiyRelease release);

    DiyPage page(DiyRelease release, Long pageId);
}
