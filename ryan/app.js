// --- Data Storage (localStorage as mock DB) ---
// Backend integration: when USE_BACKEND is true the app will call PHP endpoints:
//  - GET  /get_requests.php
//  - POST /submit_request.php
//  - POST /approve_request.php
//  - POST /deny_request.php
// Place the provided PHP files under your XAMPP htdocs (e.g. http://localhost/ryan-api)
// and update API_BASE if necessary.

const USE_BACKEND = true; // set true to enable backend integration
const API_BASE = 'http://localhost/ryan-api'; // adjust to your API URL

function getBooks() {
    return JSON.parse(localStorage.getItem('books') || '[]');
}
function setBooks(books) {
    localStorage.setItem('books', JSON.stringify(books));
}
function getUsers() {
    return JSON.parse(localStorage.getItem('users') || '[]');
}
function setUsers(users) {
    localStorage.setItem('users', JSON.stringify(users));
}
function getBorrowedBooks() {
    return JSON.parse(localStorage.getItem('borrowedBooks') || '[]');
}
function setBorrowedBooks(arr) {
    localStorage.setItem('borrowedBooks', JSON.stringify(arr));
}
function getBorrowRequests() {
    return JSON.parse(localStorage.getItem('borrowRequests') || '[]');
}
function setBorrowRequests(arr) {
    localStorage.setItem('borrowRequests', JSON.stringify(arr));
}
function getCurrentUser() {
    return JSON.parse(localStorage.getItem('currentUser') || 'null');
}
function setCurrentUser(user) {
    if(user) localStorage.setItem('currentUser', JSON.stringify(user));
    else localStorage.removeItem('currentUser');
}

// --- Categories ---
const CATEGORIES = [
    "Math", "English", "Philosophy", "Physics", "Entertainment", "Modern Knowledge"
];

// --- Initialization ---
function initData() {
    if (!localStorage.getItem('users')) {
        setUsers([
            {username: 'admin', password: 'admin123', role: 'ADMIN'},
            {username: 'librarian', password: 'librarian123', role: 'LIBRARIAN'},
            {username: 'student1', password: 'student123', role: 'USER'}
        ]);
    }
    if (!localStorage.getItem('books')) setBooks([
        {id: 1, title: 'Algebra Basics', category: 'Math', isAvailable: true},
        {id: 2, title: 'Modern Physics', category: 'Physics', isAvailable: true},
        {id: 3, title: 'English Grammar', category: 'English', isAvailable: false}
    ]);
    if (!localStorage.getItem('borrowedBooks')) setBorrowedBooks([]);
    if (!localStorage.getItem('borrowRequests')) setBorrowRequests([]);
}
initData();

// --- App State ---
let appState = {
    page: 'home',
    msg: '',
    success: '',
    booksCategory: 'All',
    showChangePasswordOption: false,
    loginUsernameTried: '',
    borrowBookMsg: '',
    borrowSelectedCategory: '',
    returnBookCategory: '',
    removeBookCategory: '',
    loginRole: 'ADMIN',
    signupRole: 'USER',
    requestMsg: '',
    requestsFilter: '',
    requestsModalIndex: null
};

// --- API helpers (requests) ---
async function apiGetRequests() {
    try {
        const res = await fetch(`${API_BASE}/get_requests.php`, { method: 'GET', headers: {'Accept': 'application/json'} });
        if (!res.ok) throw new Error('Failed to fetch requests: ' + res.status);
        const json = await res.json();
        // normalize server format to local format (book_id -> bookId, etc)
        const result = (json.data || []).map(r => ({
            id: r.id ? parseInt(r.id,10) : null,
            bookId: r.book_id ? parseInt(r.book_id,10) : (r.bookId || null),
            category: r.category || r.cat || '',
            studentName: r.student_name || r.studentName || '',
            studentId: r.student_id || r.studentId || '',
            dateTime: r.date_time || r.dateTime || '',
            status: r.status || (r.status === null ? null : r.status),
            actionBy: r.action_by || r.actionBy || null,
            actionAt: r.action_at || r.actionAt || null,
            // include title if returned by server
            title: r.title || ''
        }));
        return result;
    } catch (err) {
        console.error(err);
        throw err;
    }
}
async function apiSubmitRequest(payload) {
    try {
        const res = await fetch(`${API_BASE}/submit_request.php`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json','Accept':'application/json'},
            body: JSON.stringify(payload)
        });
        if (!res.ok) {
            const txt = await res.text();
            throw new Error('Failed to submit request: ' + res.status + ' ' + txt);
        }
        return await res.json();
    } catch (err) {
        console.error(err);
        throw err;
    }
}
async function apiApproveRequestById(id, admin) {
    try {
        const res = await fetch(`${API_BASE}/approve_request.php`, {
            method: 'POST',
            headers: {'Content-Type':'application/json','Accept':'application/json'},
            body: JSON.stringify({ id, admin })
        });
        if (!res.ok) {
            const txt = await res.text();
            throw new Error('Failed to approve request: ' + res.status + ' ' + txt);
        }
        return await res.json();
    } catch (err) {
        console.error(err);
        throw err;
    }
}
async function apiDenyRequestById(id, admin) {
    try {
        const res = await fetch(`${API_BASE}/deny_request.php`, {
            method: 'POST',
            headers: {'Content-Type':'application/json','Accept':'application/json'},
            body: JSON.stringify({ id, admin })
        });
        if (!res.ok) {
            const txt = await res.text();
            throw new Error('Failed to deny request: ' + res.status + ' ' + txt);
        }
        return await res.json();
    } catch (err) {
        console.error(err);
        throw err;
    }
}

