/* ============================================
   MedCore — Receptionist Dashboard Module
   ============================================ */

let currentUser = null;
let currentUserData = null;
let allPatients = [];
let allDoctors = [];

// Initialize
window.addEventListener('load', function() {
    setTimeout(function() {
        document.getElementById('preloader').classList.add('hidden');
    }, 800);
    setCurrentDate();
});

// Auth state check
auth.onAuthStateChanged(function(user) {
    if (user) {
        currentUser = user;
        loadUserData(user.uid);
    } else {
        window.location.href = 'index.html';
    }
});

// Load user data
function loadUserData(uid) {
    db.collection('users').doc(uid).get().then(function(doc) {
        if (doc.exists) {
            currentUserData = doc.data();
            if (currentUserData.role !== 'receptionist') {
                auth.signOut();
                window.location.href = 'index.html';
                return;
            }
            updateUserUI();
            loadDashboardData();
            setupRealtimeListeners();
            Logger.info('Receptionist', 'Dashboard loaded', { uid: uid });
        }
    }).catch(function(error) {
        Logger.error('Receptionist', 'Failed to load user data', error.message);
    });
}

// Update UI with user info
function updateUserUI() {
    var initials = currentUserData.name.split(' ').map(function(n) { return n[0]; }).join('').toUpperCase();
    document.getElementById('userAvatar').textContent = initials;
    document.getElementById('userName').textContent = currentUserData.name;
    document.getElementById('userRole').textContent = 'Receptionist';
}

// Set current date
function setCurrentDate() {
    var options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-US', options);
}

// Section navigation
function showSection(section) {
    document.querySelectorAll('.dashboard-section').forEach(function(s) {
        s.classList.remove('active');
    });
    document.querySelectorAll('.nav-item').forEach(function(n) {
        n.classList.remove('active');
    });

    var sectionEl = document.getElementById('section-' + section);
    if (sectionEl) {
        sectionEl.classList.add('active');
    }

    var titles = {
        'overview': 'Dashboard',
        'register-patient': 'Register Patient',
        'tokens': 'Token Management',
        'patients': 'All Patients',
        'billing': 'Billing',
        'invoices': 'Invoice History'
    };
    document.getElementById('pageTitle').textContent = titles[section] || 'Dashboard';

    document.querySelectorAll('.nav-item').forEach(function(item) {
        if (item.getAttribute('onclick') === "showSection('" + section + "')") {
            item.classList.add('active');
        }
    });

    // Refresh dropdowns when switching to token or billing sections
    if (section === 'tokens' || section === 'billing') {
        populateDropdowns();
    }
}

// Toggle sidebar (mobile)
function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
}

// Load all dashboard data
function loadDashboardData() {
    loadPatients();
    loadDoctors();
    loadTokens();
    loadInvoices();
    loadStats();
}

// Setup realtime listeners
function setupRealtimeListeners() {
    db.collection('tokens')
        .where('date', '==', getTodayString())
        .onSnapshot(function(snapshot) {
            var waitingCount = 0;
            snapshot.docs.forEach(function(doc) {
                if (doc.data().status === 'waiting') waitingCount++;
            });
            document.getElementById('tokenBadge').textContent = snapshot.size;
            document.getElementById('statTokensIssued').textContent = snapshot.size;
            document.getElementById('statWaiting').textContent = waitingCount;

            if (waitingCount > 0) {
                document.getElementById('notifDot').style.display = 'block';
            } else {
                document.getElementById('notifDot').style.display = 'none';
            }

            renderTodayTokens(snapshot.docs);
            renderActiveTokens(snapshot.docs);
        });
}

// ============================================
// PATIENT REGISTRATION
// ============================================

