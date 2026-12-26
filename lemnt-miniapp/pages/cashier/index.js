const { createPage } = require('../_shared/cashierPage');
const { registerPage } = require('../../services/theme');
registerPage(createPage('cashier'));
