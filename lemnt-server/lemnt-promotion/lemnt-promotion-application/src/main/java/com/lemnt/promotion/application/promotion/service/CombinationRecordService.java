package com.lemnt.promotion.application.promotion.service;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.common.domain.model.PageResult;
import com.lemnt.promotion.application.member.service.MemberValidationService;
import com.lemnt.promotion.application.promotion.cmd.CombinationRecordCreateCmd;
import com.lemnt.promotion.application.promotion.dto.CombinationRecordDTO;
import com.lemnt.promotion.application.promotion.dto.CombinationRecordDetailDTO;
import com.lemnt.promotion.application.promotion.dto.CombinationSummaryDTO;
import com.lemnt.promotion.application.promotion.qry.CombinationRecordPageQry;
import com.lemnt.promotion.domain.product.gateway.ProductSkuGateway;
import com.lemnt.promotion.domain.product.gateway.ProductSpuGateway;
import com.lemnt.promotion.domain.promotion.gateway.CombinationActivityGateway;
import com.lemnt.promotion.domain.promotion.gateway.CombinationProductGateway;
import com.lemnt.promotion.domain.promotion.gateway.CombinationRecordGateway;
import com.lemnt.promotion.domain.promotion.model.CombinationActivity;
import com.lemnt.promotion.domain.promotion.model.CombinationProduct;
import com.lemnt.promotion.domain.promotion.model.CombinationRecord;
import com.lemnt.promotion.domain.promotion.model.CombinationRecordFilter;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.time.LocalDateTime;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * 拼团记录：参团校验、开团/参团、过期失败或虚拟成团。
 */
@Slf4j
@Component
@RequiredArgsConstructor
@Transactional(rollbackFor = Exception.class, isolation = Isolation.READ_COMMITTED)
public class CombinationRecordService {
    private final CombinationRecordGateway records;
    private final CombinationActivityGateway activities;
    private final CombinationProductGateway products;
    private final ProductSpuGateway spus;
    private final ProductSkuGateway skus;
    private final MemberValidationService members;

    private void require(boolean condition, String message) {
        if (!condition) {
            throw new ServiceException(message, 400);
        }
    }

    private CombinationRecord record(Long id) {
        var value = records.find(id);
        require(value != null, "拼团记录不存在");
        return value;
    }

    /**
     * 校验活动、父团、商品库存及本人限购后可加入。
     */
    @Transactional(readOnly = true)
    public CombinationProduct validateJoin(
            Long userId, Long activityId, Long headId, Long skuId, Integer count) {
        require(userId != null && userId > 0, "会员编号不合法");
        require(count != null && count > 0, "购买数量不合法");
        var activity = activities.find(activityId);
        require(activity != null, "拼团活动不存在");
        require(Objects.equals(activity.status(), 0), "拼团活动已关闭");
        var now = LocalDateTime.now();
        require(!now.isBefore(activity.startTime()), "拼团活动尚未开始");
        require(count <= activity.singleLimitCount(), "超过单次限购数量");
        if (headId != null && headId != CombinationRecord.HEAD_ID_GROUP) {
            requireJoinable(records.inProgressHead(headId), activityId, now);
        } else {
            require(now.isBefore(activity.endTime()), "拼团活动已结束");
        }
        var product = products.byActivityAndSku(activityId, skuId);
        require(product != null, "拼团商品不存在");
        var sku = skus.catalogSku(skuId);
        require(sku != null && count <= sku.stock(), "拼团商品库存不足");
        var joined =
                records.byUserAndActivity(userId, activityId).stream()
                        .filter(item -> !Objects.equals(item.status(), 2))
                        .toList();
        require(joined.stream().noneMatch(item -> Objects.equals(item.status(), 0) || item.status() == CombinationRecord.RESERVED), "您已有正在进行的拼团");
        var total = joined.stream().mapToLong(CombinationRecord::count).sum();
        require(total + count <= activity.totalLimitCount(), "超过总限购数量");
        return product;
    }