// Sync backend requests into localStorage (so UI code can remain largely unchanged)
async function fetchAndSyncRequests() {
    if (!USE_BACKEND) return;
    try {
        const serverRequests = await apiGetRequests();
        // map server objects to local request format
        const localRequests = serverRequests.map(r => ({
            id: r.id,
            bookId: r.bookId,
            category: r.category,
            studentName: r.studentName,
            studentId: r.studentId,
            dateTime: r.dateTime,
            status: r.status ? r.status : null,
            actionBy: r.actionBy || null,
            actionAt: r.actionAt || null
        }));
        setBorrowRequests(localRequests);
        // optionally sync books/borrowed_books by calling other endpoints if implemented.
    } catch (err) {
        appState.msg = 'Could not sync requests from server: ' + (err.message || err);
        console.error(err);
    }
}

// --- Sidebar Menu ---
function renderSidebar() {
    const user = getCurrentUser();
    const menuList = document.getElementById('menu-list');
    let menu = [];
    if (!user) {
        menu = [
            { key: 'home', label: 'Home', icon: '🏛️' },
            { key: 'login', label: 'Login', icon: '🔑' },
            { key: 'signup', label: 'Signup', icon: '📝' },
        ];
    } else {
        if (user.role === 'ADMIN') {
            const reqCount = getBorrowRequests().length;
            menu = [
                { key: 'menu', label: 'Dashboard', icon: '🏛️' },
                { key: 'addBook', label: 'Add Book', icon: '➕' },
                { key: 'viewBooks', label: 'All Books', icon: '📚' },
                { key: 'borrowedSection', label: 'Borrowed', icon: '📖' },
                { key: 'returnBook', label: 'Return', icon: '↩️' },
                { key: 'removeBook', label: 'Remove Book', icon: '❌' },
                { key: 'accounts', label: 'Accounts', icon: '👤' },
                { key: 'requests', label: `Requests ${reqCount ? '('+reqCount+')' : ''}`, icon: '📨' }
            ];
        } else {
            menu = [
                { key: 'availableBooks', label: 'Available Books', icon: '📚' },
                { key: 'requestBorrow', label: 'Request to Borrow', icon: '📩' },
            ];
        }
    }
    menuList.innerHTML = menu.map(item =>
        `<li>
            <button class="menu-item-btn${appState.page === item.key ? ' active' : ''}" 
                onclick="goto('${item.key}')">
                ${item.icon} ${item.label}
            </button>
        </li>`
    ).join('') +
    (user ? `
        <li>
            <button class="menu-item-btn logout-btn" onclick="logout()">Logout</button>
        </li>
    ` : '');
}
window.renderSidebar = renderSidebar;

// --- Modals ---
function showModal(html) {
    const modalRoot = document.getElementById('modal-root');
    modalRoot.innerHTML = `
        <div class="modal-backdrop" onclick="closeModal()"></div>
        <div class="modal" onclick="event.stopPropagation();">
            ${html}
        </div>
    `;
}
function closeModal() {
    document.getElementById('modal-root').innerHTML = '';
}
window.closeModal = closeModal;

