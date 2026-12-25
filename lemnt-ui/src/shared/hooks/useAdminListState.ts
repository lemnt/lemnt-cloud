import { useCallback, useContext, useLayoutEffect, useMemo, useState } from 'react';
import { UNSAFE_LocationContext } from 'react-router-dom';
import { useSession } from '@/stores/userStore';
import {
  createListContextScope,
  listContextEpoch,
  readListContext,
  writeListContext,
} from '@/shared/listContext/listContextMemory';
import type { Dispatch, SetStateAction } from 'react';

export function useListContextScope(namespace = '') {
  const userId = useSession((state) => state.user?.user?.userId);
  const pathname = useContext(UNSAFE_LocationContext)?.location.pathname ?? '';
  const epoch = listContextEpoch();
  // epoch is intentionally part of the scope identity, even if the same account signs in again.
  return useMemo(
    () => createListContextScope(userId, pathname, namespace, epoch),
    [userId, pathname, namespace, epoch],
  );
}

/** 供业务列表持久化已应用的查询条件和分页。勿用来保存选中行、写请求或表单草稿。 */
export function useAdminListState<T>(
  slot: string,
  initial: T | (() => T),
  namespace = '',
): [T, Dispatch<SetStateAction<T>>] {
  const scope = useListContextScope(namespace);
  const identity = scope
    ? scope.epoch + ':' + scope.id + ':' + slot
    : 'local:' + namespace + ':' + slot;
  const initialState = () => {
    const saved = readListContext<T>(scope, slot);
    return {
      identity,
      value: saved ? saved.value : typeof initial === 'function' ? (initial as () => T)() : initial,
    };
  };
  const [entry, setEntry] = useState(initialState);
  let current = entry;
  if (entry.identity !== identity) {
    current = initialState();
    setEntry(current);
  }
  const value = current.value;
  // Commit only actual presented state. During Activity hiding or unmount no new data is written.
  useLayoutEffect(() => {
    writeListContext(scope, slot, value);
  }, [scope, slot, value]);
  const setValue = useCallback<Dispatch<SetStateAction<T>>>(
    (action) => {
      setEntry((prev) => {
        if (prev.identity !== identity) return prev;
        const next =
          typeof action === 'function' ? (action as (value: T) => T)(prev.value) : action;
        return Object.is(next, prev.value) ? prev : { identity, value: next };
      });
    },
    [identity],
  );
  return [value, setValue];
}
