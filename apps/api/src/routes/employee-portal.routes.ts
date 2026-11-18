import { Router } from 'express';
import { getMyAssets, reportIssue } from '../controllers/employee-portal.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

// All routes require basic authentication
router.use(authenticate);

router.get('/my-assets', getMyAssets);
router.post('/report-issue', reportIssue);

export default router;