    /** 报价后可能退团或满员，支付入团必须在原团长行锁下重新核验。 */
    private void requireJoinable(CombinationRecord head, Long activityId, LocalDateTime now) {
        require(
                head != null
                        && head.headId() == CombinationRecord.HEAD_ID_GROUP
                        && head.status() == 0
                        && Objects.equals(head.activityId(), activityId),
                "拼团不存在或已结束");
        require(head.userCount() + records.reservedByHeadId(head.id()).size() < head.userSize(), "该团已满");
        require(now.isBefore(head.expireTime()), "该团已过期");
    }

    /**
     * 下单冻结资格、原团席位及成交快照。此时商品尚未扣减，在支付前不得计入团人数。
     * 活动行锁串行会员限购、席位、退团及过期处理；订单资源锁负责同单幂等。
     */
    public void reserve(CombinationRecordCreateCmd cmd, Long orderId, BigDecimal orderPrice) {
        var activity = activities.lockById(cmd.activityId());
        require(activity != null, "拼团活动不存在");
        require(orderPrice != null && orderPrice.signum() >= 0, "原订单拼团成交价缺失，不能冻结");
        var member = members.requireActive(cmd.userId());
        var product = validateJoin(
                cmd.userId(), cmd.activityId(), cmd.headId(), cmd.skuId(), cmd.count());
        require(Objects.equals(product.spuId(), cmd.spuId()), "拼团商品不一致");
        require(product.combinationPrice().compareTo(orderPrice) == 0, "拼团成交价已变化，请重新下单");
        var spu = spus.findSpu(cmd.spuId());
        require(spu != null, "拼团商品不存在");
        var joining = cmd.headId() != null && cmd.headId() != CombinationRecord.HEAD_ID_GROUP;
        var head = joining ? records.lockById(cmd.headId()) : null;
        var now = LocalDateTime.now();
        if (joining) requireJoinable(head, cmd.activityId(), now);
        records.save(new CombinationRecord(null, activity.id(), orderPrice,
                spu.id(), spu.name(), spu.image(), cmd.skuId(), cmd.count(), cmd.userId(),
                member.nickname(), member.avatar(),
                joining ? head.id() : CombinationRecord.HEAD_ID_GROUP, CombinationRecord.RESERVED,
                orderId, joining ? head.userSize() : activity.userSize(), 0, false,
                joining ? head.expireTime() : now.plusHours(activity.limitDuration()),
                joining ? head.startTime() : now, null));
    }

    /**
     * 已支付订单仅激活自己的冻结凭证，不再按扣减后的可售库存、后来商品价格或活动配置重算资格。
     * 若退团导致团长迁移，则沿原席位的实际团长继续处理。
     */
    public Long confirm(Long memberId, Long activityId, Long orderId, Long skuId, int count,
            BigDecimal orderPrice) {
        require(activities.lockById(activityId) != null, "原拼团活动不存在");
        var participant = records.participation(memberId, activityId, orderId);
        require(participant != null, "原订单未冻结拼团资格，请核对历史订单后恢复");
        require(Objects.equals(participant.skuId(), skuId) && participant.count() == count
                && orderPrice != null && participant.combinationPrice().compareTo(orderPrice) == 0,
                "原拼团冻结事实不一致");
        if (participant.status() == 0 || participant.status() == 1) return participant.id();
        require(participant.status() == CombinationRecord.RESERVED, "拼团资格已释放");
        long headId = headId(participant);
        var head = records.lockById(headId);
        require(head != null && (head.status() == 0 || head.status() == CombinationRecord.RESERVED),
                "原冻结席位所属团状态异常，请人工恢复");
        var seats = liveSeats(head);
        require(seats.stream().anyMatch(v -> v.id().equals(participant.id()))
                && seats.size() <= head.userSize(), "原冻结席位已不一致");
        require(records.activate(participant.id()), "原冻结席位激活失败");
        // 若最后一名已付团员退团，冻结席位仍组成原团；首名完成支付的团员成为可见团长。
        if (head.status() == CombinationRecord.RESERVED && !head.id().equals(participant.id())) {
            headId = participant.id();
            var activated = record(participant.id());
            seats.removeIf(v -> v.id().equals(participant.id()));
            seats.add(0, activated);
            regroup(seats);
        }
        finishGroup(headId, false);
        return participant.id();
    }

