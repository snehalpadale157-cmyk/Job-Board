
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { loadJobs, searchJobs, findJob } from "./lib/jobs.js";

const PORT = Number(process.env.PORT ?? 3000);
const SAVED_PATH = new URL("./saved.json", import.meta.url);

function sendJson(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8"
  });
  res.end(JSON.stringify(body));
}

async function readSavedIds(path) {
  try {
    const raw = await readFile(path, "utf8");
    const ids = JSON.parse(raw);
    return Array.isArray(ids) ? ids : [];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function writeSavedIds(path, ids) {
  await writeFile(path, JSON.stringify(ids, null, 2), "utf8");
}

async function readRequestBody(req) {
  let body = "";

  for await (const chunk of req) {
    body += chunk;
    if (body.length > 10000) {
      throw new Error("Request body too large");
    }
  }

  return JSON.parse(body);
}

export function createApp(options = {}) {
  const savedPath = options.savedPath ?? SAVED_PATH;
  const jobsPath = options.jobsPath;

  // Prevent simultaneous save/remove requests from overwriting each other.
  let saveQueue = Promise.resolve();

  function withSavedLock(task) {
    const result = saveQueue.then(task, task);
    saveQueue = result.catch(() => {});
    return result;
  }

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");

      const jobs = jobsPath
        ? await loadJobs(jobsPath)
        : await loadJobs();

      // Get all jobs or search jobs
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        return sendJson(
          res,
          200,
          searchJobs(jobs, url.searchParams.get("q"))
        );
      }

      // Get saved jobs
      if (req.method === "GET" && url.pathname === "/api/saved") {
        const ids = await readSavedIds(savedPath);
        const savedJobs = ids
          .map((id) => findJob(jobs, id))
          .filter(Boolean);

        return sendJson(res, 200, savedJobs);
      }

      // Save a job
      if (req.method === "POST" && url.pathname === "/api/saved") {
        let body;

        try {
          body = await readRequestBody(req);
        } catch {
          return sendJson(res, 400, {
            error: "Invalid JSON request body"
          });
        }

        const jobId = body?.jobId;

        if (typeof jobId !== "string" || !jobId.trim()) {
          return sendJson(res, 400, {
            error: "A valid jobId is required"
          });
        }

        if (!findJob(jobs, jobId)) {
          return sendJson(res, 404, {
            error: `Job with id '${jobId}' was not found`
          });
        }

        const result = await withSavedLock(async () => {
          const ids = await readSavedIds(savedPath);

          if (ids.includes(jobId)) {
            return { status: 200, ids };
          }

          ids.push(jobId);
          await writeSavedIds(savedPath, ids);

          return { status: 201, ids };
        });

        return sendJson(res, result.status, {
          message: "Saved jobs updated",
          savedJobIds: result.ids
        });
      }

      // Remove a saved job
      if (
        req.method === "DELETE" &&
        url.pathname.startsWith("/api/saved/")
      ) {
        const jobId = decodeURIComponent(
          url.pathname.slice("/api/saved/".length)
        );

        if (!jobId || jobId.includes("/")) {
          return sendJson(res, 400, {
            error: "A valid jobId is required"
          });
        }

        const result = await withSavedLock(async () => {
          const ids = await readSavedIds(savedPath);
          const updatedIds = ids.filter((id) => id !== jobId);

          await writeSavedIds(savedPath, updatedIds);

          return updatedIds;
        });

        return sendJson(res, 200, {
          message: "Job removed from saved jobs",
          savedJobIds: result
        });
      }

      // Serve frontend files
      if (
        req.method === "GET" &&
        (url.pathname === "/" || url.pathname === "/app.js")
      ) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html")
          ? "text/html"
          : "text/javascript";

        const content = await readFile(
          new URL(`./public/${file}`, import.meta.url)
        );

        res.writeHead(200, {
          "content-type": `${type}; charset=utf-8`
        });

        return res.end(content);
      }

      return sendJson(res, 404, { error: "Not found" });
    } catch (error) {
      console.error(error);
      return sendJson(res, 500, {
        error: "Something went wrong"
      });
    }
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  createApp().listen(PORT, () => {
    console.log(`Job board on http://localhost:${PORT}`);
  });
}
