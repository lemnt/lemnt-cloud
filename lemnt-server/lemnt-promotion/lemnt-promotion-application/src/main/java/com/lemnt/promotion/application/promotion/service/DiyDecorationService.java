package com.lemnt.promotion.application.promotion.service;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.common.domain.model.PageResult;
import com.lemnt.promotion.application.promotion.cmd.DiyPageSaveCmd;
import com.lemnt.promotion.application.promotion.cmd.DiyPropertyCmd;
import com.lemnt.promotion.application.promotion.cmd.DiyTemplateSaveCmd;
import com.lemnt.promotion.application.promotion.dto.AppDiyPageDTO;
import com.lemnt.promotion.application.promotion.dto.AppDiyTemplateDTO;
import com.lemnt.promotion.application.promotion.dto.DiyPageDTO;
import com.lemnt.promotion.application.promotion.dto.DiyReleaseVersionDTO;
import com.lemnt.promotion.application.promotion.dto.DiyTemplateDTO;
import com.lemnt.promotion.application.promotion.qry.DiyPagePageQry;
import com.lemnt.promotion.application.promotion.qry.DiyTemplatePageQry;
import com.lemnt.promotion.domain.promotion.gateway.DiyPageGateway;
import com.lemnt.promotion.domain.promotion.gateway.DiyReleaseGateway;
import com.lemnt.promotion.domain.promotion.gateway.DiyTemplateGateway;
import com.lemnt.promotion.domain.promotion.model.DiyPage;
import com.lemnt.promotion.domain.promotion.model.DiyPageFilter;
import com.lemnt.promotion.domain.promotion.model.DiyRelease;
import com.lemnt.promotion.domain.promotion.model.DiyTemplate;
import com.lemnt.promotion.domain.promotion.model.DiyTemplateFilter;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

/** 装修草稿与发布版本独立：所有写操作先锁定单例发布状态，公开读取只访问已发布快照。 */
@Component
@RequiredArgsConstructor
@Transactional(rollbackFor = Exception.class)
public class DiyDecorationService {
    private static final String INDEX_PAGE = "首页";
    private static final String MY_PAGE = "我的";
    private static final String EMPTY_PROPERTY = "{}";

    private final DiyTemplateGateway templates;
    private final DiyPageGateway pages;
    private final DiyReleaseGateway releases;

    private void require(boolean condition, String message) {
        if (!condition) {
            throw new ServiceException(message, 400);
        }
    }

    private DiyTemplate template(Long id) {
        require(id != null && id > 0, "装修模板编号不合法");
        var value = templates.find(id);
        require(value != null, "装修模板不存在");
        return value;
    }

    private DiyPage page(Long id) {
        require(id != null && id > 0, "装修页面编号不合法");
        var value = pages.find(id);
        require(value != null, "装修页面不存在");
        return value;
    }

    private String name(String value) {
        require(value != null && !value.isBlank() && value.length() <= 100, "名称不能为空且不超过100字");
        return value.trim();
    }

    private List<String> previews(List<String> values) {
        if (values == null) {
            return List.of();
        }
        require(values.size() <= 9, "预览图最多9张");
        require(
                values.stream()
                        .allMatch(item -> item != null && !item.isBlank() && item.length() <= 500),
                "预览图地址不合法");
        return values.stream().map(String::trim).toList();
    }

    private boolean corePage(String name) {
        return INDEX_PAGE.equals(name) || MY_PAGE.equals(name);
    }

    private void uniqueName(Long id, String name) {
        var existing = templates.findByName(name);
        require(existing == null || existing.id().equals(id), "装修模板名称已存在");
    }

    public Long createTemplate(DiyTemplateSaveCmd cmd) {
        releases.lockPublication();
        require(cmd != null && cmd.id() == null, "装修模板参数不合法");
        String name = name(cmd.name());
        uniqueName(null, name);
        var saved =
                templates.save(
                        new DiyTemplate(
                                null,
                                name,
                                null,
                                cmd.remark(),
                                previews(cmd.previewPicUrls()),
                                EMPTY_PROPERTY));
        createDefaultPage(saved, INDEX_PAGE);
        createDefaultPage(saved, MY_PAGE);
        return saved.id();
    }

    private void createDefaultPage(DiyTemplate template, String name) {
        pages.save(
                new DiyPage(
                        null,
                        template.id(),
                        name,
                        "模板【" + template.name() + "】自动创建",
                        List.of(),
                        EMPTY_PROPERTY));
    }

