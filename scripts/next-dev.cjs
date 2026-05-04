const path = require('path');

const shimPath = path.resolve(__dirname, 'localstorage-shim.cjs');

process.env.NODE_OPTIONS = [process.env.NODE_OPTIONS, `--require ${shimPath}`]
  .filter(Boolean)
  .join(' ');

require(shimPath);
require('next/dist/bin/next');
