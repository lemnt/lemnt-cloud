import { useRef } from 'react';
import { Modal } from 'antd';
import { useBeforeUnload, useBlocker } from 'react-router-dom';

/** 仅阻止有未提交修改的编辑页；成功保存后的返回列表不再询问。 */
export function useStandaloneEditGuard(isSaving: boolean) {
  const dirty = useRef(false);
  const saved = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !saved.current &&
      (dirty.current || isSaving) &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );
  useBeforeUnload((event) => {
    if (!saved.current && (dirty.current || isSaving)) {
      event.preventDefault();
      event.returnValue = '';
    }
  });

  return {
    markDirty: () => {
      dirty.current = true;
      saved.current = false;
    },
    markSaved: () => {
      dirty.current = false;
      saved.current = true;
    },
    dialog: (
      <Modal
        open={blocker.state === 'blocked'}
        title={isSaving ? '正在保存' : '有未保存的修改'}
        okText="放弃修改并离开"
        cancelText="继续编辑"
        okButtonProps={{ danger: true, disabled: isSaving }}
        onOk={() => {
          if (!isSaving && blocker.state === 'blocked') blocker.proceed();
        }}
        onCancel={() => {
          if (blocker.state === 'blocked') blocker.reset();
        }}
      >
        {isSaving ? '请等待本次保存完成。' : '离开此页将丢失当前未保存的修改。'}
      </Modal>
    ),
  };
}