function registerPatient(e) {
    e.preventDefault();

    var name = document.getElementById('patName').value.trim();
    var phone = document.getElementById('patPhone').value.trim();
    var age = document.getElementById('patAge').value;
    var gender = document.getElementById('patGender').value;
    var email = document.getElementById('patEmail').value.trim();
    var bloodGroup = document.getElementById('patBloodGroup').value;
    var address = document.getElementById('patAddress').value.trim();
    var allergies = document.getElementById('patAllergies').value.trim();
    var conditions = document.getElementById('patConditions').value.trim();

    var btn = document.getElementById('regPatientBtn');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Registering...';

    var patientData = {
        name: name,
        phone: phone,
        age: parseInt(age),
        gender: gender,
        email: email || null,
        bloodGroup: bloodGroup || null,
        address: address || null,
        allergies: allergies || null,
        conditions: conditions || null,
        registeredBy: currentUser.uid,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        lastVisit: null,
        lastDiagnosis: null,
        status: 'active'
    };

    db.collection('patients').add(patientData).then(function(docRef) {
        Logger.info('Receptionist', 'Patient registered', { patientId: docRef.id, name: name });
        showToast('Patient "' + name + '" registered successfully!', 'success');
        document.getElementById('patientRegForm').reset();
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-user-plus"></i> Register Patient';
        loadPatients();
        loadStats();
    }).catch(function(error) {
        Logger.error('Receptionist', 'Failed to register patient', error.message);
        showToast('Failed to register patient. Please try again.', 'error');
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-user-plus"></i> Register Patient';
    });
}

// ============================================
// PATIENT MANAGEMENT
// ============================================

function loadPatients() {
    db.collection('patients')
        .orderBy('createdAt', 'desc')
        .get()
        .then(function(snapshot) {
            allPatients = snapshot.docs;
            renderAllPatients(snapshot.docs);
            populateDropdowns();

            // Count today's new patients
            var today = getTodayStart();
            var newToday = snapshot.docs.filter(function(doc) {
                var data = doc.data();
                return data.createdAt && data.createdAt.toDate() >= today;
            }).length;
            document.getElementById('statNewPatients').textContent = newToday;
        })
        .catch(function(error) {
            Logger.error('Receptionist', 'Failed to load patients', error.message);
        });
}

function renderAllPatients(docs) {
    var tbody = document.getElementById('allPatientsBody');

    if (docs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state" style="padding:40px;"><i class="fas fa-user-friends"></i><h4>No patients registered</h4><p>Register your first patient to get started.</p></div></td></tr>';
        return;
    }

    var html = '';
    docs.forEach(function(doc) {
        var data = doc.data();
        var avatarColor = getAvatarColor(data.name);
        var regDate = data.createdAt ? formatDate(data.createdAt.toDate()) : '-';

        html += '<tr>';
        html += '<td><div class="patient-row"><div class="patient-avatar" style="background:' + avatarColor + '">' + getInitials(data.name) + '</div><div class="patient-details"><div class="patient-name">' + data.name + '</div><div class="patient-id">ID: ' + doc.id.substring(0, 8).toUpperCase() + '</div></div></div></td>';
        html += '<td>' + (data.age || '-') + ' / ' + (data.gender || '-') + '</td>';
        html += '<td>' + (data.phone || '-') + '</td>';
        html += '<td>' + (data.bloodGroup || '-') + '</td>';
        html += '<td>' + regDate + '</td>';
        html += '<td><button class="btn btn-sm btn-secondary" onclick="viewPatientDetail(\'' + doc.id + '\')"><i class="fas fa-eye"></i></button></td>';
        html += '</tr>';
    });

    tbody.innerHTML = html;
}

function viewPatientDetail(patientId) {
    db.collection('patients').doc(patientId).get().then(function(doc) {
        if (doc.exists) {
            var data = doc.data();
            var avatarColor = getAvatarColor(data.name);

            var html = '<div style="text-align:center;margin-bottom:24px;">';
            html += '<div class="patient-avatar" style="background:' + avatarColor + ';width:60px;height:60px;font-size:22px;margin:0 auto 12px;">' + getInitials(data.name) + '</div>';
            html += '<h3 style="font-size:18px;font-weight:700;">' + data.name + '</h3>';
            html += '<p style="color:var(--text-tertiary);font-size:13px;">ID: ' + patientId.substring(0, 8).toUpperCase() + '</p>';
            html += '</div>';

            html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">';
            var fields = [
                { label: 'Age / Gender', value: (data.age || '-') + ' / ' + (data.gender || '-') },
                { label: 'Phone', value: data.phone || '-' },
                { label: 'Email', value: data.email || '-' },
                { label: 'Blood Group', value: data.bloodGroup || '-' },
                { label: 'Address', value: data.address || '-' },
                { label: 'Allergies', value: data.allergies || 'None' },
                { label: 'Existing Conditions', value: data.conditions || 'None' },
                { label: 'Last Diagnosis', value: data.lastDiagnosis || '-' }
            ];
            fields.forEach(function(f) {
                html += '<div style="background:var(--bg-primary);padding:12px;border-radius:var(--radius-sm);">';
                html += '<strong style="font-size:11px;color:var(--text-tertiary);text-transform:uppercase;">' + f.label + '</strong>';
                html += '<p style="font-size:14px;margin-top:4px;">' + f.value + '</p>';
                html += '</div>';
            });
            html += '</div>';

            document.getElementById('recPatientDetailContent').innerHTML = html;
            openModal('patientDetailModal');
        }
    });
}