// --- Rendering ---
function render() {
    renderSidebar();
    const app = document.getElementById('app');
    const user = getCurrentUser();

    let html = '';
    switch (appState.page) {
        case 'home': html = renderHome(); break;
        case 'login': html = ''; showModal(renderLogin()); break;
        case 'signup': html = ''; showModal(renderSignup()); break;
        case 'changePassword': html = ''; showModal(renderChangePassword()); break;
        case 'menu': html = renderMenu(user); break;
        case 'addBook': html = renderAddBook(); break;
        case 'viewBooks': html = renderViewBooks(); break;
        case 'borrowedSection': html = renderBorrowedSection(); break;
        case 'returnBook': html = renderReturnBook(); break;
        case 'removeBook': html = renderRemoveBook(); break;
        case 'accounts': html = renderAccounts(user); break;
        case 'requests': html = renderRequests(); break;
        case 'availableBooks': html = renderAvailableBooks(); break;
        case 'requestBorrow': html = renderRequestBorrow(); break;
        default: html = renderHome();
    }
    app.innerHTML = html;
}
function renderHome() {
    return `
    <div class="header-title">Welcome to Library Management System</div>
    <div style="max-width:400px;margin:auto;text-align:center;">
        <img class="library-logo" src="imagess.png" alt="Library Logo" style="border-radius:100px;margin-bottom:1.3em;">
        <div>
            <button class="menu-btn" onclick="goto('login')">Login</button>
            <button class="menu-btn" onclick="goto('signup')">Signup</button>
        </div>
        ${appState.msg ? `<div class="msg">${appState.msg}</div>` : ''}
    </div>
    `;
}
function renderLogin() {
    return `
    <div style="text-align:center;">
    <h2>Login</h2>
    <form onsubmit="login(event)" autocomplete="off">
        <div class="input-section">
            <label>Role:</label>
            <select id="login-role" required onchange="appState.loginRole = this.value">
                <option value="ADMIN"${appState.loginRole==='ADMIN'?' selected':''}>Admin</option>
                <option value="USER"${appState.loginRole==='USER'?' selected':''}>User</option>
            </select>
        </div>
        <div class="input-section">
            <label>Username:</label>
            <input type="text" id="login-username" required value="${appState.loginUsernameTried || ''}">
        </div>
        <div class="input-section">
            <label>Password:</label>
            <input type="password" id="login-password" required>
        </div>
        <button type="submit" class="menu-btn" style="width:100%;">Login</button>
        <button type="button" class="menu-btn" style="width:100%;background:#e6d4b1;margin-top:0.8em;" onclick="closeModal()">Cancel</button>
    </form>
    ${appState.msg ? `<div class="msg">${appState.msg}</div>` : ''}
    ${appState.showChangePasswordOption && appState.loginRole === 'ADMIN' ? renderChangePasswordOption() : ''}
    </div>
    `;
}
function renderChangePasswordOption() {
    return `
        <button class="menu-btn" style="background:#9e7c38;margin-top:0.6em;" onclick="goto('changePassword')">
            Forgot password? Change Password
        </button>
    `;
}
function renderChangePassword() {
    return `
    <div style="text-align:center;">
    <h2>Change Password</h2>
    <form onsubmit="changePassword(event)">
        <div class="input-section">
            <label>Enter your username:</label>
            <input type="text" id="change-username" required value="${appState.loginUsernameTried || ''}">
        </div>
        <div class="input-section">
            <label>Enter new password:</label>
            <input type="password" id="change-new-password" required>
        </div>
        <button type="submit" class="menu-btn" style="width:100%;">Change Password</button>
        <button type="button" class="menu-btn" style="width:100%;background:#e6d4b1;margin-top:0.8em;" onclick="closeModal();goto('login')">Back to Login</button>
    </form>
    ${appState.msg ? `<div class="msg">${appState.msg}</div>` : ''}
    ${appState.success ? `<div class="msg success">${appState.success}</div>` : ''}
    </div>
    `;
}
function renderSignup() {
    return `
    <div style="text-align:center;">
    <h2>Signup</h2>
    <form onsubmit="signup(event)">
        <div class="input-section">
            <label>Role:</label>
            <select id="signup-role" required onchange="appState.signupRole = this.value">
                <option value="USER"${appState.signupRole==='USER'?' selected':''}>User</option>
                <option value="ADMIN"${appState.signupRole==='ADMIN'?' selected':''}>Admin</option>
            </select>
        </div>
        <div class="input-section">
            <label>Username:</label>
            <input type="text" id="signup-username" required>
        </div>
        <div class="input-section">
            <label>Password:</label>
            <input type="password" id="signup-password" required>
        </div>
        <button type="submit" class="menu-btn" style="width:100%;">Signup</button>
        <button type="button" class="menu-btn" style="width:100%;background:#e6d4b1;margin-top:0.8em;" onclick="closeModal()">Cancel</button>
    </form>
    ${appState.msg ? `<div class="msg">${appState.msg}</div>` : ''}
    </div>
    `;
}
function renderMenu(user) {
    return `
    <div class="header-title">Welcome, ${user.username} (ADMIN)</div>
    <div>
        <div style="margin-bottom:2em;">
            <span style="font-size:1.07em;color:#75521c;">Choose from the menu on the left to manage the library.</span>
        </div>
        ${appState.msg ? `<div class="msg">${appState.msg}</div>` : ''}
        ${appState.success ? `<div class="msg success">${appState.success}</div>` : ''}
    </div>
    `;
}
function renderAddBook() {
    return `
    <div class="header-title">Add Book</div>
    <form onsubmit="addBook(event)" style="max-width:400px;">
        <div class="input-section">
            <label>Book ID:</label>
            <input type="number" id="add-book-id" required min="1">
        </div>
        <div class="input-section">
            <label>Book Title:</label>
            <input type="text" id="add-book-title" required>
        </div>
        <div class="input-section">
            <label>Category:</label>
            <select id="add-book-category" required>
                <option value="">Select Category</option>
                ${CATEGORIES.map(cat => `<option value="${cat}">${cat}</option>`).join('')}
            </select>
        </div>
        <button type="submit" class="menu-btn">Add</button>
    </form>
    ${appState.msg ? `<div class="msg">${appState.msg}</div>` : ''}
    ${appState.success ? `<div class="msg success">${appState.success}</div>` : ''}
    `;
}
function renderViewBooks() {
    const books = getBooks();
    const currentCategory = appState.booksCategory || "All";
    const categories = ["All", ...CATEGORIES];

    let filteredBooks = (currentCategory === "All")
        ? books
        : books.filter(b => b.category === currentCategory);

    return `
    <div class="header-title">All Books</div>
    <div class="category-tabs">
        ${categories.map(cat => `
            <button class="category-tab${currentCategory === cat ? ' active' : ''}" onclick="setBooksCategory('${cat}')">
                ${cat}
            </button>
        `).join('')}
    </div>
    <div class="table-responsive">
    <table>
        <thead>
            <tr>
                <th>ID</th><th>Title</th><th>Category</th><th>Status</th>
            </tr>
        </thead>
        <tbody>
            ${filteredBooks.length === 0
                ? `<tr><td colspan="4">No books${currentCategory === "All" ? " yet." : " for this category."}</td></tr>`
                : filteredBooks.map(book => `
                <tr>
                    <td>${book.id}</td>
                    <td>${book.title}</td>
                    <td>${book.category || ""}</td>
                    <td>
                        ${book.isAvailable
                            ? '<span class="status-available">Available</span>'
                            : '<span class="status-unavailable">Unavailable</span>'}
                    </td>
                </tr>
                `).join('')
            }
        </tbody>
    </table>
    </div>
    `;
}
function renderBorrowedSection() {
    const borrowed = getBorrowedBooks();
    const books = getBooks();
    const availableBooks = books.filter(b => b.isAvailable);

    const borrowedWithCategory = borrowed.map(b => {
        const book = books.find(book => book.id === b.bookId);
        return {
            ...b,
            title: book ? book.title : ""
        };
    });

    return `
    <div class="header-title">Borrowed Section</div>
    <div class="table-responsive">
    <table>
        <thead>
            <tr>
                <th>Book ID</th><th>Title</th><th>Student Name</th><th>Student ID</th><th>Date/Time Borrowed</th>
            </tr>
        </thead>
        <tbody>
        ${
            borrowed.length === 0
                ? `<tr><td colspan="5">No books are currently borrowed.</td></tr>`
                : borrowedWithCategory.map(b => `
                    <tr>
                        <td>${b.bookId}</td>
                        <td>${b.title || ""}</td>
                        <td>${b.studentName}</td>
                        <td>${b.studentId}</td>
                        <td>${b.dateTime}</td>
                    </tr>
                `).join('')
        }
        </tbody>
    </table>
    </div>
    <hr class="section-divider">
    <div class="section-title">Available Books</div>
    <div class="table-responsive">
    <table>
        <thead>
            <tr>
                <th>ID</th><th>Title</th><th>Category</th>
            </tr>
        </thead>
        <tbody>
            ${
                availableBooks.length === 0
                ? `<tr><td colspan="3">No available books.</td></tr>`
                : availableBooks.map(book => `
                <tr>
                    <td>${book.id}</td>
                    <td>${book.title}</td>
                    <td>${book.category || ""}</td>
                </tr>
                `).join('')
            }
        </tbody>
    </table>
    </div>
    <button class="menu-btn" onclick="showBorrowForm()">Borrow Book</button>
    <div id="borrow-form-section"></div>
    `;
}
function renderBorrowForm() {
    const books = getBooks();
    const selectedCat = appState.borrowSelectedCategory;
    const availableBooks = selectedCat
        ? books.filter(b => b.isAvailable && b.category === selectedCat)
        : books.filter(b => b.isAvailable);

    return `
        <h3>Borrow Book</h3>
        <form onsubmit="borrowBook(event)">
            <div class="input-section">
                <label>Category:</label>
                <select id="borrow-category" onchange="changeBorrowCategory()" required>
                    <option value="">Select Category</option>
                    ${CATEGORIES.map(cat => `<option value="${cat}"${cat===selectedCat?' selected':''}>${cat}</option>`).join('')}
                </select>
            </div>
            <div class="input-section">
                <label>Book:</label>
                <select id="borrow-book-id" required>
                    <option value="">Select Book</option>
                    ${availableBooks.map(book => `
                        <option value="${book.id}">${book.title} (ID: ${book.id})</option>
                    `).join('')}
                </select>
            </div>
            <div class="input-section">
                <label>Student Name:</label>
                <input type="text" id="borrow-student-name" required>
            </div>
            <div class="input-section">
                <label>Student ID:</label>
                <input type="text" id="borrow-student-id" required>
            </div>
            <button type="submit" class="menu-btn">Borrow</button>
            <button type="button" class="menu-btn" onclick="hideBorrowForm()">Cancel</button>
        </form>
        ${appState.borrowBookMsg ? `<div class="msg">${appState.borrowBookMsg}</div>` : ''}
    `;
}
function renderReturnBook() {
    const books = getBooks();
    const borrowedBooks = getBorrowedBooks();

    const borrowedBookIds = borrowedBooks.map(b => b.bookId);
    const borrowedBooksData = books.filter(b => borrowedBookIds.includes(b.id));
    const categories = [...new Set(borrowedBooksData.map(b => b.category))];
    const selectedCategory = appState.returnBookCategory || "";

    const borrowedBooksInCategory = selectedCategory
        ? borrowedBooksData.filter(b => b.category === selectedCategory)
        : [];

    return `
    <div class="header-title">Return Book</div>
    <form onsubmit="returnBook(event)" style="max-width:400px;">
        <div class="input-section">
            <label>Category:</label>
            <select id="return-book-category" onchange="changeReturnBookCategory()" required>
                <option value="">Select Category</option>
                ${categories.map(cat => `<option value="${cat}"${cat===selectedCategory?' selected':''}>${cat}</option>`).join('')}
            </select>
        </div>
        <div class="input-section">
            <label>Book ID to Return:</label>
            <select id="return-book-id" required ${selectedCategory ? '' : 'disabled'}>
                <option value="">Select Book</option>
                ${borrowedBooksInCategory.map(book => `<option value="${book.id}">${book.title} (ID: ${book.id})</option>`).join('')}
            </select>
        </div>
        <button type="submit" class="menu-btn" ${selectedCategory ? '' : 'disabled'}>Return</button>
    </form>
    ${appState.msg ? `<div class="msg">${appState.msg}</div>` : ''}
    ${appState.success ? `<div class="msg success">${appState.success}</div>` : ''}
    `;
}
function renderRemoveBook() {
    const books = getBooks();
    const categories = [...new Set(books.map(b => b.category))];
    const selectedCategory = appState.removeBookCategory || "";

    const booksInCategory = selectedCategory
        ? books.filter(b => b.category === selectedCategory)
        : [];

    return `
    <div class="header-title">Remove Book</div>
    <form onsubmit="removeBook(event)" style="max-width:400px;">
        <div class="input-section">
            <label>Category:</label>
            <select id="remove-book-category" onchange="changeRemoveBookCategory()" required>
                <option value="">Select Category</option>
                ${categories.map(cat => `<option value="${cat}"${cat===selectedCategory?' selected':''}>${cat}</option>`).join('')}
            </select>
        </div>
        <div class="input-section">
            <label>Book ID to Remove:</label>
            <select id="remove-book-id" required ${selectedCategory ? '' : 'disabled'}>
                <option value="">Select Book</option>
                ${booksInCategory.map(book => `<option value="${book.id}">${book.title} (ID: ${book.id})</option>`).join('')}
            </select>
        </div>
        <button type="submit" class="menu-btn" ${selectedCategory ? '' : 'disabled'}>Remove</button>
    </form>
    ${appState.msg ? `<div class="msg">${appState.msg}</div>` : ''}
    ${appState.success ? `<div class="msg success">${appState.success}</div>` : ''}
    `;
}
function renderAccounts(currentUser) {
    const users = getUsers();
    return `
    <div class="header-title">All Accounts</div>
    <div class="table-responsive">
    <table>
        <thead>
            <tr>
                <th>Username</th>
                <th>Role</th>
                <th>Action</th>
            </tr>
        </thead>
        <tbody>
            ${
                users.length === 0
                ? `<tr><td colspan="3">No accounts found.</td></tr>`
                : users.map(user => `
                    <tr>
                        <td>${user.username}</td>
                        <td>${user.role}</td>
                        <td>
                            <button class="small-btn delete" onclick="deleteAccount('${user.username}')" ${user.username === currentUser.username ? "disabled" : ""}>
                                Delete
                            </button>
                        </td>
                    </tr>
                `).join('')
            }
        </tbody>
    </table>
    </div>
    <div style="font-size:0.96em;color:#b03a2e;margin-bottom:1em;">
        <b>Note:</b> You cannot delete the currently logged in account.
    </div>
    ${appState.msg ? `<div class="msg">${appState.msg}</div>` : ''}
    ${appState.success ? `<div class="msg success">${appState.success}</div>` : ''}
    `;
}

