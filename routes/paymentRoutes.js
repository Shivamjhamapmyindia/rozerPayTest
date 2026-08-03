/**
 * Payment Routes
 * ---------------
 * Defines all payment-related API endpoints.
 * Maps HTTP methods and paths to controller functions.
 * 
 * Routes:
 * POST /api/payment/create-order  - Create a new Razorpay order
 * POST /api/payment/verify        - Verify payment after checkout
 * POST /api/payment/webhook       - Handle Razorpay webhook events
 * GET  /api/payment/:orderId      - Get order details by Razorpay Order ID
 */

const express = require('express');
const router = express.Router();

const {
  createOrder,
  verifyPayment,
  handleWebhook,
  getOrderDetails,
} = require('../controllers/paymentController');

// Create a new Razorpay order
router.post('/create-order', createOrder);

// Verify payment signature after successful checkout
router.post('/verify', verifyPayment);

// Razorpay webhook endpoint (server-to-server notification)
router.post('/webhook', handleWebhook);

// Get order and payment details by Razorpay Order ID
router.get('/:orderId', getOrderDetails);

module.exports = router;
