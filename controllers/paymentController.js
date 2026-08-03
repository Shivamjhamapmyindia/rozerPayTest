/**
 * Payment Controller
 * ------------------
 * Handles all payment-related business logic:
 * - Creating Razorpay orders
 * - Verifying payment signatures
 * - Processing webhook events
 * - Fetching order details
 * 
 * Uses the Razorpay SDK for order creation and
 * custom utility functions for signature verification.
 */

const Razorpay = require('razorpay');
const crypto = require('crypto');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const { verifyPaymentSignature, verifyWebhookSignature } = require('../utils/verifySignature');

// Initialize Razorpay instance with API credentials
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

/**
 * Create Order
 * ------------
 * POST /api/payment/create-order
 * 
 * Creates a new Razorpay order and stores it in the database.
 * The frontend uses the returned order ID to open Razorpay Checkout.
 * 
 * Request Body:
 * - amount: Payment amount in INR (will be converted to paise)
 * 
 * Response:
 * - success: boolean
 * - order: Razorpay order object
 * - key: Razorpay key ID (needed by frontend for checkout)
 */
const createOrder = async (req, res) => {
  try {
    const { amount } = req.body;

    // Validate amount
    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid amount greater than 0',
      });
    }

    // Convert amount to paise (smallest currency unit for INR)
    // Razorpay expects amount in paise (1 INR = 100 paise)
    const amountInPaise = Math.round(amount * 100);

    // Generate a unique receipt ID for internal tracking
    const receipt = `receipt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    // Create order options for Razorpay
    const options = {
      amount: amountInPaise,
      currency: 'INR',
      receipt: receipt,
      payment_capture: 1, // Auto-capture payment after authorization
    };

    // Create order using Razorpay SDK
    const razorpayOrder = await razorpay.orders.create(options);

    // Store the order in our database
    const order = await Order.create({
      amount: amountInPaise,
      currency: 'INR',
      receipt: receipt,
      razorpayOrderId: razorpayOrder.id,
      status: 'created',
    });

    console.log(`📦 Order created: ${razorpayOrder.id} | Amount: ₹${amount}`);

    // Send response with order details and Razorpay key
    res.status(201).json({
      success: true,
      order: razorpayOrder,
      key: process.env.RAZORPAY_KEY_ID,
    });

  } catch (error) {
    console.error('❌ Error creating order:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to create order. Please try again.',
      error: error.message,
    });
  }
};

/**
 * Verify Payment
 * --------------
 * POST /api/payment/verify
 * 
 * Verifies the payment signature after successful payment.
 * Razorpay sends razorpay_order_id, razorpay_payment_id, and
 * razorpay_signature to confirm payment authenticity.
 * 
 * This prevents man-in-the-middle attacks where someone could
 * fake a successful payment response.
 * 
 * Request Body:
 * - razorpay_order_id: Order ID from Razorpay
 * - razorpay_payment_id: Payment ID from Razorpay
 * - razorpay_signature: HMAC signature from Razorpay
 * 
 * Response:
 * - success: boolean
 * - message: Verification result
 * - payment: Payment document from database
 */
const verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    // Validate required fields
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: 'Missing required payment verification fields',
      });
    }

    // Prevent duplicate payment processing
    // Check if this payment has already been verified
    const existingPayment = await Payment.findOne({ razorpayPaymentId: razorpay_payment_id });
    if (existingPayment && existingPayment.status === 'verified') {
      console.log(`⚠️  Duplicate verification attempt for payment: ${razorpay_payment_id}`);
      return res.status(200).json({
        success: true,
        message: 'Payment already verified',
        payment: existingPayment,
      });
    }

    // Verify the payment signature using HMAC SHA256
    const isValid = verifyPaymentSignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      process.env.RAZORPAY_KEY_SECRET
    );

    if (isValid) {
      // Signature is valid - payment is authentic
      // Fetch order to get the amount
      const order = await Order.findOne({ razorpayOrderId: razorpay_order_id });

      if (!order) {
        return res.status(404).json({
          success: false,
          message: 'Order not found in database',
        });
      }

      // Update order status to paid
      order.status = 'paid';
      await order.save();

      // Create or update payment record
      const payment = await Payment.findOneAndUpdate(
        { razorpayPaymentId: razorpay_payment_id },
        {
          razorpayOrderId: razorpay_order_id,
          razorpayPaymentId: razorpay_payment_id,
          signature: razorpay_signature,
          amount: order.amount,
          status: 'verified',
        },
        { upsert: true, new: true } // Create if doesn't exist, return updated doc
      );

      console.log(`✅ Payment verified: ${razorpay_payment_id} | Order: ${razorpay_order_id}`);

      res.status(200).json({
        success: true,
        message: 'Payment verified successfully',
        payment,
      });

    } else {
      // Signature verification failed - possible tampering
      console.warn(`⚠️  Invalid signature for payment: ${razorpay_payment_id}`);

      // Update order status to failed
      await Order.findOneAndUpdate(
        { razorpayOrderId: razorpay_order_id },
        { status: 'failed' }
      );

      // Record failed payment attempt
      await Payment.findOneAndUpdate(
        { razorpayPaymentId: razorpay_payment_id },
        {
          razorpayOrderId: razorpay_order_id,
          razorpayPaymentId: razorpay_payment_id,
          signature: razorpay_signature,
          amount: 0,
          status: 'failed',
        },
        { upsert: true, new: true }
      );

      res.status(400).json({
        success: false,
        message: 'Payment verification failed. Invalid signature.',
      });
    }

  } catch (error) {
    console.error('❌ Error verifying payment:', error.message);
    res.status(500).json({
      success: false,
      message: 'Payment verification encountered an error',
      error: error.message,
    });
  }
};

/**
 * Webhook Handler
 * ---------------
 * POST /api/payment/webhook
 * 
 * Handles Razorpay webhook events for server-to-server notifications.
 * This is a backup verification mechanism - even if the frontend
 * verification fails (e.g., user closes browser), webhooks ensure
 * we capture the payment status.
 * 
 * Common webhook events:
 * - payment.authorized: Payment was authorized
 * - payment.captured: Payment was captured (money received)
 * - payment.failed: Payment attempt failed
 * - order.paid: Order was fully paid
 * 
 * Important: Webhook endpoint receives raw body for signature verification.
 */
const handleWebhook = async (req, res) => {
  try {
    // Get the signature from request headers
    const webhookSignature = req.headers['x-razorpay-signature'];

    if (!webhookSignature) {
      console.warn('⚠️  Webhook received without signature');
      return res.status(400).json({ message: 'Missing webhook signature' });
    }

    // Get the raw body for signature verification
    // Note: Express needs raw body parser for this route
    const rawBody = JSON.stringify(req.body);

    // Verify webhook signature
    const isValid = verifyWebhookSignature(
      rawBody,
      webhookSignature,
      process.env.WEBHOOK_SECRET
    );

    if (!isValid) {
      console.warn('⚠️  Invalid webhook signature received');
      return res.status(400).json({ message: 'Invalid webhook signature' });
    }

    // Extract event data
    const event = req.body.event;
    const payload = req.body.payload;

    console.log(`🔔 Webhook received: ${event}`);

    // Handle different webhook events
    switch (event) {
      case 'payment.captured': {
        // Payment was successfully captured
        const paymentEntity = payload.payment.entity;
        const orderId = paymentEntity.order_id;
        const paymentId = paymentEntity.id;

        // Prevent duplicate processing
        const existingPayment = await Payment.findOne({ razorpayPaymentId: paymentId });
        if (existingPayment && existingPayment.status === 'verified') {
          console.log(`ℹ️  Payment ${paymentId} already processed via frontend verification`);
          return res.status(200).json({ status: 'already_processed' });
        }

        // Update order status
        await Order.findOneAndUpdate(
          { razorpayOrderId: orderId },
          { status: 'paid' }
        );

        // Create or update payment record
        await Payment.findOneAndUpdate(
          { razorpayPaymentId: paymentId },
          {
            razorpayOrderId: orderId,
            razorpayPaymentId: paymentId,
            signature: webhookSignature,
            paymentMethod: paymentEntity.method || 'unknown',
            amount: paymentEntity.amount,
            status: 'verified',
          },
          { upsert: true, new: true }
        );

        console.log(`✅ Webhook: Payment captured - ${paymentId}`);
        break;
      }

      case 'payment.failed': {
        // Payment attempt failed
        const failedPayment = payload.payment.entity;
        const failedOrderId = failedPayment.order_id;

        // Update order status to failed
        await Order.findOneAndUpdate(
          { razorpayOrderId: failedOrderId },
          { status: 'failed' }
        );

        console.log(`❌ Webhook: Payment failed for order - ${failedOrderId}`);
        break;
      }

      case 'order.paid': {
        // Order was fully paid
        const orderEntity = payload.order.entity;

        await Order.findOneAndUpdate(
          { razorpayOrderId: orderEntity.id },
          { status: 'paid' }
        );

        console.log(`✅ Webhook: Order paid - ${orderEntity.id}`);
        break;
      }

      default:
        console.log(`ℹ️  Unhandled webhook event: ${event}`);
    }

    // Always respond with 200 to acknowledge receipt
    // Razorpay will retry if it doesn't get a 200 response
    res.status(200).json({ status: 'ok' });

  } catch (error) {
    console.error('❌ Webhook processing error:', error.message);
    // Still return 200 to prevent Razorpay from retrying
    // Log the error for investigation
    res.status(200).json({ status: 'error_logged' });
  }
};

/**
 * Get Order Details
 * -----------------
 * GET /api/payment/:orderId
 * 
 * Fetches order and associated payment details from the database.
 * Useful for checking payment status on the frontend.
 * 
 * Params:
 * - orderId: Razorpay Order ID
 * 
 * Response:
 * - success: boolean
 * - order: Order document
 * - payment: Payment document (if exists)
 */
const getOrderDetails = async (req, res) => {
  try {
    const { orderId } = req.params;

    // Find order by Razorpay Order ID
    const order = await Order.findOne({ razorpayOrderId: orderId });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found',
      });
    }

    // Find associated payment (if any)
    const payment = await Payment.findOne({ razorpayOrderId: orderId });

    res.status(200).json({
      success: true,
      order,
      payment: payment || null,
    });

  } catch (error) {
    console.error('❌ Error fetching order:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch order details',
      error: error.message,
    });
  }
};

module.exports = {
  createOrder,
  verifyPayment,
  handleWebhook,
  getOrderDetails,
};