// --- Admin Requests UI with filters, modal details, badge, and recorded actions ---
function renderRequests() {
    const requests = getBorrowRequests();
    const books = getBooks();
    const filter = (appState.requestsFilter || '').toLowerCase();

    const filtered = requests.filter(r => {
        if (!filter) return true;
        return String(r.bookId).includes(filter)
            || (r.studentName || '').toLowerCase().includes(filter)
            || (r.studentId || '').toLowerCase().includes(filter)
            || (r.category || '').toLowerCase().includes(filter)
            || (r.status || '').toLowerCase().includes(filter);
    });

    return `
    <div class="header-title">Borrow Requests</div>
    <div style="margin-bottom:1em;">
        <input placeholder="Filter by book id / student / status / category" value="${appState.requestsFilter || ''}" oninput="appState.requestsFilter=this.value;render()" style="width:70%;padding:0.5em;border:1px solid #dcb165;border-radius:6px;">
        <button class="menu-btn" onclick="appState.requestsFilter='';render();">Clear</button>
    </div>
    <div class="table-responsive">
    <table>
        <thead>
            <tr>
                <th>Book ID</th><th>Category</th><th>Student Name</th><th>Student ID</th><th>Requested At</th><th>Status</th><th>Action</th>
            </tr>
        </thead>
        <tbody>
            ${filtered.length === 0 ? `<tr><td colspan="7">No requests match the criteria.</td></tr>` : filtered.map((r) => {
                const book = books.find(b => b.id === r.bookId);
                const statusLabel = r.status ? (r.status === 'APPROVED' ? `<span class="status-available">APPROVED by ${r.actionBy || ''}</span>` : `<span class="status-unavailable">DENIED by ${r.actionBy || ''}</span>`) : '<span style="color:#8a6d00;">PENDING</span>';
                const originalIndex = getBorrowRequests().indexOf(r);
                return `
                    <tr>
                        <td>${r.bookId}</td>
                        <td>${r.category || ''}</td>
                        <td>${r.studentName}</td>
                        <td>${r.studentId}</td>
                        <td>${r.dateTime}</td>
                        <td>${statusLabel}</td>
                        <td>
                            <button class="small-btn" onclick="showRequestDetails(${originalIndex})">View</button>
                            <button class="small-btn" onclick="approveRequest(${originalIndex})"${book && book.isAvailable && !r.status ? '' : ' disabled'}>Approve</button>
                            <button class="small-btn delete" onclick="denyRequest(${originalIndex})"${r.status ? ' disabled' : ''}>Deny</button>
                        </td>
                    </tr>
                `;
            }).join('')}
        </tbody>
    </table>
    </div>
    ${appState.msg ? `<div class="msg">${appState.msg}</div>` : ''}
    ${appState.success ? `<div class="msg success">${appState.success}</div>` : ''}
    `;
}

