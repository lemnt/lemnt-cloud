package com.lemnt.promotion.infrastructure.promotion.dataobject;

import com.baomidou.mybatisplus.annotation.TableName;

import lombok.Data;

/** 页面版本快照，主键为 release_id 与 page_id。 */
@Data
@TableName("promotion_diy_release_page")
public class DiyReleasePageDO {
    private Long releaseId;
    private Long pageId;
    private String name;
    private String remark;
    private String previewPicUrls;
    private String property;
}
