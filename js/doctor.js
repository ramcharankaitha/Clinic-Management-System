/* ============================================
   MedCore — Doctor Dashboard Module
   ============================================ */

let currentUser = null;
let currentUserData = null;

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
            if (currentUserData.role !== 'doctor') {
                auth.signOut();
                window.location.href = 'index.html';
                return;
            }
            updateUserUI();
            loadDashboardData();
            setupRealtimeListeners();
            Logger.info('Doctor', 'Dashboard loaded', { uid: uid });
        }
    }).catch(function(error) {
        Logger.error('Doctor', 'Failed to load user data', error.message);
    });
}

// Update UI with user info
function updateUserUI() {
    var initials = currentUserData.name.split(' ').map(function(n) { return n[0]; }).join('').toUpperCase();
    document.getElementById('userAvatar').textContent = initials;
    document.getElementById('userName').textContent = currentUserData.name;
    document.getElementById('userRole').textContent = currentUserData.specialization || 'Doctor';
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
        'patients': 'My Patients',
        'queue': 'Patient Queue',
        'prescriptions': 'Prescriptions',
        'history': 'Visit History'
    };
    document.getElementById('pageTitle').textContent = titles[section] || 'Dashboard';

    // Highlight nav item
    document.querySelectorAll('.nav-item').forEach(function(item) {
        if (item.getAttribute('onclick') === "showSection('" + section + "')") {
            item.classList.add('active');
        }
    });
}

// Toggle sidebar (mobile)
function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
}

// Load all dashboard data
function loadDashboardData() {
    loadQueue();
    loadPatients();
    loadPrescriptions();
    loadVisitHistory();
    loadStats();
}

// Setup realtime listeners
function setupRealtimeListeners() {
    var today = getTodayStart();

    // Listen for queue changes
    db.collection('tokens')
        .where('doctorId', '==', currentUser.uid)
        .where('date', '==', getTodayString())
        .where('status', 'in', ['waiting', 'in-progress'])
        .onSnapshot(function(snapshot) {
            var count = snapshot.size;
            document.getElementById('queueBadge').textContent = count;
            document.getElementById('statInQueue').textContent = count;

            if (count > 0) {
                document.getElementById('notifDot').style.display = 'block';
            } else {
                document.getElementById('notifDot').style.display = 'none';
            }

            renderQueue(snapshot.docs);
            renderFullQueue(snapshot.docs);
        });
}

// Load queue
function loadQueue() {
    refreshQueue();
}

function refreshQueue() {
    db.collection('tokens')
        .where('doctorId', '==', currentUser.uid)
        .where('date', '==', getTodayString())
        .orderBy('tokenNumber', 'asc')
        .get()
        .then(function(snapshot) {
            renderQueue(snapshot.docs);
            renderFullQueue(snapshot.docs);
        })
        .catch(function(error) {
            Logger.error('Doctor', 'Failed to load queue', error.message);
        });
}

// Render queue (overview - short)
function renderQueue(docs) {
    var tbody = document.getElementById('queueTableBody');
    var waitingDocs = docs.filter(function(d) {
        var data = d.data();
        return data.status === 'waiting' || data.status === 'in-progress';
    });

    if (waitingDocs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4"><div class="empty-state" style="padding:30px;"><i class="fas fa-inbox"></i><p>No patients in queue</p></div></td></tr>';
        return;
    }

    var html = '';
    waitingDocs.slice(0, 5).forEach(function(doc) {
        var data = doc.data();
        var statusClass = data.status === 'in-progress' ? 'in-progress' : 'waiting';
        var statusText = data.status === 'in-progress' ? 'In Progress' : 'Waiting';
        var avatarColor = getAvatarColor(data.patientName);

        html += '<tr>';
        html += '<td><span class="token-display">#' + String(data.tokenNumber).padStart(3, '0') + '</span></td>';
        html += '<td><div class="patient-row"><div class="patient-avatar" style="background:' + avatarColor + '">' + getInitials(data.patientName) + '</div><div class="patient-details"><div class="patient-name">' + data.patientName + '</div><div class="patient-id">' + (data.reason || 'General') + '</div></div></div></td>';
        html += '<td><span class="status-badge ' + statusClass + '">' + statusText + '</span></td>';
        html += '<td><button class="btn btn-sm btn-primary" onclick="attendPatient(\'' + doc.id + '\')"><i class="fas fa-stethoscope"></i> Attend</button></td>';
        html += '</tr>';
    });

    tbody.innerHTML = html;
}

