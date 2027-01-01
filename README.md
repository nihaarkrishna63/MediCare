# MediCare – Hospital Management System

MediCare is a full-stack hospital management system developed using React,
Node.js, Express.js and Floci GCP. It provides a centralized platform for
patients, doctors and administrators to manage appointments, doctor schedules,
patient records and hospital operations.

The project was developed individually as an academic demonstration using
fictional patient data.

## Features

### Patient Module
- User registration and login
- Online appointment booking
- Doctor and time slot selection
- Appointment status tracking
- Appointment notifications
- Patient profile management

### Doctor Module
- Dedicated doctor dashboard
- Patient appointment history
- Appointment confirmation, completion and cancellation
- Demonstration patient records management
- Doctor profile and appointment statistics

### Administrator Module
- Centralized administration dashboard
- Add, edit and delete doctor profiles
- Create doctor login accounts
- View registered users
- Manage hospital appointments
- Manage demonstration patient records
- Generate appointment reports and statistics

## Technologies Used

| Component | Technology |
|---|---|
| Frontend | React, CSS, JavaScript |
| Backend | Node.js, Express.js |
| Database | Firestore emulated using Floci GCP |
| Authentication | JWT and bcrypt |
| API Communication | REST APIs and Fetch API |
| Containerization | Docker |
| Development Tools | VS Code, Vite, npm |
| API Testing | Postman |
| Version Control | Git and GitHub |
| Cloud Hosting | Railway (deployment in progress) |

## System Architecture

Patient / Doctor / Administrator
                |
          React Frontend
                |
            REST API
                |
       Node.js + Express.js
                |
          Floci GCP
                |
       Firestore Database

## Project Structure

```text
MediCare/
├── backend/
│   ├── server.js
│   ├── database.js
│   ├── auth.js
│   ├── authmiddleware.js
│   ├── package.json
│   └── package-lock.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

## Installation and Setup

### Prerequisites

- Node.js and npm
- Docker Desktop
- Git
- Visual Studio Code

### 1. Clone the Repository

Clone this repository using GitHub Desktop or the GitHub repository URL.
Open the downloaded MediCare folder in Visual Studio Code.

### 2. Start Floci GCP

Make sure Docker Desktop is running.

```bash
docker run -d --name medicare-floci -p 127.0.0.1:4588:4588 -v medicare-floci-data:/app/data -e FLOCI_GCP_STORAGE_MODE=hybrid -e FLOCI_GCP_STORAGE_PERSISTENT_PATH=/app/data floci/floci-gcp:latest
```

If you already have a local Floci container running on port 4588,
you can continue using it instead.

### 3. Configure the Backend

Open a terminal and execute:

```bash
cd backend
npm install
```

Create a `.env` file inside the backend folder:

```env
PORT=5000
JWT_SECRET=REPLACE_WITH_YOUR_GENERATED_SECRET
FIRESTORE_EMULATOR_HOST=localhost:4588
```

Generate a secure JWT secret using:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Replace the placeholder in `.env` with the generated secret.

Start the backend:

```bash
npm start
```

Backend URL: http://localhost:5000

### 4. Start the Frontend

Open another terminal from the main MediCare folder:

```bash
cd frontend
npm install
npm run dev
```

Frontend URL: http://localhost:5173

### 5. Configure Demonstration Accounts

Patients can register through the application.

Administrator accounts must be provisioned separately by the project owner.
Administrators can then create doctor profiles and doctor login accounts.

Local seed scripts containing demonstration credentials are intentionally
excluded from the public repository.

## Security Features

- Password hashing using bcrypt
- JWT-based authentication
- Role-based authorization
- Protected patient record endpoints
- Backend input validation
- Duplicate appointment slot checks
- Environment variables for confidential configuration
- Private database networking during cloud deployment

## Testing

The application was tested locally for:

- User registration and authentication
- Patient, doctor and administrator access
- Appointment booking and status updates
- Duplicate appointment slot validation
- Doctor management
- Patient records management
- Search and filtering
- Notifications
- Dashboard responsiveness

## Business Applications

MediCare demonstrates how hospitals, clinics and healthcare centres could
digitize appointment scheduling, doctor management and administrative
operations to reduce manual effort and improve coordination.

## Future Enhancements

- Email and SMS appointment reminders
- Online payments
- Electronic prescriptions
- Telemedicine consultations
- Downloadable medical reports
- Advanced healthcare analytics
- Automated database backups
- Enhanced security and privacy protection

## Deployment

The source code is maintained on GitHub. Cloud deployment using Railway
and a privately networked Floci GCP Docker container is being configured.

Public deployment has not yet been fully verified.

## Developer

**Kurapati Nihaar Krishna**

Developed individually as a college academic project.

## Disclaimer

MediCare is an educational demonstration system. It uses fictional patient
information and a local cloud emulator. It is not intended for actual
clinical use or the storage of real medical records.
