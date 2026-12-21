import { Router } from 'express';
import { createPayment, getPaymentSummary } from '../controllers/paymentController';

const router = Router();
router.get('/summary', getPaymentSummary);
router.post('/', createPayment);

export default router;
