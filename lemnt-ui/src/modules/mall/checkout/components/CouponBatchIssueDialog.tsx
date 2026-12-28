import { BusinessDetailLink } from '@/shared/components/BusinessDetailLink';
import { BusinessTable as Table } from '@/shared/components/BusinessTable';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  App,
  Button,
  Descriptions,
  Input,
  InputNumber,
  Modal,
  Space,
  Typography,
} from 'antd';
import { usePermission } from '@/shared/hooks/usePermission';
import { listContextEpoch } from '@/shared/listContext/listContextMemory';
import { getCouponIssuePreview, getCouponIssueResult, issueCouponBatch } from '../api/checkoutApi';
import {
  COUPON_BATCH_LIMITS,
  couponIssueSummary,
  newCouponIssueRequestNo,
  parseCouponMemberIds,
  sameCouponIssueRequest,
  validateCouponIssueTargets,
} from '../couponBatchIssue';
import { CouponMemberPicker } from './CouponMemberPicker';
import type {
  CouponBatchIssuePreview,
  CouponBatchIssueRequest,
  CouponBatchIssueResult,
  CouponTemplate,
} from '../types';

interface CouponBatchIssueDialogProps {
  /** 没有模板时只允许查询已有批次，防止把查询操作误当发放。 */
  template?: CouponTemplate;
  onClose: () => void;
  onRefresh: () => Promise<void>;
}

interface PreparedIssue {
  preview: CouponBatchIssuePreview;
  request: CouponBatchIssueRequest;
}

interface IssueResultRow {
  memberId: string;
  status: '已发放' | '已拒绝' | '未确认';
  couponIds: string[];
  reason: string | null;
}

