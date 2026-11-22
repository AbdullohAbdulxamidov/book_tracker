export function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

export function showAlert(message, type = 'danger') {
    const alertBox = document.getElementById('alertBox');
    alertBox.textContent = message;
    alertBox.className = `alert alert-${type}`;
    alertBox.classList.remove('d-none');
    setTimeout(() => alertBox.classList.add('d-none'), 4000);
}

export function toggleAuthView(user) {
    const isLoggedIn = Boolean(user);
    document.getElementById('authSection').classList.toggle('d-none', isLoggedIn);
    document.getElementById('dashboardSection').classList.toggle('d-none', !isLoggedIn);
    document.getElementById('navUserSection').classList.toggle('d-none', !isLoggedIn);
    if (isLoggedIn) {
        document.getElementById('navUserSection').classList.add('d-flex');
        document.getElementById('welcomeText').textContent = `Hi, ${user.name}`;
    }
}

export function renderCategories(categories, onDelete) {
    const list = document.getElementById('categoryList');
    const addSelect = document.getElementById('bookCategory');
    const editSelect = document.getElementById('editBookCategory');

    list.innerHTML = '';
    addSelect.innerHTML = '<option value="">-- No Category --</option>';
    editSelect.innerHTML = '<option value="">-- No Category --</option>';

    categories.forEach(cat => {
        const li = document.createElement('li');
        li.className = 'list-group-item d-flex justify-content-between align-items-center px-0';
        li.innerHTML = `<span>${escapeHtml(cat.name)}</span>`;

        const delBtn = document.createElement('button');
        delBtn.className = 'btn btn-link text-danger btn-sm p-0 text-decoration-none';
        delBtn.innerHTML = '×';
        delBtn.onclick = () => onDelete(cat.id);

        li.appendChild(delBtn);
        list.appendChild(li);

        addSelect.add(new Option(cat.name, cat.id));
        editSelect.add(new Option(cat.name, cat.id));
    });
}

export function renderBooks(books, onEdit, onDelete) {
    const tbody = document.getElementById('booksTableBody');
    const emptyMsg = document.getElementById('emptyMessage');
    const search = document.getElementById('searchInput').value.toLowerCase();
    const statusFilter = document.getElementById('filterStatus').value;

    const filtered = books.filter(b =>
        (b.title.toLowerCase().includes(search) || b.author.toLowerCase().includes(search)) &&
        (statusFilter === 'ALL' || b.status === statusFilter)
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
      <td>
        <div class="fw-semibold">${escapeHtml(book.title)}</div>
        <div class="text-muted small">${escapeHtml(book.author)}</div>
      </td>
      <td><span class="badge bg-light text-dark border">${escapeHtml(book.category_name || 'Uncategorized')}</span></td>
      <td><span class="badge ${badgeMap[book.status] || 'badge-planned'}">${escapeHtml(book.status)}</span></td>
      <td class="text-end">
        <button class="btn btn-outline-secondary btn-sm me-1 edit-btn">Edit</button>
        <button class="btn btn-outline-danger btn-sm delete-btn">Delete</button>
      </td>
    `;
        tr.querySelector('.edit-btn').onclick = () => onEdit(book);
        tr.querySelector('.delete-btn').onclick = () => onDelete(book.id);
        tbody.appendChild(tr);
    });
}

export function updateStats(books) {
    document.getElementById('statTotal').textContent = books.length;
    document.getElementById('statReading').textContent = books.filter(b => b.status === 'Reading').length;
    document.getElementById('statCompleted').textContent = books.filter(b => b.status === 'Completed').length;
    document.getElementById('statPlanned').textContent = books.filter(b => b.status === 'Plan to Read').length;
}