    @Transactional(readOnly = true)
    public boolean combinationFulfillable(Long memberId, Long activityId, Long orderId, Long recordId) {
        return memberId != null && memberId > 0 && activityId != null && activityId > 0
                && orderId != null && orderId > 0 && recordId != null && recordId > 0
                && records.combinationFulfillable(memberId, activityId, orderId, recordId);
    }



    private long headId(CombinationRecord participant) {
        return participant.headId() == CombinationRecord.HEAD_ID_GROUP
                ? participant.id() : participant.headId();
    }

    private List<CombinationRecord> activeMembers(Long headId) {
        return records.byHeadId(headId).stream().filter(item -> item.status() == 0).toList();
    }

    private ArrayList<CombinationRecord> liveSeats(CombinationRecord head) {
        var seats = new ArrayList<CombinationRecord>();
        if (head.status() == 0 || head.status() == CombinationRecord.RESERVED) seats.add(head);
        seats.addAll(activeMembers(head.id()));
        seats.addAll(records.reservedByHeadId(head.id()));
        return seats;
    }

    /** 迁移团长/计数时仅已付款团员占显示人数。保留待付席位和订单绑定。 */
    private void regroup(List<CombinationRecord> remaining) {
        int paid = (int) remaining.stream().filter(v -> v.status() == 0).count();
        for (int i = 0; i < remaining.size(); i++) {
            var v = remaining.get(i);
            long nextHead = i == 0 ? CombinationRecord.HEAD_ID_GROUP : remaining.get(0).id();
            require(records.regroup(v.id(), nextHead, v.status() == 0 ? paid : 0), "拼团席位同步失败");
        }
    }

    public void cancel(Long memberId, Long activityId, Long orderId) {
        // 旧待付订单无席位时没有待释放资源；原订单资源锁保证与支付确认互斥。
        activities.lockById(activityId);
        var participant = records.participation(memberId, activityId, orderId);
        if (participant == null) return;
        require(participant.status() == CombinationRecord.RESERVED, "已付款拼团资格不能按关单释放");
        removeSeat(participant, true);
    }

    /** 全退撤销进行中已付资格，与支付、冻结、过期使用同一活动行锁。 */
    public void leave(CombinationRecord participant) {
        if (participant.status() != 0) return;
        require(activities.lockById(participant.activityId()) != null, "原拼团活动不存在");
        participant = record(participant.id());
        if (participant.status() == 0) removeSeat(participant, false);
    }

    private void removeSeat(CombinationRecord participant, boolean pending) {
        var head = records.lockById(headId(participant));
        require(head != null, "团长记录不存在");
        var remaining = liveSeats(head);
        require(remaining.removeIf(item -> participant.id().equals(item.id())), "原参团记录不属于该团");
        if (pending) {
            require(records.deleteReserved(participant.id(), participant.orderId()), "待付席位释放失败");
        } else {
            require(records.finish(participant.id(), 2, 0, false, LocalDateTime.now()), "退团失败");
        }
        // 原团长仍在则保留；若需接任，优先已付成员，其次待付席位。
        remaining.sort(java.util.Comparator.comparingInt(v -> v.status() == 0 ? 0 : 1));
        regroup(remaining);
    }

