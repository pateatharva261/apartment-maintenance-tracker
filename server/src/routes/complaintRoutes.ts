import { Router } from 'express';
import {
  createComplaint,
  deleteComplaint,
  getComplaint,
  listComplaints,
  updateComplaint,
} from '../controllers/complaintController';

const router = Router();
router.get('/', listComplaints);
router.get('/:id', getComplaint);
router.post('/', createComplaint);
router.patch('/:id', updateComplaint);
router.delete('/:id', deleteComplaint);

export default router;
