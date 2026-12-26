const { createPage } = require('../_shared/cartPage');
const { registerPage } = require('../../services/theme');
registerPage(createPage('checkout'));
