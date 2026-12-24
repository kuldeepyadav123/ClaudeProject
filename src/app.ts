import express, { type NextFunction, type Request, type Response } from "express";
import path from "node:path";
import { LibraryStore } from "./store";

export function createApp(): express.Express {
  const app = express();
  const store = new LibraryStore();

  app.use(express.json());
  app.use(express.static(path.join(__dirname, "..", "public")));

  app.get("/api/books", (request, response, next) => {
    try {
      const search = typeof request.query.search === "string" ? request.query.search : "";
      const sort = typeof request.query.sort === "string" ? request.query.sort : "title";
      const order = typeof request.query.order === "string" ? request.query.order : "asc";
      response.json(store.getBooks(search, sort, order));
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/members", (_request, response) => {
    response.json(store.getMembers());
  });

  app.get("/api/loans", (_request, response) => {
    response.json(store.getLoans());
  });

  app.post("/api/loans", (request, response, next) => {
    try {
      const memberId = Number(request.body.memberId);
      const bookId = Number(request.body.bookId);
      if (!Number.isInteger(memberId) || !Number.isInteger(bookId)) {
        response.status(400).json({ error: "memberId and bookId are required integers" });
        return;
      }
      response.status(201).json(store.borrowBook(memberId, bookId));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create loan";
      const status = message === "Book is unavailable" ? 409 : 404;
      response.status(status).json({ error: message });
    }
  });

  app.post("/api/loans/:id/return", (request, response) => {
    try {
      const loanId = Number(request.params.id);
      if (!Number.isInteger(loanId)) {
        response.status(400).json({ error: "Invalid loan id" });
        return;
      }
      response.json(store.returnBook(loanId));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to return loan";
      response.status(404).json({ error: message });
    }
  });

  app.use((_request, response) => {
    response.status(404).json({ error: "Not found" });
  });

  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    const message = error instanceof Error ? error.message : "Internal server error";
    response.status(500).json({ error: message });
  });

  return app;
}
