// Vanilla TypeScript frontend, compiled to public/app.js (no bundler).

interface Page<T> { data: T[]; page: number; pageSize: number; total: number; }
interface Book { id: number; title: string; author: string; isbn: string; is_available: number; }
interface Member { id: number; name: string; email: string; }
interface Loan { id: number; book_title: string; member_name: string; issued_date: string; due_date: string; }
interface OverdueLoan extends Loan { days_overdue: number; fine_amount: number; fine_paid: number; fine_waived: number; }

const PAGE_SIZE = 10;
const state = { booksPage: 1, membersPage: 1, memberQuery: '' };

function el<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

function escapeHtml(value: unknown): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showMessage(text: string, kind: 'ok' | 'error'): void {
  const box = el<HTMLDivElement>('message');
  box.textContent = text;
  box.className = `message ${kind}`;
  box.hidden = false;
}

async function api<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body as T;
}

function post<T>(url: string, payload: unknown): Promise<T> {
  return api<T>(url, { method: 'POST', body: JSON.stringify(payload) });
}

function renderRows(bodyId: string, columns: number, rows: string[]): void {
  el<HTMLTableSectionElement>(bodyId).innerHTML = rows.length
    ? rows.join('')
    : `<tr><td class="empty" colspan="${columns}">Nothing to show</td></tr>`;
}

function renderPager(prefix: string, page: number, pageSize: number, total: number): void {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  el(`${prefix}-page`).textContent = `Page ${page} of ${pages}`;
  el<HTMLButtonElement>(`${prefix}-prev`).disabled = page <= 1;
  el<HTMLButtonElement>(`${prefix}-next`).disabled = page >= pages;
}

async function loadBooks(): Promise<void> {
  const result = await api<Page<Book>>(`/api/books?page=${state.booksPage}&pageSize=${PAGE_SIZE}`);
  renderRows('books-body', 5, result.data.map((b) => `
    <tr data-testid="book-row-${b.id}">
      <td>${b.id}</td><td>${escapeHtml(b.title)}</td><td>${escapeHtml(b.author)}</td>
      <td>${escapeHtml(b.isbn)}</td><td data-testid="book-status-${b.id}">${b.is_available ? 'Available' : 'On loan'}</td>
    </tr>`));
  renderPager('books', result.page, result.pageSize, result.total);
}

async function loadMembers(): Promise<void> {
  const base = state.memberQuery
    ? `/api/members/search?q=${encodeURIComponent(state.memberQuery)}&`
    : '/api/members?';
  const result = await api<Page<Member>>(`${base}page=${state.membersPage}&pageSize=${PAGE_SIZE}`);
  renderRows('members-body', 3, result.data.map((m) => `
    <tr data-testid="member-row-${m.id}">
      <td>${m.id}</td><td>${escapeHtml(m.name)}</td><td>${escapeHtml(m.email)}</td>
    </tr>`));
  renderPager('members', result.page, result.pageSize, result.total);
}

async function loadLoans(): Promise<void> {
  const loans = await api<Loan[]>('/api/loans');
  renderRows('loans-body', 6, loans.map((l) => `
    <tr data-testid="loan-row-${l.id}">
      <td>${l.id}</td><td>${escapeHtml(l.book_title)}</td><td>${escapeHtml(l.member_name)}</td>
      <td>${l.issued_date}</td><td data-testid="loan-due-${l.id}">${l.due_date}</td>
      <td><button data-action="return" data-id="${l.id}" data-testid="loan-return-${l.id}">Return</button></td>
    </tr>`));
}

function fineStatus(loan: OverdueLoan): string {
  if (loan.fine_paid) return 'Paid';
  if (loan.fine_waived) return 'Waived';
  return 'Unpaid';
}