    public Boolean updateTemplate(DiyTemplateSaveCmd cmd) {
        releases.lockPublication();
        require(cmd != null && cmd.id() != null && cmd.id() > 0, "装修模板编号不合法");
        var existing = template(cmd.id());
        String name = name(cmd.name());
        uniqueName(cmd.id(), name);
        templates.save(
                new DiyTemplate(
                        existing.id(),
                        name,
                        existing.usedTime(),
                        cmd.remark(),
                        previews(cmd.previewPicUrls()),
                        existing.property()));
        return true;
    }

    /** 每次发布都生成新的完整不可变版本，包括已经启用模板的再次发布。 */
    public Boolean useTemplate(Long id) {
        releases.lockPublication();
        var draft = template(id);
        DiyPropertyValidator.template(draft.property());
        var draftPages = pages.byTemplateId(id);
        require(draftPages.stream().anyMatch(value -> INDEX_PAGE.equals(value.name())), "装修模板缺少首页");
        require(draftPages.stream().anyMatch(value -> MY_PAGE.equals(value.name())), "装修模板缺少我的页面");
        for (var draftPage : draftPages) {
            DiyPropertyValidator.publishPage(draftPage.property());
        }
        activate(releases.publish(draft, draftPages));
        return true;
    }

    public List<DiyReleaseVersionDTO> versions(Long id) {
        template(id);
        var active = releases.active();
        return releases.versions(id).stream()
                .map(
                        version ->
                                new DiyReleaseVersionDTO(
                                        version.id(),
                                        version.version(),
                                        version.publishedTime(),
                                        active != null && active.id().equals(version.id())))
                .toList();
    }

    /** 回滚只切换已发布版本，保留当前模板、页面草稿及历史版本。 */
    public Boolean rollback(Long id, Long versionId) {
        releases.lockPublication();
        template(id);
        require(versionId != null && versionId > 0, "装修版本编号不合法");
        var version = releases.find(versionId);
        require(version != null && id.equals(version.templateId()), "该模板下的装修版本不存在");
        activate(version);
        return true;
    }

    private void activate(DiyRelease version) {
        releases.activate(version.id());
        templates.markUsed(version.templateId(), LocalDateTime.now());
    }

    public Boolean deleteTemplate(Long id) {
        releases.lockPublication();
        template(id);
        require(!id.equals(releases.activeTemplateId()), "使用中的装修模板不能删除");
        require(releases.versions(id).isEmpty(), "已发布的装修模板不能删除，需保留版本历史");
        pages.deleteByTemplateId(id);
        templates.delete(id);
        return true;
    }

    public DiyTemplateDTO templateDetail(Long id) {
        Long activeTemplateId = releases.activeTemplateId();
        return templateDto(template(id), activeTemplateId);
    }

    public PageResult<DiyTemplateDTO> templatePage(DiyTemplatePageQry qry) {
        requirePage(qry == null ? 0 : qry.pageNum(), qry == null ? 0 : qry.pageSize());
        Long activeTemplateId = releases.activeTemplateId();
        var result =
                templates.page(
                        new DiyTemplateFilter(
                                qry.name(),
                                qry.used(),
                                activeTemplateId,
                                qry.pageNum(),
                                qry.pageSize()));
        return PageResult.of(
                result.getRecords().stream()
                        .map(value -> templateDto(value, activeTemplateId))
                        .toList(),
                result.getTotal());
    }

    public Boolean updateTemplateProperty(DiyPropertyCmd cmd) {
        releases.lockPublication();
        require(cmd != null && cmd.id() != null && cmd.id() > 0, "装修模板编号不合法");
        var existing = template(cmd.id());
        templates.save(
                new DiyTemplate(
                        existing.id(),
                        existing.name(),
                        existing.usedTime(),
                        existing.remark(),
                        existing.previewPicUrls(),
                        DiyPropertyValidator.template(cmd.property())));
        return true;
    }

    public Long createPage(DiyPageSaveCmd cmd) {
        releases.lockPublication();
        require(cmd != null && cmd.id() == null, "装修页面参数不合法");
        var template = template(cmd.templateId());
        String name = name(cmd.name());
        require(pages.findByName(template.id(), name) == null, "模板下页面名称已存在");
        return pages.save(
                        new DiyPage(
                                null,
                                template.id(),
                                name,
                                cmd.remark(),
                                previews(cmd.previewPicUrls()),
                                EMPTY_PROPERTY))
                .id();
    }

