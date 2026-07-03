// prisma.config.js
const path = require('path');
require('dotenv').config({ path: path.resolve(process.cwd(), '.env.local') });

module.exports = {
  schema: 'prisma/schema.prisma',
  migrations: {
    seed: 'tsx db/seed.ts',
  },
  datasource: {
    url: process.env.DIRECT_URL || process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL,
  },
};
