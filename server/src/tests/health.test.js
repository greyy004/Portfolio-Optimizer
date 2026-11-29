import request from "supertest";
import app from "../../app.js";
import pool from "../config/db.js";

afterAll(() => pool.end());

describe("GET /api/health", () => {
  it("returns ok", async () => {
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});

describe("GET /unknown-route", () => {
  it("returns 404 for unmatched routes", async () => {
    const res = await request(app).get("/unknown-route");

    expect(res.status).toBe(404);
  });
});
