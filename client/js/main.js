import * as api from './api.js';
import * as ui from './ui.js';

let allBooks = [];
let editModal = null;

document.addEventListener('DOMContentLoaded', () => {
    editModal = new bootstrap.Modal(document.getElementById('editBookModal'));
    initAuth();
    bindEvents();
});

function initAuth() {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    ui.toggleAuthView(token && user ? user : null);
    if (token && user) refreshDashboard();
}

async function refreshDashboard() {
    try {
        const [catRes, bookRes] = await Promise.all([api.fetchCategories(), api.fetchBooks()]);
        if (catRes.status === 401 || catRes.status === 403) {
            localStorage.clear();
            return initAuth();
        }
        allBooks = bookRes.data;
        ui.renderCategories(catRes.data, handleDeleteCategory);
        ui.renderBooks(allBooks, openEditModal, handleDeleteBook);
        ui.updateStats(allBooks);
    } catch (err) {
        ui.showAlert('Failed to connect to server.');
    }
}

function bindEvents() {
    document.getElementById('showLoginTab').onclick = () => switchTab(true);
    document.getElementById('showRegisterTab').onclick = () => switchTab(false);

    // Login
    document.getElementById('loginForm').onsubmit = async (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;
        if (!email || password.length < 6) {
            return ui.showAlert('Please enter a valid email and password (min 6 chars).');
        }

        try {
            const { ok, data } = await api.loginUser(email, password);
            if (!ok) return ui.showAlert(data.error || 'Login failed');
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            initAuth();
        } catch {
            ui.showAlert('Network error. Is the server running?');
        }
    };

    // Register
    document.getElementById('registerForm').onsubmit = async (e) => {
        e.preventDefault();
        const name = document.getElementById('regName').value.trim();
        const email = document.getElementById('regEmail').value.trim();
        const password = document.getElementById('regPassword').value;
        if (name.length < 2 || !email || password.length < 6) {
            return ui.showAlert('Please fill all fields properly (password min 6 chars).');
        }

        try {
            const { ok, data } = await api.registerUser(name, email, password);
            if (!ok) return ui.showAlert(data.error || 'Registration failed');
            ui.showAlert('Account created! Please sign in.', 'success');
            e.target.reset();
            switchTab(true);
        } catch {
            ui.showAlert('Network error.');
        }
    };

    // Logout
    document.getElementById('logoutBtn').onclick = () => {
        localStorage.clear();
        initAuth();
    };

    // Add Category
    document.getElementById('categoryForm').onsubmit = async (e) => {
        e.preventDefault();
        const name = document.getElementById('categoryName').value.trim();
        if (!name) return;
        const { ok, data } = await api.createCategory(name);
        if (!ok) return ui.showAlert(data.error);
        e.target.reset();
        refreshDashboard();
    };

    // Add Book
    document.getElementById('bookForm').onsubmit = async (e) => {
        e.preventDefault();
        const bookData = {
            title: document.getElementById('bookTitle').value.trim(),
            author: document.getElementById('bookAuthor').value.trim(),
            category_id: document.getElementById('bookCategory').value || null,
            status: document.getElementById('bookStatus').value
        };
        if (!bookData.title || !bookData.author) {
            return ui.showAlert('Title and Author are required.');
        }

        const { ok, data } = await api.createBook(bookData);
        if (!ok) return ui.showAlert(data.error);
        e.target.reset();
        ui.showAlert('Book added successfully!', 'success');
        refreshDashboard();
    };

    // Edit Book
    document.getElementById('editBookForm').onsubmit = async (e) => {
        e.preventDefault();
        const id = document.getElementById('editBookId').value;
        const bookData = {
            title: document.getElementById('editBookTitle').value.trim(),
            author: document.getElementById('editBookAuthor').value.trim(),
            category_id: document.getElementById('editBookCategory').value || null,
            status: document.getElementById('editBookStatus').value
        };
        if (!bookData.title || !bookData.author) {
            return ui.showAlert('Title and Author are required.');
        }

        const { ok, data } = await api.updateBook(id, bookData);
        if (!ok) return ui.showAlert(data.error || 'Update failed');
        editModal.hide();
        ui.showAlert('Book updated!', 'success');
        refreshDashboard();
    };

    // Search & Filter
    document.getElementById('searchInput').oninput = () => ui.renderBooks(allBooks, openEditModal, handleDeleteBook);
    document.getElementById('filterStatus').onchange = () => ui.renderBooks(allBooks, openEditModal, handleDeleteBook);
}

function switchTab(isLogin) {
    document.getElementById('showLoginTab').classList.toggle('active', isLogin);
    document.getElementById('showRegisterTab').classList.toggle('active', !isLogin);
    document.getElementById('loginForm').classList.toggle('d-none', !isLogin);
    document.getElementById('registerForm').classList.toggle('d-none', isLogin);
}

function openEditModal(book) {
    document.getElementById('editBookId').value = book.id;
    document.getElementById('editBookTitle').value = book.title;
    document.getElementById('editBookAuthor').value = book.author;
    document.getElementById('editBookCategory').value = book.category_id || '';
    document.getElementById('editBookStatus').value = book.status;
    editModal.show();
}

async function handleDeleteBook(id) {
    if (!confirm('Delete this book?')) return;
    if (await api.removeBook(id)) {
        ui.showAlert('Book deleted.', 'warning');
        refreshDashboard();
    }
}

async function handleDeleteCategory(id) {
    if (!confirm('Delete this category? Books in it will become Uncategorized.')) return;
    if (await api.removeCategory(id)) refreshDashboard();
}