    public Boolean updatePage(DiyPageSaveCmd cmd) {
        releases.lockPublication();
        require(cmd != null && cmd.id() != null && cmd.id() > 0, "装修页面编号不合法");
        var existing = page(cmd.id());
        var template = template(cmd.templateId());
        String name = name(cmd.name());
        if (corePage(existing.name())) {
            require(
                    existing.name().equals(name) && existing.templateId().equals(template.id()),
                    "首页和我的页面不能改名或移动");
        }
        var same = pages.findByName(template.id(), name);
        require(same == null || same.id().equals(cmd.id()), "模板下页面名称已存在");
        pages.save(
                new DiyPage(
                        existing.id(),
                        template.id(),
                        name,
                        cmd.remark(),
                        previews(cmd.previewPicUrls()),
                        existing.property()));
        return true;
    }

    public Boolean deletePage(Long id) {
        releases.lockPublication();
        require(id != null && id > 0, "装修页面编号不合法");
        var existing = page(id);
        require(!corePage(existing.name()), "首页和我的页面不能删除");
        pages.delete(id);
        return true;
    }

    public DiyPageDTO pageDetail(Long id) {
        return pageDto(page(id));
    }

    public PageResult<DiyPageDTO> pagePage(DiyPagePageQry qry) {
        requirePage(qry == null ? 0 : qry.pageNum(), qry == null ? 0 : qry.pageSize());
        var result =
                pages.page(
                        new DiyPageFilter(
                                qry.templateId(), qry.name(), qry.pageNum(), qry.pageSize()));
        return PageResult.of(
                result.getRecords().stream().map(this::pageDto).toList(), result.getTotal());
    }

    public Boolean updatePageProperty(DiyPropertyCmd cmd) {
        releases.lockPublication();
        require(cmd != null && cmd.id() != null && cmd.id() > 0, "装修页面编号不合法");
        var existing = page(cmd.id());
        pages.save(
                new DiyPage(
                        existing.id(),
                        existing.templateId(),
                        existing.name(),
                        existing.remark(),
                        existing.previewPicUrls(),
                        DiyPropertyValidator.draftPage(cmd.property())));
        return true;
    }

    public AppDiyTemplateDTO usedTemplate() {
        var active = releases.active();
        return active == null ? null : appTemplate(active, releases.pages(active));
    }

    public AppDiyTemplateDTO appTemplate(Long id) {
        var active = releases.active();
        if (active == null || !active.templateId().equals(id)) {
            throw new ServiceException("装修模板未发布或未启用", 404);
        }
        return appTemplate(active, releases.pages(active));
    }

    public AppDiyPageDTO appPage(Long id) {
        var active = releases.active();
        var page = active == null || id == null ? null : releases.page(active, id);
        if (page == null) {
            throw new ServiceException("装修页面未发布或未启用", 404);
        }
        return new AppDiyPageDTO(page.id(), page.name(), page.property());
    }

    private AppDiyTemplateDTO appTemplate(DiyRelease release, List<DiyPage> pages) {
        String home =
                pages.stream()
                        .filter(page -> INDEX_PAGE.equals(page.name()))
                        .map(DiyPage::property)
                        .findFirst()
                        .orElse(EMPTY_PROPERTY);
        String user =
                pages.stream()
                        .filter(page -> MY_PAGE.equals(page.name()))
                        .map(DiyPage::property)
                        .findFirst()
                        .orElse(EMPTY_PROPERTY);
        return new AppDiyTemplateDTO(
                release.templateId(), release.name(), release.property(), home, user);
    }

    private DiyTemplateDTO templateDto(DiyTemplate value, Long activeTemplateId) {
        return new DiyTemplateDTO(
                value.id(),
                value.name(),
                value.id().equals(activeTemplateId),
                value.usedTime(),
                value.remark(),
                value.previewPicUrls(),
                value.property());
    }

    private DiyPageDTO pageDto(DiyPage value) {
        return new DiyPageDTO(
                value.id(),
                value.templateId(),
                value.name(),
                value.remark(),
                value.previewPicUrls(),
                value.property());
    }

    private void requirePage(int pageNum, int pageSize) {
        require(pageNum >= 1 && pageNum <= 1000000 && pageSize >= 1 && pageSize <= 100, "分页参数不合法");
    }
}
