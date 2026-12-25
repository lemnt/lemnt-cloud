import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type {
  ActionType,
  ParamsType,
  ProFormInstance,
  ProTableProps,
} from '@ant-design/pro-components';
import { useListContextScope } from '@/shared/hooks/useAdminListState';
import {
  lastValidPage,
  listContextEpoch,
  readListContext,
  writeListContext,
} from '@/shared/listContext/listContextMemory';

interface TableSnapshot {
  raw?: Record<string, unknown>;
  criteria?: Record<string, unknown>;
  current?: number;
  pageSize?: number;
}
const cleanCriteria = (value: Record<string, unknown>): Record<string, unknown> => {
  const rest = { ...value };
  delete rest.current;
  delete rest.pageSize;
  delete rest._timestamp;
  return rest;
};
const positive = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;

/** 只记忆已提交的表格查询和分页；保留 ProTable 原始重置值，避免恢复后重置到旧查询。 */
export function useAdminTableContext<Data extends object, Params extends ParamsType, ValueType>(
  key: string | undefined,
  namespace: string | undefined,
  props: Pick<
    ProTableProps<Data, Params, ValueType>,
    | 'actionRef'
    | 'request'
    | 'params'
    | 'onSubmit'
    | 'onReset'
    | 'formRef'
    | 'pagination'
    | 'rowSelection'
    | 'search'
    | 'form'
  >,
): Pick<
  ProTableProps<Data, Params, ValueType>,
  'actionRef' | 'request' | 'onSubmit' | 'onReset' | 'formRef' | 'pagination'
> {
  const scope = useListContextScope(`table:${key ?? ''}:${namespace ?? ''}`);
  const enabled = Boolean(key && scope);
  // Frozen snapshot from the moment of mounting (or switching a distinct table scope).
  const snapshot = useMemo(
    () => (enabled ? readListContext<TableSnapshot>(scope, 'snapshot')?.value : undefined),
    [scope, enabled],
  );
  const identity = enabled && scope ? scope.epoch + ':' + scope.id : 'local';
  const [restored, setRestored] = useState<{
    identity: string;
    criteria?: Record<string, unknown>;
  }>(() => ({ identity, criteria: snapshot?.criteria }));
  let criteria = restored.criteria;
  if (restored.identity !== identity) {
    criteria = snapshot?.criteria;
    setRestored({ identity, criteria });
  }
  const localAction = useRef<ActionType | undefined>(undefined);
  const actionRef = props.actionRef ?? localAction;
  const sequence = useRef(0);
  const localForm = useRef<ProFormInstance | undefined>(undefined);
  const formRef = props.formRef ?? localForm;
  const applied = useRef('');
  const active = useRef(false);

  function save(patch: TableSnapshot) {
    if (!enabled) return;
    const previous = readListContext<TableSnapshot>(scope, 'snapshot')?.value ?? {};
    writeListContext(scope, 'snapshot', { ...previous, ...patch });
  }

  useLayoutEffect(() => {
    if (!enabled || !snapshot?.raw || applied.current === identity || props.search === false)
      return;
    // 初次挂载/淘汰后重建时恢复表单实际输入，而非将历史条件变成 resetFields 的默认值。
    let frame = 0;
    let attempts = 0;
    let cancelled = false;
    function stop() {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      window.removeEventListener('pointerdown', stop);
      window.removeEventListener('keydown', stop);
    }
    function restore() {
      if (cancelled) return;
      if (formRef.current) {
        formRef.current.setFieldsValue(snapshot!.raw!);
        applied.current = identity;
        stop();
      } else if (++attempts < 120) frame = window.requestAnimationFrame(restore);
      else stop();
    }
    window.addEventListener('pointerdown', stop);
    window.addEventListener('keydown', stop);
    restore();
    return stop;
  }, [enabled, identity, snapshot, formRef, props.search]);
  useLayoutEffect(() => {
    // Activity 页面再次可见时丢弃危险批量选择；筛选和页码仍恢复。
    if (
      enabled &&
      active.current &&
      props.rowSelection &&
      props.rowSelection.selectedRowKeys?.length
    ) {
      props.rowSelection.onChange?.([], [], { type: 'none' });
    }
    active.current = enabled;
    // 此 effect 只描述真正的初次挂载/Activity 重连，不在每次用户勾选时执行。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, identity]);

  if (!enabled)
    return {
      actionRef: props.actionRef,
      request: props.request,
      onSubmit: props.onSubmit,
      onReset: props.onReset,
      formRef: props.formRef,
      pagination: props.pagination,
    };

  const paginationConfig = props.pagination === false ? undefined : props.pagination;
  const pagination: ProTableProps<Data, Params, ValueType>['pagination'] =
    props.pagination === false
      ? false
      : {
          ...props.pagination,
          defaultCurrent:
            (paginationConfig?.current == null ? snapshot?.current : undefined) ??
            paginationConfig?.defaultCurrent ??
            1,
          defaultPageSize: snapshot?.pageSize ?? paginationConfig?.defaultPageSize ?? 20,
          // Explicitly controlled values still belong to the business page.
          onChange: (page: number, pageSize: number) => {
            sequence.current += 1;
            save({ current: positive(page), pageSize: positive(pageSize) });
            paginationConfig?.onChange?.(page, pageSize);
          },
        };

  const request: ProTableProps<Data, Params, ValueType>['request'] = props.request
    ? async (params, sort, filter) => {
        // ProTable's internal first request may happen before setFieldsValue; apply the saved
        // transformed criteria once and keep it across page changes until explicit submit/reset.
        // Caller-provided params are authoritative (e.g. a scoped sub-list).
        const actual = criteria
          ? {
              ...params,
              ...criteria,
              ...props.params,
              current: params.current,
              pageSize: params.pageSize,
            }
          : params;
        const ticket = ++sequence.current;
        save({
          criteria: cleanCriteria(actual),
          current: positive(actual.current),
          pageSize: positive(actual.pageSize),
        });
        const result = await props.request!(
          actual as Params & { current?: number; pageSize?: number },
          sort,
          filter,
        );
        const last = lastValidPage(result.total, actual.pageSize);
        const current = actual.current;
        if (
          result.success !== false &&
          last !== undefined &&
          current !== undefined &&
          current > last &&
          ticket === sequence.current &&
          scope?.epoch === listContextEpoch()
        ) {
          // Pagination may visually clamp before ProTable reissues a request. Fetch the
          // corrected page explicitly so an empty out-of-range response cannot mask valid rows.
          const corrected = await props.request!(
            { ...actual, current: last } as Params & { current?: number; pageSize?: number },
            sort,
            filter,
          );
          if (
            corrected.success !== false &&
            ticket === sequence.current &&
            scope?.epoch === listContextEpoch()
          ) {
            const action = typeof actionRef === 'function' ? undefined : actionRef.current;
            if (action?.pageInfo?.current === current) action.setPageInfo?.({ current: last });
            save({ current: last });
          }
          return corrected;
        }
        return result;
      }
    : undefined;

  return {
    actionRef,
    request,
    onSubmit: (values: Params) => {
      sequence.current += 1;
      setRestored({ identity });
      save({
        raw: formRef.current?.getFieldsValue(true) ?? values,
        criteria: undefined,
        current: 1,
      });
      props.onSubmit?.(values);
    },
    onReset: () => {
      sequence.current += 1;
      setRestored({ identity });
      save({ raw: undefined, criteria: undefined, current: 1 });
      props.onReset?.();
    },
    formRef,
    pagination,
  };
}
