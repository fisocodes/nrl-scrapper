import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  out: './drizzle',
  schema: './schema',
  dialect: 'postgresql',
  dbCredentials: {
    database: 'nrl-scrapper',
    host: 'localhost',
    password: 'admin',
    port: '5432',
    ssl: false,
    user: 'admin'
  }
})
