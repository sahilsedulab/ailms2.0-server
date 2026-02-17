import path from 'path';
import fs from 'fs';

/**
 * Centralized upload path configuration
 * Supports both development (local ./uploads) and production (MEDIA_FILES env var)
 */

/**
 * Sanitize filename to be URL-safe
 * - Removes spaces and special characters
 * - Replaces with hyphens
 * - Converts to lowercase
 * - Ensures alphanumeric and hyphens only
 */
export const sanitizeFilename = (filename: string): string => {
  // Get file extension
  const ext = path.extname(filename);
  const nameWithoutExt = path.basename(filename, ext);
  
  // Sanitize: remove special chars, replace spaces with hyphens, lowercase
  const sanitized = nameWithoutExt
    .toLowerCase()
    .replace(/\s+/g, '-')           // Replace spaces with hyphens
    .replace(/[^a-z0-9-_]/g, '')    // Remove special characters
    .replace(/-+/g, '-')            // Replace multiple hyphens with single
    .replace(/^-+|-+$/g, '');       // Remove leading/trailing hyphens
  
  // Ensure we have a valid name
  const finalName = sanitized || 'file';
  
  return `${finalName}${ext.toLowerCase()}`;
};

/**
 * Generate a unique, URL-safe filename
 * Format: sanitized-name-timestamp-random.ext
 */
export const generateUniqueFilename = (originalFilename: string): string => {
  const sanitized = sanitizeFilename(originalFilename);
  const ext = path.extname(sanitized);
  const nameWithoutExt = path.basename(sanitized, ext);
  
  const timestamp = Date.now();
  const random = Math.round(Math.random() * 1E9);
  
  return `${nameWithoutExt}-${timestamp}-${random}${ext}`;
};

/**
 * Get the base upload directory
 * - In production: Uses MEDIA_FILES environment variable (e.g., /mnt/vol/jenkins/QPGeneration/AI-LMS-Server/uploads/)
 * - In development: Uses ./uploads relative to project root
 */
export const getBaseUploadDir = (): string => {
  const mediaFilesPath = process.env.MEDIA_FILES;
  
  if (mediaFilesPath) {
    // Production: Use absolute path from environment variable
    // Normalize the path to handle trailing slashes
    return path.normalize(mediaFilesPath);
  }
  
  // Development: Use relative path from project root
  return path.join(__dirname, '../../uploads');
};

/**
 * Get a specific subdirectory within the uploads folder
 */
export const getUploadSubDir = (subDir: string): string => {
  return path.join(getBaseUploadDir(), subDir);
};

/**
 * Ensure a directory exists, create it if it doesn't
 * CRITICAL: This must be called before any file upload to prevent errors
 */
export const ensureDirectoryExists = (dirPath: string): void => {
  if (!fs.existsSync(dirPath)) {
    try {
      fs.mkdirSync(dirPath, { recursive: true });
      console.log(`✅ Created directory: ${dirPath}`);
    } catch (error) {
      console.error(`❌ Failed to create directory ${dirPath}:`, error);
      throw new Error(`Failed to create upload directory: ${dirPath}`);
    }
  }
};

/**
 * Initialize all upload directories
 * Call this on application startup
 */
export const initializeUploadDirectories = (): void => {
  const baseDir = getBaseUploadDir();
  
  const subdirectories = [
    'profile-pictures',
    'cover-photos',
    'post-images',
    'post-videos',
    'chats-images',
    'story-media',
    'study-materials',
    'assignment-submissions',
    'syllabus-pdfs',
    'audio',
    'audio-cover',
    'ai-doubts',
    'temp',
    'youtube-videos',
    'videos',
    'achievement-icons',
    'university-logos',
    'college-logos'
  ];
  
  // Create base directory
  ensureDirectoryExists(baseDir);
  
  // Create all subdirectories
  subdirectories.forEach(subDir => {
    ensureDirectoryExists(path.join(baseDir, subDir));
  });
  
  console.log(`✅ Upload directories initialized at: ${baseDir}`);
};

/**
 * Get the relative path for storing in database
 * This ensures consistent path format regardless of where files are stored
 */
export const getRelativeFilePath = (subDir: string, filename: string): string => {
  return `uploads/${subDir}/${filename}`;
};

/**
 * Get the absolute file path from a relative database path
 */
export const getAbsoluteFilePath = (relativePath: string): string => {
  // Remove 'uploads/' prefix if present
  const cleanPath = relativePath.startsWith('uploads/') 
    ? relativePath.substring('uploads/'.length) 
    : relativePath;
  
  return path.join(getBaseUploadDir(), cleanPath);
};

/**
 * Delete a file given its relative path (as stored in database)
 */
export const deleteFileByRelativePath = (relativePath: string): void => {
  try {
    const absolutePath = getAbsoluteFilePath(relativePath);
    if (fs.existsSync(absolutePath)) {
      fs.unlinkSync(absolutePath);
      console.log(`✅ Deleted file: ${relativePath}`);
    }
  } catch (error) {
    console.error(`❌ Error deleting file ${relativePath}:`, error);
  }
};