// Render full queue
function renderFullQueue(docs) {
    var tbody = document.getElementById('fullQueueTableBody');

    if (docs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state" style="padding:40px;"><i class="fas fa-clipboard-list"></i><h4>Queue is empty</h4><p>No patients are currently waiting.</p></div></td></tr>';
        return;
    }

    var html = '';
    docs.forEach(function(doc) {
        var data = doc.data();
        var statusClass = data.status === 'completed' ? 'completed' : (data.status === 'in-progress' ? 'in-progress' : 'waiting');
        var statusText = data.status === 'completed' ? 'Completed' : (data.status === 'in-progress' ? 'In Progress' : 'Waiting');
        var avatarColor = getAvatarColor(data.patientName);
        var waitTime = getWaitTime(data.createdAt);

        html += '<tr>';
        html += '<td><span class="token-display">#' + String(data.tokenNumber).padStart(3, '0') + '</span></td>';
        html += '<td><div class="patient-row"><div class="patient-avatar" style="background:' + avatarColor + '">' + getInitials(data.patientName) + '</div><div class="patient-details"><div class="patient-name">' + data.patientName + '</div></div></div></td>';
        html += '<td>' + (data.patientAge || '-') + ' / ' + (data.patientGender || '-') + '</td>';
        html += '<td>' + (data.reason || 'General Checkup') + '</td>';
        html += '<td>' + waitTime + '</td>';
        html += '<td><span class="status-badge ' + statusClass + '">' + statusText + '</span></td>';
        html += '<td>';
        if (data.status !== 'completed') {
            html += '<button class="btn btn-sm btn-primary" onclick="attendPatient(\'' + doc.id + '\')"><i class="fas fa-stethoscope"></i> Attend</button>';
        } else {
            html += '<button class="btn btn-sm btn-secondary" onclick="viewCompletedVisit(\'' + doc.id + '\')"><i class="fas fa-eye"></i> View</button>';
        }
        html += '</td>';
        html += '</tr>';
    });

    tbody.innerHTML = html;
}

