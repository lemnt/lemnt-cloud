import { useLayoutEffect, useRef } from 'react';
import { trackPageScroll } from './pageScroll';
import type { PageScrollPosition } from './pageScroll';
import {
  readListContext,
  writeListContext,
  type ListContextScope,
} from '@/shared/listContext/listContextMemory';

/** 位置随页面实例保留；实例淘汰或会话重置时一并释放。 */
export function usePageScroll(
  container: HTMLElement | null,
  isVisible: boolean,
  scope?: ListContextScope,
): void {
  const position = useRef<PageScrollPosition>({ left: 0, top: 0 });

  useLayoutEffect(() => {
    if (!container || !isVisible) return;
    const saved = scope
      ? (readListContext<PageScrollPosition>(scope, 'windowScroll')?.value ?? { left: 0, top: 0 })
      : position.current;
    return trackPageScroll(container, saved, (next) => {
      position.current = next;
      writeListContext(scope, 'windowScroll', next);
    });
  }, [container, isVisible, scope]);
}
