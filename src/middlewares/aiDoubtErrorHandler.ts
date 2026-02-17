import { Request, Response, NextFunction } from 'express';
import { MulterError } from 'multer';
import logger from '../utils/logger';

export const aiDoubtErrorHandler = (
    err: any,
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    if (err instanceof MulterError) {
        logger.warn('[AI Doubt] Multer error', {
            code: err.code,
            field: err.field,
            message: err.message
        });

        if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(400).json({
                error: 'File too large',
                message: 'Maximum file size is 10MB'
            });
            return;
        }

        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
            res.status(400).json({
                error: 'Unexpected field',
                message: 'Only one file with field name "document" is allowed'
            });
            return;
        }

        res.status(400).json({
            error: 'File upload error',
            message: err.message
        });
        return;
    }

    if (err.message === 'Only PDF files are allowed') {
        res.status(400).json({
            error: 'Invalid file type',
            message: 'Only PDF files are allowed'
        });
        return;
    }

    logger.error('[AI Doubt] Unexpected error', { error: err });
    res.status(500).json({
        error: 'Internal server error',
        message: 'An unexpected error occurred'
    });
};
