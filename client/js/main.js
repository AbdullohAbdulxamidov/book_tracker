import * as api from './api.js';
import * as ui from './ui.js';

let allBooks = [];
let editModal = null;
let deleteCategoryModal = null;
let deleteBookModal = null;
let logoutModal = null;
let pendingCategory = null;
let pendingBook = null;

const ROUTES = { login: '/', register: '/register' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------- Validation rules (xato bo'lsa matn, aks holda '' qaytaradi) ----------
const rules = {
    email: v => (EMAIL_RE.test(v) ? '' : 'Please enter a valid email address.'),
    // Login: faqat bo'sh emasligi tekshiriladi (uzunlik tekshiruvi yo'q)
    passwordRequired: v => (v ? '' : 'Password is required.'),
    // Register: kamida 6 ta belgi
    newPassword: v => (v.length >= 6 ? '' : 'Password must be at least 6 characters.'),
    fullName: v => (v.length >= 3 ? '' : 'Full name must be at least 3 characters.'),
    minText: (label, min = 3) => v =>
        !v ? `${label} is required.`
            : v.length < min ? `${label} must be at least ${min} characters.` : '',
    selected: message => v => (v ? '' : message)
};

/**
 * checks: [[inputId, value, ruleFn], ...]
 * Har bir maydon alohida tekshiriladi, xato faqat noto'g'ri maydon ostida chiqadi.
 */
function validateFields(form, checks) {
    ui.clearFieldErrors(form);
    let firstInvalid = null;
    checks.forEach(([id, value, rule]) => {
        const message = rule(value);
        if (message) {
            ui.setFieldError(id, message);
            firstInvalid ??= document.getElementById(id);
        }
    });
    firstInvalid?.focus();
    return !firstInvalid;
}

const val = id => document.getElementById(id).value;
const trimmed = id => val(id).trim();
const submitButton = form => form.querySelector('[type="submit"]');

// ---------- Init ----------
document.addEventListener('DOMContentLoaded', () => {
    editModal = new bootstrap.Modal(document.getElementById('editBookModal'));
    deleteCategoryModal = new bootstrap.Modal(document.getElementById('deleteCategoryModal'));
    deleteBookModal = new bootstrap.Modal(document.getElementById('deleteBookModal'));
    logoutModal = new bootstrap.Modal(document.getElementById('logoutModal'));
    bindEvents();
    renderApp();
});

// ---------- Session & routing ----------
function getSessionUser() {
    const token = localStorage.getItem('token');
    let user = null;
    try {
        user = JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
        user = null;
    }
    return token && user ? user : null;
}

function navigate(path, { replace = false } = {}) {
    if (window.location.pathname === path) return;
    history[replace ? 'replaceState' : 'pushState']({}, '', path);
}

// Login holatiga va URL ga qarab kerakli ko'rinishni chizadi
function renderApp({ loadData = true } = {}) {
    const user = getSessionUser();
    ui.toggleAuthView(user);

    if (user) {
        // Tizimga kirgan foydalanuvchi uchun /register yoki boshqa yo'llar -> dashboard (/)
        navigate(ROUTES.login, { replace: true });
        if (loadData) refreshDashboard();
        return;
    }

    if (window.location.pathname === ROUTES.register) {
        showAuthView('register');
    } else {
        navigate(ROUTES.login, { replace: true });
        showAuthView('login');
    }
}

function showAuthView(tab) {
    ui.showAuthTab(tab);
    ui.clearFieldErrors(document.getElementById('authSection'));
}

function goToAuthTab(tab) {
    showAuthView(tab);
    navigate(tab === 'register' ? ROUTES.register : ROUTES.login);
}

/**
 * Ma'lumotlarni qayta yuklaydi.
 * highlight: { bookId?, categoryId? } - yangi/yangilangan yozuv animatsiya bilan ajratib ko'rsatiladi.
 */
async function refreshDashboard(highlight = {}) {
    try {
        const [catRes, bookRes] = await Promise.all([api.fetchCategories(), api.fetchBooks()]);
        if ([401, 403].includes(catRes.status) || [401, 403].includes(bookRes.status)) {
            return endSession();
        }
        if (!catRes.ok || !bookRes.ok) {
            return ui.showAlert(catRes.data.error || bookRes.data.error || 'Failed to load data.');
        }
        allBooks = bookRes.data;
        ui.renderCategories(catRes.data, openDeleteCategoryModal, highlight.categoryId ?? null);
        renderBookList(highlight.bookId ?? null);
        ui.updateStats(allBooks);
    } catch {
        ui.showAlert('Failed to connect to server.');
    }
}

function renderBookList(highlightId = null) {
    ui.renderBooks(allBooks, openEditModal, openDeleteBookModal, highlightId);
}

// Auth ma'lumotlarini tozalash, holatni tiklash va Login (/) ga qaytish
function endSession() {
    localStorage.clear();
    allBooks = [];
    pendingCategory = null;
    pendingBook = null;

    document.querySelectorAll('form').forEach(form => {
        form.reset();
        ui.clearFieldErrors(form);
    });
    document.querySelectorAll('.password-toggle').forEach(btn => ui.setPasswordVisible(btn, false));
    document.getElementById('searchInput').value = '';
    document.getElementById('filterStatus').value = 'ALL';
    document.getElementById('booksTableBody').innerHTML = '';
    document.getElementById('categoryList').innerHTML = '';
    ui.updateStats([]);

    ui.toggleAuthView(null);
    showAuthView('login');
    navigate(ROUTES.login);
}

// ---------- Events ----------
function bindEvents() {
    document.getElementById('showLoginTab').onclick = () => goToAuthTab('login');
    document.getElementById('showRegisterTab').onclick = () => goToAuthTab('register');

    // Brauzer Back/Forward tugmalari
    window.addEventListener('popstate', () => renderApp({ loadData: false }));

    // Foydalanuvchi maydonni tuzatishni boshlaganda uning xato matni olib tashlanadi
    document.addEventListener('input', e => ui.clearFieldError(e.target));
    document.addEventListener('change', e => ui.clearFieldError(e.target));

    // Parolni ko'rsatish / yashirish
    document.querySelectorAll('.password-toggle').forEach(btn => {
        btn.onclick = () => {
            const input = document.getElementById(btn.dataset.target);
            ui.setPasswordVisible(btn, input.type === 'password');
            input.focus();
        };
    });

    // Login
    document.getElementById('loginForm').onsubmit = async (e) => {
        e.preventDefault();
        const form = e.target;
        const email = trimmed('loginEmail');
        const password = val('loginPassword');
        const isValid = validateFields(form, [
            ['loginEmail', email, rules.email],
            ['loginPassword', password, rules.passwordRequired]
        ]);
        if (!isValid) return;

        await ui.withLoading(submitButton(form), 'Signing in...', async () => {
            try {
                const { ok, data } = await api.loginUser(email, password);
                // 401 (noto'g'ri email/parol) va 429 (blok) xabarlari serverdan keladi
                if (!ok) return ui.showAlert(data.error || 'Invalid credentials.');
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify(data.user));
                form.reset();
                ui.setPasswordVisible(document.querySelector('[data-target="loginPassword"]'), false);
                renderApp();
            } catch {
                ui.showAlert('Network error. Is the server running?');
            }
        });
    };

    // Register
    document.getElementById('registerForm').onsubmit = async (e) => {
        e.preventDefault();
        const form = e.target;
        const name = trimmed('regName');
        const email = trimmed('regEmail');
        const password = val('regPassword');
        const isValid = validateFields(form, [
            ['regName', name, rules.fullName],
            ['regEmail', email, rules.email],
            ['regPassword', password, rules.newPassword]
        ]);
        if (!isValid) return;

        await ui.withLoading(submitButton(form), 'Creating account...', async () => {
            try {
                const { ok, data } = await api.registerUser(name, email, password);
                if (!ok) return ui.showAlert(data.error || 'Registration failed');
                ui.showAlert('Account created! Please sign in.', 'success');
                form.reset();
                ui.setPasswordVisible(document.querySelector('[data-target="regPassword"]'), false);
                goToAuthTab('login');
            } catch {
                ui.showAlert('Network error.');
            }
        });
    };

    // Logout (tasdiqlash modali orqali)
    document.getElementById('logoutBtn').onclick = () => logoutModal.show();
    document.getElementById('confirmLogoutBtn').onclick = () => {
        logoutModal.hide();
        endSession();
        ui.showAlert('You have been logged out.', 'success');
    };

    // Add Category
    document.getElementById('categoryForm').onsubmit = async (e) => {
        e.preventDefault();
        const form = e.target;
        const name = trimmed('categoryName');
        const isValid = validateFields(form, [
            ['categoryName', name, rules.minText('Category name')]
        ]);
        if (!isValid) return;

        await ui.withLoading(submitButton(form), 'Adding...', async () => {
            try {
                const { ok, data } = await api.createCategory(name);
                if (!ok) return ui.showAlert(data.error || 'Failed to create category');
                form.reset();
                ui.showAlert('Category added!', 'success');
                await refreshDashboard({ categoryId: data.id });
            } catch {
                ui.showAlert('Network error.');
            }
        });
    };

    // Delete Category / Delete Book (tasdiqlash modallari)
    document.getElementById('confirmDeleteCategoryBtn').onclick = handleDeleteCategory;
    document.getElementById('confirmDeleteBookBtn').onclick = handleDeleteBook;

    // Add Book
    document.getElementById('bookForm').onsubmit = async (e) => {
        e.preventDefault();
        const form = e.target;
        const bookData = {
            title: trimmed('bookTitle'),
            author: trimmed('bookAuthor'),
            category_id: val('bookCategory'),
            status: val('bookStatus')
        };
        const isValid = validateFields(form, [
            ['bookTitle', bookData.title, rules.minText('Book title')],
            ['bookAuthor', bookData.author, rules.minText('Author name')],
            ['bookCategory', bookData.category_id, rules.selected('Please select a category.')],
            ['bookStatus', bookData.status, rules.selected('Please select a status.')]
        ]);
        if (!isValid) return;

        await ui.withLoading(submitButton(form), 'Saving...', async () => {
            try {
                const { ok, data } = await api.createBook(bookData);
                if (!ok) return ui.showAlert(data.error || 'Failed to add book');
                form.reset();
                ui.showAlert('Book added!', 'success');
                await refreshDashboard({ bookId: data.id });
            } catch {
                ui.showAlert('Network error.');
            }
        });
    };

    // Edit Book
    document.getElementById('editBookForm').onsubmit = async (e) => {
        e.preventDefault();
        const form = e.target;
        const id = val('editBookId');
        const bookData = {
            title: trimmed('editBookTitle'),
            author: trimmed('editBookAuthor'),
            category_id: val('editBookCategory'),
            status: val('editBookStatus')
        };
        const isValid = validateFields(form, [
            ['editBookTitle', bookData.title, rules.minText('Book title')],
            ['editBookAuthor', bookData.author, rules.minText('Author name')],
            ['editBookCategory', bookData.category_id, rules.selected('Please select a category.')],
            ['editBookStatus', bookData.status, rules.selected('Please select a status.')]
        ]);
        if (!isValid) return;

        await ui.withLoading(submitButton(form), 'Saving...', async () => {
            try {
                const { ok, data } = await api.updateBook(id, bookData);
                if (!ok) return ui.showAlert(data.error || 'Update failed');
                editModal.hide();
                ui.showAlert('Book updated!', 'success');
                await refreshDashboard({ bookId: id });
            } catch {
                ui.showAlert('Network error.');
            }
        });
    };

    // Search & Filter (qidiruv tanlangan status ichida ishlaydi)
    document.getElementById('searchInput').oninput = () => renderBookList();
    document.getElementById('filterStatus').onchange = () => renderBookList();
}

// ---------- Book & category actions ----------
function openEditModal(book) {
    const form = document.getElementById('editBookForm');
    ui.clearFieldErrors(form);
    document.getElementById('editBookId').value = book.id;
    document.getElementById('editBookTitle').value = book.title;
    document.getElementById('editBookAuthor').value = book.author;
    document.getElementById('editBookCategory').value = book.category_id ? String(book.category_id) : '';
    document.getElementById('editBookStatus').value = book.status || '';
    editModal.show();
}

/**
 * Tasdiqlash modalidagi amalni bajaradi: so'rov davomida "Delete" tugmasida spinner,
 * Cancel/yopish tugmalari bloklanadi; oxirida modal yopiladi va hammasi tiklanadi.
 */
async function runConfirmAction(modalEl, modal, confirmBtn, loadingText, action) {
    const dismissButtons = modalEl.querySelectorAll('[data-bs-dismiss="modal"]');
    dismissButtons.forEach(btn => { btn.disabled = true; });
    try {
        await ui.withLoading(confirmBtn, loadingText, action);
    } finally {
        dismissButtons.forEach(btn => { btn.disabled = false; });
        modal.hide();
    }
}

function openDeleteBookModal(book) {
    pendingBook = book;
    document.getElementById('deleteBookTitle').textContent = book.title;
    deleteBookModal.show();
}

async function handleDeleteBook() {
    if (!pendingBook) return;
    const { id } = pendingBook;
    await runConfirmAction(
        document.getElementById('deleteBookModal'),
        deleteBookModal,
        document.getElementById('confirmDeleteBookBtn'),
        'Deleting...',
        async () => {
            try {
                if (await api.removeBook(id)) {
                    ui.showAlert('Book deleted.', 'warning');
                    await refreshDashboard();
                } else {
                    ui.showAlert('Failed to delete book.');
                }
            } catch {
                ui.showAlert('Network error.');
            } finally {
                pendingBook = null;
            }
        }
    );
}

function openDeleteCategoryModal(category) {
    pendingCategory = category;
    document.getElementById('deleteCategoryName').textContent = category.name;
    deleteCategoryModal.show();
}

async function handleDeleteCategory() {
    if (!pendingCategory) return;
    const { id } = pendingCategory;
    await runConfirmAction(
        document.getElementById('deleteCategoryModal'),
        deleteCategoryModal,
        document.getElementById('confirmDeleteCategoryBtn'),
        'Deleting...',
        async () => {
            try {
                if (await api.removeCategory(id)) {
                    ui.showAlert('Category deleted.', 'warning');
                    await refreshDashboard();
                } else {
                    ui.showAlert('Failed to delete category.');
                }
            } catch {
                ui.showAlert('Network error.');
            } finally {
                pendingCategory = null;
            }
        }
    );
}