    /** 成团只根据已付款人数及原团冻结的成团人数，待付席位不贡献人数。 */
    private void finishGroup(Long headId, boolean virtual) {
        var now = LocalDateTime.now();
        var head = records.find(headId);
        require(head != null && head.status() == 0, "已付团长记录不存在");
        var members = activeMembers(headId);
        int count = members.size() + 1;
        boolean success = virtual || count >= head.userSize();
        require(records.finish(headId, success ? 1 : 0, count, virtual, success ? now : null), "团长状态同步失败");
        for (var item : members) {
            require(records.finish(item.id(), success ? 1 : 0, count, virtual, success ? now : null), "团员状态同步失败");
        }
    }

    public Boolean bindOrder(Long recordId, Long orderId) {
        require(orderId != null && orderId > 0, "订单编号不合法");
        require(records.bindOrder(recordId, orderId), "拼团记录不存在");
        return true;
    }

    /**
     * 处理过期团长记录：虚拟成团补齐人数，否则整团失败。
     */
    @Transactional(readOnly = true)
    public List<CombinationRecord> expiredCandidates() {
        return records.expiredHeads(LocalDateTime.now()).stream()
                .sorted(java.util.Comparator.comparing(CombinationRecord::activityId).thenComparing(CombinationRecord::id))
                .toList();
    }

    /** 每个团单独提交：某团历史数据异常不应回滚其他团的有效退款申请。 */
    public boolean expireHead(CombinationRecord candidate) {
        var activity = activities.lockById(candidate.activityId());
        var head = records.lockById(candidate.id());
        if (head == null || head.status() != 0 || head.headId() != 0L
                || head.expireTime().isAfter(LocalDateTime.now())) return false;
        // 已冻结的待付席位必须先由支付或关单事件决议；不能过期时虚拟占掉真实席位。
        if (!records.reservedByHeadId(head.id()).isEmpty()) return false;
        require(activity != null, "拼团活动不存在，请审核历史团");
        var active = activeMembers(head.id());
        // 历史计数可能滞后：真实已付款人数已经达标时应结团，绝不进入失败退款。
        long realCount = java.util.stream.Stream.concat(java.util.stream.Stream.of(head), active.stream())
                .filter(v -> v.userId() != null && v.userId() > 0 && v.orderId() != null && v.orderId() > 0)
                .map(CombinationRecord::userId).distinct().count();
        if (head.userSize() != null && head.userSize() > 0 && realCount >= head.userSize()) {
            finishGroup(head.id(), false);
        } else if (Boolean.TRUE.equals(activity.virtualGroup())) {
            // 商家配置允许到期自动成团，不创建不存在的用户/订单；成团人数保留真实值。
            finishGroup(head.id(), true);
        } else {
            var expiredAt = LocalDateTime.now();
            require(records.finish(head.id(), 2, head.userCount(), false, expiredAt), "团长过期同步失败");
            records.enqueueExpired(head,head.id());
            for (var item : active) {
                require(records.finish(item.id(), 2, head.userCount(), false, expiredAt), "团员过期同步失败");
                records.enqueueExpired(item,head.id());
            }
        }
        return true;
    }

    @Transactional(readOnly = true)
    public PageResult<CombinationRecordDTO> page(CombinationRecordPageQry qry) {
        require(
                qry.pageNum() != null
                        && qry.pageNum() >= 1
                        && qry.pageSize() != null
                        && qry.pageSize() >= 1
                        && qry.pageSize() <= 100,
                "分页参数不合法");
        var page =
                records.page(
                        new CombinationRecordFilter(
                                qry.userId(),
                                qry.activityId(),
                                qry.status(),
                                qry.headId(),
                                qry.spuName() == null || qry.spuName().isBlank() ? null : qry.spuName().strip(),
                                qry.pageNum(),
                                qry.pageSize()));
        return PageResult.of(dtos(page.getRecords(), true), page.getTotal());
    }

