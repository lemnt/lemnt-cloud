package com.lemnt.member.adapter.admin.user.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.io.Serializable;
import java.util.List;

@Schema(description = "批量迁组，任一原分组改变时不写入任何会员")
public record BatchGroupAssignReq(
        @Schema(description = "目标分组，不允许批量清空") @NotNull @Positive Long groupId,
        @Schema(description = "勾选的会员及选择时原分组，最多20人") @NotEmpty @Size(max = 20)
                List<@Valid @NotNull Selected> members)
        implements Serializable {
    @Schema(description = "选中的会员")
    public record Selected(
            @Schema(description = "会员编号") @NotNull @Positive Long memberId,
            @Schema(description = "选择时原分组，为空表示尚未分组") @Positive Long expectedGroupId)
            implements Serializable {}
}
