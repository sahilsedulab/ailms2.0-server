import multer from 'multer';
import path from 'path';
import { getUploadSubDir, ensureDirectoryExists, generateUniqueFilename } from '../utils/uploadPaths';

// Initialize upload directories using centralized path utility
const uploadDir = getUploadSubDir('');
const profilePicturesDir = getUploadSubDir('profile-pictures');
const coverPhotosDir = getUploadSubDir('cover-photos');
const postImagesDir = getUploadSubDir('post-images');
const postVideosDir = getUploadSubDir('post-videos');
const chatImagesDir = getUploadSubDir('chats-images');
const storyMediaDir = getUploadSubDir('story-media');
const studyMaterialsDir = getUploadSubDir('study-materials');
const assignmentSubmissionsDir = getUploadSubDir('assignment-submissions');
const syllabusPdfsDir = getUploadSubDir('syllabus-pdfs');
const audioDir = getUploadSubDir('audio');
const audioCoverDir = getUploadSubDir('audio-cover');
const studentNotesDir = getUploadSubDir('student-notes');
const achievementIconsDir = getUploadSubDir('achievement-icons');
const collegeLogosDir = getUploadSubDir('college-logos');
const universityLogosDir = getUploadSubDir('university-logos');

// Ensure all directories exist
[uploadDir, profilePicturesDir, coverPhotosDir, postImagesDir, postVideosDir, chatImagesDir, storyMediaDir, studyMaterialsDir, syllabusPdfsDir, assignmentSubmissionsDir, audioDir, audioCoverDir, studentNotesDir, achievementIconsDir, collegeLogosDir, universityLogosDir].forEach(dir => {
    ensureDirectoryExists(dir);
});

// Storage configuration with filename sanitization
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        let uploadPath = uploadDir;
        
        // Determine upload path based on field name
        if (file.fieldname === 'profilePicture') {
            uploadPath = profilePicturesDir;
        } else if (file.fieldname === 'coverPhoto') {
            uploadPath = coverPhotosDir;
        } else if (file.fieldname === 'images') {
            uploadPath = postImagesDir;
        } else if (file.fieldname === 'video') {
            uploadPath = postVideosDir;
        }
        else if (file.fieldname === 'chat-image') {
            uploadPath = chatImagesDir;
        }
        else if (file.fieldname === 'story-media') {
            uploadPath = storyMediaDir;
        }
        else if (file.fieldname === 'studyMaterial') {
            uploadPath = studyMaterialsDir;
        }
        else if (file.fieldname === 'assignmentSubmission') {
            uploadPath = assignmentSubmissionsDir;
        }else if (file.fieldname === 'syllabusPdf') {
            uploadPath = syllabusPdfsDir;
        } else if (file.fieldname === 'audio') {
            uploadPath = audioDir;
        } else if (file.fieldname === 'audio-cover') {
            uploadPath = audioCoverDir;
        } else if (file.fieldname === 'studentNote') {
            uploadPath = studentNotesDir;
        } else if (file.fieldname === 'achievementIcon') {
            uploadPath = achievementIconsDir;
        } else if (file.fieldname === 'collegeLogo') {
            uploadPath = collegeLogosDir;
        } else if (file.fieldname === 'universityLogo') {
            uploadPath = universityLogosDir;
        } else if (file.fieldname === 'logo') {
            // Generic logo field - determine from request context
            uploadPath = collegeLogosDir; // Default to college logos
        }
        
        // CRITICAL: Ensure directory exists before saving
        ensureDirectoryExists(uploadPath);
        
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        // Generate URL-safe, unique filename
        // Removes spaces, special characters, and ensures uniqueness
        const safeFilename = generateUniqueFilename(file.originalname);
        cb(null, safeFilename);
    }
});

// File filter for images
const imageFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.'));
    }
};

// File filter for videos
const videoFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const allowedMimes = ['video/mp4', 'video/mpeg', 'video/quicktime', 'video/x-msvideo', 'video/webm'];
    
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only MP4, MPEG, MOV, AVI, and WebM videos are allowed.'));
    }
};

