import 'express';
import { User } from '../entities/User';

declare module 'express' {
  export interface Request {
    user?: {
      userId: string;
      email?: string;
      roles?: string[];
      [key: string]: any;
    };
    kauth?: {
      grant: {
        access_token: {
          content: {
            preferred_username: string;
            resource_access: {
              [clientId: string]: {
                roles: string[];
              };
            };
            sub: string;
            email?: string;
          };
        };
      };
    };
    actor?: User;
    targetUser?: User;
  }
}
