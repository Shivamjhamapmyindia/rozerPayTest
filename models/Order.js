/**
 * Order Model
 * -----------
 * Represents a Razorpay order in the database.
 * Stores order details including amount, currency, receipt,
 * Razorpay order ID, and current status.
 */

const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    // Amount in the smallest currency unit (e.g., paise for INR)
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
    },

    // Currency code (e.g., INR, USD)
    currency: {
      type: String,
      required: [true, 'Currency is required'],
      default: 'INR',
      uppercase: true,
    },

    // Unique receipt identifier for internal tracking
    receipt: {
      type: String,
      required: [true, 'Receipt is required'],
      unique: true,
    },

    // Order ID returned by Razorpay after order creation
    razorpayOrderId: {
      type: String,
      unique: true,
      sparse: true, // Allows null values while maintaining uniqueness
    },

    // Current status of the order
    status: {
      type: String,
      enum: ['created', 'attempted', 'paid', 'failed'],
      default: 'created',
    },
  },
  {
    // Automatically add createdAt and updatedAt fields
    timestamps: true,
  }
);

// Index for faster queries on razorpayOrderId
orderSchema.index({ razorpayOrderId: 1 });

module.exports = mongoose.model('Order', orderSchema);
