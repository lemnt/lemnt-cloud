package com.lemnt.member.infrastructure.growth.gateway;

import com.lemnt.member.domain.growth.gateway.MemberSignRecordGateway;
import com.lemnt.member.domain.growth.model.SignRecord;
import com.lemnt.member.domain.growth.model.SignRecordPageFilter;
import com.lemnt.member.infrastructure.growth.converter.SignRecordConverter;
import com.lemnt.member.infrastructure.growth.dataobject.SignRecordDO;
import com.lemnt.member.infrastructure.growth.mapper.MemberSignRecordMapper;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.time.LocalDate;
import java.util.List;

/**
 * member_sign_in_record 表持久化实现。
 */
@Component
@RequiredArgsConstructor
public class MemberSignRecordGatewayImpl implements MemberSignRecordGateway {

    private final MemberSignRecordMapper memberSignRecordMapper;

    /**
     * 签到日期。
     */
    @Override
    public SignRecord signDate(Long memberId, LocalDate date) {
        return SignRecordConverter.toEntity(signDateRow(memberId, date));
    }

    /**
     * 最近一次签到。
     */
    @Override
    public SignRecord lastSign(Long memberId) {
        return SignRecordConverter.toEntity(lastSignRow(memberId));
    }

    /**
     * 签到保存。
     */
    @Override
    public Long signSave(SignRecord value) {
        var row = SignRecordConverter.toDO(value);
        memberSignRecordMapper.insert(row);
        return row.getId();
    }

    /**
     * 查询签到记录。
     */
    @Override
    public List<SignRecord> signs(Long memberId, int offset, int limit) {
        return signsRow(memberId, offset, limit).stream()
                .map(SignRecordConverter::toEntity)
                .toList();
    }

    /**
     * 签到数量。
     */
    @Override
    public long signCount(Long memberId) {
        return signCountRow(memberId);
    }

    /**
     * 查询签到记录。
     */
    @Override
    public List<SignRecord> signs(SignRecordPageFilter f) {
        return memberSignRecordMapper.signsPage(f).stream()
                .map(SignRecordConverter::toEntity)
                .toList();
    }

    /**
     * 查询签到记录数量。
     */
    @Override
    public long signsCount(SignRecordPageFilter f) {
        return memberSignRecordMapper.signsCount(f);
    }

    /**
     * 签到日期。
     */
    private SignRecordDO signDateRow(Long memberId, LocalDate date) {
        return memberSignRecordMapper.selectOne(
                Wrappers.<SignRecordDO>lambdaQuery()
                        .eq(SignRecordDO::getUserId, memberId)
                        .eq(SignRecordDO::getSignDate, date));
    }

    /**
     * 最近一次签到。
     */
    private SignRecordDO lastSignRow(Long memberId) {
        return memberSignRecordMapper.selectOne(
                Wrappers.<SignRecordDO>lambdaQuery()
                        .eq(SignRecordDO::getUserId, memberId)
                        .orderByDesc(SignRecordDO::getSignDate)
                        .last("LIMIT 1"));
    }

    /**
     * 查询签到记录。
     */
    private List<SignRecordDO> signsRow(Long memberId, int offset, int limit) {
        return memberSignRecordMapper
                .selectPage(
                        new Page<>((long) offset / limit + 1, limit, false),
                        Wrappers.<SignRecordDO>lambdaQuery()
                                .eq(SignRecordDO::getUserId, memberId)
                                .orderByDesc(SignRecordDO::getId))
                .getRecords();
    }

    /**
     * 签到数量。
     */
    private long signCountRow(Long memberId) {
        return memberSignRecordMapper.selectCount(
                Wrappers.<SignRecordDO>lambdaQuery().eq(SignRecordDO::getUserId, memberId));
    }
}
