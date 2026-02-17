import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import logger from '../utils/logger';

/**
 * Middleware to handle multer upload errors
 */
export const uploadErrorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
        // Multer-specific errors
        logger.warn('Multer upload error:', {
            code: err.code,
            field: err.field,
            message: err.message,
            path: req.path
        });

        switch (err.code) {
            case 'LIMIT_FILE_SIZE':
                return res.status(400).json({
                    message: 'File too large. Please check the size limits.',
                    error: 'FILE_TOO_LARGE'
                });
            
            case 'LIMIT_FILE_COUNT':
                return res.status(400).json({
                    message: 'Too many files. Maximum allowed files exceeded.',
                    error: 'TOO_MANY_FILES'
                });
            
            case 'LIMIT_UNEXPECTED_FILE':
                return res.status(400).json({
                    message: 'Unexpected field in form data.',
                    error: 'UNEXPECTED_FIELD'
                });
            
            case 'LIMIT_PART_COUNT':
                return res.status(400).json({
                    message: 'Too many parts in the multipart form.',
                    error: 'TOO_MANY_PARTS'
                });
            
            case 'LIMIT_FIELD_KEY':
                return res.status(400).json({
                    message: 'Field name too long.',
                    error: 'FIELD_NAME_TOO_LONG'
                });
            
            case 'LIMIT_FIELD_VALUE':
                return res.status(400).json({
                    message: 'Field value too long.',
                    error: 'FIELD_VALUE_TOO_LONG'
                });
            
            case 'LIMIT_FIELD_COUNT':
                return res.status(400).json({
                    message: 'Too many fields.',
                    error: 'TOO_MANY_FIELDS'
                });
            
            default:
                return res.status(400).json({
                    message: 'File upload error.',
                    error: err.code
                });
        }
    } else if (err) {
        // Other errors (like file type validation)
        logger.error('Upload error:', {
            message: err.message,
            path: req.path
        });

        return res.status(400).json({
            message: err.message || 'File upload failed.',
            error: 'UPLOAD_ERROR'
        });
    }

    next();
};
