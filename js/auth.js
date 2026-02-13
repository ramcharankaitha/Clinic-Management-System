/* ============================================
   MedCore — Authentication Module
   ============================================ */

let selectedRole = 'doctor';

// Hide preloader on load
window.addEventListener('load', function() {
    setTimeout(function() {
        document.getElementById('preloader').classList.add('hidden');
    }, 800);
});

// Check if user is already logged in
auth.onAuthStateChanged(function(user) {
    if (user) {
        db.collection('users').doc(user.uid).get().then(function(doc) {
            if (doc.exists) {
                const userData = doc.data();
                Logger.info('Auth', 'Auto-login detected', { uid: user.uid, role: userData.role });
                redirectToDashboard(userData.role);
            }
        }).catch(function(error) {
            Logger.error('Auth', 'Error fetching user data on auto-login', error.message);
        });
    }
});

// Role selection
function selectRole(role) {
    selectedRole = role;
    document.querySelectorAll('.role-btn').forEach(function(btn) {
        btn.classList.remove('active');
    });
    document.querySelectorAll('.role-btn[data-role="' + role + '"]').forEach(function(btn) {
        btn.classList.add('active');
    });

    // Show/hide doctor-specific fields
    var doctorFields = document.getElementById('doctorFields');
    if (doctorFields) {
        doctorFields.style.display = role === 'doctor' ? 'block' : 'none';
    }
}

// Switch between login and register forms
function switchForm(form) {
    var loginForm = document.getElementById('loginForm');
    var registerForm = document.getElementById('registerForm');

    if (form === 'register') {
        loginForm.classList.remove('active');
        registerForm.classList.add('active');
    } else {
        registerForm.classList.remove('active');
        loginForm.classList.add('active');
    }
}

// Toggle password visibility
function togglePassword(inputId) {
    var input = document.getElementById(inputId);
    var icon = input.parentElement.querySelector('.toggle-password i');

    if (input.type === 'password') {
        input.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        input.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
}

// Handle Login
function handleLogin(e) {
    e.preventDefault();

    var email = document.getElementById('loginEmail').value.trim();
    var password = document.getElementById('loginPassword').value;
    var btn = document.getElementById('loginBtn');

    btn.classList.add('loading');
    Logger.info('Auth', 'Login attempt', { email: email, role: selectedRole });

    auth.signInWithEmailAndPassword(email, password)
        .then(function(userCredential) {
            var user = userCredential.user;
            return db.collection('users').doc(user.uid).get();
        })
        .then(function(doc) {
            if (doc.exists) {
                var userData = doc.data();
                if (userData.role !== selectedRole) {
                    showToast('You are registered as a ' + userData.role + '. Please select the correct role.', 'error');
                    auth.signOut();
                    btn.classList.remove('loading');
                    return;
                }
                Logger.info('Auth', 'Login successful', { role: userData.role });
                showToast('Welcome back, ' + userData.name + '!', 'success');
                setTimeout(function() {
                    redirectToDashboard(userData.role);
                }, 1000);
            } else {
                showToast('User data not found. Please contact admin.', 'error');
                btn.classList.remove('loading');
            }
        })
        .catch(function(error) {
            Logger.error('Auth', 'Login failed', error.message);
            var message = getAuthErrorMessage(error.code);
            showToast(message, 'error');
            btn.classList.remove('loading');
        });
}

// Handle Registration
function handleRegister(e) {
    e.preventDefault();

    var name = document.getElementById('regName').value.trim();
    var email = document.getElementById('regEmail').value.trim();
    var phone = document.getElementById('regPhone').value.trim();
    var password = document.getElementById('regPassword').value;
    var specialization = document.getElementById('regSpecialization').value;
    var btn = document.getElementById('registerBtn');

    if (selectedRole === 'doctor' && !specialization) {
        showToast('Please select a specialization.', 'warning');
        return;
    }

    btn.classList.add('loading');
    Logger.info('Auth', 'Registration attempt', { email: email, role: selectedRole });

    auth.createUserWithEmailAndPassword(email, password)
        .then(function(userCredential) {
            var user = userCredential.user;
            var userData = {
                name: name,
                email: email,
                phone: phone,
                role: selectedRole,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                status: 'active'
            };

            if (selectedRole === 'doctor') {
                userData.specialization = specialization;
            }

            return db.collection('users').doc(user.uid).set(userData);
        })
        .then(function() {
            Logger.info('Auth', 'Registration successful', { role: selectedRole });
            showToast('Account created successfully!', 'success');
            setTimeout(function() {
                redirectToDashboard(selectedRole);
            }, 1000);
        })
        .catch(function(error) {
            Logger.error('Auth', 'Registration failed', error.message);
            var message = getAuthErrorMessage(error.code);
            showToast(message, 'error');
            btn.classList.remove('loading');
        });
}

// Redirect to appropriate dashboard
function redirectToDashboard(role) {
    if (role === 'doctor') {
        window.location.href = 'doctor-dashboard.html';
    } else {
        window.location.href = 'receptionist-dashboard.html';
    }
}

// Get user-friendly error messages
function getAuthErrorMessage(code) {
    switch (code) {
        case 'auth/user-not-found':
            return 'No account found with this email address.';
        case 'auth/wrong-password':
            return 'Incorrect password. Please try again.';
        case 'auth/email-already-in-use':
            return 'An account with this email already exists.';
        case 'auth/weak-password':
            return 'Password should be at least 6 characters.';
        case 'auth/invalid-email':
            return 'Please enter a valid email address.';
        case 'auth/too-many-requests':
            return 'Too many attempts. Please try again later.';
        case 'auth/network-request-failed':
            return 'Network error. Please check your connection.';
        default:
            return 'An error occurred. Please try again.';
    }
}

// Toast notification
function showToast(message, type) {
    var toast = document.getElementById('toast');
    var icon = '';

    switch (type) {
        case 'success': icon = '<i class="fas fa-check-circle"></i>'; break;
        case 'error': icon = '<i class="fas fa-exclamation-circle"></i>'; break;
        case 'warning': icon = '<i class="fas fa-exclamation-triangle"></i>'; break;
        case 'info': icon = '<i class="fas fa-info-circle"></i>'; break;
    }

    toast.innerHTML = icon + '<span>' + message + '</span>';
    toast.className = 'toast ' + type + ' show';

    setTimeout(function() {
        toast.classList.remove('show');
    }, 4000);
}
