const { goTo } = require('../../services/diyRender');
Component({
  properties: { items: { type: Array, value: [] } },
  methods: {
    tap(event) {
      goTo(event.currentTarget.dataset.url);
    },
  },
});