// ============================================
// DOCTOR MANAGEMENT
// ============================================

function loadDoctors() {
    db.collection('users')
        .where('role', '==', 'doctor')
        .where('status', '==', 'active')
        .get()
        .then(function(snapshot) {
            allDoctors = snapshot.docs;
            populateDropdowns();
        })
        .catch(function(error) {
            Logger.error('Receptionist', 'Failed to load doctors', error.message);
        });
}

// ============================================
// TOKEN MANAGEMENT
// ============================================

function populateDropdowns() {
    // Patient dropdowns
    var patientSelects = ['tokenPatient', 'billPatient'];
    patientSelects.forEach(function(selectId) {
        var select = document.getElementById(selectId);
        if (!select) return;
        var currentVal = select.value;
        select.innerHTML = '<option value="">Select patient...</option>';
        allPatients.forEach(function(doc) {
            var data = doc.data();
            var option = document.createElement('option');
            option.value = doc.id;
            option.textContent = data.name + ' (' + (data.phone || 'No phone') + ')';
            select.appendChild(option);
        });
        if (currentVal) select.value = currentVal;
    });

    // Doctor dropdowns
    var doctorSelects = ['tokenDoctor', 'billDoctor'];
    doctorSelects.forEach(function(selectId) {
        var select = document.getElementById(selectId);
        if (!select) return;
        var currentVal = select.value;
        select.innerHTML = '<option value="">Select doctor...</option>';
        allDoctors.forEach(function(doc) {
            var data = doc.data();
            var option = document.createElement('option');
            option.value = doc.id;
            option.textContent = 'Dr. ' + data.name + ' (' + (data.specialization || 'General') + ')';
            select.appendChild(option);
        });
        if (currentVal) select.value = currentVal;
    });
}

function issueToken(e) {
    e.preventDefault();

    var patientId = document.getElementById('tokenPatient').value;
    var doctorId = document.getElementById('tokenDoctor').value;
    var reason = document.getElementById('tokenReason').value.trim();
    var priority = document.getElementById('tokenPriority').value;

    var btn = document.getElementById('issueTokenBtn');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generating...';

    // Get patient and doctor details
    var patientData = null;
    var doctorData = null;

    allPatients.forEach(function(doc) {
        if (doc.id === patientId) patientData = doc.data();
    });
    allDoctors.forEach(function(doc) {
        if (doc.id === doctorId) doctorData = doc.data();
    });

    if (!patientData || !doctorData) {
        showToast('Please select both patient and doctor.', 'warning');
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-ticket-alt"></i> Generate Token';
        return;
    }

    // Get next token number for today
    db.collection('tokens')
        .where('date', '==', getTodayString())
        .orderBy('tokenNumber', 'desc')
        .limit(1)
        .get()
        .then(function(snapshot) {
            var nextToken = 1;
            if (snapshot.size > 0) {
                nextToken = snapshot.docs[0].data().tokenNumber + 1;
            }

            var tokenData = {
                tokenNumber: nextToken,
                patientId: patientId,
                patientName: patientData.name,
                patientAge: patientData.age,
                patientGender: patientData.gender,
                doctorId: doctorId,
                doctorName: doctorData.name,
                reason: reason || 'General Checkup',
                priority: priority,
                status: 'waiting',
                date: getTodayString(),
                issuedBy: currentUser.uid,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                attendedAt: null,
                completedAt: null
            };

            return db.collection('tokens').add(tokenData).then(function(docRef) {
                Logger.info('Receptionist', 'Token issued', { tokenId: docRef.id, tokenNumber: nextToken, patient: patientData.name });
                showToast('Token #' + String(nextToken).padStart(3, '0') + ' issued for ' + patientData.name, 'success');
                document.getElementById('tokenForm').reset();
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-ticket-alt"></i> Generate Token';
            });
        })
        .catch(function(error) {
            Logger.error('Receptionist', 'Failed to issue token', error.message);
            showToast('Failed to generate token. Please try again.', 'error');
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-ticket-alt"></i> Generate Token';
        });
}

