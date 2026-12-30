// Where the app runs, and where screenshots of failures go (not in git).
const path = require('path');
const out = path.join(__dirname, '..', '..', 'test-results', path.sep);
require('fs').mkdirSync(out, { recursive: true });
module.exports = { url: `http://localhost:${process.env.PORT || 4173}/gym-log/`, out };
