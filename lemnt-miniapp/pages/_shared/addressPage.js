const runtime = require('../../services/memberRuntime');
const blank = () => ({ name: '', mobile: '', areaId: '', detailAddress: '', defaultStatus: false });
function createPage(screen = 'list') {
  return {
    data: {
      screen,
      ready: runtime.ready,
      loggedIn: false,
      loading: false,
      error: '',
      success: '',
      rows: [],
      editing: false,
      editId: null,
      form: blank(),
    },
    onLoad(options = {}) {
      runtime.attach(this);
      this.requestedId =
        typeof options.id === 'string' && /^[1-9]\d{0,18}$/.test(options.id) ? options.id : null;
      this.invalidId = options.id != null && !this.requestedId;
    },
    onShow() {
      runtime.clear(this);
      this.setData({ loggedIn: !!runtime.current(), editing: false, editId: null, form: blank() });
      if (runtime.current()) {
        if (this.data.screen === 'edit' && this.invalidId) {
          this.setData({ error: '地址编号不合法' });
          return;
        }
        return this.reload().then(() => {
          if (this.data.screen !== 'edit' || this.data.error || !runtime.current()) return;
          if (this.requestedId) {
            if (!this.data.rows.some((row) => row.id === this.requestedId)) {
              this.setData({ error: '地址不存在或不属于当前会员' });
              return;
            }
            this.edit({ currentTarget: { dataset: { id: this.requestedId } } });
          } else this.add();
        });
      }
    },
    login: runtime.login,
    reload() {
      return runtime.run(this, async () => {
        this.setData({ rows: await this.client.addresses() });
      });
    },
    openAdd() {
      wx.navigateTo({ url: '/pages/address-edit/index' });
    },
    openEdit(e) {
      const id = e.currentTarget.dataset.id;
      if (this.data.rows.some((r) => r.id === id))
        wx.navigateTo({ url: '/pages/address-edit/index?id=' + encodeURIComponent(id) });
    },
    add() {
      if (this.data.loading) return;
      this.setData({ editing: true, editId: null, form: blank() });
    },
    edit(e) {
      if (this.data.loading) return;
      const row = this.data.rows.find((r) => r.id === e.currentTarget.dataset.id);
      if (!row) return;
      this.setData({
        editing: true,
        editId: row.id,
        form: {
          name: row.name,
          mobile: row.mobile,
          areaId: row.areaId,
          detailAddress: row.detailAddress,
          defaultStatus: row.defaultStatus,
        },
      });
    },
    input(e) {
      const key = e.currentTarget.dataset.field;
      if (['name', 'mobile', 'areaId', 'detailAddress'].includes(key))
        this.setData({ form: { ...this.data.form, [key]: runtime.input(e) } });
    },
    toggle(e) {
      this.setData({ form: { ...this.data.form, defaultStatus: e.detail.value } });
    },
    cancel() {
      if (!this.data.loading) this.setData({ editing: false, editId: null, form: blank() });
    },
    save() {
      return runtime.run(this, async () => {
        const form = this.data.form;
        if (!form.name?.trim() || !form.detailAddress?.trim())
          throw Error('请填写收件人和详细地址');
        await this.client.saveAddress(this.data.editId, form);
        this.setData({ editing: false, editId: null, form: blank(), success: '地址已保存' });
        try {
          this.setData({ rows: await this.client.addresses() });
        } catch (e) {
          this.setData({ error: '保存成功，刷新失败：' + e.message });
        }
      });
    },
    async saveAndBack() {
      if (!this.data.editing || this.data.loading) return;
      const member = runtime.current()?.memberId;
      await this.save();
      if (this.data.success === '地址已保存' && member === runtime.current()?.memberId)
        wx.navigateBack();
    },
    setDefault(e) {
      return runtime.run(this, async () => {
        const key = e.currentTarget.dataset.id;
        const row = this.data.rows.find((r) => r.id === key);
        if (!row) throw Error('请刷新地址簿');
        if (row.defaultStatus) return;
        await this.client.setDefaultAddress(key);
        this.setData({ success: '默认地址已更新' });
        try {
          this.setData({ rows: await this.client.addresses() });
        } catch (e) {
          this.setData({ error: '设置成功，刷新失败：' + e.message });
        }
      });
    },
    remove(e) {
      return runtime.run(this, async () => {
        const key = e.currentTarget.dataset.id;
        if (!this.data.rows.some((r) => r.id === key)) throw Error('请刷新地址簿');
        const answer = await new Promise((resolve, reject) =>
          wx.showModal({
            title: '删除地址',
            content: '确认删除此收货地址？',
            success: resolve,
            fail: reject,
          }),
        );
        if (!answer.confirm) return;
        await this.client.deleteAddress(key);
        this.setData({ success: '地址已删除', rows: this.data.rows.filter((r) => r.id !== key) });
        try {
          this.setData({ rows: await this.client.addresses() });
        } catch (e) {
          this.setData({ error: '删除成功，刷新失败：' + e.message });
        }
      });
    },
  };
}
module.exports = { createPage };
