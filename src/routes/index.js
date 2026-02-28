import express from 'express';
import { register, login, me } from '../modules/auth/auth.controller.js';
import { createOrder } from '../modules/orders/orders.controller.js';
import { razorpayWebhook } from '../modules/payments/payments.controller.js';
import { authRequired } from '../middleware/authRequired.js';

export const router = express.Router();

router.post('/auth/register', register);
router.post('/auth/login', login);
router.get('/auth/me', authRequired, me);

router.post('/orders/create', authRequired, createOrder);

router.post('/webhooks/razorpay', razorpayWebhook);