function loadTokens() {
    refreshTokens();
}

function refreshTokens() {
    db.collection('tokens')
        .where('date', '==', getTodayString())
        .orderBy('tokenNumber', 'asc')
        .get()
        .then(function(snapshot) {
            renderTodayTokens(snapshot.docs);
            renderActiveTokens(snapshot.docs);
        })
        .catch(function(error) {
            Logger.error('Receptionist', 'Failed to load tokens', error.message);
        });
}

function renderTodayTokens(docs) {
    var tbody = document.getElementById('todayTokensBody');

    if (docs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4"><div class="empty-state" style="padding:30px;"><i class="fas fa-ticket-alt"></i><p>No tokens issued today</p></div></td></tr>';
        return;
    }

    var html = '';
    docs.forEach(function(doc) {
        var data = doc.data();
        var statusClass = data.status === 'completed' ? 'completed' : (data.status === 'in-progress' ? 'in-progress' : 'waiting');
        var statusText = data.status === 'completed' ? 'Completed' : (data.status === 'in-progress' ? 'In Progress' : 'Waiting');

        html += '<tr>';
        html += '<td><span class="token-display">#' + String(data.tokenNumber).padStart(3, '0') + '</span></td>';
        html += '<td>' + data.patientName + '</td>';
        html += '<td>Dr. ' + data.doctorName + '</td>';
        html += '<td><span class="status-badge ' + statusClass + '">' + statusText + '</span></td>';
        html += '</tr>';
    });

    tbody.innerHTML = html;
}

function renderActiveTokens(docs) {
    var tbody = document.getElementById('activeTokensBody');
    var activeDocs = docs.filter(function(doc) {
        return doc.data().status !== 'completed';
    });

    if (activeDocs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state" style="padding:30px;"><i class="fas fa-ticket-alt"></i><p>No active tokens</p></div></td></tr>';
        return;
    }

    var html = '';
    activeDocs.forEach(function(doc) {
        var data = doc.data();
        var statusClass = data.status === 'in-progress' ? 'in-progress' : 'waiting';
        var statusText = data.status === 'in-progress' ? 'In Progress' : 'Waiting';

        html += '<tr>';
        html += '<td><span class="token-display">#' + String(data.tokenNumber).padStart(3, '0') + '</span></td>';
        html += '<td>' + data.patientName + '</td>';
        html += '<td>Dr. ' + data.doctorName + '</td>';
        html += '<td><span class="status-badge ' + statusClass + '">' + statusText + '</span></td>';
        html += '<td><button class="btn btn-sm btn-danger" onclick="cancelToken(\'' + doc.id + '\')"><i class="fas fa-times"></i> Cancel</button></td>';
        html += '</tr>';
    });

    tbody.innerHTML = html;
}

function cancelToken(tokenId) {
    if (!confirm('Are you sure you want to cancel this token?')) return;

    db.collection('tokens').doc(tokenId).update({
        status: 'cancelled',
        cancelledAt: firebase.firestore.FieldValue.serverTimestamp()
    }).then(function() {
        Logger.info('Receptionist', 'Token cancelled', { tokenId: tokenId });
        showToast('Token cancelled successfully.', 'success');
        refreshTokens();
    }).catch(function(error) {
        Logger.error('Receptionist', 'Failed to cancel token', error.message);
        showToast('Failed to cancel token.', 'error');
    });
}

// ============================================
// BILLING
// ============================================

function addChargeRow() {
    var container = document.getElementById('chargeItems');
    var row = document.createElement('div');
    row.className = 'form-row charge-row';
    row.style.cssText = 'grid-template-columns: 2fr 1fr 1fr auto;align-items:end;';
    row.innerHTML = '<div class="form-group"><label>Description</label><input type="text" class="form-control charge-desc" placeholder="e.g., Lab Test" required></div>' +
        '<div class="form-group"><label>Qty</label><input type="number" class="form-control charge-qty" value="1" min="1" required></div>' +
        '<div class="form-group"><label>Amount (₹)</label><input type="number" class="form-control charge-amount" placeholder="0.00" min="0" step="0.01" required></div>' +
        '<div class="form-group"><button type="button" class="btn btn-icon btn-danger btn-sm" onclick="removeChargeRow(this)" style="margin-bottom:20px;"><i class="fas fa-trash"></i></button></div>';
    container.appendChild(row);
}

