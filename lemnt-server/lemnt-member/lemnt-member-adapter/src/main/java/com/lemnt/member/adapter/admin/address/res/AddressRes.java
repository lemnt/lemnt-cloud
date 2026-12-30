package com.lemnt.member.adapter.admin.address.res;

import com.lemnt.common.sensitive.utils.DesensitizedUtil;
import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;

/**
 * 地址响应。
 */
@Schema(description = "会员Address响应")
public record AddressRes(
        @Schema(description = "记录编号") Long id,
        @Schema(description = "会员编号") Long memberId,
        @Schema(description = "名称或收件人") String name,
        @Schema(description = "手机号") String mobile,
        @Schema(description = "地区编号") Long areaId,
        @Schema(description = "详细地址") String detailAddress,
        @Schema(description = "是否默认地址") Boolean defaultStatus,
        @Schema(description = "省市区全称，未知或暂不可用时为空") String areaName)
        implements Serializable {
    /** 管理端仅输出脱敏信息，原始履约和结算资料保留在业务层。 */
    public AddressRes {
        mobile = DesensitizedUtil.contact(mobile);
        name = DesensitizedUtil.person(name);
        detailAddress = DesensitizedUtil.hidden(detailAddress);
    }
}