// Show modal with details and history
function showRequestDetails(idx) {
    const requests = getBorrowRequests();
    const r = requests[idx];
    if (!r) return;
    const book = getBooks().find(b => b.id === r.bookId);
    const status = r.status || 'PENDING';
    const actionBy = r.actionBy || '';
    const actionAt = r.actionAt || '';
    showModal(`
        <div style="text-align:left;">
            <h3>Request Details</h3>
            <div><b>Book ID:</b> ${r.bookId}</div>
            <div><b>Book Title:</b> ${book ? book.title : '(missing)'}</div>
            <div><b>Category:</b> ${r.category || ''}</div>
            <div><b>Student:</b> ${r.studentName} (${r.studentId})</div>
            <div><b>Requested At:</b> ${r.dateTime}</div>
            <div style="margin-top:0.5em;"><b>Status:</b> ${status} ${actionBy ? ' by ' + actionBy : ''}</div>
            ${actionAt ? `<div><b>Action At:</b> ${actionAt}</div>` : ''}
            <div style="margin-top:1em;">
                <button class="menu-btn" onclick="approveRequest(${idx});closeModal();">Approve</button>
                <button class="menu-btn delete" onclick="denyRequest(${idx});closeModal();">Deny</button>
                <button class="menu-btn" onclick="closeModal()">Close</button>
            </div>
        </div>
    `);
}