function removeChargeRow(btn) {
    var rows = document.querySelectorAll('.charge-row');
    if (rows.length > 1) {
        btn.closest('.charge-row').remove();
    } else {
        showToast('At least one charge item is required.', 'warning');
    }
}

function generateBill(e) {
    e.preventDefault();

    var patientId = document.getElementById('billPatient').value;
    var doctorId = document.getElementById('billDoctor').value;
    var discount = parseFloat(document.getElementById('billDiscount').value) || 0;
    var paymentMethod = document.getElementById('billPaymentMethod').value;
    var notes = document.getElementById('billNotes').value.trim();

    var btn = document.getElementById('generateBillBtn');

    // Gather charge items
    var items = [];
    var subtotal = 0;
    var valid = true;

    document.querySelectorAll('.charge-row').forEach(function(row) {
        var desc = row.querySelector('.charge-desc').value.trim();
        var qty = parseInt(row.querySelector('.charge-qty').value) || 1;
        var amount = parseFloat(row.querySelector('.charge-amount').value) || 0;

        if (!desc || amount <= 0) {
            valid = false;
            return;
        }

        var lineTotal = qty * amount;
        subtotal += lineTotal;
        items.push({
            description: desc,
            quantity: qty,
            unitPrice: amount,
            total: lineTotal
        });
    });

    if (!valid || items.length === 0) {
        showToast('Please fill in all charge items correctly.', 'warning');
        return;
    }

    var discountAmount = (subtotal * discount) / 100;
    var grandTotal = subtotal - discountAmount;

    // Get patient and doctor names
    var patientName = '';
    var doctorName = '';
    allPatients.forEach(function(doc) {
        if (doc.id === patientId) patientName = doc.data().name;
    });
    allDoctors.forEach(function(doc) {
        if (doc.id === doctorId) doctorName = doc.data().name;
    });

    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generating...';

    // Generate invoice number
    var invoiceNumber = 'INV-' + Date.now().toString().slice(-8);

    var billData = {
        invoiceNumber: invoiceNumber,
        patientId: patientId,
        patientName: patientName,
        doctorId: doctorId || null,
        doctorName: doctorName || null,
        items: items,
        subtotal: subtotal,
        discountPercent: discount,
        discountAmount: discountAmount,
        grandTotal: grandTotal,
        paymentMethod: paymentMethod,
        notes: notes || null,
        date: getTodayString(),
        generatedBy: currentUser.uid,
        generatedByName: currentUserData.name,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        status: 'paid'
    };

    db.collection('bills').add(billData).then(function(docRef) {
        Logger.info('Receptionist', 'Bill generated', { billId: docRef.id, invoiceNumber: invoiceNumber, total: grandTotal });
        showToast('Bill ' + invoiceNumber + ' generated — ₹' + grandTotal.toFixed(2), 'success');
        document.getElementById('billingForm').reset();

        // Reset charge rows to one
        var container = document.getElementById('chargeItems');
        container.innerHTML = '<div class="form-row charge-row" style="grid-template-columns: 2fr 1fr 1fr auto;align-items:end;">' +
            '<div class="form-group"><label>Description</label><input type="text" class="form-control charge-desc" placeholder="e.g., Consultation Fee" required></div>' +
            '<div class="form-group"><label>Qty</label><input type="number" class="form-control charge-qty" value="1" min="1" required></div>' +
            '<div class="form-group"><label>Amount (₹)</label><input type="number" class="form-control charge-amount" placeholder="0.00" min="0" step="0.01" required></div>' +
            '<div class="form-group"><button type="button" class="btn btn-icon btn-danger btn-sm" onclick="removeChargeRow(this)" style="margin-bottom:20px;"><i class="fas fa-trash"></i></button></div></div>';

        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-file-invoice-dollar"></i> Generate Bill';
        loadInvoices();
        loadStats();

        // Show invoice preview
        viewInvoice(docRef.id);
    }).catch(function(error) {
        Logger.error('Receptionist', 'Failed to generate bill', error.message);
        showToast('Failed to generate bill. Please try again.', 'error');
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-file-invoice-dollar"></i> Generate Bill';
    });
}

