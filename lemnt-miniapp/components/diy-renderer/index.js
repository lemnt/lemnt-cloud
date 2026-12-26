const { goTo } = require('../../services/diyRender');
Component({
  properties: { items: { type: Array, value: [] }, theme: { type: String, value: 'blue' } },
  methods: {
    tap(event) {
      goTo(event.currentTarget.dataset.url);
    },
  },
});