async function loadOverdue(): Promise<void> {
  const loans = await api<OverdueLoan[]>('/api/loans/overdue');
  renderRows('overdue-body', 8, loans.map((l) => {
    const settled = l.fine_paid || l.fine_waived;
    const actions = settled ? '' : `
      <button data-action="pay-fine" data-id="${l.id}" data-testid="pay-fine-${l.id}">Mark paid</button>
      <button data-action="waive-fine" data-id="${l.id}" data-testid="waive-fine-${l.id}">Waive</button>`;
    return `
      <tr data-testid="overdue-row-${l.id}">
        <td>${l.id}</td><td>${escapeHtml(l.book_title)}</td><td>${escapeHtml(l.member_name)}</td>
        <td>${l.due_date}</td><td>${l.days_overdue}</td><td>${l.fine_amount.toFixed(2)}</td>
        <td data-testid="fine-status-${l.id}">${fineStatus(l)}</td><td>${actions}</td>
      </tr>`;
  }));
}

const loaders: Record<string, () => Promise<void>> = {
  books: loadBooks,
  members: loadMembers,
  loans: loadLoans,
  overdue: loadOverdue,
};

function refresh(tab: string): void {
  loaders[tab]().catch((err: Error) => showMessage(err.message, 'error'));
}

function switchTab(tab: string): void {
  document.querySelectorAll<HTMLButtonElement>('.tab').forEach((button) => {
    button.classList.toggle('active', button.dataset.tab === tab);
  });
  document.querySelectorAll<HTMLElement>('.panel').forEach((panel) => {
    panel.hidden = panel.id !== `panel-${tab}`;
  });
  refresh(tab);
}

function onSubmit(formId: string, handler: (form: HTMLFormElement) => Promise<void>): void {
  const form = el<HTMLFormElement>(formId);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    handler(form).catch((err: Error) => showMessage(err.message, 'error'));
  });
}

function field(form: HTMLFormElement, name: string): string {
  return (form.elements.namedItem(name) as HTMLInputElement).value.trim();
}

onSubmit('book-form', async (form) => {
  await post('/api/books', { title: field(form, 'title'), author: field(form, 'author'), isbn: field(form, 'isbn') });
  form.reset();
  showMessage('Book added', 'ok');
  await loadBooks();
});

onSubmit('member-form', async (form) => {
  await post('/api/members', { name: field(form, 'name'), email: field(form, 'email') });
  form.reset();
  showMessage('Member added', 'ok');
  await loadMembers();
});

onSubmit('member-search-form', async (form) => {
  state.memberQuery = field(form, 'q');
  state.membersPage = 1;
  await loadMembers();
});

onSubmit('loan-form', async (form) => {
  const loan = await post<{ id: number; due_date: string }>('/api/loans/issue', {
    book_id: Number(field(form, 'book_id')),
    member_id: Number(field(form, 'member_id')),
  });
  form.reset();
  showMessage(`Loan ${loan.id} issued, due ${loan.due_date}`, 'ok');
  await loadLoans();
});

el('member-search-clear').addEventListener('click', () => {
  el<HTMLInputElement>('member-search').value = '';
  state.memberQuery = '';
  state.membersPage = 1;
  refresh('members');
});

el('books-prev').addEventListener('click', () => { state.booksPage--; refresh('books'); });
el('books-next').addEventListener('click', () => { state.booksPage++; refresh('books'); });
el('members-prev').addEventListener('click', () => { state.membersPage--; refresh('members'); });
el('members-next').addEventListener('click', () => { state.membersPage++; refresh('members'); });

document.querySelectorAll<HTMLButtonElement>('.tab').forEach((button) => {
  button.addEventListener('click', () => switchTab(button.dataset.tab || 'books'));
});

// Row buttons (return, pay fine, waive fine) via event delegation.
document.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
  if (!button) return;
  const id = button.dataset.id;
  const action = button.dataset.action;
  const request = action === 'return'
    ? post('/api/loans/return', { loan_id: Number(id) }).then(() => {
        showMessage(`Loan ${id} returned`, 'ok');
        return loadLoans();
      })
    : post(`/api/loans/${id}/${action}`, {}).then(() => {
        showMessage(action === 'pay-fine' ? `Fine for loan ${id} marked paid` : `Fine for loan ${id} waived`, 'ok');
        return loadOverdue();
      });
  request.catch((err: Error) => showMessage(err.message, 'error'));
});

switchTab('books');
