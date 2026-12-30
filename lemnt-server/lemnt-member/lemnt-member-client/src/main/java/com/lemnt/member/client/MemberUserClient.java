package com.lemnt.member.client;

import com.lemnt.member.client.dto.MemberContactLabelDTO;
import com.lemnt.member.client.dto.MemberLoginInfoDTO;
import com.lemnt.member.client.dto.MemberUserDTO;

import java.util.List;

/** 会员资料及认证中心专用登录资料读取契约，不处理令牌。 */
public interface MemberUserClient {

    /**
     * 根据会员编号查询基础资料。
     *
     * @param memberId 会员编号
     * @return 会员基础资料；会员不存在时返回 null
     */
    MemberUserDTO getByMemberId(Long memberId);

    /** 按手机号读取认证中心所需的登录资料，会员不存在时返回 null。 */
    MemberLoginInfoDTO getByMobile(String mobile);

    /** 查询会员已绑定的微信小程序 openid，未绑定时返回 null。 */
    String getWechatOpenId(Long memberId);

    /** 认证成功后记录登录时间，失败不能作为成功登录返回。 */
    default void recordLogin(Long memberId) {
        recordLogin(memberId, null);
    }

    /** 同时写入本次连接IP，未知保持空。 */
    void recordLogin(Long memberId, String loginIp);

    /** 界面标签：每批最多 100 个编号，不读取等级、积分、电话或登录信息。 */
    List<MemberContactLabelDTO> contactLabels(List<Long> ids);

    /** 昵称字面包含匹配，最多 201 个候选；第 201 个表示需缩小检索范围。 */
    List<Long> contactNicknameIds(String keyword);
}