export function CouponBatchIssueDialog({
  template,
  onClose,
  onRefresh,
}: CouponBatchIssueDialogProps) {
  const { can } = usePermission();
  const { modal, message } = App.useApp();
  const [rawIds, setRawIds] = useState('');
  const [pickerId, setPickerId] = useState<string>();
  const [quantity, setQuantity] = useState<number | null>(1);
  const [prepared, setPrepared] = useState<PreparedIssue>();
  const [confirmed, setConfirmed] = useState<CouponBatchIssueRequest>();
  const [result, setResult] = useState<CouponBatchIssueResult>();
  const [lookupNo, setLookupNo] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  const [sessionEpoch] = useState(listContextEpoch);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const isCurrentSession = () => mounted.current && sessionEpoch === listContextEpoch();
  const allowed = sessionEpoch === listContextEpoch() && can('mall:coupon:issue');
  const request = confirmed ?? prepared?.request;
  const summary = result ? couponIssueSummary(result) : undefined;
  const complete = !!confirmed && !!summary && summary.pendingMembers === 0;
  const pending = !!confirmed && !complete;

  async function guarded(run: () => Promise<void>) {
    if (inFlight.current || !allowed || !isCurrentSession()) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await run();
    } catch (reason) {
      if (isCurrentSession()) setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function preview() {
    await guarded(async () => {
      if (!template) return;
      const memberIds = parseCouponMemberIds(rawIds);
      if (quantity === null) throw new Error('请输入每人发放张数');
      validateCouponIssueTargets(memberIds, quantity);
      const current = await getCouponIssuePreview(template.id);
      if (!isCurrentSession()) return;
      if (
        current.template.takeLimitCount !== -1 &&
        quantity > (current.template.takeLimitCount ?? 1)
      ) {
        throw new Error('每人发放张数不能超过当前模板的累计限领张数');
      }
      setPrepared({
        preview: current,
        request: {
          requestNo: newCouponIssueRequestNo(),
          templateId: template.id,
          templateRuleHash: current.templateRuleHash,
          memberIds,
          quantity,
        },
      });
    });
  }

  function acceptResult(batch: CouponBatchIssueResult, expected?: CouponBatchIssueRequest) {
    if (!isCurrentSession()) return;
    if (expected && !sameCouponIssueRequest(expected, batch))
      throw new Error('查询结果与原发券批次参数不符');
    setConfirmed({
      requestNo: batch.requestNo,
      templateId: batch.templateId,
      templateRuleHash: batch.templateRuleHash,
      memberIds: batch.memberIds,
      quantity: batch.quantity,
    });
    setResult(batch);
    if (batch.outcomes.some((item) => item.couponIds.length > 0))
      void onRefresh().catch(() => {
        if (isCurrentSession()) message.warning('发券结果已确认，但模板列表刷新失败');
      });
  }

  async function execute(original: CouponBatchIssueRequest) {
    await guarded(async () => {
      setConfirmed(original);
      try {
        acceptResult(await issueCouponBatch(original), original);
      } catch (reason) {
        if (!isCurrentSession()) return;
        // 超时并不意味着未发放；优先读取同一批次的已提交事实，绝不自动创建新请求。
        try {
          const batch = await getCouponIssueResult(original.requestNo);
          acceptResult(batch, original);
          if (batch.outcomes.length === batch.memberIds.length) return;
        } catch {
          // 请求尚未记录或查询失败，同一请求编号仍可安全重试。
        }
        if (!isCurrentSession()) return;
        setError(
          '发券响应未完全确认。请查询原批次或继续原批次，不要重新发券。' +
            (reason instanceof Error ? ' ' + reason.message : ''),
        );
      }
    });
  }

  async function lookup() {
    await guarded(async () => {
      const id = confirmed?.requestNo ?? lookupNo.trim();
      acceptResult(await getCouponIssueResult(id), confirmed);
    });
  }

  function close() {
    if (inFlight.current) return;
    if (pending) {
      modal.confirm({
        title: '批次尚未全部确认，确定关闭？',
        content:
          '请先保存下方请求编号。稍后使用“查询发券批次”核验及继续原请求，不要重新创建发放批次。',
        okText: '已保存编号，关闭',
        cancelText: '继续查看',
        onOk: onClose,
      });
      return;
    }
    onClose();
  }

  function addPickedMember() {
    if (!pickerId) return;
    try {
      const ids = rawIds.trim() ? parseCouponMemberIds(rawIds) : [];
      validateCouponIssueTargets([...ids, pickerId], quantity ?? 1);
      setRawIds([...ids, pickerId].join('\n'));
      setPickerId(undefined);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  const resultRows: IssueResultRow[] =
    confirmed?.memberIds.map((memberId) => {
      const outcome = result?.outcomes.find((row) => row.memberId === memberId);
      return {
        memberId,
        status: !outcome ? '未确认' : outcome.rejectionReason ? '已拒绝' : '已发放',
        couponIds: outcome?.couponIds ?? [],
        reason: outcome?.rejectionReason ?? null,
      };
    }) ?? [];
  const shownTemplate = prepared?.preview.template;

  return (
    <Modal
      open
      width={820}
      title={
        confirmed ? '发券批次结果' : prepared ? '核对发券信息' : template ? '发券' : '查询发券批次'
      }
      onCancel={close}
      maskClosable={false}
      closable={!busy}
      keyboard={!busy}
      footer={[
        <Button key="cancel" disabled={busy} onClick={close}>
          {complete ? '关闭' : pending ? '稍后核验' : '取消'}
        </Button>,
        !confirmed && prepared && (
          <Button
            key="back"
            disabled={busy}
            onClick={() => {
              setPrepared(undefined);
              setError('');
            }}
          >
            返回修改
          </Button>
        ),
        !confirmed && !prepared && template && (
          <Button key="preview" type="primary" loading={busy} disabled={!allowed} onClick={preview}>
            核对发券信息
          </Button>
        ),
        !confirmed && !prepared && !template && (
          <Button
            key="lookup"
            type="primary"
            loading={busy}
            disabled={!allowed || !lookupNo.trim()}
            onClick={lookup}
          >
            查询批次
          </Button>
        ),
        !confirmed && prepared && (
          <Button
            key="issue"
            type="primary"
            loading={busy}
            disabled={!allowed}
            onClick={() => execute(prepared.request)}
          >
            确认发放 {prepared.request.memberIds.length * prepared.request.quantity} 张
          </Button>
        ),
        confirmed && !complete && (
          <Button key="lookupResult" loading={busy} disabled={!allowed} onClick={lookup}>
            查询原批次
          </Button>
        ),
        confirmed && !complete && (
          <Button
            key="resume"
            type="primary"
            loading={busy}
            disabled={!allowed}
            onClick={() => execute(confirmed)}
          >
            继续原批次
          </Button>
        ),
      ]}
    >
      <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
        {error && <Alert showIcon type="error" title={error} />}
        {!confirmed && !prepared && template && (
          <>
            <Typography.Text strong>
              模板：{template.name}（{template.id}）
            </Typography.Text>
            <Alert
              type="info"
              title="明确选择会员，可直接输入已知会员编号。不会对搜索结果全选发券。"
            />
            {can('member:user:query') && (
              <>
                <CouponMemberPicker value={pickerId} onChange={setPickerId} />
                <Button disabled={!pickerId || busy} onClick={addPickedMember}>
                  添加已选会员
                </Button>
              </>
            )}
            <label htmlFor="coupon-issue-members">目标会员编号（按换行、空格或逗号分隔）</label>
            <Input.TextArea
              id="coupon-issue-members"
              value={rawIds}
              onChange={(event) => setRawIds(event.target.value)}
              autoSize={{ minRows: 3, maxRows: 6 }}
              disabled={busy}
              placeholder="请输入明确选中的会员编号"
            />
            <Space wrap>
              <label htmlFor="coupon-issue-quantity">每人发放张数</label>
              <InputNumber
                id="coupon-issue-quantity"
                min={1}
                max={COUPON_BATCH_LIMITS.perMember}
                precision={0}
                value={quantity}
                onChange={setQuantity}
                disabled={busy}
              />
              <Typography.Text type="secondary">每批最多 20 人、100 张</Typography.Text>
            </Space>
          </>
        )}
        {!confirmed && !prepared && !template && (
          <>
            <Alert type="info" title="仅查询本人此前确认的发券批次，不产生新的发券。" />
            <Input
              aria-label="发券请求编号"
              placeholder="输入此前保存的发券请求编号"
              value={lookupNo}
              disabled={busy}
              onChange={(event) => setLookupNo(event.target.value)}
            />
          </>
        )}
        {request && (
          <Descriptions
            column={1}
            size="small"
            bordered
            items={[
              {
                key: 'template',
                label: '优惠券模板',
                children: shownTemplate
                  ? shownTemplate.name + '（' + request.templateId + '）'
                  : request.templateId,
              },
              {
                key: 'request',
                label: '请求编号',
                children: <Typography.Text copyable>{request.requestNo}</Typography.Text>,
              },
              {
                key: 'total',
                label: '发放范围',
                children:
                  request.memberIds.length +
                  ' 人，每人 ' +
                  request.quantity +
                  ' 张，共 ' +
                  request.memberIds.length * request.quantity +
                  ' 张',
              },
              ...(shownTemplate
                ? [
                    {
                      key: 'discount',
                      label: '优惠规则',
                      children:
                        '满 ' +
                        shownTemplate.threshold +
                        ' 元，' +
                        (shownTemplate.kind === 'FIXED'
                          ? '减 ' + shownTemplate.fixedAmount + ' 元'
                          : '支付 ' +
                            shownTemplate.discountPercent +
                            '%' +
                            (shownTemplate.discountLimit
                              ? '，最多减 ' + shownTemplate.discountLimit + ' 元'
                              : '')),
                    },
                    {
                      key: 'valid',
                      label: '有效期',
                      children:
                        shownTemplate.validityType === 'TERM'
                          ? '领取后 ' +
                            shownTemplate.fixedStartTerm +
                            ' 天生效，有效 ' +
                            shownTemplate.fixedEndTerm +
                            ' 天'
                          : shownTemplate.validFrom + ' 至 ' + shownTemplate.validUntil,
                    },
                    {
                      key: 'scope',
                      label: '适用范围',
                      children:
                        shownTemplate.productScope === 'SPU_IDS'
                          ? '指定商品：' + shownTemplate.productScopeValues?.join('、')
                          : shownTemplate.productScope === 'CATEGORY_IDS'
                            ? '指定分类：' + shownTemplate.productScopeValues?.join('、')
                            : '全部商品',
                    },
                    {
                      key: 'limit',
                      label: '发放限制',
                      children:
                        '每人累计限领 ' +
                        (shownTemplate.takeLimitCount === -1
                          ? '不限'
                          : shownTemplate.takeLimitCount + ' 张') +
                        '；后台发放沿用现有规则，不受会员自助领取总名额限制',
                    },
                  ]
                : []),
            ]}
          />
        )}
        {!confirmed && prepared && (
          <>
            <Alert
              type="warning"
              showIcon
              title="发放后会员将获得实际优惠券，请再次核对编号与张数"
              description="模板预览不预留名额。提交时重新核验会员状态、累计限领和模板规则；同一会员本次张数全部成功或全部拒绝。"
            />
            <Typography.Text copyable={{ text: prepared.request.memberIds.join('\n') }}>
              目标会员：{prepared.request.memberIds.join('、')}
            </Typography.Text>
          </>
        )}
        {confirmed && (
          <>
            <Alert
              type={complete ? (summary!.rejectedMembers ? 'warning' : 'success') : 'warning'}
              showIcon
              title={
                summary
                  ? '成功 ' +
                    summary.successfulMembers +
                    ' 人 / ' +
                    summary.issuedCoupons +
                    ' 张；拒绝 ' +
                    summary.rejectedMembers +
                    ' 人；未确认 ' +
                    summary.pendingMembers +
                    ' 人'
                  : '本次请求结果尚未确认'
              }
              description={
                complete
                  ? '已拒绝的会员未发券；同次请求不会重新处理已确认结果。'
                  : '请保存请求编号。查询和继续操作均使用原批次，不会向已确认会员重复发券。'
              }
            />
            <Table<IssueResultRow>
              rowKey="memberId"
              size="small"
              pagination={false}
              scroll={{ y: 260 }}
              dataSource={resultRows}
              columns={[
                {
                  title: '会员编号',
                  dataIndex: 'memberId',
                  render: (_, row) => (
                    <BusinessDetailLink target="member" value={String(row.memberId)} />
                  ),
                  width: 200,
                },
                { title: '结果', dataIndex: 'status', width: 90 },
                {
                  title: '已发券编号 / 原因',
                  render: (_, row) =>
                    row.couponIds.length ? (
                      <Typography.Text copyable={{ text: row.couponIds.join('\n') }}>
                        {row.couponIds.join('、')}
                      </Typography.Text>
                    ) : (
                      row.reason || '等待核验'
                    ),
                },
              ]}
            />
          </>
        )}
      </Space>
    </Modal>
  );
}
