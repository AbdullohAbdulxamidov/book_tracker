// Lokal muhitda localhost:5000 ga, deploy qilinganda esa joriy domenning /api yo'liga ulanadi
const API_BASE =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'http://localhost:5000/api' : '/api';


function getHeaders(isJson = true) {
    const headers = {};
    const token = localStorage.getItem('token');
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (isJson) headers['Content-Type'] = 'application/json';
    return headers;
}

export async function loginUser(email, password) {
    const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ email, password })
    });
    return { ok: res.ok, data: await res.json() };
}

export async function registerUser(name, email, password) {
    const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ name, email, password })
    });
    return { ok: res.ok, data: await res.json() };
}

export async function fetchCategories() {
    const res = await fetch(`${API_BASE}/categories`, { headers: getHeaders(false) });
    return { ok: res.ok, status: res.status, data: await res.json() };
}

export async function createCategory(name) {
    const res = await fetch(`${API_BASE}/categories`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ name })
    });
    return { ok: res.ok, data: await res.json() };
}

export async function removeCategory(id) {
    const res = await fetch(`${API_BASE}/categories/${id}`, {
        method: 'DELETE',
        headers: getHeaders(false)
    });
    return res.ok;
}

export async function fetchBooks() {
    const res = await fetch(`${API_BASE}/books`, { headers: getHeaders(false) });
    return { ok: res.ok, status: res.status, data: await res.json() };
}

export async function createBook(bookData) {
    const res = await fetch(`${API_BASE}/books`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(bookData)
    });
    return { ok: res.ok, data: await res.json() };
}

export async function updateBook(id, bookData) {
    const res = await fetch(`${API_BASE}/books/${id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(bookData)
    });
    return { ok: res.ok, data: await res.json() };
}

export async function removeBook(id) {
    const res = await fetch(`${API_BASE}/books/${id}`, {
        method: 'DELETE',
        headers: getHeaders(false)
    });
    return res.ok;
}