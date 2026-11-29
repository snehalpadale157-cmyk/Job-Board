
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createApp } from "../server.js";

async function setup() {
  const directory = await mkdtemp(join(tmpdir(), "job-board-"));
  const jobsPath = pathToFileURL(join(directory, "jobs.json"));
  const savedPath = pathToFileURL(join(directory, "saved.json"));

  await writeFile(
    jobsPath,
    JSON.stringify([
      {
        id: "j1",
        title: "Data Analyst Intern",
        company: "Brightlane Retail",
        location: "Remote",
        stipend: 12000
      },
      {
        id: "j2",
        title: "Frontend Developer Intern",
        company: "Kite Learning",
        location: "Pune",
        stipend: 15000
      }
    ])
  );

  await writeFile(savedPath, "[]");

  const server = createApp({ jobsPath, savedPath });

  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    baseUrl,
    savedPath,
    close: async () => {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
      await rm(directory, { recursive: true, force: true });
    }
  };
}

test("GET /api/saved returns an empty list initially", async () => {
  const app = await setup();

  try {
    const response = await fetch(`${app.baseUrl}/api/saved`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), []);
  } finally {
    await app.close();
  }
});

test("POST /api/saved saves a valid job", async () => {
  const app = await setup();

  try {
    const response = await fetch(`${app.baseUrl}/api/saved`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: "j1" })
    });

    assert.equal(response.status, 201);

    const savedResponse = await fetch(`${app.baseUrl}/api/saved`);
    const jobs = await savedResponse.json();

    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].id, "j1");
  } finally {
    await app.close();
  }
});

test("Saving the same job twice keeps one copy", async () => {
  const app = await setup();

  try {
    const save = () => fetch(`${app.baseUrl}/api/saved`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: "j1" })
    });

    await save();
    await save();

    const response = await fetch(`${app.baseUrl}/api/saved`);
    const jobs = await response.json();

    assert.equal(jobs.length, 1);
  } finally {
    await app.close();
  }
});

test("Unknown job ID returns a clear 404 error", async () => {
  const app = await setup();

  try {
    const response = await fetch(`${app.baseUrl}/api/saved`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: "unknown" })
    });

    assert.equal(response.status, 404);

    const result = await response.json();
    assert.match(result.error, /not found/i);
  } finally {
    await app.close();
  }
});

test("DELETE /api/saved/:jobId removes a saved job", async () => {
  const app = await setup();

  try {
    await fetch(`${app.baseUrl}/api/saved`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: "j1" })
    });

    const response = await fetch(
      `${app.baseUrl}/api/saved/j1`,
      { method: "DELETE" }
    );

    assert.equal(response.status, 200);

    const savedResponse = await fetch(`${app.baseUrl}/api/saved`);
    assert.deepEqual(await savedResponse.json(), []);
  } finally {
    await app.close();
  }
});

test("Saved jobs remain saved in the JSON file", async () => {
  const app = await setup();

  try {
    await fetch(`${app.baseUrl}/api/saved`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: "j2" })
    });

    const storedIds = JSON.parse(
      await readFile(app.savedPath, "utf8")
    );

    assert.deepEqual(storedIds, ["j2"]);
  } finally {
    await app.close();
  }
});
