/**
 * Payment Model
 * -------------
 * Represents a verified payment in the database.
 * Stores payment details from Razorpay including order ID,
 * payment ID, signature, payment method, amount, and status.
 */

const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    // Razorpay Order ID associated with this payment
    razorpayOrderId: {
      type: String,
      required: [true, 'Razorpay Order ID is required'],
    },

    // Unique Razorpay Payment ID
    razorpayPaymentId: {
      type: String,
      required: [true, 'Razorpay Payment ID is required'],
      unique: true,
    },

    // Razorpay signature for verification
    signature: {
      type: String,
      required: [true, 'Payment signature is required'],
    },

    // Payment method used (e.g., card, netbanking, upi, wallet)
    paymentMethod: {
      type: String,
      default: 'unknown',
    },

    // Payment amount in the smallest currency unit (paise for INR)
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
    },

    // Payment verification status
    status: {
      type: String,
      enum: ['pending', 'verified', 'failed'],
      default: 'pending',
    },
  },
  {
    // Automatically add createdAt and updatedAt fields
    timestamps: true,
  }
);

// Index for faster lookups
paymentSchema.index({ razorpayOrderId: 1 });
paymentSchema.index({ razorpayPaymentId: 1 });

module.exports = mongoose.model('Payment', paymentSchema);
