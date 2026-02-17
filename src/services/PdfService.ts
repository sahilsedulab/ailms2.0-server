import pdf from 'pdf-parse';
import * as fs from 'fs';
import logger from '../utils/logger';

export class PdfService {
    async extractText(filePath: string): Promise<string> {
        try {
            logger.info(`[PDF Service] Extracting text from: ${filePath}`);
            
            const dataBuffer = fs.readFileSync(filePath);
            const data = await pdf(dataBuffer);
            
            logger.info(`[PDF Service] Extracted ${data.text.length} characters from PDF`);
            return data.text;
        } catch (error) {
            logger.error('[PDF Service] Failed to extract text', { error });
            throw new Error('Failed to extract text from PDF');
        }
    }
}

export default new PdfService();
