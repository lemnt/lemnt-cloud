const { registerPage } = require('../../services/theme');
const config = require('../../config');
const {
  createDiyRuntime,
  currentToken,
  renderComponents,
  id,
} = require('../../services/diyRender');

registerPage({
  data: { ready: config.memberApiReady, loading: false, error: '', template: null, items: [] },
  onLoad(options = {}) {
    this.runtime = createDiyRuntime();
    this.client = this.runtime.diy;
    this.requestedId = options.id == null ? undefined : id(options.id);
    if (this.data.ready) return this.load();
  },
  onShow() {
    if (this.data.ready && !this.data.loading && this.loadedOnce) return this.load();
  },
  async load() {
    const generation = (this.generation || 0) + 1;
    this.generation = generation;
    const token = currentToken();
    this.setData({ loading: true, error: '', items: [] });
    try {
      if (this.requestedId === '') throw Error('装修页面编号不合法');
      const value = this.requestedId
        ? await this.client.page(this.requestedId)
        : await this.client.used();
      const items = value
        ? await renderComponents(
            this.requestedId ? value.property : value.home,
            this.runtime,
            token,
          )
        : [];
      if (generation === this.generation && token === currentToken())
        this.setData({ template: value, items });
    } catch (e) {
      if (generation === this.generation)
        this.setData({ template: null, items: [], error: e.message || '装修页面读取失败' });
    } finally {
      if (generation === this.generation) {
        this.loadedOnce = true;
        this.setData({ loading: false });
      }
    }
  },
  refresh() {
    return this.load();
  },
});
