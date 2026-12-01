export function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ---------- Floating alert ----------
let alertTimer = null;

export function showAlert(message, type = 'danger') {
    const alertBox = document.getElementById('alertBox');
    alertBox.textContent = message;
    alertBox.className = `alert alert-${type}`;
    clearTimeout(alertTimer); // yangi xabar eski taymer tufayli erta yopilib qolmasligi uchun
    alertTimer = setTimeout(() => alertBox.classList.add('d-none'), 4000);
}

// ---------- Loading state for async buttons ----------
/**
 * Tugmani so'rov davomida o'chiradi, spinner + matn ko'rsatadi va
 * natijadan qat'i nazar (finally) asl holatiga qaytaradi.
 */
export async function withLoading(button, loadingText, task) {
    const originalHtml = button.innerHTML;
    const wasDisabled = button.disabled;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.innerHTML =
        `<span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>${escapeHtml(loadingText)}`;
    try {
        return await task();
    } finally {
        button.innerHTML = originalHtml;
        button.disabled = wasDisabled;
        button.removeAttribute('aria-busy');
    }
}

// Yangi/yangilangan yozuvni qisqa animatsiya bilan ajratib ko'rsatish
function flash(el) {
    el.classList.add('record-flash');
    el.addEventListener('animationend', () => el.classList.remove('record-flash'), { once: true });
}

// ---------- Inline field validation ----------
// Xato matni input ostiga (yoki [data-field] o'ramining ostiga) chiqariladi
function errorAnchor(input) {
    return input.closest('[data-field]') || input;
}

export function setFieldError(inputId, message) {
    const input = document.getElementById(inputId);
    const anchor = errorAnchor(input);
    let el = anchor.nextElementSibling;
    if (!el || !el.classList.contains('field-error')) {
        el = document.createElement('div');
        el.className = 'field-error text-danger small mt-1';
        anchor.after(el);
    }
    el.textContent = message;
}

export function clearFieldError(input) {
    if (!input || !input.id) return;
    const next = errorAnchor(input).nextElementSibling;
    if (next && next.classList.contains('field-error')) next.remove();
}

export function clearFieldErrors(container) {
    container.querySelectorAll('.field-error').forEach(el => el.remove());
}

// ---------- Password visibility ----------
export function setPasswordVisible(toggleBtn, visible) {
    const input = document.getElementById(toggleBtn.dataset.target);
    input.type = visible ? 'text' : 'password';
    toggleBtn.querySelector('.icon-eye').classList.toggle('d-none', visible);
    toggleBtn.querySelector('.icon-eye-slash').classList.toggle('d-none', !visible);
    toggleBtn.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
}

// ---------- Views ----------
export function toggleAuthView(user) {
    const isLoggedIn = Boolean(user);
    const navUser = document.getElementById('navUserSection');
    document.getElementById('authSection').classList.toggle('d-none', isLoggedIn);
    document.getElementById('dashboardSection').classList.toggle('d-none', !isLoggedIn);
    navUser.classList.toggle('d-none', !isLoggedIn);
    navUser.classList.toggle('d-flex', isLoggedIn);
    document.getElementById('welcomeText').textContent = isLoggedIn ? `Hi, ${user.name}` : '';
}

export function showAuthTab(tab) {
    const isLogin = tab !== 'register';
    document.getElementById('showLoginTab').classList.toggle('active', isLogin);
    document.getElementById('showRegisterTab').classList.toggle('active', !isLogin);
    document.getElementById('loginForm').classList.toggle('d-none', !isLogin);
    document.getElementById('registerForm').classList.toggle('d-none', isLogin);
}

// Select'ni placeholder + kategoriyalar bilan qayta to'ldiradi, tanlangan qiymatni saqlab qoladi
function fillCategorySelect(select, categories) {
    const previous = select.value;
    select.innerHTML = '<option value="" selected disabled>Select Category</option>';
    categories.forEach(cat => select.add(new Option(cat.name, cat.id)));
    if (previous && categories.some(cat => String(cat.id) === previous)) {
        select.value = previous;
    }
}

export function renderCategories(categories, onDelete, highlightId = null) {
    const list = document.getElementById('categoryList');
    list.innerHTML = '';

    categories.forEach(cat => {
        const li = document.createElement('li');
        li.className = 'list-group-item d-flex justify-content-between align-items-center px-0';
        li.innerHTML = `<span>${escapeHtml(cat.name)}</span>`;

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-link text-danger btn-sm p-0 text-decoration-none';
        delBtn.innerHTML = '×';
        delBtn.setAttribute('aria-label', `Delete category ${cat.name}`);
        delBtn.onclick = () => onDelete(cat);

        li.appendChild(delBtn);
        list.appendChild(li);
        if (highlightId !== null && String(cat.id) === String(highlightId)) flash(li);
    });

    fillCategorySelect(document.getElementById('bookCategory'), categories);
    fillCategorySelect(document.getElementById('editBookCategory'), categories);
}

export function renderBooks(books, onEdit, onDelete, highlightId = null) {
    const tbody = document.getElementById('booksTableBody');
    const emptyMsg = document.getElementById('emptyMessage');
    const search = document.getElementById('searchInput').value.trim().toLowerCase();
    const statusFilter = document.getElementById('filterStatus').value;

    // Avval status bo'yicha, so'ng shu natijalar ichidan qidiruv bo'yicha filtrlash
    const filtered = books
        .filter(b => statusFilter === 'ALL' || b.status === statusFilter)
        .filter(b =>
            !search ||
            b.title.toLowerCase().includes(search) ||
            b.author.toLowerCase().includes(search)
        );

    tbody.innerHTML = '';
    emptyMsg.classList.toggle('d-none', filtered.length > 0);

    const badgeMap = {
        Reading: 'badge-reading',
        Completed: 'badge-completed',
        'Plan to Read': 'badge-planned'
    };

    filtered.forEach(book => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
      <td class="col-title">
        <div class="title-cell">
          <div class="fw-semibold">${escapeHtml(book.title)}</div>
          <div class="text-muted small">${escapeHtml(book.author)}</div>
        </div>
      </td>
      <td><span class="badge bg-light text-dark border">${escapeHtml(book.category_name || 'Uncategorized')}</span></td>
      <td><span class="badge ${badgeMap[book.status] || 'badge-planned'}">${escapeHtml(book.status)}</span></td>
      <td class="text-end">
        <button class="btn btn-outline-secondary btn-sm me-1 edit-btn">Edit</button>
        <button class="btn btn-outline-danger btn-sm delete-btn">Delete</button>
      </td>
    `;
        tr.querySelector('.edit-btn').onclick = () => onEdit(book);
        tr.querySelector('.delete-btn').onclick = () => onDelete(book);
        tbody.appendChild(tr);
        if (highlightId !== null && String(book.id) === String(highlightId)) flash(tr);
    });
}

export function updateStats(books) {
    document.getElementById('statTotal').textContent = books.length;
    document.getElementById('statReading').textContent = books.filter(b => b.status === 'Reading').length;
    document.getElementById('statCompleted').textContent = books.filter(b => b.status === 'Completed').length;
    document.getElementById('statPlanned').textContent = books.filter(b => b.status === 'Plan to Read').length;
}
