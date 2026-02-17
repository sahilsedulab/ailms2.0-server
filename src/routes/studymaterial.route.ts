import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import { StudyMaterialController } from '../controllers/StudyMaterialController';
import { attachUser, authenticate, checkRole } from '../middlewares/rbac';
import { uploadStudyMaterial } from '../config/multer.config';

export function createStudyMaterialRoutes(keycloak: Keycloak.Keycloak): Router {
    const router = Router();
    const studyMaterialController = new StudyMaterialController();

    /**
     * @route   POST /api/study-materials/upload
     * @desc    Upload new study material (Syllabus, Notes, Assignments, etc.)
     * @access  Faculty, HOD, Admins (Students are BLOCKED here)
     * @note    Controller handles specific logic (e.g., only HOD can upload Syllabus)
     * @note    Accepts file upload with field name 'studyMaterial'
     * @note    Supports: PDF, Images, Word docs (.doc, .docx), Text files, PowerPoint, Excel
     */
    router.post('/upload', 
        checkRole(keycloak, ['faculty', 'hod', 'college_admin']), 
        attachUser,
        uploadStudyMaterial,
        studyMaterialController.uploadMaterial
    );

    /**
     * @route   GET /api/study-materials
     * @desc    Get materials (supports query params: ?subjectId=...&type=...)
     * @access  Authenticated Users (Students, Faculty, HOD, Admins)
     */
    router.get('/', 
        authenticate(keycloak), 
        studyMaterialController.getMaterials
    );

    // DELETE /api/study-materials/:id
    router.delete('/:id',
        checkRole(keycloak, ['faculty', 'hod', 'college_admin', 'university_admin', 'super_admin']),
        attachUser,
        studyMaterialController.deleteMaterial.bind(studyMaterialController)
    );

    // PUT /api/study-materials/:id
    router.put('/:id',
        checkRole(keycloak, ['faculty', 'hod', 'college_admin', 'university_admin', 'super_admin']),
        attachUser,
        studyMaterialController.updateMaterial.bind(studyMaterialController)
    );

    /**
     * @route   POST /api/study-materials/:id/reactivate
     * @desc    Reactivate a deleted/hidden study material
     * @access  Faculty (own), HOD, Admin
     */
    router.post('/:id/reactivate',
        checkRole(keycloak, ['faculty', 'hod', 'college_admin', 'super_admin']),
        attachUser,
        studyMaterialController.reactivateMaterial.bind(studyMaterialController)
    );

    /**
     * @route   POST /api/study-materials/:id/toggle-submissions
     * @desc    Toggle accepting submissions for an assignment (open/close)
     * @access  Faculty (own), HOD, Admin
     */
    router.post('/:id/toggle-submissions',
        checkRole(keycloak, ['faculty', 'hod', 'college_admin', 'university_admin', 'super_admin']),
        attachUser,
        studyMaterialController.toggleSubmissions.bind(studyMaterialController)
    );

    return router;
}