// Attend patient - open modal
function attendPatient(tokenId) {
    db.collection('tokens').doc(tokenId).get().then(function(doc) {
        if (doc.exists) {
            var data = doc.data();

            // Update status to in-progress
            db.collection('tokens').doc(tokenId).update({
                status: 'in-progress',
                attendedAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            document.getElementById('modalPatientName').textContent = data.patientName;
            document.getElementById('rxPatientId').value = data.patientId;
            document.getElementById('rxTokenId').value = tokenId;

            // Load patient details
            db.collection('patients').doc(data.patientId).get().then(function(patDoc) {
                var patData = patDoc.exists ? patDoc.data() : {};
                var avatarColor = getAvatarColor(data.patientName);

                var detailHtml = '<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">';
                detailHtml += '<div><strong style="font-size:12px;color:var(--text-tertiary);text-transform:uppercase;">Token Number</strong><p style="font-size:16px;font-weight:700;color:var(--primary);">#' + String(data.tokenNumber).padStart(3, '0') + '</p></div>';
                detailHtml += '<div><strong style="font-size:12px;color:var(--text-tertiary);text-transform:uppercase;">Age / Gender</strong><p>' + (patData.age || data.patientAge || '-') + ' / ' + (patData.gender || data.patientGender || '-') + '</p></div>';
                detailHtml += '<div><strong style="font-size:12px;color:var(--text-tertiary);text-transform:uppercase;">Phone</strong><p>' + (patData.phone || '-') + '</p></div>';
                detailHtml += '<div><strong style="font-size:12px;color:var(--text-tertiary);text-transform:uppercase;">Blood Group</strong><p>' + (patData.bloodGroup || '-') + '</p></div>';
                detailHtml += '<div><strong style="font-size:12px;color:var(--text-tertiary);text-transform:uppercase;">Allergies</strong><p>' + (patData.allergies || 'None') + '</p></div>';
                detailHtml += '<div><strong style="font-size:12px;color:var(--text-tertiary);text-transform:uppercase;">Existing Conditions</strong><p>' + (patData.conditions || 'None') + '</p></div>';
                detailHtml += '<div style="grid-column:1/-1;"><strong style="font-size:12px;color:var(--text-tertiary);text-transform:uppercase;">Reason for Visit</strong><p>' + (data.reason || 'General Checkup') + '</p></div>';
                detailHtml += '</div>';

                document.getElementById('patientDetailContent').innerHTML = detailHtml;
            });

            // Clear form
            document.getElementById('rxDiagnosis').value = '';
            document.getElementById('rxSymptoms').value = '';
            document.getElementById('rxMedications').value = '';
            document.getElementById('rxNotes').value = '';
            document.getElementById('rxFollowUp').value = '';

            openModal('patientModal');
            Logger.info('Doctor', 'Attending patient', { tokenId: tokenId, patient: data.patientName });
        }
    });
}

// Save prescription
function savePrescription(e) {
    e.preventDefault();

    var patientId = document.getElementById('rxPatientId').value;
    var tokenId = document.getElementById('rxTokenId').value;
    var diagnosis = document.getElementById('rxDiagnosis').value.trim();
    var symptoms = document.getElementById('rxSymptoms').value.trim();
    var medications = document.getElementById('rxMedications').value.trim();
    var notes = document.getElementById('rxNotes').value.trim();
    var followUp = document.getElementById('rxFollowUp').value;

    // Get patient name from modal title
    var patientName = document.getElementById('modalPatientName').textContent;

    var prescriptionData = {
        patientId: patientId,
        patientName: patientName,
        doctorId: currentUser.uid,
        doctorName: currentUserData.name,
        tokenId: tokenId,
        diagnosis: diagnosis,
        symptoms: symptoms,
        medications: medications,
        notes: notes,
        followUp: followUp || null,
        date: getTodayString(),
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    // Save prescription
    db.collection('prescriptions').add(prescriptionData).then(function() {
        // Update token status to completed
        return db.collection('tokens').doc(tokenId).update({
            status: 'completed',
            completedAt: firebase.firestore.FieldValue.serverTimestamp(),
            diagnosis: diagnosis
        });
    }).then(function() {
        // Update patient's last visit
        return db.collection('patients').doc(patientId).update({
            lastVisit: firebase.firestore.FieldValue.serverTimestamp(),
            lastDiagnosis: diagnosis
        });
    }).then(function() {
        closeModal('patientModal');
        showToast('Prescription saved and visit completed!', 'success');
        Logger.info('Doctor', 'Prescription saved', { patientId: patientId, diagnosis: diagnosis });
        loadDashboardData();
    }).catch(function(error) {
        Logger.error('Doctor', 'Failed to save prescription', error.message);
        showToast('Failed to save prescription. Please try again.', 'error');
    });
}

// Load patients
function loadPatients() {
    db.collection('patients')
        .orderBy('createdAt', 'desc')
        .get()
        .then(function(snapshot) {
            renderPatients(snapshot.docs);
            document.getElementById('statTotalPatients').textContent = snapshot.size;
        })
        .catch(function(error) {
            Logger.error('Doctor', 'Failed to load patients', error.message);
        });
}

// Render patients table
function renderPatients(docs) {
    var tbody = document.getElementById('patientsTableBody');

    if (docs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state" style="padding:40px;"><i class="fas fa-user-friends"></i><h4>No patients yet</h4><p>Patient records will appear here once they are registered by the receptionist.</p></div></td></tr>';
        return;
    }

    var html = '';
    docs.forEach(function(doc) {
        var data = doc.data();
        var avatarColor = getAvatarColor(data.name);
        var lastVisit = data.lastVisit ? formatDate(data.lastVisit.toDate()) : 'Never';

        html += '<tr>';
        html += '<td><div class="patient-row"><div class="patient-avatar" style="background:' + avatarColor + '">' + getInitials(data.name) + '</div><div class="patient-details"><div class="patient-name">' + data.name + '</div><div class="patient-id">ID: ' + doc.id.substring(0, 8).toUpperCase() + '</div></div></div></td>';
        html += '<td>' + (data.age || '-') + ' / ' + (data.gender || '-') + '</td>';
        html += '<td>' + (data.phone || '-') + '</td>';
        html += '<td>' + lastVisit + '</td>';
        html += '<td><span class="status-badge active">Active</span></td>';
        html += '<td><button class="btn btn-sm btn-secondary" onclick="viewPatientHistory(\'' + doc.id + '\')"><i class="fas fa-eye"></i> View</button></td>';
        html += '</tr>';
    });

    tbody.innerHTML = html;
}

// View patient history
function viewPatientHistory(patientId) {
    db.collection('patients').doc(patientId).get().then(function(doc) {
        if (doc.exists) {
            var data = doc.data();
            var avatarColor = getAvatarColor(data.name);

            var html = '<div style="text-align:center;margin-bottom:24px;">';
            html += '<div class="patient-avatar" style="background:' + avatarColor + ';width:60px;height:60px;font-size:22px;margin:0 auto 12px;">' + getInitials(data.name) + '</div>';
            html += '<h3 style="font-size:18px;font-weight:700;">' + data.name + '</h3>';
            html += '<p style="color:var(--text-tertiary);font-size:13px;">Patient ID: ' + patientId.substring(0, 8).toUpperCase() + '</p>';
            html += '</div>';

            html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:24px;">';
            html += '<div style="background:var(--bg-primary);padding:12px;border-radius:var(--radius-sm);"><strong style="font-size:11px;color:var(--text-tertiary);text-transform:uppercase;">Age / Gender</strong><p style="font-size:14px;margin-top:4px;">' + (data.age || '-') + ' / ' + (data.gender || '-') + '</p></div>';
            html += '<div style="background:var(--bg-primary);padding:12px;border-radius:var(--radius-sm);"><strong style="font-size:11px;color:var(--text-tertiary);text-transform:uppercase;">Phone</strong><p style="font-size:14px;margin-top:4px;">' + (data.phone || '-') + '</p></div>';
            html += '<div style="background:var(--bg-primary);padding:12px;border-radius:var(--radius-sm);"><strong style="font-size:11px;color:var(--text-tertiary);text-transform:uppercase;">Blood Group</strong><p style="font-size:14px;margin-top:4px;">' + (data.bloodGroup || '-') + '</p></div>';
            html += '<div style="background:var(--bg-primary);padding:12px;border-radius:var(--radius-sm);"><strong style="font-size:11px;color:var(--text-tertiary);text-transform:uppercase;">Allergies</strong><p style="font-size:14px;margin-top:4px;">' + (data.allergies || 'None') + '</p></div>';
            html += '</div>';

            // Load prescriptions for this patient
            db.collection('prescriptions')
                .where('patientId', '==', patientId)
                .orderBy('createdAt', 'desc')
                .get()
                .then(function(rxSnapshot) {
                    if (rxSnapshot.size > 0) {
                        html += '<h4 style="font-size:14px;font-weight:700;margin-bottom:12px;"><i class="fas fa-prescription" style="color:var(--primary);margin-right:6px;"></i> Prescription History</h4>';
                        rxSnapshot.docs.forEach(function(rxDoc) {
                            var rx = rxDoc.data();
                            html += '<div class="prescription-card">';
                            html += '<div class="rx-header"><h5>' + rx.diagnosis + '</h5><span>' + rx.date + '</span></div>';
                            html += '<div class="rx-body"><p><strong>Medications:</strong> ' + rx.medications + '</p>';
                            if (rx.notes) html += '<p><strong>Notes:</strong> ' + rx.notes + '</p>';
                            html += '</div></div>';
                        });
                    } else {
                        html += '<div class="empty-state" style="padding:20px;"><i class="fas fa-prescription-bottle"></i><p>No prescriptions found</p></div>';
                    }

                    document.getElementById('patientDetailContent').innerHTML = html;
                    document.getElementById('modalPatientName').textContent = data.name;
                    // Hide prescription form for view mode
                    document.querySelector('#patientModal hr').style.display = 'none';
                    document.querySelector('#patientModal h4').style.display = 'none';
                    document.getElementById('prescriptionForm').style.display = 'none';
                    openModal('patientModal');
                });
        }
    });
}

// View completed visit
function viewCompletedVisit(tokenId) {
    db.collection('prescriptions')
        .where('tokenId', '==', tokenId)
        .get()
        .then(function(snapshot) {
            if (snapshot.size > 0) {
                var rx = snapshot.docs[0].data();
                var html = '<div style="margin-bottom:16px;">';
                html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">';
                html += '<div><strong style="font-size:12px;color:var(--text-tertiary);text-transform:uppercase;">Patient</strong><p style="font-size:15px;font-weight:600;">' + rx.patientName + '</p></div>';
                html += '<div><strong style="font-size:12px;color:var(--text-tertiary);text-transform:uppercase;">Date</strong><p>' + rx.date + '</p></div>';
                html += '<div><strong style="font-size:12px;color:var(--text-tertiary);text-transform:uppercase;">Diagnosis</strong><p>' + rx.diagnosis + '</p></div>';
                html += '<div><strong style="font-size:12px;color:var(--text-tertiary);text-transform:uppercase;">Symptoms</strong><p>' + (rx.symptoms || '-') + '</p></div>';
                html += '</div>';
                html += '<div style="margin-top:16px;"><strong style="font-size:12px;color:var(--text-tertiary);text-transform:uppercase;">Medications</strong><p style="white-space:pre-line;margin-top:4px;">' + rx.medications + '</p></div>';
                if (rx.notes) {
                    html += '<div style="margin-top:16px;"><strong style="font-size:12px;color:var(--text-tertiary);text-transform:uppercase;">Notes</strong><p style="margin-top:4px;">' + rx.notes + '</p></div>';
                }
                if (rx.followUp) {
                    html += '<div style="margin-top:16px;"><strong style="font-size:12px;color:var(--text-tertiary);text-transform:uppercase;">Follow-up Date</strong><p style="margin-top:4px;">' + rx.followUp + '</p></div>';
                }
                html += '</div>';

                document.getElementById('viewPrescriptionContent').innerHTML = html;
                openModal('viewPrescriptionModal');
            } else {
                showToast('No prescription found for this visit.', 'info');
            }
        });
}

// Load prescriptions
function loadPrescriptions() {
    db.collection('prescriptions')
        .where('doctorId', '==', currentUser.uid)
        .orderBy('createdAt', 'desc')
        .get()
        .then(function(snapshot) {
            renderPrescriptions(snapshot.docs);
            document.getElementById('statPrescriptions').textContent = snapshot.size;
        })
        .catch(function(error) {
            Logger.error('Doctor', 'Failed to load prescriptions', error.message);
        });
}

// Render prescriptions
function renderPrescriptions(docs) {
    var tbody = document.getElementById('prescriptionsTableBody');

    if (docs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state" style="padding:40px;"><i class="fas fa-prescription-bottle"></i><h4>No prescriptions</h4><p>Prescriptions you write will appear here.</p></div></td></tr>';
        return;
    }

    var html = '';
    docs.forEach(function(doc) {
        var data = doc.data();
        html += '<tr>';
        html += '<td>' + data.date + '</td>';
        html += '<td><div class="patient-row"><div class="patient-avatar" style="background:' + getAvatarColor(data.patientName) + '">' + getInitials(data.patientName) + '</div><div class="patient-details"><div class="patient-name">' + data.patientName + '</div></div></div></td>';
        html += '<td>' + data.diagnosis + '</td>';
        html += '<td style="max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + data.medications + '</td>';
        html += '<td><button class="btn btn-sm btn-secondary" onclick="viewCompletedVisit(\'' + data.tokenId + '\')"><i class="fas fa-eye"></i> View</button></td>';
        html += '</tr>';
    });

    tbody.innerHTML = html;
}

// Load visit history
function loadVisitHistory() {
    db.collection('tokens')
        .where('doctorId', '==', currentUser.uid)
        .where('status', '==', 'completed')
        .orderBy('completedAt', 'desc')
        .limit(50)
        .get()
        .then(function(snapshot) {
            renderHistory(snapshot.docs);
        })
        .catch(function(error) {
            Logger.error('Doctor', 'Failed to load visit history', error.message);
        });
}

// Render visit history
function renderHistory(docs) {
    var tbody = document.getElementById('historyTableBody');

    if (docs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state" style="padding:40px;"><i class="fas fa-history"></i><h4>No visit history</h4><p>Completed consultations will appear here.</p></div></td></tr>';
        return;
    }

    var html = '';
    docs.forEach(function(doc) {
        var data = doc.data();
        html += '<tr>';
        html += '<td>' + data.date + '</td>';
        html += '<td><span class="token-display">#' + String(data.tokenNumber).padStart(3, '0') + '</span></td>';
        html += '<td>' + data.patientName + '</td>';
        html += '<td>' + (data.diagnosis || '-') + '</td>';
        html += '<td><span class="status-badge completed">Completed</span></td>';
        html += '</tr>';
    });

    tbody.innerHTML = html;
}

// Load stats
function loadStats() {
    // Today's visits
    db.collection('tokens')
        .where('doctorId', '==', currentUser.uid)
        .where('date', '==', getTodayString())
        .get()
        .then(function(snapshot) {
            document.getElementById('statTodayVisits').textContent = snapshot.size;

            // Load recent activity
            var activities = [];
            snapshot.docs.forEach(function(doc) {
                var data = doc.data();
                activities.push({
                    time: data.createdAt ? formatTime(data.createdAt.toDate()) : 'Recently',
                    text: '<strong>' + data.patientName + '</strong> — Token #' + String(data.tokenNumber).padStart(3, '0') + ' (' + data.status + ')'
                });
            });
            renderActivity(activities);
        });
}

// Render activity timeline
function renderActivity(activities) {
    var container = document.getElementById('activityTimeline');

    if (activities.length === 0) {
        container.innerHTML = '<div class="empty-state" style="padding:20px;"><i class="fas fa-history"></i><p>No recent activity</p></div>';
        return;
    }

    var html = '';
    activities.slice(0, 8).forEach(function(a) {
        html += '<div class="timeline-item">';
        html += '<div class="time">' + a.time + '</div>';
        html += '<div class="activity">' + a.text + '</div>';
        html += '</div>';
    });

    container.innerHTML = html;
}

// Search handler
function handleSearch(query) {
    query = query.toLowerCase().trim();
    if (!query) {
        loadPatients();
        return;
    }

    db.collection('patients')
        .orderBy('name')
        .get()
        .then(function(snapshot) {
            var filtered = snapshot.docs.filter(function(doc) {
                var data = doc.data();
                return data.name.toLowerCase().includes(query) ||
                       (data.phone && data.phone.includes(query)) ||
                       (data.email && data.email.toLowerCase().includes(query));
            });
            renderPatients(filtered);
        });
}

// Modal helpers
function openModal(id) {
    document.getElementById(id).classList.add('active');
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');

    // Reset visibility of prescription form elements
    if (id === 'patientModal') {
        var hr = document.querySelector('#patientModal hr');
        var h4 = document.querySelector('#patientModal h4');
        var form = document.getElementById('prescriptionForm');
        if (hr) hr.style.display = '';
        if (h4) h4.style.display = '';
        if (form) form.style.display = '';
    }
}

// Logout
function handleLogout() {
    Logger.info('Doctor', 'Logging out');
    auth.signOut().then(function() {
        window.location.href = 'index.html';
    });
}

// Utility functions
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

function getWaitTime(timestamp) {
    if (!timestamp) return '-';
    var now = new Date();
    var created = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    var diff = Math.floor((now - created) / 60000);
    if (diff < 1) return 'Just now';
    if (diff < 60) return diff + ' min';
    return Math.floor(diff / 60) + 'h ' + (diff % 60) + 'm';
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
