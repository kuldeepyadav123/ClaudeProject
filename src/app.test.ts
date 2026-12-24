import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app";

describe("library application", () => {
  it("filters and sorts books", async () => {
    const response = await request(createApp()).get(
      "/api/books?search=Code&sort=title&order=asc",
    );

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].title).toBe("Clean Code");
  });

  it("creates a loan and marks the book unavailable", async () => {
    const app = createApp();
    const loan = await request(app)
      .post("/api/loans")
      .send({ memberId: 1, bookId: 1 });

    expect(loan.status).toBe(201);

    const secondAttempt = await request(app)
      .post("/api/loans")
      .send({ memberId: 2, bookId: 1 });

    expect(secondAttempt.status).toBe(409);
    expect(secondAttempt.body.error).toBe("Book is unavailable");
  });

  it("returns a loan and restores book availability", async () => {
    const app = createApp();
    const loan = await request(app)
      .post("/api/loans")
      .send({ memberId: 1, bookId: 2 });

    expect(loan.status).toBe(201);

    const returned = await request(app).post(`/api/loans/${loan.body.id}/return`);
    expect(returned.status).toBe(200);
    expect(returned.body.returnedAt).not.toBeNull();

    const books = await request(app).get("/api/books");
    const returnedBook = books.body.find((book: { id: number }) => book.id === 2);
    expect(returnedBook.available).toBe(true);
  });

  it("rejects malformed loan requests", async () => {
    const response = await request(createApp())
      .post("/api/loans")
      .send({ memberId: "invalid", bookId: 1 });

    expect(response.status).toBe(400);
  });
});
