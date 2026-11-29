# job-board

A simple job board application that allows users to browse internship opportunities, search for jobs, save jobs, and remove saved jobs.

## Features

- View available internship opportunities.
- Search jobs by title, company, and location.
- Save jobs to a saved jobs list.
- Remove saved jobs.
- Prevent duplicate saved jobs.
- Store saved jobs in a JSON file so they remain available after refreshing the page.
- REST API with clear error responses.
- Automated tests using Node.js built-in test runner.

## Tech Stack

- Node.js
- JavaScript
- HTML
- CSS
- JSON
- Node.js built-in test runner

## How to Run

**Requirements:** Node.js 20 or later.

1. Clone or download this repository.
2. Open the project folder in the terminal.
3. Start the application:

```bash
npm start
```

4. Open this URL in your browser:

```text
http://localhost:3000
```

## How to Run Tests

Run:

```bash
npm test
```

The tests cover job loading, searching, saving jobs, duplicate prevention, invalid job IDs, removing saved jobs, and persistence.

## Design Decision

I used a JSON file (`saved.json`) to store saved job IDs instead of browser localStorage. This keeps saved jobs on the server, allowing them to persist across page refreshes and browser sessions without requiring an external database.

I also used Node.js built-in modules and the built-in test runner to keep the project lightweight and avoid unnecessary dependencies.

## What I Would Do Next

- Add user authentication so each user has a separate saved jobs list.
- Add database support for more reliable data storage.
- Improve API validation and error handling.
- Add more automated tests for edge cases.
- Improve accessibility and mobile responsiveness.

## AI Tool Usage

AI assistance was used for guidance, debugging, code structure, and test development. I reviewed, integrated, and tested the implementation, and verified that all 9 automated tests pass.