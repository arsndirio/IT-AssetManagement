import { Router } from 'express';
import { getMyAssets, getMyNotifications, reportIssue } from '../controllers/employee-portal.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validation.middleware';
import { reportIssueSchema } from '../validators/portal.validator';

const router = Router();

// All routes require basic authentication
router.use(authenticate);

router.get('/my-assets', getMyAssets);
router.get('/notifications', getMyNotifications);
router.post('/report-issue', validate(reportIssueSchema), reportIssue);

export default router;
