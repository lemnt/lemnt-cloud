Component({
  properties: {
    active: { type: String, value: 'store' },
    theme: { type: String, value: 'blue' },
  },
  data: {
    tabs: [
      { page: 'store', label: '首页', icon: 'home' },
      { page: 'category', label: '分类', icon: 'category' },
      { page: 'index', label: '购物车', icon: 'cart' },
      { page: 'member', label: '我的', icon: 'member' },
    ],
  },
  methods: {
    jump(event) {
      const page = event.currentTarget.dataset.page;
      if (page === this.data.active || !this.data.tabs.some((tab) => tab.page === page)) return;
      wx.reLaunch({ url: '/pages/' + page + '/index' });
    },
  },
});
