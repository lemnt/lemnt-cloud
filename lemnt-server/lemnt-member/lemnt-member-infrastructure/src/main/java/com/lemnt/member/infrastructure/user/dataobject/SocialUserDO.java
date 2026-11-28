package com.lemnt.member.infrastructure.user.dataobject;

import com.lemnt.common.infrastructure.domain.BaseDO;

import com.baomidou.mybatisplus.annotation.TableName;

import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.experimental.Accessors;

/**
 * 会员社交账号绑定数据对象。
 *
 * <p>{@code member_social_user} 为联合主键 (member_id, social_type)，因此不声明 {@code @TableId}，
 * 读写条件必须同时带上两列。
 */
@Data
@EqualsAndHashCode(callSuper = true)
@Accessors(chain = true)
@TableName("member_social_user")
public class SocialUserDO extends BaseDO {

    /**
     * 会员编号，联合主键第一列。
     */
    private Long memberId;

    /**
     * 社交类型编码，联合主键第二列。
     */
    private String socialType;

    /**
     * 社交平台用户标识，同一类型下唯一。
     */
    private String openId;

    /**
     * 社交平台昵称。
     */
    private String nickname;

    /**
     * 社交平台头像地址。
     */
    private String avatar;
}
