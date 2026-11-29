
const list = document.getElementById("jobs");
const search = document.getElementById("search");
const savedList = document.getElementById("saved-jobs");
const savedEmpty = document.getElementById("saved-empty");

// Get all jobs from the server
async function getJobs(query = "") {
  const response = await fetch(
    `/api/jobs?q=${encodeURIComponent(query)}`
  );

  if (!response.ok) {
    throw new Error("Could not load jobs");
  }

  return response.json();
}

// Get saved jobs from the server
async function getSavedJobs() {
  const response = await fetch("/api/saved");

  if (!response.ok) {
    throw new Error("Could not load saved jobs");
  }

  return response.json();
}

// Create a job card
function createJobCard(job, isSaved) {
  const li = document.createElement("li");

  const title = document.createElement("h3");
  title.textContent = job.title;

  const details = document.createElement("p");
  details.textContent =
    `${job.company} · ${job.location} · Rs ${Number(job.stipend).toLocaleString("en-IN")} a month`;

  const button = document.createElement("button");

  button.textContent = isSaved ? "Remove Saved Job" : "Save Job";
  button.disabled = false;

  button.addEventListener("click", async () => {
    button.disabled = true;

    try {
      if (isSaved) {
        await removeJob(job.id);
      } else {
        await saveJob(job.id);
      }

      await refreshLists();
    } catch (error) {
      console.error(error);
      alert(error.message || "Something went wrong. Please try again.");
      button.disabled = false;
    }
  });

  li.append(title, details, button);

  return li;
}

// Display available jobs
async function showJobs(query = "") {
  try {
    const [jobs, savedJobs] = await Promise.all([
      getJobs(query),
      getSavedJobs()
    ]);

    const savedIds = savedJobs.map((job) => job.id);

    list.replaceChildren();

    for (const job of jobs) {
      list.append(
        createJobCard(job, savedIds.includes(job.id))
      );
    }
  } catch (error) {
    console.error(error);
    list.textContent = "Unable to load jobs. Please refresh.";
  }
}

// Display saved jobs
async function showSavedJobs() {
  try {
    const savedJobs = await getSavedJobs();

    savedList.replaceChildren();

    savedEmpty.hidden = savedJobs.length > 0;

    for (const job of savedJobs) {
      savedList.append(createJobCard(job, true));
    }
  } catch (error) {
    console.error(error);
    savedList.replaceChildren();
    savedEmpty.hidden = false;
    savedEmpty.textContent = "Unable to load saved jobs.";
  }
}

// Save a job using POST API
async function saveJob(jobId) {
  const response = await fetch("/api/saved", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ jobId })
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Could not save job");
  }
}

// Remove a job using DELETE API
async function removeJob(jobId) {
  const response = await fetch(
    `/api/saved/${encodeURIComponent(jobId)}`,
    {
      method: "DELETE"
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Could not remove job");
  }
}

// Refresh both sections
async function refreshLists() {
  await Promise.all([
    showJobs(search.value),
    showSavedJobs()
  ]);
}

// Search jobs
search.addEventListener("input", () => {
  showJobs(search.value);
});

// Initial page loading
refreshLists();
