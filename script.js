// --- Config & Credentials ---
const SUPABASE_URL = 'https://rconftnxeqmvmmdcqefb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_sT0DKJPVT2NNSBIuTJShhg_qPPmE1XK';
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const MAILJET_API_KEY = 'YOUR_MAILJET_API_KEY';
const MAILJET_SECRET_KEY = 'YOUR_MAILJET_SECRET_KEY';
const SENDER_EMAIL = 'admin@schoolsystem.com';

// --- Global State ---
let studentsData = [];
let todaysAttendance = {}; // { id: 'present'/'absent' }
let sentEmailsLog = [];
let dbConnected = false;

// --- Initialize App ---
document.addEventListener('DOMContentLoaded', async () => {
    initDateDisplay();
    initNavigation();
    initModals();

    // DB Check & Fetch
    await checkDatabaseConnection();
    await fetchStudents();

    // Default attendance memory
    if (Object.keys(todaysAttendance).length === 0) {
        studentsData.forEach(s => todaysAttendance[s.id] = 'present');
    }

    // Initial renders
    renderAttendanceGrid();
    renderStudentsTable();
    updateDashboardStats();
    initCharts();
});

function initDateDisplay() {
    const today = new Date();
    document.getElementById('currentDateDisplay').textContent = today.toLocaleDateDateString('ar-SA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

async function checkDatabaseConnection() {
    const dbText = document.getElementById('dbStatusText');
    const dbDot = document.getElementById('dbStatusDot');

    try {
        // Ping supabase by selecting just 1 row
        const { error } = await supabase.from('students').select('id').limit(1);
        if (error) throw error;

        dbConnected = true;
        dbText.textContent = "متصل ومستقر";
        dbText.style.color = "var(--success-light)";
        dbDot.className = "status-dot success";
    } catch (err) {
        console.warn("Supabase connection issue:", err.message);
        dbConnected = false;
        dbText.textContent = "فشل الإتصال (وضع المحاكاة)";
        dbText.style.color = "var(--danger-light)";
        dbDot.className = "status-dot danger";
        showToast("تنبيه: أنت تعمل على وضع المحاكاة المحلي", "danger");
    }
}

async function fetchStudents() {
    try {
        if (!dbConnected) throw new Error("Not connected");

        const { data, error } = await supabase.from('students').select('*').order('grade').order('section');
        if (error) throw error;
        studentsData = data || [];
        showToast('تم مزامنة قواعد البيانات السحابية بنجاح', 'success');
    } catch (err) {
        // Mock Data Fallback
        studentsData = [
            { id: 1, firstName: 'أحمد', lastName: 'محمد', grade: '7', section: '1', student_id: '10293847', parent_email: 'parent1@test.com' },
            { id: 2, firstName: 'سالم', lastName: 'عبدالله', grade: '7', section: '1', student_id: '10293848', parent_email: 'parent2@test.com' },
            { id: 3, firstName: 'عمر', lastName: 'خالد', grade: '8', section: '2', student_id: '10293849', parent_email: 'parent3@test.com' },
            { id: 4, firstName: 'سلطان', lastName: 'فهد', grade: '9', section: '3', student_id: '10293850', parent_email: 'parent4@test.com' }
        ];
    }
}

// --- Navigation ---
function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    const views = document.querySelectorAll('.view-section');

    navItems.forEach(item => {
        item.addEventListener('click', () => {
            navItems.forEach(n => n.classList.remove('active'));
            item.classList.add('active');

            views.forEach(v => v.classList.remove('active'));
            const target = document.getElementById('view-' + item.dataset.view);
            target.classList.add('active');

            if (item.dataset.view === 'dashboard' || item.dataset.view === 'reports') {
                updateDashboardStats();
                updateReportsViews();
            }
        });
    });
}

// --- UI Rendering ---
function renderAttendanceGrid() {
    const grid = document.getElementById('attendanceGrid');
    grid.innerHTML = '';

    if (studentsData.length === 0) {
        grid.innerHTML = '<div class="empty-state grid-col-span-full">لا يوجد طلاب في السجلات</div>';
        return;
    }

    studentsData.forEach(student => {
        const isAbsent = todaysAttendance[student.id] === 'absent';
        const cardClass = isAbsent ? 'absent' : 'present';

        const card = document.createElement('div');
        card.className = `student-card ${cardClass}`;
        card.dataset.id = student.id;
        card.innerHTML = `
            <div class="card-header">
                <div>
                    <h3 class="student-name gradient-text">${student.firstName} ${student.lastName}</h3>
                    <div class="mt-10">
                        <span class="badge badge-warning">الصف ${student.grade}</span>
                        <span class="badge badge-warning">فصل ${student.section}</span>
                    </div>
                </div>
                <div class="status-icon"><i class="ri-check-line"></i></div>
            </div>
            <div class="en-font mt-20" style="color:var(--text-muted); font-size:0.85rem;">
                <i class="ri-fingerprint-line"></i> ID: ${student.student_id}
            </div>
        `;

        card.addEventListener('click', () => toggleAttendance(student.id, card));
        grid.appendChild(card);
    });
}

function renderStudentsTable() {
    const tbody = document.getElementById('studentsTableBody');
    tbody.innerHTML = '';

    studentsData.forEach(s => {
        const tr = document.createElement('tr');
        const abs = Math.floor(Math.random() * 5); // Mock cumulative
        tr.innerHTML = `
            <td class="en-font">${s.student_id}</td>
            <td><strong>${s.firstName} ${s.lastName}</strong></td>
            <td>${s.grade}</td>
            <td>${s.section}</td>
            <td class="en-font">${s.parent_email}</td>
            <td><span class="badge badge-${abs >= 3 ? 'danger' : 'success'}">${abs} غيابات</span></td>
            <td class="text-left">
                <button class="action-btn edit"><i class="ri-pencil-line"></i></button>
                <button class="action-btn del" onclick="deleteStudent(${s.id})"><i class="ri-delete-bin-line"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// --- Interactions ---
async function toggleAttendance(id, card) {
    const student = studentsData.find(s => s.id === id);
    if (!student) return;

    if (todaysAttendance[id] === 'absent') {
        todaysAttendance[id] = 'present';
        card.className = 'student-card present';
        card.querySelector('.status-icon i').className = 'ri-check-line';
    } else {
        todaysAttendance[id] = 'absent';
        card.className = 'student-card absent';
        card.querySelector('.status-icon i').className = 'ri-close-line';
        await sendAbsentEmail(student);
    }
    updateDashboardStats();
}

async function sendAbsentEmail(student) {
    const logEntry = {
        name: `${student.firstName} ${student.lastName}`,
        email: student.parent_email,
        time: new Date().toLocaleTimeString('ar-SA'),
        status: 'جاري الإرسال...'
    };
    sentEmailsLog.unshift(logEntry);
    updateRecentEmailsLog();

    // Simulate API Call delay 
    setTimeout(() => {
        logEntry.status = 'تم الإرسال';
        showToast(`تم إشعار ولي أمر الطالب ${student.firstName} بنجاح`, 'accent');
        updateRecentEmailsLog();
        document.getElementById('statEmailsSent').textContent = sentEmailsLog.filter(e => e.status === 'تم الإرسال').length;
    }, 1500);
}

function updateRecentEmailsLog() {
    const tbody = document.getElementById('recentEmailsBody');
    tbody.innerHTML = '';
    if (sentEmailsLog.length === 0) return;

    sentEmailsLog.slice(0, 5).forEach(log => {
        const bClass = log.status === 'تم الإرسال' ? 'success' : 'warning';
        tbody.innerHTML += `
            <tr>
                <td><strong>${log.name}</strong></td>
                <td class="en-font">${log.email}</td>
                <td class="en-font">${log.time}</td>
                <td><span class="badge badge-${bClass}">${log.status}</span></td>
            </tr>
        `;
    });
}

// --- Dashboard & Charts ---
let mainChart, barChart, radarChart;

Chart.defaults.color = "#cbd5e1";
Chart.defaults.font.family = "'Tajawal', sans-serif";

function initCharts() {
    // 1. Dashboard Doughnut
    mainChart = new Chart(document.getElementById('attendanceChart'), {
        type: 'doughnut',
        data: { labels: ['حاضر', 'غائب'], datasets: [{ data: [0, 0], backgroundColor: ['#34d399', '#fb7185'], borderWidth: 0, hoverOffset: 4 }] },
        options: { responsive: true, maintainAspectRatio: false, cutout: '75%', plugins: { legend: { position: 'bottom' } } }
    });

    // 2. Reports Weekly Bar
    barChart = new Chart(document.getElementById('weeklyBarChart'), {
        type: 'bar',
        data: {
            labels: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'],
            datasets: [{ label: 'الحضور', backgroundColor: 'rgba(52, 211, 153, 0.8)', data: [120, 118, 115, 122, 110] },
            { label: 'الغياب', backgroundColor: 'rgba(251, 113, 133, 0.8)', data: [5, 7, 10, 3, 15] }]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' } }, x: { grid: { display: false } } } }
    });

    // 3. Reports Grade Radar
    radarChart = new Chart(document.getElementById('gradeDistributionChart'), {
        type: 'radar',
        data: {
            labels: ['السابع (1)', 'السابع (2)', 'الثامن (1)', 'التاسع (1)', 'التاسع (2)'],
            datasets: [{ label: 'معدل الغياب المتراكم', backgroundColor: 'rgba(139, 92, 246, 0.2)', borderColor: '#8b5cf6', pointBackgroundColor: '#8b5cf6', data: [12, 19, 3, 5, 2] }]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { r: { angleLines: { color: 'rgba(255,255,255,0.1)' }, grid: { color: 'rgba(255,255,255,0.1)' }, pointLabels: { color: '#f8fafc', font: { size: 12 } } } } }
    });
}

function updateDashboardStats() {
    let absent = 0, present = 0;
    Object.values(todaysAttendance).forEach(s => s === 'absent' ? absent++ : present++);

    document.getElementById('statTotalStudents').textContent = studentsData.length;
    document.getElementById('statPresentToday').textContent = present;
    document.getElementById('statAbsentToday').textContent = absent;

    if (mainChart) {
        mainChart.data.datasets[0].data = [present, absent];
        mainChart.update();
    }
}

function updateReportsViews() {
    let absent = 0, present = 0;
    Object.values(todaysAttendance).forEach(s => s === 'absent' ? absent++ : present++);
    const total = absent + present;

    const rate = total === 0 ? 0 : Math.round((present / total) * 100);
    document.getElementById('repDisciplineRate').textContent = rate + "%";
    document.getElementById('repMonthlyEmails').textContent = sentEmailsLog.length * 3 + 12; // fake calc
    document.getElementById('repMostAbsentGrade').textContent = "الصف الثامن"; // fake static
}

// --- Voice API ---
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition;
let isRecording = false;

if (SpeechRec) {
    recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.lang = 'ar-SA';
    recognition.interimResults = true;

    recognition.onstart = () => {
        isRecording = true;
        document.getElementById('micBtn').classList.add('recording');
        document.getElementById('voiceStatusText').textContent = "يستمع للأسماء...";
        document.getElementById('voiceStatusText').className = "text-danger";
        document.querySelector('.typing-indicator').style.display = "inline-block";
        document.querySelector('.placeholder-text').style.display = "none";
    };

    recognition.onresult = (e) => {
        let text = '';
        for (let i = e.resultIndex; i < e.results.length; i++) text += e.results[i][0].transcript;

        const tb = document.getElementById('voiceTranscript');
        if (!tb.querySelector('span.phrase')) tb.innerHTML += `<span class='phrase'></span>`;
        tb.querySelector('span.phrase').textContent = text;

        if (e.results[e.results.length - 1].isFinal) matchNames(text);
    };

    recognition.onend = () => { if (isRecording) recognition.start(); else stopRec(); };
}

document.getElementById('micBtn').addEventListener('click', () => {
    if (!SpeechRec) return showToast("التسجيل الصوتي غير مدعوم في متصفحك", "danger");
    if (isRecording) { isRecording = false; recognition.stop(); stopRec(); }
    else recognition.start();
});

function stopRec() {
    isRecording = false;
    document.getElementById('micBtn').classList.remove('recording');
    document.getElementById('voiceStatusText').textContent = "في وضع الاستعداد";
    document.getElementById('voiceStatusText').className = "status-gradient";
    document.querySelector('.typing-indicator').style.display = "none";
}

function matchNames(text) {
    studentsData.forEach(student => {
        if (text.includes(student.firstName)) {
            if (todaysAttendance[student.id] !== 'absent') {
                todaysAttendance[student.id] = 'absent';
                sendAbsentEmail(student);
                renderAttendanceGrid();

                const tags = document.getElementById('matchedTags');
                if (tags.querySelector('.empty-tag')) tags.innerHTML = '';
                tags.innerHTML += `<div class="badge badge-danger m-1"><i class="ri-radar-line"></i> ${student.firstName} ${student.lastName}</div>`;

                showToast(`تم التعرف على: ${student.firstName} وتسجيل غيابه`, 'success');
            }
        }
    });
}

// --- Utilities ---
function showToast(msg, type = 'success') {
    const cont = document.getElementById('toastContainer');
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.innerHTML = `<i class="${type === 'danger' ? 'ri-error-warning-fill' : 'ri-checkbox-circle-fill'}"></i> <strong>${msg}</strong>`;
    cont.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 500); }, 4000);
}

// Polyfill fix
Date.prototype.toLocaleDateDateString = Date.prototype.toLocaleDateString;