// --- Navigation and Actions ---
function goto(page) {
    // If requesting admin 'requests' and backend is enabled, sync first
    if (page === 'requests' && USE_BACKEND) {
        fetchAndSyncRequests().then(() => {
            appState.page = page;
            appState.msg = '';
            appState.success = '';
            appState.borrowBookMsg = '';
            appState.requestMsg = '';
            closeModal();
            render();
        }).catch((err) => {
            // still navigate but show fetch error
            appState.page = page;
            appState.msg = 'Could not sync requests from server: ' + (err.message || err);
            render();
        });
        return;
    }

    appState.page = page;
    appState.msg = '';
    appState.success = '';
    appState.borrowBookMsg = '';
    appState.requestMsg = '';
    if (page !== 'login') {
        appState.showChangePasswordOption = false;
        appState.loginUsernameTried = '';
    }
    if (page !== 'borrowedSection') {
        appState.borrowSelectedCategory = '';
    }
    if (page !== 'returnBook') {
        appState.returnBookCategory = '';
    }
    if (page !== 'removeBook') {
        appState.removeBookCategory = '';
    }
    closeModal();
    render();
}
function setBooksCategory(cat) {
    appState.booksCategory = cat;
    render();
}
function login(e) {
    e.preventDefault();
    const role = document.getElementById('login-role').value;
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value.trim();
    const users = getUsers();
    const user = users.find(u => u.username === username && u.password === password && u.role === role);
    if (user) {
        setCurrentUser(user);
        appState.page = (role === 'ADMIN') ? 'menu' : 'availableBooks';
        appState.msg = '';
        appState.success = '';
        appState.showChangePasswordOption = false;
        appState.loginUsernameTried = '';
        closeModal();
    } else {
        const userExists = users.some(u => u.username === username && u.role === role);
        appState.msg = 'Invalid credentials for selected role. Try again.';
        appState.success = '';
        if (userExists && role === 'ADMIN') {
            appState.showChangePasswordOption = true;
            appState.loginUsernameTried = username;
        } else {
            appState.showChangePasswordOption = false;
            appState.loginUsernameTried = '';
        }
        render();
        showModal(renderLogin());
    }
    render();
}
function signup(e) {
    e.preventDefault();
    const role = document.getElementById('signup-role').value;
    const username = document.getElementById('signup-username').value.trim();
    const password = document.getElementById('signup-password').value.trim();
    const users = getUsers();
    if (users.some(u => u.username === username)) {
        appState.msg = 'Username already exists.';
        showModal(renderSignup());
    } else {
        users.push({username, password, role});
        setUsers(users);
        appState.msg = 'Signup successful! Please log in.';
        appState.page = 'login';
        appState.loginRole = role;
        closeModal();
        setTimeout(()=>showModal(renderLogin()), 180);
    }
    render();
}
function logout() {
    setCurrentUser(null);
    appState.page = 'home';
    appState.msg = '';
    render();
}
function addBook(e) {
    e.preventDefault();
    const id = parseInt(document.getElementById('add-book-id').value, 10);
    const title = document.getElementById('add-book-title').value.trim();
    const category = document.getElementById('add-book-category').value;
    let books = getBooks();
    if (!category) {
        appState.msg = 'Please select a category.';
        appState.success = '';
    } else if (books.some(b => b.id === id)) {
        appState.msg = 'A book with the same ID already exists.';
        appState.success = '';
    } else {
        books.push({id, title, category, isAvailable: true});
        setBooks(books);
        appState.success = 'Book has been added.';
        appState.msg = '';
    }
    render();
}
function showBorrowForm() {
    appState.borrowBookMsg = '';
    render();
    document.getElementById('borrow-form-section').innerHTML = renderBorrowForm();
}
function hideBorrowForm() {
    appState.borrowBookMsg = '';
    render();
}
function borrowBook(e) {
    e.preventDefault();
    const bookId = parseInt(document.getElementById('borrow-book-id').value, 10);
    const studentName = document.getElementById('borrow-student-name').value.trim();
    const studentId = document.getElementById('borrow-student-id').value.trim();
    let books = getBooks();
    let borrowedBooks = getBorrowedBooks();
    let book = books.find(b => b.id === bookId);
    if (!book) {
        appState.borrowBookMsg = 'Book does not exist.';
        render();
        document.getElementById('borrow-form-section').innerHTML = renderBorrowForm();
        return;
    }
    if (!book.isAvailable) {
        appState.borrowBookMsg = 'Book is not available.';
        render();
        document.getElementById('borrow-form-section').innerHTML = renderBorrowForm();
        return;
    }
    book.isAvailable = false;
    setBooks(books);
    const now = new Date();
    const dateTime = now.getFullYear() + '-' +
        String(now.getMonth() + 1).padStart(2, '0') + '-' +
        String(now.getDate()).padStart(2, '0') + ' ' +
        String(now.getHours()).padStart(2, '0') + ':' +
        String(now.getMinutes()).padStart(2, '0') + ':' +
        String(now.getSeconds()).padStart(2, '0');
    borrowedBooks.push({bookId, studentName, studentId, dateTime, actionBy: 'self-borrow'});
    setBorrowedBooks(borrowedBooks);
    appState.borrowBookMsg = 'Book has been borrowed.';
    render();
    document.getElementById('borrow-form-section').innerHTML = renderBorrowForm();
}
function changeBorrowCategory() {
    const cat = document.getElementById('borrow-category').value;
    appState.borrowSelectedCategory = cat;
    appState.borrowBookMsg = '';
    render();
    document.getElementById('borrow-form-section').innerHTML = renderBorrowForm();
}
function changeReturnBookCategory() {
    const cat = document.getElementById('return-book-category').value;
    appState.returnBookCategory = cat;
    appState.msg = '';
    appState.success = '';
    render();
}
function changeRemoveBookCategory() {
    const cat = document.getElementById('remove-book-category').value;
    appState.removeBookCategory = cat;
    appState.msg = '';
    appState.success = '';
    render();
}
function changePassword(e) {
    e.preventDefault();
    const username = document.getElementById('change-username').value.trim();
    const newPassword = document.getElementById('change-new-password').value.trim();
    let users = getUsers();
    const idx = users.findIndex(u => u.username === username && u.role === 'ADMIN');
    if (idx === -1) {
        appState.msg = "Admin username not found.";
        appState.success = '';
        showModal(renderChangePassword());
    } else {
        users[idx].password = newPassword;
        setUsers(users);
        appState.msg = '';
        appState.success = "Password changed successfully! You can now login.";
        setTimeout(() => {
            appState.success = '';
            appState.page = 'login';
            closeModal();
            setTimeout(()=>showModal(renderLogin()), 300);
        }, 1200);
    }
    render();
}
function returnBook(e) {
    e.preventDefault();
    const bookId = parseInt(document.getElementById('return-book-id').value, 10);
    let books = getBooks();
    let borrowedBooks = getBorrowedBooks();
    let book = books.find(b => b.id === bookId);
    if (!book) {
        appState.msg = 'Book does not exist.';
        appState.success = '';
    } else if (book.isAvailable) {
        appState.msg = 'Book is not borrowed.';
        appState.success = '';
    } else {
        book.isAvailable = true;
        setBooks(books);
        borrowedBooks = borrowedBooks.filter(b => b.bookId !== bookId);
        setBorrowedBooks(borrowedBooks);
        appState.msg = '';
        appState.success = 'Book has been returned.';
    }
    appState.returnBookCategory = appState.returnBookCategory || '';
    render();
}
function removeBook(e) {
    e.preventDefault();
    const bookId = parseInt(document.getElementById('remove-book-id').value, 10);
    let books = getBooks();
    let borrowedBooks = getBorrowedBooks();
    if (!books.some(b => b.id === bookId)) {
        appState.msg = 'Book not found.';
        appState.success = '';
    } else {
        books = books.filter(b => b.id !== bookId);
        setBooks(books);
        borrowedBooks = borrowedBooks.filter(b => b.bookId !== bookId);
        setBorrowedBooks(borrowedBooks);
        appState.success = 'Book has been removed.';
        appState.msg = '';
    }
    appState.removeBookCategory = appState.removeBookCategory || '';
    render();
}
function deleteAccount(username) {
    let users = getUsers();
    const currentUser = getCurrentUser();
    if (username === currentUser.username) {
        appState.msg = "You cannot delete the currently logged in account.";
        appState.success = "";
        render();
        return;
    }
    if (window.confirm(`Are you sure you want to delete the account "${username}"?`)) {
        users = users.filter(u => u.username !== username);
        setUsers(users);
        appState.success = `Account "${username}" has been deleted.`;
        appState.msg = '';
    }
    render();
}

