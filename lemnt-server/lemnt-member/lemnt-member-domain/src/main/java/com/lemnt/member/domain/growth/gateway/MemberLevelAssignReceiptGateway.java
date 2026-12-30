package com.lemnt.member.domain.growth.gateway;

/**
 * 等级分配命令回执：独立于用户可见的等级和经验变更流水。
 * 同一会员的读写操作由会员行锁和同一数据库事务串行化。
 */
public interface MemberLevelAssignReceiptGateway {

    /** 返回原操作内容；没有回执时返回 null。 */
    String findAudit(Long memberId, String requestNo);

    /** 登记成功命令，含等级未变更的操作。 */
    void record(Long memberId, String requestNo, String audit);
}
