import multer, { diskStorage } from 'multer';
import path from 'path';
import fs from 'fs';
import { Request, Response, NextFunction } from 'express';
import randomstring from 'randomstring';

// ===== TEMP storage (videos) =====
const uploadTemp = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024 * 1024,
  },
});

// Function to generate a random string
function generateRandomString(length: number, charset: string): string {
  return randomstring.generate({
    length: length,
    charset: charset,
  });
}

// ===== Permanent storage (PDFs) =====
export const uploadDoc = multer({
  storage: diskStorage({
    destination(req: Request, file: Express.Multer.File, cb) {
      let destinationFolder = '';

      if (req.body.dest) {
        const dest = req.body.dest;
        const FILE_LOCATION = process.env.FILE_LOCATION || '';
        destinationFolder = path.join(FILE_LOCATION, 'public', 'uploads', dest);
      }

      // Ensure folder exists
      if (!fs.existsSync(destinationFolder)) {
        fs.mkdirSync(destinationFolder, { recursive: true });
      }
      cb(null, destinationFolder);
    },
    filename(req: Request, file: Express.Multer.File, cb) {
      const extension = path.extname(file.originalname);
      const randomString = generateRandomString(10, 'alphabetic');
      const newFileName = randomString.concat(extension);
      req.body.newFileName = newFileName;
      cb(null, newFileName);
    },
  }),
});

// ===== Conditional uploader =====
export function conditionalUpload(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // First, check file type based on extension or mimetype
  const fileType =
    req.headers['x-file-type'] || req.query.fileType || req.body.fileType;

  if (
    fileType === 'video' ||
    (req.file && req.file.mimetype.startsWith('video/'))
  ) {
    uploadTemp.single('file')(req, res, next);
    return;
  }

  if (
    fileType === 'pdf' ||
    (req.file && req.file.mimetype === 'application/pdf')
  ) {
    uploadDoc.single('file')(req, res, next);
    return;
  }

  res.status(400).json({ message: 'Invalid or unsupported file type' });
}

// ===== Permanent storage (PDFs / Images / Snapshots) =====
export const uploadViolation = multer({
  storage: diskStorage({
    destination(req: Request, file: Express.Multer.File, cb) {
      try {
        const examId = req.body.examId || req.params.examId;
        const userId = req.user?.userId || req.body.userId;
        const FILE_LOCATION = process.env.FILE_LOCATION || '';

        // Folder path: public/uploads/violation/examId/userId
        const destinationFolder = path.join(
          FILE_LOCATION,
          'public',
          'uploads',
          'violation',
          String(examId),
          String(userId)
        );

        // Ensure folder exists
        if (!fs.existsSync(destinationFolder)) {
          fs.mkdirSync(destinationFolder, { recursive: true });
        }

        cb(null, destinationFolder);
      } catch (err) {
        cb(err as any, '');
      }
    },
    filename(req: Request, file: Express.Multer.File, cb) {
      const extension = path.extname(file.originalname);
      const randomString = generateRandomString(10, 'alphabetic');
      const newFileName = `${randomString}${extension}`;
      cb(null, newFileName);
    },
  }),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB per image
  },
});

const storage = multer.memoryStorage(); // store file in memory
export const uploadExcel = multer({ storage }).single('file');