# BanglaBiz Supershop

**A Retail Point-of-Sale (POS) and Inventory Management Application**

BanglaBiz Supershop is a web-based retail POS application designed to support product management, barcode-based product lookup, cashier operations, sales processing, payment recording, and inventory tracking.

The application combines a React frontend with a Node.js/Express backend and PostgreSQL database.

## Key Features

### Point of Sale (POS)
- Cashier and administrator login.
- Live product retrieval from PostgreSQL.
- Product search by name, SKU, and barcode.
- Shopping cart and quantity management.
- Discount calculation.
- Multiple payment methods.
- Sales checkout and invoice generation.

### Inventory and Product Management
- Product and category database structure.
- SKU and barcode support.
- Inventory quantity tracking.
- Stock validation during checkout.
- Automatic stock deduction after successful sales.
- Inventory movement records.

### Sales and Payment Processing
- Transaction-based sales processing.
- Sale item records.
- Payment recording.
- Tax classification and calculation.
- Input validation and error handling.

### Security
- Password hashing using bcrypt.
- JWT-based authentication.
- Role-based access for ADMIN and CASHIER.
- Protected sales API.
- Environment-based configuration for sensitive credentials.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19 |
| Build Tool | Vite |
| Backend | Node.js, Express 5 |
| Database | PostgreSQL |
| Authentication | JWT |
| Password Security | bcryptjs |
| API | REST |

## Project Structure

```text
BanglaBizSupershop/
├── backend/
│   ├── config/
│   ├── middleware/
│   ├── routes/
│   ├── server.js
│   ├── create-auth-table.js
│   └── .env.example
├── database/
│   └── SuperShopDB.txt
├── frontend/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

## Installation and Setup

### 1. Prerequisites

Install:
- Node.js and npm
- PostgreSQL
- Git

### 2. Create the PostgreSQL Database

Create the database:

```sql
CREATE DATABASE banglabiz_supershop;
```

Connect to the database and execute the SQL statements in:

`database/SuperShopDB.txt`

Then create the authentication table by following the backend setup instructions.

### 3. Configure the Backend

Open the backend directory:

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example` as a template.

Configure:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=banglabiz_supershop
DB_USER=your_postgres_username
DB_PASSWORD=your_postgres_password
PORT=5000
JWT_SECRET=your_long_random_secret
```

Create the authentication table:

```bash
node create-auth-table.js
```

Create an administrator account using a secure password hash. Do not commit account credentials or passwords to GitHub.

Start the backend:

```bash
npm start
```

The API runs at:

`http://localhost:5000`

### 4. Configure the Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local Vite URL displayed in the terminal.

For a different backend URL, configure `VITE_API_URL` in the frontend environment.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | API status |
| GET | `/api/health` | Database health check |
| POST | `/api/auth/login` | User login |
| GET | `/api/products` | Retrieve active products |
| POST | `/api/sales` | Process a sale (authenticated) |

## Development Checks

Run frontend linting:

```bash
cd frontend
npm run lint
```

Build the production frontend:

```bash
npm run build
```

## Project Status

The current implementation includes authentication, product retrieval, cashier POS operations, sales processing, payment recording, and inventory deduction.

Administrator dashboard sections for additional product management, reporting, and user management are not yet fully implemented.

Customer loyalty, referral, and purchasing database structures are included in the SQL schema, but their complete application workflows are not yet implemented.

## Developer

**Mostafa Liaquat Ali**

ERP & IT Systems | Business Applications | Digital Transformation

GitHub: https://github.com/mostafa-erp

---

*BanglaBiz Supershop — A practical retail technology project for modern business operations.*