// ============================================
// INVOICES
// ============================================

function loadInvoices() {
    db.collection('bills')
        .orderBy('createdAt', 'desc')
        .get()
        .then(function(snapshot) {
            renderInvoices(snapshot.docs);

            // Count today's bills
            var today = getTodayString();
            var todayBills = snapshot.docs.filter(function(doc) {
                return doc.data().date === today;
            }).length;
            document.getElementById('statBillsGenerated').textContent = todayBills;
        })
        .catch(function(error) {
            Logger.error('Receptionist', 'Failed to load invoices', error.message);
        });
}

function renderInvoices(docs) {
    var tbody = document.getElementById('invoicesTableBody');

    if (docs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state" style="padding:40px;"><i class="fas fa-receipt"></i><h4>No invoices yet</h4><p>Generated bills will appear here.</p></div></td></tr>';
        return;
    }

    var html = '';
    docs.forEach(function(doc) {
        var data = doc.data();
        html += '<tr>';
        html += '<td><strong>' + data.invoiceNumber + '</strong></td>';
        html += '<td>' + data.date + '</td>';
        html += '<td>' + data.patientName + '</td>';
        html += '<td><strong style="color:var(--success);">₹' + data.grandTotal.toFixed(2) + '</strong></td>';
        html += '<td>' + data.paymentMethod + '</td>';
        html += '<td><button class="btn btn-sm btn-secondary" onclick="viewInvoice(\'' + doc.id + '\')"><i class="fas fa-eye"></i> View</button> <button class="btn btn-sm btn-primary" onclick="viewInvoice(\'' + doc.id + '\', true)"><i class="fas fa-print"></i></button></td>';
        html += '</tr>';
    });

    tbody.innerHTML = html;
}

function viewInvoice(billId, autoPrint) {
    db.collection('bills').doc(billId).get().then(function(doc) {
        if (doc.exists) {
            var data = doc.data();

            var html = '<div class="invoice-container">';

            // Header
            html += '<div class="invoice-header-section">';
            html += '<div class="invoice-brand"><h2><i class="fas fa-hospital"></i> MedCore</h2><p>Clinic Management System</p></div>';
            html += '<div class="invoice-meta"><h3>INVOICE</h3><p>' + data.invoiceNumber + '</p></div>';
            html += '</div>';

            // Details
            html += '<div class="invoice-details">';
            html += '<div class="detail-block"><h5>Bill To</h5><p><strong>' + data.patientName + '</strong><br>Patient ID: ' + data.patientId.substring(0, 8).toUpperCase() + '</p></div>';
            html += '<div class="detail-block"><h5>Invoice Details</h5><p>Date: ' + data.date + '<br>Payment: ' + data.paymentMethod;
            if (data.doctorName) html += '<br>Doctor: Dr. ' + data.doctorName;
            html += '</p></div>';
            html += '</div>';

            // Items table
            html += '<div class="invoice-table"><table>';
            html += '<thead><tr><th>#</th><th>Description</th><th>Qty</th><th>Unit Price</th><th style="text-align:right;">Total</th></tr></thead>';
            html += '<tbody>';
            data.items.forEach(function(item, idx) {
                html += '<tr>';
                html += '<td>' + (idx + 1) + '</td>';
                html += '<td>' + item.description + '</td>';
                html += '<td>' + item.quantity + '</td>';
                html += '<td>₹' + item.unitPrice.toFixed(2) + '</td>';
                html += '<td style="text-align:right;">₹' + item.total.toFixed(2) + '</td>';
                html += '</tr>';
            });
            html += '</tbody></table></div>';

            // Totals
            html += '<div class="invoice-total"><div class="total-block">';
            html += '<div class="total-row"><span>Subtotal</span><span>₹' + data.subtotal.toFixed(2) + '</span></div>';
            if (data.discountPercent > 0) {
                html += '<div class="total-row"><span>Discount (' + data.discountPercent + '%)</span><span>-₹' + data.discountAmount.toFixed(2) + '</span></div>';
            }
            html += '<div class="total-row grand-total"><span>Grand Total</span><span>₹' + data.grandTotal.toFixed(2) + '</span></div>';
            html += '</div></div>';

            // Footer
            if (data.notes) {
                html += '<div class="invoice-footer-section"><p><strong>Notes:</strong> ' + data.notes + '</p></div>';
            } else {
                html += '<div class="invoice-footer-section"><p>Thank you for choosing MedCore. Get well soon!</p></div>';
            }

            html += '</div>';

            document.getElementById('invoicePreviewContent').innerHTML = html;
            openModal('invoiceModal');

            if (autoPrint) {
                setTimeout(function() { printInvoice(); }, 500);
            }
        }
    });
}

