const searchInput = document.querySelector("#search");
const sortInput = document.querySelector("#sort");
const orderInput = document.querySelector("#order");
const booksElement = document.querySelector("#books");
const loansElement = document.querySelector("#loans");
const statusElement = document.querySelector("#status");

let members = [];

async function request(url, options) {
  const response = await fetch(url, options);
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || "Request failed");
  }
  return body;
}

async function loadBooks() {
  const params = new URLSearchParams({
    search: searchInput.value,
    sort: sortInput.value,
    order: orderInput.value,
  });
  const books = await request(`/api/books?${params}`);

  booksElement.replaceChildren();
  for (const book of books) {
    const card = document.createElement("article");
    card.className = "book";

    const title = document.createElement("h2");
    title.textContent = book.title;
    const author = document.createElement("p");
    author.textContent = book.author;
    const availability = document.createElement("p");
    availability.textContent = book.available ? "Available" : "Checked out";

    const memberSelect = document.createElement("select");
    memberSelect.setAttribute("aria-label", `Member for ${book.title}`);
    for (const member of members) {
      const option = document.createElement("option");
      option.value = String(member.id);
      option.textContent = member.name;
      memberSelect.append(option);
    }

    const borrowButton = document.createElement("button");
    borrowButton.textContent = "Borrow";
    borrowButton.disabled = !book.available;
    borrowButton.addEventListener("click", () => borrowBook(book.id, memberSelect.value));

    card.append(title, author, availability, memberSelect, borrowButton);
    booksElement.append(card);
  }
}

async function borrowBook(bookId, memberId) {
  try {
    await request("/api/loans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookId: Number(bookId), memberId: Number(memberId) }),
    });
    statusElement.textContent = "Loan recorded.";
    await Promise.all([loadBooks(), loadLoans()]);
  } catch (error) {
    statusElement.textContent = error.message;
  }
}

async function loadLoans() {
  const loans = await request("/api/loans");
  const activeLoans = loans.filter((loan) => loan.returnedAt === null);
  loansElement.replaceChildren();

  if (activeLoans.length === 0) {
    loansElement.textContent = "No active loans.";
    return;
  }

  for (const loan of activeLoans) {
    const row = document.createElement("div");
    row.className = "loan";
    const description = document.createElement("span");
    description.textContent = `Loan ${loan.id}: book ${loan.bookId}, member ${loan.memberId}`;

    const returnButton = document.createElement("button");
    returnButton.textContent = "Return";
    returnButton.addEventListener("click", () => returnBook(loan.id));
    row.append(description, returnButton);
    loansElement.append(row);
  }
}

async function returnBook(loanId) {
  try {
    await request(`/api/loans/${loanId}/return`, { method: "POST" });
    statusElement.textContent = "Book returned.";
    await Promise.all([loadBooks(), loadLoans()]);
  } catch (error) {
    statusElement.textContent = error.message;
  }
}

for (const input of [searchInput, sortInput, orderInput]) {
  input.addEventListener("input", () => {
    loadBooks().catch((error) => {
      statusElement.textContent = error.message;
    });
  });
}

request("/api/members")
  .then((loadedMembers) => {
    members = loadedMembers;
    return Promise.all([loadBooks(), loadLoans()]);
  })
  .catch((error) => {
    statusElement.textContent = error.message;
  });
