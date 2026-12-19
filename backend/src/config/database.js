import mysql from 'mysql2/promise';
import { env } from './env.js';

// Cette connexion sera utilisée par les services backend après la création de la base.
export const db = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  database: env.db.name,
  user: env.db.user,
  password: env.db.password,
  waitForConnections: true,
  connectionLimit: 10,
});