// File filter for both images and videos
const mediaFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const allowedMimes = [
        'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
        'video/mp4', 'video/mpeg', 'video/quicktime', 'video/x-msvideo', 'video/webm'
    ];
    
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only images (JPEG, PNG, GIF, WebP) and videos (MP4, MPEG, MOV, AVI, WebM) are allowed.'));
    }
};

// File filter for audio
const audioFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const allowedMimes = [
        'audio/wav', 
    ];
    
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only WAV audio files are allowed.'));
    }
};

// Multer configurations
export const uploadProfilePicture = multer({
    storage,
    fileFilter: imageFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB limit for profile pictures
    }
}).single('profilePicture');

export const uploadAudioCoverPicture = multer({
    storage,
    fileFilter: imageFilter,
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB limit for profile pictures
    }
}).single('audio-cover');

export const uploadCoverPhoto = multer({
    storage,
    fileFilter: imageFilter,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit for cover photos
    }
}).single('coverPhoto');

export const uploadPostImages = multer({
    storage,
    fileFilter: imageFilter,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB per image
        files: 10 // Maximum 10 images per post
    }
}).array('images', 10);

export const uploadPostVideo = multer({
    storage,
    fileFilter: videoFilter,
    limits: {
        fileSize: 100 * 1024 * 1024, // 100MB limit for videos
    }
}).single('video');

export const uploadPostMedia = multer({
    storage,
    fileFilter: mediaFilter,
    limits: {
        fileSize: 100 * 1024 * 1024, // 100MB max file size
        files: 11 // Max 10 images + 1 video
    }
}).fields([
    { name: 'images', maxCount: 10 },
    { name: 'video', maxCount: 1 }
]);

// Helper function to delete file (deprecated - use deleteFileByRelativePath from uploadPaths.ts)
export const deleteFile = (filePath: string): void => {
    try {
        const fs = require('fs');
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    } catch (error) {
        console.error('Error deleting file:', error);
    }
};

// Helper function to get file URL
export const getFileUrl = (req: any, filePath: string): string => {
    const protocol = req.protocol;
    const host = req.get('host');
    return `${protocol}://${host}/${filePath}`;
};

export const uploadChatImage = multer({
  storage,
  fileFilter: imageFilter,
  limits: { fileSize: 10 * 1024 * 1024 }
}).single('chat-image');

export const uploadStoryMedia = multer({
  storage,
  fileFilter: mediaFilter,
  limits: { fileSize: 100 * 1024 * 1024 }
}).single("story-media");

// File filter for study materials (PDFs, images, Word docs, text files)
const studyMaterialFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const allowedMimes = [
        // PDFs
        'application/pdf',
        // Images
        'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
        // Word documents
        'application/msword', // .doc
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
        // Text files
        'text/plain',
        // PowerPoint (optional, for presentations)
        'application/vnd.ms-powerpoint', // .ppt
        'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
        // Excel (optional, for data sheets)
        'application/vnd.ms-excel', // .xls
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' // .xlsx
    ];
    
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Allowed: PDF, Images (JPEG, PNG, GIF, WebP), Word (.doc, .docx), Text (.txt), PowerPoint, Excel'));
    }
};

export const uploadStudyMaterial = multer({
    storage,
    fileFilter: studyMaterialFilter,
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB limit for study materials
    }
}).single('studyMaterial');

export const uploadExcel = multer({
    storage,
    fileFilter: studyMaterialFilter,
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB limit for study materials
    }
}).single('file');

// Assignment submission upload (same file types as study materials)
export const uploadAssignmentSubmission = multer({
    storage,
    fileFilter: studyMaterialFilter,
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB limit for assignment submissions
    }
}).single('assignmentSubmission');

// Error handling middleware for multer
export const handleVideoUploadError = (error: any, req: any, res: any, next: any) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                message: 'File too large. Maximum size is 500MB.'
            });
        }
        if (error.code === 'LIMIT_FILE_COUNT') {
            return res.status(400).json({
                message: 'Too many files. Only one video file is allowed.'
            });
        }
        if (error.code === 'LIMIT_UNEXPECTED_FILE') {
            return res.status(400).json({
                message: 'Unexpected field name. Use "video" as the field name.'
            });
        }
    }

    if (error.message === 'Invalid file type. Only video files are allowed.') {
        return res.status(400).json({
            message: error.message
        });
    }

    // Other errors
    return res.status(500).json({
        message: 'File upload error',
        error: error.message
    });
};

