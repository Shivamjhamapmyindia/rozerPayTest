/**
 * Server Entry Point
 * -------------------
 * Main application file that:
 * 1. Loads environment variables
 * 2. Connects to MongoDB
 * 3. Configures Express middleware
 * 4. Mounts API routes
 * 5. Serves static frontend files
 * 6. Starts the HTTP server
 */

// Load environment variables FIRST (before any other imports that need them)
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');
const paymentRoutes = require('./routes/paymentRoutes');

// Initialize Express application
const app = express();

// ==========================================
// MIDDLEWARE CONFIGURATION
// ==========================================

// Enable CORS for cross-origin requests (useful during development)
app.use(cors());

// Parse JSON request bodies (for API endpoints)
app.use(express.json());

// Parse URL-encoded request bodies (for form submissions)
app.use(express.urlencoded({ extended: true }));

// Serve static files from the 'public' directory
// This serves index.html, app.js, style.css, etc.
app.use(express.static(path.join(__dirname, 'public')));

// ==========================================
// API ROUTES
// ==========================================

// Mount payment routes at /api/payment
app.use('/api/payment', paymentRoutes);

// ==========================================
// HEALTH CHECK ENDPOINT
// ==========================================

// Simple health check to verify server is running
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'Razorpay Demo Server is running',
    timestamp: new Date().toISOString(),
  });
});

// ==========================================
// FRONTEND ROUTES (SPA Fallback)
// ==========================================

// Serve success page
app.get('/success', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'success.html'));
});

// Serve failed page
app.get('/failed', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'failed.html'));
});

// Fallback: Serve index.html for any unmatched routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ==========================================
// START SERVER
// ==========================================

const PORT = process.env.PORT || 5000;

/**
 * Start the server only after database connection is established.
 * This ensures the app doesn't accept requests before DB is ready.
 */
const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();

    // Start listening for requests
    app.listen(PORT, () => {
      console.log(`\n🚀 Server running on http://localhost:${PORT}`);
      console.log(`📁 Frontend served from: ${path.join(__dirname, 'public')}`);
      console.log(`🔑 Razorpay Key: ${process.env.RAZORPAY_KEY_ID}`);
      console.log(`\n📋 API Endpoints:`);
      console.log(`   POST /api/payment/create-order`);
      console.log(`   POST /api/payment/verify`);
      console.log(`   POST /api/payment/webhook`);
      console.log(`   GET  /api/payment/:orderId`);
      console.log(`   GET  /api/health\n`);
    });

  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
};

// Launch the application
startServer();
