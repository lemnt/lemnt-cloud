import { useLocation, useSearchParams } from 'react-router-dom';

/** 保留当前详情对象、返回上下文和页签；跨业务详情返回时恢复用户原先的分组。 */
export function useAdminDetailTab(allowedKeys: readonly string[], defaultKey: string) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const requested = params.get('tab');
  const activeKey = requested && allowedKeys.includes(requested) ? requested : defaultKey;
  const onChange = (key: string) => {
    if (!allowedKeys.includes(key)) return;
    const next = new URLSearchParams(params);
    if (key === defaultKey) next.delete('tab');
    else next.set('tab', key);
    setParams(next, { replace: true, state: location.state });
  };
  return { activeKey, onChange };
}