// --- Request handling for users ---
function updateRequestCategory() {
    const sel = document.getElementById('request-book-id');
    const selected = sel ? sel.options[sel.selectedIndex] : null;
    const cat = selected ? (selected.getAttribute('data-cat') || '') : '';
    const input = document.getElementById('request-book-category');
    if (input) input.value = cat;
}
async function requestBorrow(e) {
    e.preventDefault();
    const bookId = parseInt(document.getElementById('request-book-id').value, 10);
    const category = document.getElementById('request-book-category').value || '';
    const studentName = document.getElementById('request-student-name').value.trim();
    const studentId = document.getElementById('request-student-id').value.trim();
    if (!bookId || !studentName || !studentId) {
        appState.requestMsg = 'Please fill all required fields.';
        render();
        return;
    }

    const now = new Date();
    const dateTime = now.getFullYear() + '-' +
        String(now.getMonth() + 1).padStart(2, '0') + '-' +
        String(now.getDate()).padStart(2, '0') + ' ' +
        String(now.getHours()).padStart(2, '0') + ':' +
        String(now.getMinutes()).padStart(2, '0') + ':' +
        String(now.getSeconds()).padStart(2, '0');

    if (USE_BACKEND) {
        try {
            await apiSubmitRequest({
                bookId,
                category,
                studentName,
                studentId
            });
            // refresh from server
            await fetchAndSyncRequests();
            appState.requestMsg = 'Your request has been submitted to the server.';
            render();
            setTimeout(()=>{ appState.requestMsg=''; render(); }, 1400);
            return;
        } catch (err) {
            appState.requestMsg = 'Failed to submit request: ' + (err.message || err);
            render();
            return;
        }
    }

    const requests = getBorrowRequests();
    requests.push({
        bookId,
        category,
        studentName,
        studentId,
        dateTime,
        status: null,
        actionBy: null,
        actionAt: null
    });
    setBorrowRequests(requests);
    appState.requestMsg = 'Your request has been submitted.';
    setTimeout(()=> {
        appState.requestMsg = '';
        render();
    }, 1400);
    render();
}

// --- Admin actions for requests (uses backend when enabled) ---
async function approveRequest(idx) {
    const requests = getBorrowRequests();
    if (idx < 0 || idx >= requests.length) {
        appState.msg = 'Request not found.';
        appState.success = '';
        render();
        return;
    }
    const req = requests[idx];

    if (USE_BACKEND) {
        // when using backend idx corresponds to request array index, but API expects request id
        if (!req.id) {
            appState.msg = 'Cannot approve: request missing id.';
            render();
            return;
        }
        try {
            const admin = getCurrentUser() ? getCurrentUser().username : 'admin';
            await apiApproveRequestById(req.id, admin);
            // refresh server data to local
            await fetchAndSyncRequests();
            // optionally sync books data from server if endpoint exists, otherwise rely on local changes
            appState.success = `Approved request for Book ID ${req.bookId}.`;
            appState.msg = '';
            render();
            return;
        } catch (err) {
            appState.msg = 'Failed to approve request: ' + (err.message || err);
            appState.success = '';
            render();
            return;
        }
    }

    const books = getBooks();
    const book = books.find(b => b.id === req.bookId);
    if (!book) {
        appState.msg = 'Book does not exist. Cannot approve.';
        appState.success = '';
        render();
        return;
    }
    if (!book.isAvailable) {
        appState.msg = 'Book is not available. Cannot approve.';
        appState.success = '';
        render();
        return;
    }

    const admin = getCurrentUser() || { username: 'Unknown' };
    // mark book borrowed
    book.isAvailable = false;
    setBooks(books);

    // add to borrowed
    const borrowedBooks = getBorrowedBooks();
    const now = new Date();
    const dateTime = now.getFullYear() + '-' +
        String(now.getMonth() + 1).padStart(2, '0') + '-' +
        String(now.getDate()).padStart(2, '0') + ' ' +
        String(now.getHours()).padStart(2, '0') + ':' +
        String(now.getMinutes()).padStart(2, '0') + ':' +
        String(now.getSeconds()).padStart(2, '0');
    borrowedBooks.push({bookId: req.bookId, studentName: req.studentName, studentId: req.studentId, dateTime});
    setBorrowedBooks(borrowedBooks);

    // update request with action record
    requests[idx].status = 'APPROVED';
    requests[idx].actionBy = admin.username;
    requests[idx].actionAt = dateTime;
    setBorrowRequests(requests);

    appState.success = `Approved request for Book ID ${req.bookId} — lent to ${req.studentName}.`;
    appState.msg = '';
    render();
}

