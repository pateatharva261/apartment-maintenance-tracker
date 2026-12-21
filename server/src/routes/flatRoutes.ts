import { Router } from 'express';
import { createFlat, deleteFlat, getFlat, listFlats, updateFlat } from '../controllers/flatController';

const router = Router();
router.get('/', listFlats);
router.get('/:id', getFlat);
router.post('/', createFlat);
router.put('/:id', updateFlat);
router.delete('/:id', deleteFlat);

export default router;
