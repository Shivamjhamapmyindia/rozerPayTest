/**
 * Razorpay Payment Demo - Frontend JavaScript
 * ---------------------------------------------
 * Handles the payment flow:
 * 1. User enters amount and details
 * 2. Calls backend to create a Razorpay order
 * 3. Opens Razorpay Checkout modal
 * 4. Sends payment details to backend for verification
 * 5. Redirects to success/failed page based on result
 * 
 * Uses vanilla JavaScript with async/await for API calls.
 */

// DOM Elements
const paymentForm = document.getElementById('payment-form');
const payBtn = document.getElementById('pay-btn');
const btnText = document.getElementById('btn-text');
const btnLoader = document.getElementById('btn-loader');
const statusMessage = document.getElementById('status-message');

// API Base URL (uses the same origin since frontend is served by Express)
const API_BASE = '/api/payment';

/**
 * Show status message to the user
 * @param {string} message - Message text
 * @param {string} type - Message type: 'success', 'error', or 'warning'
 */
function showStatus(message, type) {
  statusMessage.textContent = message;
  statusMessage.className = `status-message ${type}`;
  statusMessage.classList.remove('hidden');
}

/**
 * Hide status message
 */
function hideStatus() {
  statusMessage.classList.add('hidden');
}

/**
 * Toggle loading state on the pay button
 * @param {boolean} isLoading - Whether to show loading state
 */
function setLoading(isLoading) {
  if (isLoading) {
    payBtn.disabled = true;
    btnText.textContent = 'Processing...';
    btnLoader.classList.remove('hidden');
  } else {
    payBtn.disabled = false;
    btnText.textContent = 'Pay Now';
    btnLoader.classList.add('hidden');
  }
}

/**
 * Create Order on Backend
 * -----------------------
 * Calls the /api/payment/create-order endpoint to create
 * a Razorpay order. Returns the order details and Razorpay key.
 * 
 * @param {number} amount - Payment amount in INR
 * @returns {Object} - { success, order, key }
 */
async function createOrder(amount) {
  const response = await fetch(`${API_BASE}/create-order`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ amount }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to create order');
  }

  return data;
}

/**
 * Verify Payment on Backend
 * --------------------------
 * After Razorpay Checkout completes, sends the payment details
 * to our backend for signature verification.
 * 
 * @param {Object} paymentData - { razorpay_order_id, razorpay_payment_id, razorpay_signature }
 * @returns {Object} - Verification result
 */
async function verifyPayment(paymentData) {
  const response = await fetch(`${API_BASE}/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(paymentData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Payment verification failed');
  }

  return data;
}

/**
 * Open Razorpay Checkout
 * -----------------------
 * Configures and opens the Razorpay payment modal.
 * Handles payment success and failure callbacks.
 * 
 * @param {Object} orderData - Order data from backend { order, key }
 * @param {Object} userDetails - User details { name, email, phone }
 */
function openRazorpayCheckout(orderData, userDetails) {
  // Razorpay Checkout configuration options
  const options = {
    // Razorpay API Key (public key, safe to expose on frontend)
    key: orderData.key,

    // Amount in paise (already set in the order)
    amount: orderData.order.amount,

    // Currency
    currency: orderData.order.currency,

    // Display name on checkout modal
    name: 'Razorpay Demo Store',

    // Description shown on checkout modal
    description: 'Payment for your order',

    // Razorpay Order ID (required for order-based payments)
    order_id: orderData.order.id,

    // Prefill customer details for convenience
    prefill: {
      name: userDetails.name,
      email: userDetails.email,
      contact: userDetails.phone,
    },

    // Custom notes (stored with the payment on Razorpay dashboard)
    notes: {
      purpose: 'Demo payment',
    },

    // Theme customization
    theme: {
      color: '#2563eb',
    },

    /**
     * Payment Success Handler
     * Called when payment is completed successfully on Razorpay's end.
     * We still need to verify the signature on our backend.
     */
    handler: async function (response) {
      try {
        showStatus('Verifying payment...', 'warning');

        // Send payment details to backend for verification
        const verificationResult = await verifyPayment({
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        });

        if (verificationResult.success) {
          // Payment verified successfully - redirect to success page
          // Pass payment ID as URL parameter for display
          window.location.href = `/success?payment_id=${response.razorpay_payment_id}&order_id=${response.razorpay_order_id}`;
        } else {
          // Verification failed - redirect to failed page
          window.location.href = `/failed?reason=verification_failed`;
        }

      } catch (error) {
        console.error('Verification error:', error);
        showStatus(`Verification error: ${error.message}`, 'error');
        setLoading(false);
      }
    },

    /**
     * Payment Modal Dismissed
     * Called when user closes the Razorpay checkout modal without paying.
     */
    modal: {
      ondismiss: function () {
        showStatus('Payment cancelled. You can try again.', 'warning');
        setLoading(false);
      },
    },
  };

  // Create Razorpay instance and open checkout modal
  const razorpayInstance = new Razorpay(options);

  // Handle payment failure event
  razorpayInstance.on('payment.failed', function (response) {
    console.error('Payment failed:', response.error);
    window.location.href = `/failed?reason=${response.error.reason}&code=${response.error.code}`;
  });

  // Open the Razorpay checkout modal
  razorpayInstance.open();
}

/**
 * Form Submit Handler
 * --------------------
 * Main entry point for the payment flow.
 * Validates input, creates order, and opens checkout.
 */
paymentForm.addEventListener('submit', async function (event) {
  // Prevent default form submission
  event.preventDefault();
  hideStatus();

  // Get form values
  const amount = parseFloat(document.getElementById('amount').value);
  const name = document.getElementById('name').value.trim();
  const email = document.getElementById('email').value.trim();
  const phone = document.getElementById('phone').value.trim();

  // Validate amount
  if (!amount || amount <= 0) {
    showStatus('Please enter a valid amount greater than 0', 'error');
    return;
  }

  // Minimum amount check (Razorpay minimum is ₹1)
  if (amount < 1) {
    showStatus('Minimum payment amount is ₹1', 'error');
    return;
  }

  // Show loading state
  setLoading(true);

  try {
    // Step 1: Create order on backend
    showStatus('Creating order...', 'warning');
    const orderData = await createOrder(amount);

    if (!orderData.success) {
      throw new Error(orderData.message || 'Failed to create order');
    }

    // Step 2: Open Razorpay Checkout with order details
    hideStatus();
    openRazorpayCheckout(orderData, { name, email, phone });

  } catch (error) {
    console.error('Error:', error);
    showStatus(`Error: ${error.message}`, 'error');
    setLoading(false);
  }
});
