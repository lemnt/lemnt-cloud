interface KefuDraft {
  text: string;
}

interface KefuComposerState {
  drafts: ReadonlyMap<string, KefuDraft>;
  sending: ReadonlySet<string>;
  deleting: ReadonlySet<string>;
}

/** 页面级草稿和互斥控制。草稿仅在内存中保存，不把客服内容写入浏览器持久存储。 */
export function createKefuComposer() {
  let state: KefuComposerState = {
    drafts: new Map(),
    sending: new Set(),
    deleting: new Set(),
  };
  const receipts = new WeakMap<KefuDraft, string>();
  const listeners = new Set<() => void>();

  function publish(next: KefuComposerState) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  function setDraft(id: string, text: string) {
    if (state.deleting.has(id) || (state.drafts.get(id)?.text ?? '') === text) return;
    const drafts = new Map(state.drafts);
    if (text) drafts.set(id, { text });
    else drafts.delete(id);
    publish({ ...state, drafts });
  }

  async function send(
    id: string,
    sendMessage: (id: string, content: string, requestId: string) => Promise<unknown>,
  ): Promise<boolean> {
    const draft = state.drafts.get(id);
    if (!draft?.text.trim() || state.sending.has(id) || state.deleting.has(id)) return false;
    // 在请求启动前同步占用会话，避免两次点击发生在 React 更新按钮之前。
    publish({ ...state, sending: new Set([...state.sending, id]) });
    try {
      let requestId = receipts.get(draft);
      if (!requestId) {
        requestId = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
          b.toString(16).padStart(2, '0'),
        ).join('');
        receipts.set(draft, requestId);
      }
      await sendMessage(id, draft.text, requestId);
      // 用快照身份而非文字比较，发送过程中即使把文字改回原样也是新草稿。
      if (state.drafts.get(id) === draft) setDraft(id, '');
      return true;
    } finally {
      const sending = new Set(state.sending);
      sending.delete(id);
      publish({ ...state, sending });
    }
  }

  async function remove(
    id: string,
    deleteConversation: (id: string) => Promise<unknown>,
  ): Promise<boolean> {
    if (state.sending.has(id) || state.deleting.has(id)) return false;
    publish({ ...state, deleting: new Set([...state.deleting, id]) });
    try {
      await deleteConversation(id);
      const drafts = new Map(state.drafts);
      drafts.delete(id);
      publish({ ...state, drafts });
      return true;
    } finally {
      const deleting = new Set(state.deleting);
      deleting.delete(id);
      publish({ ...state, deleting });
    }
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setDraft,
    send,
    remove,
  };
}