    @Transactional(readOnly = true)
    public CombinationRecordDetailDTO detail(Long id, Long userId) {
        var value = record(id);
        require(value.status() != CombinationRecord.RESERVED && value.userId() != null && value.userId() > 0, "拼团记录不存在");
        var headId =
                Objects.equals(value.headId(), CombinationRecord.HEAD_ID_GROUP)
                        ? value.id()
                        : value.headId();
        var head = record(headId);
        require(head.status() != CombinationRecord.RESERVED && head.userId() != null && head.userId() > 0, "拼团尚未支付");
        var members = records.byHeadId(headId).stream().filter(v -> v.userId() != null && v.userId() > 0).toList();
        var orderId = Objects.equals(value.userId(), userId) ? value.orderId() : null;
        var group = new ArrayList<CombinationRecord>();
        group.add(head);
        group.addAll(members);
        var display = dtos(group);
        return new CombinationRecordDetailDTO(display.get(0), display.subList(1, display.size()), orderId,
                orderId!=null && value.status()==2 ? records.refundState(value.id(), userId) : null);
    }

    /**
     * 最近 n 条团长记录，用于活动详情展示可参与的团。
     */
    @Transactional(readOnly = true)
    public List<CombinationRecordDTO> heads(Long activityId, Integer status, int count) {
        require(count >= 1 && count <= 20, "数量不合法");
        var page =
                records.page(
                        new CombinationRecordFilter(
                                null,
                                activityId,
                                status,
                                CombinationRecord.HEAD_ID_GROUP,
                                1,
                                count));
        return dtos(page.getRecords());
    }

    @Transactional(readOnly = true)
    public CombinationSummaryDTO summary() {
        var total = records.userCount();
        var avatars =
                records.latest(10).stream()
                        .map(CombinationRecord::avatar)
                        .filter(Objects::nonNull)
                        .toList();
        return new CombinationSummaryDTO(total, avatars);
    }

    /** 按当前页团长批量查历史政策成团的真实人数，不用标记成团时写入的目标人数。 */
    private List<CombinationRecordDTO> dtos(List<CombinationRecord> values) {
        return dtos(values, false);
    }

    private List<CombinationRecordDTO> dtos(List<CombinationRecord> values, boolean includeRefundProgress) {
        var visible = values.stream().filter(v -> v.userId() != null && v.userId() > 0).toList();
        var ids = visible.stream().filter(v -> Boolean.TRUE.equals(v.virtualGroup()) && v.status() == 1)
                .map(this::headId).collect(java.util.stream.Collectors.toSet());
        var counts = records.policyCounts(ids);
        var progress = includeRefundProgress ? records.refundStates(visible.stream().filter(v -> v.status()==2)
                .map(CombinationRecord::id).collect(java.util.stream.Collectors.toSet())) : java.util.Map.<Long,String>of();
        return visible.stream().map(v -> dto(v,progress.get(v.id()), ids.contains(headId(v)) ? counts.getOrDefault(headId(v), 0)
                : v.userCount())).toList();
    }

    private CombinationRecordDTO dto(CombinationRecord value, String progress, int realCount) {
        return new CombinationRecordDTO(
                value.id(),
                value.activityId(),
                value.combinationPrice(),
                value.spuId(),
                value.spuName(),
                value.picUrl(),
                value.skuId(),
                value.count(),
                value.userId(),
                value.nickname(),
                value.avatar(),
                value.headId(),
                value.status(),
                value.orderId(),
                value.userSize(),
                realCount,
                value.virtualGroup(),
                value.expireTime(),
                value.startTime(),
                value.endTime(), progress);
    }

    /**
     * 拼团记录的团长及成员，供订单集成按订单号回查。
     */
    @Transactional(readOnly = true)
    public List<CombinationRecordDTO> byHead(Long headId) {
        var result = new ArrayList<>(records.byHeadId(headId));
        var head = records.find(headId);
        if (head != null && head.status() != CombinationRecord.RESERVED) {
            result.add(0, head);
        }
        return dtos(result);
    }
}