async function denyRequest(idx) {
    const requests = getBorrowRequests();
    if (idx < 0 || idx >= requests.length) {
        appState.msg = 'Request not found.';
        appState.success = '';
        render();
        return;
    }
    const req = requests[idx];

    if (USE_BACKEND) {
        if (!req.id) {
            appState.msg = 'Cannot deny: request missing id.';
            render();
            return;
        }
        if (!window.confirm(`Deny request for Book ID ${req.bookId} by ${req.studentName}?`)) return;
        try {
            const admin = getCurrentUser() ? getCurrentUser().username : 'admin';
            await apiDenyRequestById(req.id, admin);
            await fetchAndSyncRequests();
            appState.success = `Denied request for Book ID ${req.bookId}.`;
            appState.msg = '';
            render();
            return;
        } catch (err) {
            appState.msg = 'Failed to deny request: ' + (err.message || err);
            appState.success = '';
            render();
            return;
        }
    }

    if (!window.confirm(`Deny request for Book ID ${req.bookId} by ${req.studentName}?`)) return;
    const admin = getCurrentUser() || { username: 'Unknown' };
    const now = new Date();
    const dateTime = now.getFullYear() + '-' +
        String(now.getMonth() + 1).padStart(2, '0') + '-' +
        String(now.getDate()).padStart(2, '0') + ' ' +
        String(now.getHours()).padStart(2, '0') + ':' +
        String(now.getMinutes()).padStart(2, '0') + ':' +
        String(now.getSeconds()).padStart(2, '0');

    requests[idx].status = 'DENIED';
    requests[idx].actionBy = admin.username;
    requests[idx].actionAt = dateTime;
    setBorrowRequests(requests);

    appState.success = `Denied request for Book ID ${req.bookId} by ${req.studentName}.`;
    appState.msg = '';
    render();
}

// --- User pages ---
function renderAvailableBooks() {
    const books = getBooks();
    return `
    <div class="header-title">Available Books</div>
    <div class="table-responsive">
    <table>
        <thead>
            <tr>
                <th>ID</th><th>Title</th><th>Category</th><th>Status</th>
            </tr>
        </thead>
        <tbody>
            ${
                books.length === 0
                ? `<tr><td colspan="4">No books yet.</td></tr>`
                : books.map(book => `
                    <tr>
                        <td>${book.id}</td>
                        <td>${book.title}</td>
                        <td>${book.category || ''}</td>
                        <td>${book.isAvailable ? '<span class="status-available">Available</span>' : '<span class="status-unavailable">Unavailable</span>'}</td>
                    </tr>
                `).join('')
            }
        </tbody>
    </table>
    </div>
    `;
}

function renderRequestBorrow() {
    const books = getBooks();
    const availableBooks = books.filter(b => b.isAvailable);
    const listedBooks = availableBooks.length ? availableBooks : books;
    const requests = getBorrowRequests();
    return `
    <div class="header-title">Request to Borrow</div>
    <div style="max-width:520px;">
        <form onsubmit="requestBorrow(event)">
            <div class="input-section">
                <label>Book (Title and ID):</label>
                <select id="request-book-id" required onchange="updateRequestCategory()">
                    <option value="">Select Book</option>
                    ${listedBooks.map(b => `<option value="${b.id}" data-cat="${b.category || ''}">${b.title} (ID: ${b.id}) - ${b.isAvailable ? 'Available' : 'Unavailable'}</option>`).join('')}
                </select>
            </div>
            <div class="input-section">
                <label>Category:</label>
                <input type="text" id="request-book-category" disabled>
            </div>
            <div class="input-section">
                <label>Student Name:</label>
                <input type="text" id="request-student-name" required>
            </div>
            <div class="input-section">
                <label>Student ID:</label>
                <input type="text" id="request-student-id" required>
            </div>
            <button type="submit" class="menu-btn">Send Request</button>
        </form>
        ${appState.requestMsg ? `<div class="msg">${appState.requestMsg}</div>` : ''}
    </div>
    <hr class="section-divider">
    <div class="section-title">Your Requests</div>
    <div class="table-responsive">
    <table>
        <thead>
            <tr><th>Book ID</th><th>Category</th><th>Student Name</th><th>Student ID</th><th>Requested At</th><th>Status</th></tr>
        </thead>
        <tbody>
            ${requests.length === 0 ? `<tr><td colspan="6">No requests yet.</td></tr>` : requests.map(r => `
                <tr>
                    <td>${r.bookId}</td>
                    <td>${r.category}</td>
                    <td>${r.studentName}</td>
                    <td>${r.studentId}</td>
                    <td>${r.dateTime}</td>
                    <td>${r.status ? r.status + (r.actionBy ? ' by ' + r.actionBy : '') : 'PENDING'}</td>
                </tr>
            `).join('')}
        </tbody>
    </table>
    </div>
    `;
}

// --- Initial Render ---
render();
window.goto = goto;
window.setBooksCategory = setBooksCategory;
window.login = login;
window.signup = signup;
window.logout = logout;
window.addBook = addBook;
window.showBorrowForm = showBorrowForm;
window.hideBorrowForm = hideBorrowForm;
window.borrowBook = borrowBook;
window.returnBook = returnBook;
window.removeBook = removeBook;
window.deleteAccount = deleteAccount;
window.changePassword = changePassword;
window.changeBorrowCategory = changeBorrowCategory;
window.changeReturnBookCategory = changeReturnBookCategory;
window.changeRemoveBookCategory = changeRemoveBookCategory;
window.updateRequestCategory = updateRequestCategory;
window.requestBorrow = requestBorrow;
window.approveRequest = approveRequest;
window.denyRequest = denyRequest;
window.showRequestDetails = showRequestDetails;