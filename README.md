# MedCore — Clinic Management System

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)

A professional, full-featured **Clinic Management System** built with HTML, CSS, JavaScript, and Firebase. Designed for healthcare clinics to manage doctor and receptionist workflows, patient records, token generation, prescriptions, and billing — all in a modern, corporate-grade UI.

---

## Table of Contents

- [Features](#features)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Tech Stack](#tech-stack)
- [Setup & Installation](#setup--installation)
- [Firebase Configuration](#firebase-configuration)
- [Workflow & Usage](#workflow--usage)
- [Database Schema](#database-schema)
- [Security](#security)
- [Screenshots](#screenshots)
- [Contributing](#contributing)
- [License](#license)

---

## Features

### Authentication & Authorization
- **Role-based login** — Doctor and Receptionist portals with separate dashboards
- **Secure registration** with Firebase Authentication
- **Auto-redirect** based on user role after login
- **Session persistence** — users stay logged in across browser sessions

### Doctor Portal
- **Dashboard overview** with real-time stats (total patients, today's visits, queue count, prescriptions)
- **Patient queue** — view waiting patients in real-time with token numbers
- **Attend patients** — open patient details, view medical history, write prescriptions
- **Prescription management** — diagnosis, symptoms, medications, notes, follow-up dates
- **Patient records** — view all registered patients with search functionality
- **Visit history** — complete log of all completed consultations

### Receptionist Portal
- **Dashboard overview** with quick action buttons and real-time stats
- **Patient registration** — comprehensive form with name, age, gender, phone, email, blood group, address, allergies, existing conditions
- **Token generation** — automatic sequential token numbering per day, assign to specific doctor, set priority (Normal/Urgent/Emergency)
- **Token management** — view active tokens, cancel tokens, real-time status updates
- **Billing system** — create itemized bills with multiple charge items, quantity, discounts, payment methods (Cash/Card/UPI/Insurance)
- **Invoice generation** — professional invoice preview with print functionality
- **Invoice history** — view and reprint all past invoices
- **Patient directory** — search and view all registered patients

### General
- **Real-time updates** via Firestore onSnapshot listeners
- **Responsive design** — works on desktop, tablet, and mobile
- **Toast notifications** for all user actions
- **Activity timeline** on dashboard
- **Search functionality** across patient records
- **Print-ready invoices**
- **Logging system** — all actions logged to Firestore for audit trail

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENT (Browser)                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │  Login Page   │  │Doctor Portal │  │Receptionist Portal│  │
│  │  (index.html) │  │(doctor-      │  │(receptionist-     │  │
│  │              │  │ dashboard)   │  │ dashboard)        │   │
│  └──────┬───────┘  └──────┬───────┘  └────────┬──────────┘  │
│         │                 │                    │              │
│  ┌──────┴─────────────────┴────────────────────┴──────────┐  │
│  │                  JavaScript Modules                     │  │
│  │  auth.js  │  doctor.js  │  receptionist.js              │  │
│  └──────────────────────┬──────────────────────────────────┘  │
│                         │                                     │
│  ┌──────────────────────┴──────────────────────────────────┐  │
│  │              firebase-config.js + Logger                 │  │
│  └──────────────────────┬──────────────────────────────────┘  │
└─────────────────────────┼───────────────────────────────────┘
                          │ HTTPS
┌─────────────────────────┼───────────────────────────────────┐
│                    FIREBASE BACKEND                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │  Firebase     │  │  Firestore   │  │  Firestore       │   │
│  │  Auth         │  │  Database    │  │  Security Rules  │   │
│  └──────────────┘  └──────────────┘  └──────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

---

## Project Structure

```
medcore/
├── index.html                  # Login & Registration page
├── doctor-dashboard.html       # Doctor portal
├── receptionist-dashboard.html # Receptionist portal
├── README.md                   # Project documentation
│
├── css/
│   ├── styles.css              # Global styles (layout, components, utilities)
│   ├── login.css               # Login page specific styles
│   └── dashboard.css           # Dashboard section visibility
│
└── js/
    ├── firebase-config.js      # Firebase initialization & Logger utility
    ├── auth.js                 # Authentication module (login, register, role selection)
    ├── doctor.js               # Doctor dashboard logic
    └── receptionist.js         # Receptionist dashboard logic
```

---

## Tech Stack

| Technology | Purpose |
|------------|---------|
| **HTML5** | Semantic markup, page structure |
| **CSS3** | Styling, responsive design, animations |
| **JavaScript (ES5+)** | Client-side logic, DOM manipulation |
| **Firebase Auth** | User authentication (email/password) |
| **Firebase Firestore** | NoSQL cloud database for all data |
| **Font Awesome 6** | Icons throughout the UI |
| **Google Fonts (Inter)** | Typography |

---

## Setup & Installation

### Prerequisites
- A modern web browser (Chrome, Firefox, Edge, Safari)
- A Firebase project (free tier is sufficient)
- A local web server (e.g., VS Code Live Server extension, or Python's `http.server`)

### Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/YOUR_USERNAME/medcore-clinic-management.git
   cd medcore-clinic-management
   ```

2. **Create a Firebase project**
   - Go to [Firebase Console](https://console.firebase.google.com/)
   - Click "Add Project" and follow the setup wizard
   - Enable **Authentication** → Email/Password sign-in method
   - Enable **Cloud Firestore** → Start in test mode

3. **Configure Firebase credentials**
   - In Firebase Console → Project Settings → General → Your Apps → Web App
   - Copy the config object
   - Open `js/firebase-config.js` and replace the placeholder values:
     ```javascript
     const firebaseConfig = {
         apiKey: "YOUR_ACTUAL_API_KEY",
         authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
         projectId: "YOUR_PROJECT_ID",
         storageBucket: "YOUR_PROJECT_ID.appspot.com",
         messagingSenderId: "YOUR_SENDER_ID",
         appId: "YOUR_APP_ID"
     };
     ```

4. **Create Firestore indexes** (required for compound queries)
   - In Firebase Console → Firestore → Indexes → Add Index:
     - Collection: `tokens` | Fields: `doctorId` (Asc), `date` (Asc), `status` (Asc) | Query scope: Collection
     - Collection: `tokens` | Fields: `doctorId` (Asc), `date` (Asc), `tokenNumber` (Desc) | Query scope: Collection
     - Collection: `tokens` | Fields: `date` (Asc), `tokenNumber` (Asc) | Query scope: Collection
     - Collection: `tokens` | Fields: `doctorId` (Asc), `status` (Asc), `completedAt` (Desc) | Query scope: Collection
     - Collection: `prescriptions` | Fields: `doctorId` (Asc), `createdAt` (Desc) | Query scope: Collection
     - Collection: `prescriptions` | Fields: `patientId` (Asc), `createdAt` (Desc) | Query scope: Collection

5. **Run the application**
   - Using VS Code: Install "Live Server" extension → Right-click `index.html` → "Open with Live Server"
   - Using Python: `python -m http.server 8080` → Open `http://localhost:8080`
   - Using Node.js: `npx serve .` → Open the provided URL

---

## Firebase Configuration

### Firestore Security Rules (Recommended for Production)

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users collection
    match /users/{userId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == userId;
    }

    // Patients collection
    match /patients/{patientId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null;
      allow update: if request.auth != null;
    }

    // Tokens collection
    match /tokens/{tokenId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null;
      allow update: if request.auth != null;
    }

    // Prescriptions collection
    match /prescriptions/{prescriptionId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null;
    }

    // Bills collection
    match /bills/{billId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null;
    }

    // Logs collection
    match /logs/{logId} {
      allow create: if true;
      allow read: if request.auth != null;
    }
  }
}
```

---

## Workflow & Usage

### Complete Workflow

```
1. RECEPTIONIST registers a new patient
        ↓
2. RECEPTIONIST issues a token (assigns patient to a doctor)
        ↓
3. DOCTOR sees the patient appear in their queue (real-time)
        ↓
4. DOCTOR clicks "Attend" → views patient details
        ↓
5. DOCTOR writes prescription (diagnosis, medications, notes)
        ↓
6. DOCTOR saves prescription → token marked as "Completed"
        ↓
7. RECEPTIONIST generates a bill for the visit
        ↓
8. RECEPTIONIST prints/saves the invoice
```

### Step-by-Step Guide

1. **First-time Setup**
   - Open the app → Register a Doctor account (select "Doctor" role)
   - Log out → Register a Receptionist account (select "Receptionist" role)

2. **Receptionist Workflow**
   - Log in as Receptionist
   - Go to "Register Patient" → Fill in patient details → Submit
   - Go to "Token Management" → Select patient, assign doctor, set reason → Generate Token
   - Go to "Billing" → Select patient, add charge items → Generate Bill
   - View/print invoices from "Invoice History"

3. **Doctor Workflow**
   - Log in as Doctor
   - View dashboard for today's stats and queue
   - Click "Attend" on a waiting patient
   - Review patient details, write prescription
   - Save prescription → visit is marked complete

---

## Database Schema

### Collections

| Collection | Description |
|------------|-------------|
| `users` | Doctor and Receptionist accounts |
| `patients` | Patient records |
| `tokens` | Daily token/queue entries |
| `prescriptions` | Doctor prescriptions |
| `bills` | Generated invoices |
| `logs` | System audit logs |

### Document Structures

**users**
```json
{
  "name": "Dr. John Smith",
  "email": "john@clinic.com",
  "phone": "9876543210",
  "role": "doctor",
  "specialization": "Cardiologist",
  "status": "active",
  "createdAt": "Timestamp"
}
```

**patients**
```json
{
  "name": "Jane Doe",
  "phone": "9876543210",
  "age": 35,
  "gender": "Female",
  "email": "jane@email.com",
  "bloodGroup": "O+",
  "address": "123 Main St",
  "allergies": "Penicillin",
  "conditions": "Diabetes",
  "registeredBy": "uid",
  "createdAt": "Timestamp",
  "lastVisit": "Timestamp",
  "lastDiagnosis": "Hypertension"
}
```

**tokens**
```json
{
  "tokenNumber": 1,
  "patientId": "abc123",
  "patientName": "Jane Doe",
  "doctorId": "xyz789",
  "doctorName": "Dr. John Smith",
  "reason": "General Checkup",
  "priority": "normal",
  "status": "waiting",
  "date": "2026-02-13",
  "issuedBy": "uid",
  "createdAt": "Timestamp"
}
```

**bills**
```json
{
  "invoiceNumber": "INV-12345678",
  "patientId": "abc123",
  "patientName": "Jane Doe",
  "items": [
    { "description": "Consultation", "quantity": 1, "unitPrice": 500, "total": 500 }
  ],
  "subtotal": 500,
  "discountPercent": 10,
  "discountAmount": 50,
  "grandTotal": 450,
  "paymentMethod": "Cash",
  "date": "2026-02-13",
  "createdAt": "Timestamp"
}
```

---

## Security

- **Authentication**: Firebase Auth with email/password
- **Authorization**: Role-based access control (Doctor vs Receptionist)
- **Data validation**: Client-side form validation on all inputs
- **Firestore rules**: Authenticated users only (see rules above)
- **Logging**: All critical actions logged for audit trail
- **No hardcoded credentials**: Firebase config is separated into its own file

---

## Optimization

- **Modular code**: Separate JS files for each module (auth, doctor, receptionist)
- **Real-time listeners**: Firestore onSnapshot for live queue updates
- **Lazy loading**: Data loaded only when sections are accessed
- **Minimal dependencies**: Only Firebase SDK, Font Awesome, and Google Fonts (CDN)
- **CSS variables**: Centralized theming for easy customization
- **Responsive design**: Mobile-first approach with CSS Grid and Flexbox

---

## Browser Support

| Browser | Support |
|---------|---------|
| Chrome 80+ | ✅ |
| Firefox 75+ | ✅ |
| Edge 80+ | ✅ |
| Safari 13+ | ✅ |
| Mobile browsers | ✅ |

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/new-feature`)
3. Commit your changes (`git commit -m 'Add new feature'`)
4. Push to the branch (`git push origin feature/new-feature`)
5. Open a Pull Request

---

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

---

<p align="center">
  Built with ❤️ using HTML, CSS, JavaScript & Firebase
</p>
