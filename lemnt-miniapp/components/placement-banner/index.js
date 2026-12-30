const { tapBanner, createBannerClient } = require('../../services/placementBanner');
Component({
  properties: {
    position: {
      type: Number,
      value: 0,
      observer() {
        if (this.alive) void this.refresh();
      },
    },
  },
  data: { rows: [] },
  lifetimes: {
    attached() {
      this.alive = true;
      this.client = createBannerClient();
      void this.refresh();
    },
    detached() {
      this.alive = false;
      this.generation = (this.generation || 0) + 1;
    },
  },
  methods: {
    async refresh() {
      const generation = (this.generation || 0) + 1;
      this.generation = generation;
      this.setData({ rows: [] });
      const position = this.data.position;
      if (![2, 3, 4, 5].includes(position)) return;
      try {
        const rows = await this.client.banners(position);
        if (this.alive && this.generation === generation) this.setData({ rows });
      } catch (_) {
        /* 宣传位失败时保留主业务，不展示假轮播。 */
      }
    },
    open(e) {
      tapBanner(this, this.data.rows, e.currentTarget.dataset.id);
    },
  },
});
