import morgan from 'morgan';
import { stream } from '../utils/logger';

// Define custom tokens
morgan.token('user', (req: any) => {
    return req.kauth?.grant?.access_token?.content?.preferred_username || 'anonymous';
});

morgan.token('user-role', (req: any) => {
    const tokenContent = req.kauth?.grant?.access_token?.content;
    const CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID;
    
    // Extract client roles from resource_access
    const roles = tokenContent?.resource_access?.[CLIENT_ID!]?.roles || [];
    return roles.join(',') || 'none';
});

// Custom format with user information
const format = ':remote-addr - :user [:user-role] ":method :url HTTP/:http-version" :status :res[content-length] - :response-time ms';

// Create the HTTP logger middleware
const httpLogger = morgan(format, { stream });

export default httpLogger;
