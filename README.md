# ClientFlow --- Agency Management Platform

ClientFlow is an agency management platform for teams managing clients,
projects, and tasks. It combines a web workspace with a remote Model
Context Protocol (MCP) server, allowing users to manage the same
business records through Claude.

**Live application:** https://clientflow-frontend-flame.vercel.app\
**Backend API:** https://clientflow-api-w1nk.onrender.com\
**Remote MCP endpoint:** https://clientflow-api-w1nk.onrender.com/mcp\
**GitHub repository:**
https://github.com/Nithinsai-tech/ClientFlow-Agency-Management

> **Architecture principle:** Claude handles reasoning and conversation.
> ClientFlow handles authenticated business operations, persistent
> storage, and the editable workspace. The application itself does not
> call an AI model.

------------------------------------------------------------------------

## Contents

-   [Overview](#overview)
-   [Features](#features)
-   [Technology stack](#technology-stack)
-   [Architecture](#architecture)
-   [Deployment](#deployment)
-   [Run locally](#run-locally)
-   [Environment variables](#environment-variables)
-   [Connect Claude](#connect-claude)
-   [MCP tools](#mcp-tools)
-   [Testing](#testing)
-   [Security](#security)
-   [Project structure](#project-structure)

## Overview

Agencies need to coordinate client contacts, project delivery, tasks,
assignments, deadlines, and operational updates. ClientFlow brings these
records into one workspace.

A user can ask Claude to perform a supported operation through MCP---for
example, create a client, create a project under that client, or create
a task. The authenticated ClientFlow backend validates and saves the
operation in MongoDB. The user can then open the web application to
review and edit the saved record.

ClientFlow is intended for agencies and service teams that need a
straightforward workspace for managing client relationships and delivery
work.

## Features

### Workspace

-   Dashboard summary of clients, projects, tasks, and overdue tasks.
-   Client records with company and contact information.
-   Projects associated with clients.
-   Tasks associated with projects.
-   Task assignment and status management.
-   Activity history for supported workspace actions.

### Claude and MCP integration

-   Remote MCP endpoint using the official Model Context Protocol SDK.
-   Bearer-token authentication for MCP requests.
-   Tools to create, list, retrieve, assign, and update business
    records.
-   User-scoped operations intended to restrict access to the
    authenticated user's records.
-   Claude-created records can be viewed and edited in the ClientFlow
    web application.

### Authentication and persistence

-   User registration and login.
-   Password hashing.
-   JWT-based authentication for the web application.
-   MongoDB persistence through Mongoose.
-   MCP token generation and rotation through the ClientFlow settings
    page.

## Technology stack

  -----------------------------------------------------------------------
  Layer                               Technology
  ----------------------------------- -----------------------------------
  Frontend                            React, Vite, React Router, Axios,
                                      Tailwind CSS, Lucide React

  Backend                             Node.js, Express

  Database                            MongoDB Atlas, Mongoose

  MCP                                 Official
                                      `@modelcontextprotocol/sdk`

  Validation                          Zod, express-validator

  Authentication                      JWT, bcrypt, per-user MCP bearer
                                      tokens

  Frontend hosting                    Vercel

  Backend hosting                     Render
  -----------------------------------------------------------------------

## Architecture

``` text
                         User
                          |
             +------------+------------+
             |                         |
        Claude client             ClientFlow UI
             |                         |
       Remote MCP /mcp              REST /api
             |                         |
             +------------+------------+
                          |
                  Express backend
                  Authentication
                  Business services
                          |
                     MongoDB Atlas
```

-   **Claude** interprets the request and chooses an MCP tool.
-   **The MCP server** authenticates the request and exposes ClientFlow
    business operations.
-   **The REST API** serves the web application's account and workspace
    operations.
-   **MongoDB Atlas** stores application and business data.
-   **The web application** lets users inspect and manage saved records.

The ClientFlow application does not require an AI model API key or
perform AI inference. Users use their own Claude account for
conversational reasoning.

## Deployment

  -----------------------------------------------------------------------------------------
  Component                           URL
  ----------------------------------- -----------------------------------------------------
  ClientFlow web app                  https://clientflow-frontend-flame.vercel.app

  Backend health check                https://clientflow-api-w1nk.onrender.com/api/health

  Remote MCP endpoint                 https://clientflow-api-w1nk.onrender.com/mcp
  -----------------------------------------------------------------------------------------

The frontend is hosted on Vercel. The Express REST API and MCP endpoint
are hosted by Render. MongoDB Atlas provides database storage.

Open the backend health-check URL to check service availability and
database connectivity. A healthy response should indicate that the API
is running and MongoDB is connected.

**Hosting note:** The backend uses a free Render service. Free services
may spin down while idle, so the first request after inactivity can take
longer while the service starts.

## Run locally

### Prerequisites

-   Node.js 20 or later.
-   npm.
-   MongoDB Atlas or a local MongoDB instance.
-   Git.

### 1. Clone the repository

``` bash
git clone https://github.com/Nithinsai-tech/ClientFlow-Agency-Management.git
cd ClientFlow-Agency-Management
```

### 2. Install and configure the backend

``` bash
cd server
npm install
```

Create `server/.env` using `server/.env.example` as a reference.
Configure the MongoDB connection string, a strong JWT secret, the
frontend origin, and the backend port. Never commit this file.

Start the backend:

``` bash
npm run dev
```

The checked-in backend example configuration uses port `4000`.

### 3. Install and configure the frontend

Open a second terminal:

``` bash
cd client
npm install
```

Create `client/.env` with the local API URL:

``` env
VITE_API_URL=http://localhost:4000/api
```

Start the frontend:

``` bash
npm run dev
```

Vite prints the local development URL in the terminal (typically
`http://localhost:5173`).

### 4. Register and test

Open the local frontend, register an account, and sign in. Create a
client, project, and task to verify the web application flow. Then
generate an MCP token from the application's Settings page to connect a
Claude client.

**Configuration note:** The current frontend API client reads
`VITE_API_URL`. The checked-in `client/.env.example` currently names
`VITE_API_BASE_URL` instead. Use `VITE_API_URL` in your local `.env`, or
update the example file to match the application code before relying on
it.

## Environment variables

Never commit real credentials or place them in this README.

### Backend --- `server/.env`

  -------------------------------------------------------------------------
  Variable                Purpose                 Example
  ----------------------- ----------------------- -------------------------
  `MONGODB_URI`           MongoDB connection      `mongodb+srv://...`
                          string                  

  `JWT_SECRET`            Secret used to sign     Generate a long random
                          application JWTs        value

  `CLIENT_ORIGIN`         Allowed frontend origin `http://localhost:5173`
                          for CORS                

  `PORT`                  Backend listening port  `4000`
  -------------------------------------------------------------------------

Use the deployed frontend origin for `CLIENT_ORIGIN` in production. Set
production values in Render's environment settings, not in source
control.

### Frontend --- `client/.env`

  -----------------------------------------------------------------------------
  Variable                Purpose                 Example
  ----------------------- ----------------------- -----------------------------
  `VITE_API_URL`          Base URL of the backend `http://localhost:4000/api`
                          REST API                

  -----------------------------------------------------------------------------

For the deployed Vercel project, the production value is:

``` env
VITE_API_URL=https://clientflow-api-w1nk.onrender.com/api
```

Variables prefixed with `VITE_` are included in browser-side code. Only
put public configuration values there. Never put passwords, database
credentials, JWT signing secrets, or MCP bearer tokens in frontend
environment variables.

## Connect Claude

Each ClientFlow user should generate and use their own MCP token. A
token authorizes access as the user who generated it; do not share
tokens between users.

### 1. Generate an MCP token in ClientFlow

1.  Open https://clientflow-frontend-flame.vercel.app and sign in.
2.  Open **Settings**.
3.  Find the MCP integration section.
4.  Generate or rotate the MCP token.
5.  Copy and securely store the token when it is displayed. It may only
    be shown once.
6.  Never paste the token into GitHub, public documents, screenshots, or
    chat messages.

Rotating a token immediately invalidates the previous token. Update any
Claude connector that was using the old token.

### 2. Add the custom connector in Claude

1.  Open Claude's **Settings / Plugins / Connectors** area (menu wording
    can vary).

2.  Select **Add custom connector**.

3.  Enter the MCP server URL:

    ``` text
    https://clientflow-api-w1nk.onrender.com/mcp
    ```

4.  Select **API key** as the sign-in method if prompted.

5.  Paste the MCP token generated in ClientFlow.

6.  Set **Send as** to `Authorization: Bearer`.

7.  Add the connector and complete the connection flow.

8.  Review the available tools and permissions.

### 3. Verify the connection

Start a new Claude conversation and try this read-only request:

``` text
Use the ClientFlow MCP connector to call get_dashboard_summary.
Show my dashboard summary, including clients, projects, tasks,
overdue tasks, and recent activity. Do not modify any data.
```

Check that the returned information matches the signed-in user's
ClientFlow dashboard.

### 4. Example read-only request

``` text
Use the ClientFlow MCP connector to list my clients.
Do not create, update, or delete anything.
```

For write operations, describe the requested record clearly and ask
Claude to use the appropriate tool. Verify the result in the ClientFlow
web application.

## MCP tools

The remote MCP server exposes these 12 tools:

  -----------------------------------------------------------------------
  Tool                                Purpose
  ----------------------------------- -----------------------------------
  `create_client`                     Create a client for the
                                      authenticated user.

  `list_clients`                      List the authenticated user's
                                      clients.

  `update_client`                     Update a client owned by the
                                      authenticated user.

  `create_project`                    Create a project under a client
                                      owned by the authenticated user.

  `list_projects`                     List the authenticated user's
                                      projects.

  `get_project_details`               Retrieve a project and associated
                                      details.

  `update_project`                    Update a project owned by the
                                      authenticated user.

  `create_task`                       Create a task under a project owned
                                      by the authenticated user.

  `list_tasks`                        List the authenticated user's
                                      tasks.

  `update_task`                       Update a task owned by the
                                      authenticated user.

  `assign_task`                       Assign a task owned by the
                                      authenticated user to a team
                                      member.

  `get_dashboard_summary`             Retrieve the authenticated user's
                                      dashboard summary.
  -----------------------------------------------------------------------

All tools require authentication. Operations are designed to be scoped
to the authenticated ClientFlow user.

## Testing

The backend repository includes phase-specific test scripts:

``` bash
cd server
npm run test:phase1
npm run test:phase2
npm run test:phase3
```

During development, the MCP server was tested with MCP Inspector to
discover and invoke the 12 tools. Manual checks also covered
registration, login, client/project/task workflows, dashboard data, and
activity history.

Before a production release, repeat the critical workflows against the
deployed URLs. In particular, verify that two different ClientFlow
accounts cannot read or modify each other's records, and that rotating
one account's MCP token does not grant access to another account.

## Security

-   Keep `server/.env` and all real secrets out of version control.
-   Use a unique, strong `JWT_SECRET` in each environment.
-   Store database credentials only in backend hosting environment
    settings.
-   Treat MCP tokens as passwords. Generate one per user and rotate
    exposed tokens immediately.
-   Never put MCP tokens, JWT secrets, or database credentials in
    frontend `VITE_` variables.
-   Use HTTPS for deployed services.
-   Use non-sensitive sample data for demonstrations.
-   Review dependency audit reports and update vulnerable packages
    deliberately. Avoid forcing major dependency changes without
    testing.

## Project structure

``` text
ClientFlow-Agency-Management/
├── client/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── pages/
│   │   └── ...
│   ├── .env.example
│   ├── package.json
│   └── vercel.json
├── server/
│   ├── scripts/
│   ├── src/
│   ├── .env.example
│   └── package.json
└── .gitignore
```

------------------------------------------------------------------------

## Assignment submission checklist

The README documents the product and setup. It does not replace the
required assignment submission items:

-   A founder-style video of **five minutes or less**.
-   A publicly accessible live application URL.
-   The public MCP endpoint and simple Claude connection instructions.
-   Test login credentials for evaluators, if the application requires
    authentication.

Do not publish private account credentials or MCP tokens in this
repository. Share evaluator credentials only through the assignment's
designated submission channel.
