import express from 'express';
import { TaskController } from '../controllers/TaskController';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const router = express.Router({ mergeParams: true });

const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ storage });

router.post('/', TaskController.createTask);
router.get('/', TaskController.getTasks);
router.get('/:id', TaskController.getTaskById);
router.get('/:id/status', TaskController.getTaskStatus);
router.put('/:id/submit', TaskController.submitTask);
router.put('/:id/pause', TaskController.pauseTask);
router.put('/:id/resume', TaskController.resumeTask);
router.put('/:id/rollback', TaskController.rollbackTask);
router.post('/:id/upload/magnetic-field', upload.single('file'), TaskController.uploadMagneticFieldData);
router.post('/:id/upload/corona-image', upload.single('file'), TaskController.uploadCoronaImage);

export default router;
