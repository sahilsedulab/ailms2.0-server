import { DataSource, DataSourceOptions } from 'typeorm';
import * as path from 'path';

// Only load .env if MYSQL_HOST is not already set (i.e., not running in Docker)
// This allows CLI commands (migrations) to work locally while Docker uses .env.docker
if (!process.env.MYSQL_HOST) {
    require('dotenv').config();
}

// Determine if we're running from compiled JS or TS source
const isCompiled = __filename.endsWith('.js');

// The configuration object for TypeORM
const options: DataSourceOptions = {
    type: 'mysql',
    host: process.env.MYSQL_HOST || 'db',
    port: parseInt(process.env.MYSQL_PORT || '3306'),
    username: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || 'root',
    database: process.env.MYSQL_DATABASE || 'erpaidb',
    
    // Entities - use appropriate path based on whether code is compiled
    entities: isCompiled
        ? [path.join(__dirname, 'entities', '*.js')]
        : [path.join(__dirname, 'entities', '*.ts')],
    
    // Migrations - use appropriate path based on whether code is compiled
    migrations: isCompiled
        ? [path.join(__dirname, 'migrations', '*.js')]
        : [path.join(__dirname, 'migrations', '*.ts')],

    // Synchronization (Setting this to true is DANGEROUS in production! Use migrations instead.)
    synchronize: false, 
    
    // Logging (helps debug SQL queries)
    // logging: process.env.NODE_ENV === 'development' ? ['query', 'error'] : ['error'],
};

const AppDataSource = new DataSource(options);
export default AppDataSource;