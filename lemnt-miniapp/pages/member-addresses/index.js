const { createPage } = require('../_shared/addressPage');
const { registerPage } = require('../../services/theme');
registerPage(createPage('list'));