// Error handling middleware for multer
export const handleAudioUploadError = (error: any, req: any, res: any, next: any) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                message: 'File too large. Maximum size is 500MB.'
            });
        }
        if (error.code === 'LIMIT_FILE_COUNT') {
            return res.status(400).json({
                message: 'Too many files. Only one audio file is allowed.'
            });
        }
        if (error.code === 'LIMIT_UNEXPECTED_FILE') {
            return res.status(400).json({
                message: 'Unexpected field name. Use "audio" as the field name.'
            });
        }
    }

    if (error.message === 'Invalid file type. Only audio files are allowed.') {
        return res.status(400).json({
            message: error.message
        });
    }

    // Other errors
    return res.status(500).json({
        message: 'File upload error',
        error: error.message
    });
};

// Error handling middleware for multer
export const handleAudioCoverUploadError = (error: any, req: any, res: any, next: any) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                message: 'File too large. Maximum size is 50MB.'
            });
        }
        if (error.code === 'LIMIT_FILE_COUNT') {
            return res.status(400).json({
                message: 'Too many files. Only one image file is allowed.'
            });
        }
        if (error.code === 'LIMIT_UNEXPECTED_FILE') {
            return res.status(400).json({
                message: 'Unexpected field name. Use "audio-cover" as the field name.'
            });
        }
    }

    if (error.message === 'Invalid file type. Only image files are allowed.') {
        return res.status(400).json({
            message: error.message
        });
    }

    // Other errors
    return res.status(500).json({
        message: 'File upload error',
        error: error.message
    });
};

// Configure multer with options
export const videoUpload = multer({
    storage: storage,
    fileFilter: videoFilter,
    limits: {
        fileSize: 500 * 1024 * 1024, // 500MB limit
        files: 1 // Only one file at a time
    }
});

export const uploadSingleVideo = videoUpload.single('video');

// Upload audio
export const uploadAudio = multer({
  storage,
  limits: {
    fileSize: 500 * 1024 * 1024, // 500MB for audio files
  },
  fileFilter: audioFilter,
});

export const uploadSingleAudio = uploadAudio.single("audio");

// File filter for PDFs
const pdfFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const allowedMimes = ['application/pdf'];
    
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only PDF files are allowed.'));
    }
};

export const uploadSyllabusPdf = multer({
    storage,
    fileFilter: pdfFilter,
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB limit for PDF files
    }
}).single('syllabusPdf');

// PDF upload for AI Question Generation
export const uploadPdfForAiQuestion = multer({
  storage,
  fileFilter: pdfFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit for PDF files
  },
}).single('pdf');

// File filter for student notes (images only)
const studentNoteFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const allowedMimes = [
        'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'
    ];
    
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only images (JPEG, PNG, GIF, WebP) are allowed.'));
    }
};

export const uploadStudentNote = multer({
    storage,
    fileFilter: studentNoteFilter,
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB limit for student notes
    }
}).single('studentNote');

// Achievement icon upload (images only)
export const uploadAchievementIcon = multer({
    storage,
    fileFilter: imageFilter,
    limits: {
        fileSize: 2 * 1024 * 1024, // 2MB limit for achievement icons
    }
}).single('achievementIcon');

// Logo upload configuration
export const uploadCollegeLogo = multer({
    storage,
    fileFilter: imageFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB limit for logos
    }
}).single('logo');

export const uploadUniversityLogo = multer({
    storage,
    fileFilter: imageFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB limit for logos
    }
}).single('logo');

// Error handling middleware for logo upload
export const handleLogoUploadError = (error: any, req: any, res: any, next: any) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                message: 'File too large. Maximum size is 5MB.'
            });
        }
        if (error.code === 'LIMIT_UNEXPECTED_FILE') {
            return res.status(400).json({
                message: 'Unexpected field name. Use "logo" as the field name.'
            });
        }
    }

    if (error.message && error.message.includes('Invalid file type')) {
        return res.status(400).json({
            message: error.message
        });
    }

    // Other errors
    return res.status(500).json({
        message: 'File upload error',
        error: error.message
    });
};