function printInvoice() {
    var content = document.getElementById('invoicePreviewContent').innerHTML;
    var printWindow = window.open('', '_blank');
    printWindow.document.write('<html><head><title>Invoice — MedCore</title>');
    printWindow.document.write('<link rel="stylesheet" href="css/styles.css">');
    printWindow.document.write('<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">');
    printWindow.document.write('<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">');
    printWindow.document.write('<style>body{padding:20px;background:white;font-family:Inter,sans-serif;}</style>');
    printWindow.document.write('</head><body>');
    printWindow.document.write(content);
    printWindow.document.write('</body></html>');
    printWindow.document.close();
    setTimeout(function() {
        printWindow.print();
    }, 1000);
}

// ============================================
// STATS & ACTIVITY
// ============================================

function loadStats() {
    // Load recent activity
    db.collection('tokens')
        .where('date', '==', getTodayString())
        .orderBy('createdAt', 'desc')
        .limit(10)
        .get()
        .then(function(snapshot) {
            var activities = [];
            snapshot.docs.forEach(function(doc) {
                var data = doc.data();
                var action = data.status === 'completed' ? 'Visit completed' : (data.status === 'in-progress' ? 'Being attended' : 'Token issued');
                activities.push({
                    time: data.createdAt ? formatTime(data.createdAt.toDate()) : 'Recently',
                    text: '<strong>' + data.patientName + '</strong> — ' + action + ' (Token #' + String(data.tokenNumber).padStart(3, '0') + ')'
                });
            });
            renderActivity(activities);
        });
}

function renderActivity(activities) {
    var container = document.getElementById('activityTimeline');

    if (activities.length === 0) {
        container.innerHTML = '<div class="empty-state" style="padding:20px;"><i class="fas fa-history"></i><p>No recent activity</p></div>';
        return;
    }

    var html = '';
    activities.forEach(function(a) {
        html += '<div class="timeline-item">';
        html += '<div class="time">' + a.time + '</div>';
        html += '<div class="activity">' + a.text + '</div>';
        html += '</div>';
    });

    container.innerHTML = html;
}

// ============================================
// SEARCH
// ============================================

function handleSearch(query) {
    query = query.toLowerCase().trim();
    if (!query) {
        renderAllPatients(allPatients);
        return;
    }

    var filtered = allPatients.filter(function(doc) {
        var data = doc.data();
        return data.name.toLowerCase().includes(query) ||
               (data.phone && data.phone.includes(query)) ||
               (data.email && data.email.toLowerCase().includes(query));
    });
    renderAllPatients(filtered);
}

// ============================================
// MODALS
// ============================================

function openModal(id) {
    document.getElementById(id).classList.add('active');
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
}

// ============================================
// LOGOUT
// ============================================

function handleLogout() {
    Logger.info('Receptionist', 'Logging out');
    auth.signOut().then(function() {
        window.location.href = 'index.html';
    });
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

function getTodayString() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function getTodayStart() {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
}

function formatDate(date) {
    if (!date) return '-';
    var options = { year: 'numeric', month: 'short', day: 'numeric' };
    return date.toLocaleDateString('en-US', options);
}

function formatTime(date) {
    if (!date) return '';
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function getInitials(name) {
    if (!name) return '?';
    return name.split(' ').map(function(n) { return n[0]; }).join('').toUpperCase().substring(0, 2);
}

function getAvatarColor(name) {
    var colors = ['#0066FF', '#6C63FF', '#00C48C', '#FFB800', '#FF4757', '#00B4D8', '#E91E63', '#9C27B0'];
    var hash = 0;
    if (name) {
        for (var i = 0; i < name.length; i++) {
            hash = name.charCodeAt(i) + ((hash << 5) - hash);
        }
    }
    return colors[Math.abs(hash) % colors.length];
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
    setTimeout(function() { toast.classList.remove('show'); }, 4000);
}
