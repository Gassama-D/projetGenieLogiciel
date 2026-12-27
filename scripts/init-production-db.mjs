import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';

const required = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD'];
for (const name of required) {
  if (!process.env[name]) throw new Error(`${name} doit être défini`);
}

const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  multipleStatements: true,
  charset: 'utf8mb4',
});

try {
  const schema = await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8');
  const fixtures = await readFile(new URL('../database/data_test.sql', import.meta.url), 'utf8');
  await connection.query(schema);
  await connection.query(fixtures);
  const [rows] = await connection.query(
    "SELECT COUNT(*) AS tables_count FROM information_schema.tables WHERE table_schema = 'clinique'",
  );
  console.log(`Base clinique initialisée (${rows[0].tables_count} tables).`);
} finally {
  await connection.end();
}
