# 💳 Razorpay Payment Gateway Demo

A complete production-style Razorpay Payment Gateway integration built with Node.js, Express, MongoDB, and vanilla JavaScript.

## 🏗️ Architecture

This project follows the **MVC (Model-View-Controller)** architecture pattern:

```
razorpay-demo/
├── config/
│   └── db.js                 # MongoDB connection configuration
├── controllers/
│   └── paymentController.js  # Payment business logic
├── middleware/               # Custom middleware (extensible)
├── models/
│   ├── Order.js              # Order schema/model
│   └── Payment.js            # Payment schema/model
├── routes/
│   └── paymentRoutes.js      # API route definitions
├── utils/
│   └── verifySignature.js    # HMAC signature verification utilities
├── public/
│   ├── index.html            # Payment form (main page)
│   ├── app.js                # Frontend JavaScript
│   ├── style.css             # Styles
│   ├── success.html          # Payment success page
│   └── failed.html           # Payment failure page
├── .env.example              # Environment variables template
├── .gitignore                # Git ignore rules
├── package.json              # Dependencies and scripts
├── server.js                 # Application entry point
└── README.md                 # This file
```

## 🚀 Installation & Setup

### Prerequisites

- **Node.js** (v14 or higher)
- **MongoDB** (local or Atlas cloud)
- **Razorpay Test Account** (free)

### Step 1: Clone & Install Dependencies

```bash
cd razorpay-demo
npm install
```

### Step 2: Configure Environment Variables

1. Copy the example env file:
   ```bash
   cp .env.example .env
   ```

2. Edit `.env` with your values:
   ```env
   PORT=5000
   MONGO_URI=mongodb://localhost:27017/razorpay-demo
   RAZORPAY_KEY_ID=rzp_test_your_key_id
   RAZORPAY_KEY_SECRET=your_key_secret
   WEBHOOK_SECRET=your_webhook_secret
   ```

### Step 3: MongoDB Setup

**Option A: Local MongoDB**
```bash
# Make sure MongoDB is running locally
mongod --dbname razorpay-demo
```

**Option B: MongoDB Atlas (Cloud)**
1. Create a free cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Get your connection string
3. Replace `MONGO_URI` in `.env` with your Atlas URI

### Step 4: Razorpay Test Keys

1. Sign up at [razorpay.com](https://razorpay.com)
2. Go to **Dashboard → Settings → API Keys**
3. Generate **Test Mode** keys
4. Copy `Key ID` and `Key Secret` to your `.env` file

### Step 5: Run the Application

```bash
# Development mode (with auto-restart)
npm run dev

# Production mode
npm start
```

The server will start at `http://localhost:5000`

## 📋 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/payment/create-order` | Create a new Razorpay order |
| POST | `/api/payment/verify` | Verify payment signature |
| POST | `/api/payment/webhook` | Handle Razorpay webhooks |
| GET | `/api/payment/:orderId` | Get order details |
| GET | `/api/health` | Server health check |

## 🧪 Testing Instructions

### Test Payment Flow

1. Open `http://localhost:5000` in your browser
2. Enter an amount (e.g., ₹100)
3. Fill in name, email, and phone
4. Click "Pay Now"
5. In the Razorpay checkout modal, use test credentials:

### Test Card Details

| Field | Value |
|-------|-------|
| Card Number | `4111 1111 1111 1111` |
| Expiry | Any future date |
| CVV | Any 3 digits |
| OTP | `1234` (for 3DS simulation) |

### Test UPI

| UPI ID | Result |
|--------|--------|
| `success@razorpay` | Payment succeeds |
| `failure@razorpay` | Payment fails |

### Test Netbanking

- Select any bank, use default test credentials provided by Razorpay

## 🔔 Webhook Configuration

1. Go to **Razorpay Dashboard → Webhooks**
2. Click **Add New Webhook**
3. Enter your endpoint URL: `https://your-domain.com/api/payment/webhook`
4. Set a **Secret** (add this to your `.env` as `WEBHOOK_SECRET`)
5. Select events:
   - `payment.captured`
   - `payment.failed`
   - `order.paid`
6. For local testing, use [ngrok](https://ngrok.com) to expose localhost:
   ```bash
   ngrok http 5000
   ```
   Then use the ngrok URL in the Razorpay dashboard.

## 🔐 Security Features

- **HMAC SHA256 Signature Verification**: All payments are verified using cryptographic signatures
- **Timing-Safe Comparison**: Prevents timing attacks on signature comparison
- **Duplicate Payment Prevention**: Checks for existing verified payments before processing
- **Webhook Signature Verification**: Validates that webhooks are genuinely from Razorpay
- **Environment Variables**: Sensitive keys are never hardcoded

## 🛠️ Technologies Used

- **Backend**: Node.js, Express.js
- **Database**: MongoDB with Mongoose ODM
- **Payment**: Razorpay SDK (Test Mode)
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Security**: HMAC SHA256, crypto module
- **Dev Tools**: nodemon, dotenv

## 📝 Payment Flow

```
1. User enters amount → Frontend
2. Frontend calls POST /api/payment/create-order → Backend
3. Backend creates Razorpay order via SDK → Razorpay API
4. Backend stores order in MongoDB → Database
5. Frontend receives order_id, opens Razorpay Checkout → Razorpay Modal
6. User completes payment → Razorpay processes
7. Razorpay returns payment_id + signature → Frontend
8. Frontend sends to POST /api/payment/verify → Backend
9. Backend verifies HMAC signature → Crypto verification
10. Backend updates order + stores payment → Database
11. Frontend redirects to success/failed page → User sees result
```

## ⚠️ Important Notes

- This demo uses **Razorpay Test Mode** — no real money is charged
- Always verify payment signatures on the **backend**, never trust frontend alone
- Webhooks serve as a backup verification mechanism
- In production, add rate limiting, input sanitization, and HTTPS

## 📄 License

ISC
