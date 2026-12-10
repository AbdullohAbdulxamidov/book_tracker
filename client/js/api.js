// Connects to localhost:5000 locally, or to /api on the current domain when deployed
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

// Prevents the app from crashing if the response is not valid JSON (e.g., a proxy error)
async function parseResponse(res) {
    let data = {};
    try {
        data = await res.json();
    } catch {
        data = {};
    }
    return { ok: res.ok, status: res.status, data };
}

export async function loginUser(email, password) {
    const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ email, password })
    });
    return parseResponse(res);
}

export async function registerUser(name, email, password) {
    const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ name, email, password })
    });
    return parseResponse(res);
}

export async function fetchCategories() {
    const res = await fetch(`${API_BASE}/categories`, { headers: getHeaders(false) });
    return parseResponse(res);
}

export async function createCategory(name) {
    const res = await fetch(`${API_BASE}/categories`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ name })
    });
    return parseResponse(res);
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
    return parseResponse(res);
}

export async function createBook(bookData) {
    const res = await fetch(`${API_BASE}/books`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(bookData)
    });
    return parseResponse(res);
}

export async function updateBook(id, bookData) {
    const res = await fetch(`${API_BASE}/books/${id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(bookData)
    });
    return parseResponse(res);
}

export async function removeBook(id) {
    const res = await fetch(`${API_BASE}/books/${id}`, {
        method: 'DELETE',
        headers: getHeaders(false)
    });
    return res.ok;
}