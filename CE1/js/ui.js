// ============================================
// PlagiGuard UI - Navigation and Shared Functions
// ============================================

// Find the CE1 frontend root correctly from any page.
function pgBasePath() {
    const path = window.location.pathname;
    for (const marker of ['/CE1/', '/frontend/']) {
        const index = path.indexOf(marker);
        if (index !== -1) {
            return path.substring(0, index + marker.length - 1);
        }
    }

    // Fallback for a page served directly from CE1.
    return '';
}

// Public pages are inside CE1/html/
function pgPublicHref(file) {
    return `${pgBasePath()}/html/${file}`;
}

// Student pages are inside CE1/student/
function pgStudentHref(file) {
    return `${pgBasePath()}/student/${file}`;
}

// Instructor pages are inside CE1/instructor/
function pgInstructorHref(file) {
    return `${pgBasePath()}/instructor/${file}`;
}

// Compatibility helper for existing code.
function pgRoot() {
    return (location.pathname.includes('/student/') ||
            location.pathname.includes('/instructor/'))
        ? '../'
        : '';
}

function pgInitials(name = '') {
    return name.trim()
        .split(/\s+/)
        .map(part => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase() || 'PG';
}

function pgAvatarMarkup(user, className = 'nav-avatar') {
    const safeName = PG.escapeHtml(user?.name || 'User');

    return user?.avatar
        ? `<img class="${className}" src="${user.avatar}" alt="${safeName} profile picture">`
        : `<span class="${className}">${PG.escapeHtml(pgInitials(user?.name || 'PG'))}</span>`;
}

function pgIcon(name, size = 16) {
    const attrs = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
    const icons = {
        shield: `<svg ${attrs}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`,
        bell: `<svg ${attrs}><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
        chevron: `<svg ${attrs}><path d="m6 9 6 6 6-6"/></svg>`,
        menu: `<svg ${attrs}><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
        close: `<svg ${attrs}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
        home: `<svg ${attrs}><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
        assignments: `<svg ${attrs}><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6"/><path d="M9 16h4"/></svg>`,
        upload: `<svg ${attrs}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
        results: `<svg ${attrs}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
        reports: `<svg ${attrs}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
        settings: `<svg ${attrs}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
        user: `<svg ${attrs}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
        info: `<svg ${attrs}><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`
    };
    return icons[name] || '';
}


// ============================================
// Notifications
// ============================================

function pgNotificationKey(userId) {
    return `pg_notifications_seen_${userId}`;
}

function pgGetNotifications() {
    const user = PG.getCurrentUser();

    if (!user) return [];

    const now = Date.now();
    const items = [];
    let assignments = PG.getAssignments();
    let submissions = PG.getSubmissions();

    if (PG.getAuthToken()) {
        try {
            const cachedA = sessionStorage.getItem('pg_backend_assignments');
            const cachedS = sessionStorage.getItem('pg_backend_submissions');
            if (cachedA) assignments = JSON.parse(cachedA);
            if (cachedS) submissions = JSON.parse(cachedS);
        } catch (e) {}
    }

    const currentUserId = String(user.id || user._id || '');

    if (user.role === 'student') {
        assignments.forEach(a => {
            const aid = String(a.id || a._id || '');
            const sub = submissions.find(
                s => String(s.assignmentId || s.assignment?._id || s.assignment || '') === aid &&
                     (!s.studentId || String(s.studentId || s.student?._id || s.student || '') === currentUserId)
            );

            if (sub && sub.marks !== null && sub.marks !== undefined) {
                items.push({
                    id: `marked-${sub.id || sub._id}-${sub.markedAt || ''}`,
                    type: 'success',
                    icon: '✓',
                    title: 'Submission marked',
                    text: `${a.title} received ${sub.marks}/${a.maxMarks || 100}.`,
                    date: sub.markedAt || sub.submittedAt,
                    href: pgStudentHref('results.html')
                });
            }

            if (
                !sub &&
                PG.deadlineState(a.dueDate) !== 'overdue' &&
                ['urgent', 'soon'].includes(PG.deadlineState(a.dueDate))
            ) {
                items.push({
                    id: `due-${aid}-${a.dueDate}`,
                    type: 'warning',
                    icon: '!',
                    title: 'Deadline approaching',
                    text: `${a.title} is ${PG.daysUntil(a.dueDate).toLowerCase()}.`,
                    date: `${a.dueDate}T23:59:59`,
                    href: pgStudentHref('assignments.html')
                });
            }

            if (
                a.createdAt &&
                (now - new Date(a.createdAt).getTime()) < 14 * 86400000 &&
                !sub
            ) {
                items.push({
                    id: `new-${aid}`,
                    type: 'info',
                    icon: '＋',
                    title: 'New assignment posted',
                    text: `${a.title} is ready for submission.`,
                    date: a.createdAt,
                    href: pgStudentHref('assignments.html')
                });
            }

            if (sub?.flagged) {
                items.push({
                    id: `flag-${sub.id || sub._id}-${sub.maxSimilarity}`,
                    type: 'danger',
                    icon: '⚠',
                    title: 'Similarity review',
                    text: `${a.title} is flagged at ${Number(sub.maxSimilarity || 0).toFixed(1)}%.`,
                    date: sub.submittedAt,
                    href: pgStudentHref('results.html')
                });
            }
        });
    } else {
        submissions.forEach(s => {
            const sid = String(s.id || s._id || '');
            const aid = String(s.assignmentId || s.assignment?._id || s.assignment || '');
            const studentName = s.studentName || s.student?.name || 'Student';

            if (
                s.submittedAt &&
                (now - new Date(s.submittedAt).getTime()) < 7 * 86400000
            ) {
                const a = assignments.find(x => String(x.id || x._id || '') === aid);

                items.push({
                    id: `submission-${sid}`,
                    type: 'info',
                    icon: '↑',
                    title: 'New submission',
                    text: `${studentName} submitted ${a?.title || 'an assignment'}.`,
                    date: s.submittedAt,
                    href: pgInstructorHref('assignments.html')
                });
            }

            if (s.flagged) {
                items.push({
                    id: `flagged-${sid}-${s.maxSimilarity}`,
                    type: 'danger',
                    icon: '⚠',
                    title: 'Similarity flagged',
                    text: `${studentName} has a ${Number(s.maxSimilarity || 0).toFixed(1)}% similarity match.`,
                    date: s.submittedAt,
                    href: pgInstructorHref('reports.html')
                });
            }
        });

        assignments.forEach(a => {
            const aid = String(a.id || a._id || '');
            if (['urgent', 'soon'].includes(PG.deadlineState(a.dueDate))) {
                items.push({
                    id: `inst-due-${aid}-${a.dueDate}`,
                    type: 'warning',
                    icon: '◷',
                    title: 'Assignment deadline',
                    text: `${a.title} is ${PG.daysUntil(a.dueDate).toLowerCase()}.`,
                    date: `${a.dueDate}T23:59:59`,
                    href: pgInstructorHref('assignments.html')
                });
            }
        });
    }

    return items
        .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
        .slice(0, 12);
}

function pgUnreadCount(items) {
    const user = PG.getCurrentUser();

    if (!user) return 0;

    const seen = JSON.parse(
        localStorage.getItem(pgNotificationKey(user.id)) || '[]'
    );

    return items.filter(item => !seen.includes(item.id)).length;
}

function pgNotificationsMarkup() {
    const user = PG.getCurrentUser();

    if (!user) return '';

    const items = pgGetNotifications();
    const unread = pgUnreadCount(items);

    return `
        <div class="notification-wrap">
            <button
                class="icon-btn notification-btn"
                id="notification-toggle"
                aria-label="Notifications"
                title="Notifications"
                type="button"
            >
                <span>${pgIcon('bell', 17)}</span>
                ${unread ? `<b class="notification-dot">${Math.min(unread, 9)}</b>` : ''}
            </button>

            <div class="notification-panel" id="notification-panel">
                <div class="notification-head">
                    <div>
                        <strong>Notifications</strong>
                        <small>${unread ? `${unread} new` : 'All caught up'}</small>
                    </div>
                    <button class="text-btn" id="notification-mark-all" type="button">
                        Mark read
                    </button>
                </div>

                <div class="notification-list">
                    ${
                        items.length
                            ? items.map(item => `
                                <a
                                    class="notification-item ${item.type}"
                                    href="${item.href}"
                                    data-note-id="${PG.escapeHtml(item.id)}"
                                >
                                    <span class="notification-icon">${item.icon}</span>
                                    <span class="notification-copy">
                                        <strong>${PG.escapeHtml(item.title)}</strong>
                                        <small>${PG.escapeHtml(item.text)}</small>
                                        <em>${timeAgo(item.date)}</em>
                                    </span>
                                </a>
                            `).join('')
                            : '<div class="notification-empty">No new activity yet.</div>'
                    }
                </div>
            </div>
        </div>
    `;
}

function timeAgo(date) {
    const ts = new Date(date || '').getTime();

    if (!Number.isFinite(ts)) return '';

    const diff = Math.max(0, Date.now() - ts);
    const min = Math.floor(diff / 60000);

    if (min < 1) return 'Just now';
    if (min < 60) return `${min}m ago`;

    const hr = Math.floor(min / 60);

    if (hr < 24) return `${hr}h ago`;

    const d = Math.floor(hr / 24);

    return `${d}d ago`;
}

function bindNotifications() {
    const toggle = document.getElementById('notification-toggle');
    const panel = document.getElementById('notification-panel');

    if (!toggle || !panel) return;

    toggle.addEventListener('click', event => {
        event.stopPropagation();
        panel.classList.toggle('open');
    });

    function bindItemClicks() {
        panel.querySelectorAll('.notification-item').forEach(item => {
            item.onclick = () => {
                const user = PG.getCurrentUser();
                if (!user) return;
                const seen = JSON.parse(
                    localStorage.getItem(pgNotificationKey(user.id || user._id)) || '[]'
                );
                if (!seen.includes(item.dataset.noteId)) {
                    seen.push(item.dataset.noteId);
                    localStorage.setItem(
                        pgNotificationKey(user.id || user._id),
                        JSON.stringify(seen.slice(-80))
                    );
                }
            };
        });
    }
    bindItemClicks();

    function refreshNotificationUI() {
        const wrap = document.querySelector('.notification-wrap');
        if (!wrap) return;
        const items = pgGetNotifications();
        const unread = pgUnreadCount(items);
        const toggleBtn = document.getElementById('notification-toggle');
        const listEl = wrap.querySelector('.notification-list');
        const headCount = wrap.querySelector('.notification-head small');

        if (toggleBtn) {
            let dot = toggleBtn.querySelector('.notification-dot');
            if (unread) {
                if (!dot) {
                    dot = document.createElement('b');
                    dot.className = 'notification-dot';
                    toggleBtn.appendChild(dot);
                }
                dot.textContent = Math.min(unread, 9);
            } else if (dot) {
                dot.remove();
            }
        }

        if (headCount) {
            headCount.textContent = unread ? `${unread} new` : 'All caught up';
        }

        if (listEl) {
            listEl.innerHTML = items.length
                ? items.map(item => `
                    <a
                        class="notification-item ${item.type}"
                        href="${item.href}"
                        data-note-id="${PG.escapeHtml(item.id)}"
                    >
                        <span class="notification-icon">${item.icon}</span>
                        <span class="notification-copy">
                            <strong>${PG.escapeHtml(item.title)}</strong>
                            <small>${PG.escapeHtml(item.text)}</small>
                            <em>${timeAgo(item.date)}</em>
                        </span>
                    </a>
                `).join('')
                : '<div class="notification-empty">No new activity yet.</div>';

            bindItemClicks();
        }
    }

    if (PG.getAuthToken()) {
        const user = PG.getCurrentUser();
        if (user) {
            Promise.all([
                PG.fetchAssignments().catch(() => []),
                user.role === 'instructor'
                    ? PG.fetchInstructorReports().catch(() => [])
                    : PG.fetchMySubmissions().catch(() => [])
            ]).then(([backendAssignments, backendSubmissions]) => {
                if (backendAssignments && backendAssignments.length) {
                    sessionStorage.setItem('pg_backend_assignments', JSON.stringify(backendAssignments));
                }
                if (backendSubmissions) {
                    sessionStorage.setItem('pg_backend_submissions', JSON.stringify(backendSubmissions));
                }
                refreshNotificationUI();
            }).catch(err => {
                console.error('Failed to update live notifications:', err);
            });
        }
    }

    document.getElementById('notification-mark-all')
        ?.addEventListener('click', () => {
            const user = PG.getCurrentUser();
            if (!user) return;
            localStorage.setItem(
                pgNotificationKey(user.id || user._id),
                JSON.stringify(pgGetNotifications().map(x => x.id).slice(-80))
            );
            panel.classList.remove('open');
            refreshNotificationUI();
        });

    document.addEventListener('click', event => {
        if (!event.target.closest('.notification-wrap')) {
            panel.classList.remove('open');
        }
    });
}


// ============================================
// Main Navigation
// ============================================

function pgNav(active) {
    const user = PG.getCurrentUser();

    const homeHref = pgPublicHref('index.html');

    const brandTarget = user
        ? (
            user.role === 'student'
                ? pgStudentHref('dashboard.html')
                : pgInstructorHref('dashboard.html')
        )
        : homeHref;

    const publicNav = `
        <a class="nav-home-link ${active === 'home' ? 'active' : ''}"
           href="${homeHref}">Home</a>

        <div class="nav-drop" data-nav-drop>
            <button class="nav-drop-trigger" type="button" aria-expanded="false">
                Features <span>${pgIcon('chevron', 14)}</span>
            </button>
            <div class="nav-drop-menu">
                <a href="${homeHref}#quick-check">
                    Quick similarity check
                    <small>Compare two texts in the browser</small>
                </a>
                <a href="${homeHref}#features">
                    Similarity engine
                    <small>Tokenization, n-grams and Jaccard</small>
                </a>
                <a href="${homeHref}#analytics-preview">
                    Analytics preview
                    <small>See review trends and status</small>
                </a>
            </div>
        </div>

        <div class="nav-drop" data-nav-drop>
            <button class="nav-drop-trigger" type="button" aria-expanded="false">
                Solutions <span>${pgIcon('chevron', 14)}</span>
            </button>
            <div class="nav-drop-menu">
                <a href="${homeHref}#solutions">
                    For students
                    <small>Submit and review your own work</small>
                </a>
                <a href="${homeHref}#solutions">
                    For instructors
                    <small>Publish, review and mark</small>
                </a>
                <a href="${homeHref}#solutions">
                    For researchers
                    <small>Compare drafts transparently</small>
                </a>
            </div>
        </div>

        <div class="nav-drop" data-nav-drop>
            <button class="nav-drop-trigger" type="button" aria-expanded="false">
                Resources <span>${pgIcon('chevron', 14)}</span>
            </button>
            <div class="nav-drop-menu">
                <a href="${pgPublicHref('how-it-works.html')}">
                    How It Works
                    <small>See the comparison workflow</small>
                </a>
                <a href="${homeHref}#faq">
                    FAQ
                    <small>Common questions answered</small>
                </a>
                <a href="${pgPublicHref('about.html')}">
                    About PlagiGuard
                    <small>Project goals and roles</small>
                </a>
            </div>
        </div>

        <a href="${homeHref}#pricing">Plans</a>
    `;

    const workspaceLinks = user
        ? (
            user.role === 'student'
                ? [
                    [pgStudentHref('dashboard.html'), 'Dashboard', 'dashboard'],
                    [pgStudentHref('assignments.html'), 'Assignments', 'assignments'],
                    [pgStudentHref('upload.html'), 'Submit', 'upload'],
                    [pgStudentHref('results.html'), 'Results', 'results']
                ]
                : [
                    [pgInstructorHref('dashboard.html'), 'Dashboard', 'dashboard'],
                    [pgInstructorHref('assignments.html'), 'Assignments', 'assignments'],
                    [pgInstructorHref('reports.html'), 'Reports', 'reports'],
                    [pgPublicHref('setting.html'), 'Settings', 'settings']
                ]
        )
        : [];

    return `
        <header class="pg-nav">
            <div class="nav-inner">
                <a class="brand" href="${brandTarget}">
                    <span class="brand-icon">${pgIcon('shield', 18)}</span>
                    <span>PlagiGuard</span>
                </a>

                <nav class="nav-links" id="primary-nav" aria-label="Primary navigation">
                    ${
                        user
                            ? workspaceLinks.map(([href, label, key]) => `
                                <a class="${active === key ? 'active' : ''}" href="${href}">
                                    ${label}
                                </a>
                            `).join('')
                            : publicNav
                    }
                </nav>

                <div class="nav-actions">
                    ${user ? pgNotificationsMarkup() : ''}

                    ${
                        user
                            ? `
                                <a class="nav-user" href="${pgPublicHref('profile.html')}"
                                   title="Open profile">
                                    ${pgAvatarMarkup(user, 'nav-avatar')}
                                    <span class="nav-user-name">
                                        ${PG.escapeHtml(user.name)}
                                    </span>
                                </a>
                                <button class="btn btn-secondary btn-sm" id="logout-btn" type="button">
                                    Logout
                                </button>
                            `
                            : `
                                <a class="btn btn-secondary btn-sm" href="${pgPublicHref('login.html')}">
                                    Login
                                </a>
                                <a class="btn btn-primary btn-sm" href="${pgPublicHref('signup.html')}">
                                    Get Started
                                </a>
                            `
                    }

                    <button
                        class="nav-menu-btn"
                        type="button"
                        id="nav-menu-btn"
                        aria-expanded="false"
                        aria-controls="primary-nav"
                        aria-label="Open navigation"
                    >${pgIcon('menu', 18)}</button>
                </div>
            </div>
        </header>
    `;
}


// ============================================
// Sidebar
// ============================================

function pgSidebar(active, role) {
    if (!role) return '';

    const studentItems = [
        [pgStudentHref('dashboard.html'), 'Overview', 'dashboard', pgIcon('home', 16)],
        [pgStudentHref('assignments.html'), 'My Assignments', 'assignments', pgIcon('assignments', 16)],
        [pgStudentHref('upload.html'), 'Submit Work', 'upload', pgIcon('upload', 16)],
        [pgStudentHref('results.html'), 'Results', 'results', pgIcon('results', 16)],
        [pgPublicHref('profile.html'), 'Profile', 'profile', pgIcon('user', 16)]
    ];

    const instructorItems = [
        [pgInstructorHref('dashboard.html'), 'Overview', 'dashboard', pgIcon('home', 16)],
        [pgInstructorHref('assignments.html'), 'Assignments & Submissions', 'assignments', pgIcon('assignments', 16)],
        [pgInstructorHref('reports.html'), 'Similarity Reports', 'reports', pgIcon('reports', 16)],
        [pgPublicHref('setting.html'), 'Analysis Settings', 'settings', pgIcon('settings', 16)],
        [pgPublicHref('profile.html'), 'Profile', 'profile', pgIcon('user', 16)]
    ];

    const items = role === 'student' ? studentItems : instructorItems;
    const currentUser = PG.getCurrentUser();

    return `
        <aside class="pg-sidebar">
            <div class="sidebar-profile">
                ${pgAvatarMarkup(currentUser, 'sidebar-avatar')}
                <div>
                    <strong>${PG.escapeHtml(currentUser?.name || '')}</strong>
                    <span>${role === 'student' ? 'Student' : 'Instructor'}</span>
                </div>
            </div>

            <div class="sidebar-section-label">
                ${role === 'student' ? 'Student workspace' : 'Instructor workspace'}
            </div>

            <nav class="sidebar-links">
                ${items.map(([href, label, key, icon]) => `
                    <a class="${active === key ? 'active' : ''}" href="${href}">
                        <span class="sidebar-icon">${icon}</span>
                        <span>${label}</span>
                    </a>
                `).join('')}
            </nav>

            <div class="sidebar-card">
                <div class="sidebar-card-icon">${pgIcon('info', 15)}</div>
                <strong>${role === 'student' ? 'Stay on track' : 'Review smarter'}</strong>
                <p>
                    ${
                        role === 'student'
                            ? 'Check due dates, submit work and review your similarity result.'
                            : 'Create assignments, inspect matches and keep marking in one place.'
                    }
                </p>
            </div>
        </aside>
    `;
}


// ============================================
// Footer
// ============================================

function pgFooter() {
    const homeHref = pgPublicHref('index.html');

    return `
        <footer class="pg-footer">
            <div class="footer-main">
                <div class="footer-brand-block">
                    <div class="brand footer-brand">
                        <span class="brand-icon">${pgIcon('shield', 18)}</span>
                        <span>PlagiGuard</span>
                    </div>

                    <p>
                        A clearer academic integrity workspace for students,
                        researchers and instructors.
                    </p>

                    <div class="footer-security">
                        <strong>Transparent comparison</strong>
                        <span>
                            Tokenization · N-grams · Jaccard similarity · Instructor review
                        </span>
                    </div>
                </div>

                <div class="footer-col">
                    <div class="footer-kicker">Features</div>
                    <a href="${homeHref}#quick-check">Quick checker</a>
                    <a href="${homeHref}#features">Similarity engine</a>
                    <a href="${homeHref}#analytics-preview">Analytics</a>
                    <a href="${homeHref}#pricing">Project edition</a>
                </div>

                <div class="footer-col">
                    <div class="footer-kicker">Solutions</div>
                    <a href="${homeHref}#solutions">Students</a>
                    <a href="${homeHref}#solutions">Instructors</a>
                    <a href="${homeHref}#solutions">Researchers</a>
                    <a href="${pgPublicHref('how-it-works.html')}">Workflow</a>
                </div>

                <div class="footer-col">
                    <div class="footer-kicker">Resources</div>
                    <a href="${pgPublicHref('about.html')}">About Us</a>
                    <a href="${pgPublicHref('how-it-works.html')}">How It Works</a>
                    <a href="${homeHref}#faq">FAQ</a>
                    <a href="${pgPublicHref('login.html')}">Login</a>
                </div>

                <div class="footer-col">
                    <div class="footer-kicker">Account</div>
                    <a href="${pgPublicHref('signup.html')}">Create Account</a>
                    <a href="${pgPublicHref('login.html')}">Sign In</a>
                    <a href="${homeHref}#pricing">Plans</a>
                </div>
            </div>

            <div class="footer-bottom">
                <span>© ${new Date().getFullYear()} PlagiGuard</span>
                <span>
                    Built for academic review · Browser-first · Transparent comparison
                </span>
            </div>
        </footer>
    `;
}


// ============================================
// Dashboard Layout
// ============================================

function pgLayout({
    active = '',
    title,
    subtitle,
    content,
    role,
    headerAction = ''
}) {
    document.body.innerHTML = `
        <a class="skip-link" href="#main-content">Skip to content</a>

        ${pgNav(active)}

        <div class="app-shell">
            ${pgSidebar(active, role)}

            <main class="dashboard-container" id="main-content">
                <div class="dashboard-header">
                    <div>
                        <span class="eyebrow">
                            ${role ? role.toUpperCase() : 'PLAGIGUARD'}
                        </span>
                        <h1 class="dashboard-title">${title}</h1>
                        <p class="text-muted">${subtitle || ''}</p>
                    </div>

                    ${headerAction ? `<div>${headerAction}</div>` : ''}
                </div>

                ${content}
            </main>
        </div>

        ${pgFooter()}

        <div id="toast" class="pg-toast" aria-live="polite"></div>
    `;

    bindLogout();
    bindNavMenu();
    bindNavDropdowns();
    bindNotifications();
}


// ============================================
// Mobile Navigation
// ============================================

function bindNavMenu() {
    const button = document.getElementById('nav-menu-btn');
    const nav = document.getElementById('primary-nav');

    if (!button || !nav) return;

    button.addEventListener('click', () => {
        const open = nav.classList.toggle('open');

        button.setAttribute('aria-expanded', String(open));
        button.innerHTML = open ? pgIcon('close', 18) : pgIcon('menu', 18);
    });

    nav.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            nav.classList.remove('open');
            button.setAttribute('aria-expanded', 'false');
            button.innerHTML = pgIcon('menu', 18);
        });
    });
}


// ============================================
// Navigation Dropdowns
// ============================================

function bindNavDropdowns() {
    const drops = document.querySelectorAll('[data-nav-drop]');

    drops.forEach(drop => {
        const trigger = drop.querySelector('.nav-drop-trigger');

        trigger?.addEventListener('click', () => {
            const open = drop.classList.toggle('open');

            trigger.setAttribute('aria-expanded', String(open));

            drops.forEach(other => {
                if (other !== drop) {
                    other.classList.remove('open');
                    other.querySelector('.nav-drop-trigger')
                        ?.setAttribute('aria-expanded', 'false');
                }
            });
        });
    });

    document.addEventListener('click', event => {
        if (!event.target.closest('[data-nav-drop]')) {
            drops.forEach(drop => {
                drop.classList.remove('open');
                drop.querySelector('.nav-drop-trigger')
                    ?.setAttribute('aria-expanded', 'false');
            });
        }
    });
}


// ============================================
// Quick Similarity Checker
// ============================================

function bindQuickChecker() {
    const a = document.getElementById('quick-text-a');
    const b = document.getElementById('quick-text-b');
    const n = document.getElementById('quick-ngram');
    const btn = document.getElementById('quick-analyze');
    const result = document.getElementById('quick-result');
    const countA = document.getElementById('quick-count-a');
    const countB = document.getElementById('quick-count-b');

    if (!a || !b || !btn || !result) return;

    const updateCount = (el, target) => {
        if (target) {
            target.textContent = `${PG.tokenize(el.value).length} words`;
        }
    };

    a.addEventListener('input', () => updateCount(a, countA));
    b.addEventListener('input', () => updateCount(b, countB));

    btn.addEventListener('click', () => {
        const textA = a.value.trim();
        const textB = b.value.trim();
        const grams = Number(n?.value || 3);

        if (!textA || !textB) {
            result.className = 'checker-result';
            result.innerHTML = `
                <span class="checker-result-label">Similarity</span>
                <strong>—</strong>
                <span>Enter two texts to compare.</span>
            `;
            return;
        }

        const comparison = PG.compareTexts(textA, textB, grams);
        const pct = comparison.similarity;

        result.className = `checker-result ${
            pct >= PG.getSettings().similarityThreshold
                ? 'is-flagged'
                : 'is-clear'
        }`;

        result.innerHTML = `
            <span class="checker-result-label">Similarity</span>
            <strong>${pct.toFixed(1)}%</strong>
            <span>
                ${comparison.matchingNgrams.length} matching n-gram${
                    comparison.matchingNgrams.length === 1 ? '' : 's'
                }
            </span>
        `;
    });
}


// ============================================
// Logout
// ============================================

function bindLogout() {
    const button = document.getElementById('logout-btn');

    if (!button) return;

    button.addEventListener('click', () => {
        PG.logout();
        window.location.href = pgPublicHref('index.html');
    });
}


// ============================================
// Toast Messages
// ============================================

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');

    if (!toast) return;

    toast.textContent = message;
    toast.dataset.type = type;
    toast.classList.add('show');

    setTimeout(() => toast.classList.remove('show'), 2800);
}


// ============================================
// Badges
// ============================================

function badge(text, type = 'neutral') {
    return `<span class="badge badge-${type}">${PG.escapeHtml(text)}</span>`;
}

function similarityBadge(value) {
    const settings = PG.getSettings();
    const n = Number(value || 0);

    const type =
        n >= settings.similarityThreshold
            ? 'danger'
            : n >= settings.similarityThreshold / 2
                ? 'review'
                : 'success';

    return badge(`${n.toFixed(1)}%`, type);
}

function plagiarismStatusBadge(submission) {
    if (!submission) {
        return badge('Not submitted', 'neutral');
    }

    if (submission.flagged) {
        return badge('⚠ Flagged', 'danger');
    }

    if (submission.topMatchStudent) {
        return badge('✓ Not flagged', 'success');
    }

    return badge('Awaiting comparison', 'review');
}