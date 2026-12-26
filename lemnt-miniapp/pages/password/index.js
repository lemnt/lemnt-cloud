const { createPage } = require('../_shared/memberPage');
const { registerPage } = require('../../services/theme');
registerPage(createPage('password'));
