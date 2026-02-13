/* ============================================
   MedCore — Firebase Configuration
   ============================================ */

const firebaseConfig = {
  apiKey: "AIzaSyAaYExDUF2vghPvTqMYQuyeUSOEMyWaXtI",
  authDomain: "clinic-d909a.firebaseapp.com",
  projectId: "clinic-d909a",
  storageBucket: "clinic-d909a.firebasestorage.app",
  messagingSenderId: "445752581563",
  appId: "1:445752581563:web:bb375080ca04890130f89e",
  measurementId: "G-7ZYTL3RC4F"
};


// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Initialize services
const auth = firebase.auth();
const db = firebase.firestore();

// Firestore settings
db.settings({ timestampsInSnapshots: true });

// Logger utility
const Logger = {
    info: function(module, message, data) {
        console.log(`[INFO] [${module}] ${message}`, data || '');
        this._saveLog('INFO', module, message, data);
    },
    warn: function(module, message, data) {
        console.warn(`[WARN] [${module}] ${message}`, data || '');
        this._saveLog('WARN', module, message, data);
    },
    error: function(module, message, data) {
        console.error(`[ERROR] [${module}] ${message}`, data || '');
        this._saveLog('ERROR', module, message, data);
    },
    _saveLog: function(level, module, message, data) {
        try {
            const user = auth.currentUser;
            db.collection('logs').add({
                level: level,
                module: module,
                message: message,
                data: data ? JSON.stringify(data) : null,
                userId: user ? user.uid : null,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (e) {
            // Silently fail logging to prevent infinite loops
        }
    }
};
