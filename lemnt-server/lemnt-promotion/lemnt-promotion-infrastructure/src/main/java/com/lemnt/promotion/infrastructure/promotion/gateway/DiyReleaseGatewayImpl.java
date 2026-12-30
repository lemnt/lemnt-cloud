package com.lemnt.promotion.infrastructure.promotion.gateway;

import com.lemnt.promotion.domain.promotion.gateway.DiyReleaseGateway;
import com.lemnt.promotion.domain.promotion.model.DiyPage;
import com.lemnt.promotion.domain.promotion.model.DiyRelease;
import com.lemnt.promotion.domain.promotion.model.DiyReleaseVersion;
import com.lemnt.promotion.domain.promotion.model.DiyTemplate;
import com.lemnt.promotion.infrastructure.promotion.dataobject.DiyPublicationStateDO;
import com.lemnt.promotion.infrastructure.promotion.dataobject.DiyReleaseDO;
import com.lemnt.promotion.infrastructure.promotion.dataobject.DiyReleasePageDO;
import com.lemnt.promotion.infrastructure.promotion.dataobject.DiyStateDO;
import com.lemnt.promotion.infrastructure.promotion.mapper.DiyReleaseMapper;
import com.lemnt.promotion.infrastructure.promotion.mapper.DiyReleasePageMapper;
import com.lemnt.promotion.infrastructure.promotion.mapper.DiyStateMapper;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import org.springframework.stereotype.Component;

import com.alibaba.fastjson2.JSON;
import lombok.RequiredArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

/** 持久化不可变装修快照；当前版本只由单例状态行决定。 */
@Component
@RequiredArgsConstructor
public class DiyReleaseGatewayImpl implements DiyReleaseGateway {
    private final DiyReleaseMapper releases;
    private final DiyReleasePageMapper pages;
    private final DiyStateMapper state;

    @Override
    public void lockPublication() {
        if (state.lockPublication() == null) {
            throw new IllegalStateException("装修发布状态未初始化，请先执行数据库迁移");
        }
        publication();
    }

    private DiyPublicationStateDO publication() {
        var current = state.publicationState();
        if (current == null || Boolean.TRUE.equals(current.getMissingBootstrap())) {
            throw new IllegalStateException("装修发布状态缺失或未初始化，请核对迁移及已发布版本");
        }
        if (current.getReleaseId() != null && current.getExistingTemplateId() == null) {
            throw new IllegalStateException("装修发布指针引用的版本或模板不存在，请先修复数据");
        }
        return current;
    }

    @Override
    public Long activeTemplateId() {
        return publication().getExistingTemplateId();
    }

    @Override
    public DiyRelease active() {
        var current = publication();
        if (current.getReleaseId() == null) {
            return null;
        }
        var row = releases.selectById(current.getReleaseId());
        if (row == null || !current.getExistingTemplateId().equals(row.getTemplateId())) {
            throw new IllegalStateException("装修发布版本不完整，请先修复数据");
        }
        return model(row);
    }

    @Override
    public DiyRelease find(Long releaseId) {
        return model(releases.selectById(releaseId));
    }

    @Override
    public List<DiyReleaseVersion> versions(Long templateId) {
        return releases
                .selectList(
                        Wrappers.<DiyReleaseDO>lambdaQuery()
                                .select(
                                        DiyReleaseDO::getId,
                                        DiyReleaseDO::getVersionNo,
                                        DiyReleaseDO::getPublishedTime)
                                .eq(DiyReleaseDO::getTemplateId, templateId)
                                .orderByDesc(DiyReleaseDO::getVersionNo))
                .stream()
                .map(
                        row ->
                                new DiyReleaseVersion(
                                        row.getId(), row.getVersionNo(), row.getPublishedTime()))
                .toList();
    }

    @Override
    public DiyRelease publish(DiyTemplate template, List<DiyPage> draftPages) {
        var latest =
                releases.selectOne(
                        Wrappers.<DiyReleaseDO>lambdaQuery()
                                .select(DiyReleaseDO::getVersionNo)
                                .eq(DiyReleaseDO::getTemplateId, template.id())
                                .orderByDesc(DiyReleaseDO::getVersionNo)
                                .last("LIMIT 1"));
        var row = new DiyReleaseDO();
        row.setTemplateId(template.id());
        row.setVersionNo(latest == null ? 1 : Math.addExact(latest.getVersionNo(), 1));
        row.setPublishedTime(LocalDateTime.now());
        row.setName(template.name());
        row.setRemark(template.remark());
        row.setPreviewPicUrls(JSON.toJSONString(template.previewPicUrls()));
        row.setProperty(template.property());
        if (releases.insert(row) != 1 || row.getId() == null) {
            throw new IllegalStateException("装修模板版本保存失败");
        }
        for (var draft : draftPages) {
            var page = new DiyReleasePageDO();
            page.setReleaseId(row.getId());
            page.setPageId(draft.id());
            page.setName(draft.name());
            page.setRemark(draft.remark());
            page.setPreviewPicUrls(JSON.toJSONString(draft.previewPicUrls()));
            page.setProperty(draft.property());
            if (pages.insert(page) != 1) {
                throw new IllegalStateException("装修页面版本保存失败");
            }
        }
        return model(row);
    }

    @Override
    public void activate(Long releaseId) {
        // 同一版本重复回滚时 MySQL 可能返回 0 个实际变更行，不视为失败。
        var row = state.selectById(1);
        if (row == null) {
            throw new IllegalStateException("装修发布状态未初始化");
        }
        state.update(
                null,
                Wrappers.<DiyStateDO>lambdaUpdate()
                        .eq(DiyStateDO::getId, 1)
                        .set(DiyStateDO::getReleaseId, releaseId));
    }

    @Override
    public List<DiyPage> pages(DiyRelease release) {
        return pages
                .selectList(
                        Wrappers.<DiyReleasePageDO>lambdaQuery()
                                .eq(DiyReleasePageDO::getReleaseId, release.id())
                                .orderByAsc(DiyReleasePageDO::getPageId))
                .stream()
                .map(row -> model(release, row))
                .toList();
    }

    @Override
    public DiyPage page(DiyRelease release, Long pageId) {
        return model(
                release,
                pages.selectOne(
                        Wrappers.<DiyReleasePageDO>lambdaQuery()
                                .eq(DiyReleasePageDO::getReleaseId, release.id())
                                .eq(DiyReleasePageDO::getPageId, pageId)));
    }

    private DiyRelease model(DiyReleaseDO row) {
        return row == null
                ? null
                : new DiyRelease(
                        row.getId(),
                        row.getTemplateId(),
                        row.getVersionNo(),
                        row.getPublishedTime(),
                        row.getName(),
                        row.getRemark(),
                        JSON.parseArray(row.getPreviewPicUrls(), String.class),
                        row.getProperty());
    }

    private DiyPage model(DiyRelease release, DiyReleasePageDO row) {
        return row == null
                ? null
                : new DiyPage(
                        row.getPageId(),
                        release.templateId(),
                        row.getName(),
                        row.getRemark(),
                        JSON.parseArray(row.getPreviewPicUrls(), String.class),
                        row.getProperty());
    }
}
