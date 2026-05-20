# FastAPI Task Manager

A simple Task Manager web application built with FastAPI, SQLAlchemy, JWT authentication, bcrypt password hashing, and a minimal responsive HTML/CSS/JavaScript frontend. SQLite is used locally by default, and PostgreSQL is supported for deployment.

## Features

- User registration and login
- JWT-protected task API
- Create, list, view, complete/update, and delete tasks
- Users can only access their own tasks
- Pagination with `skip` and `limit`
- Filtering with `completed=true` or `completed=false`
- Minimal frontend served by FastAPI
- Pytest test suite
- Dockerfile and deployment-ready environment configuration

## Tech Stack

- FastAPI
- SQLAlchemy
- SQLite locally, PostgreSQL for deployment
- Pydantic
- Passlib bcrypt
- python-jose JWT
- Plain HTML, CSS, and JavaScript

## Project Structure

```text
backend/
  auth.py
  config.py
  database.py
  dependencies.py
  main.py
  models.py
  routes.py
  schemas.py
frontend/
  app.js
  index.html
  styles.css
tests/
  test_api.py
```

## Environment Variables

Copy `.env.example` to `.env` for local development:

```bash
SECRET_KEY=replace-with-a-long-random-secret
DATABASE_URL=sqlite:///./task_manager.db
ACCESS_TOKEN_EXPIRE_MINUTES=60
```

Do not commit `.env`.

For hosted PostgreSQL, set `DATABASE_URL` to the database connection string from your hosting provider:

```bash
DATABASE_URL=postgresql://username:password@host:5432/database_name
```

`postgres://...` URLs from hosting providers also work; the app converts them to the SQLAlchemy PostgreSQL driver format automatically.

## Run Locally

Create and activate a virtual environment:

```bash
python -m venv .venv
.venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the app:

```bash
uvicorn backend.main:app --reload
```

Open:

- Frontend: <http://127.0.0.1:8000>
- API docs: <http://127.0.0.1:8000/docs>
- Health check: <http://127.0.0.1:8000/health>

## API Endpoints

Authentication:

- `POST /register`
- `POST /login`

Tasks:

- `POST /tasks`
- `GET /tasks`
- `GET /tasks/{task_id}`
- `PUT /tasks/{task_id}`
- `DELETE /tasks/{task_id}`

Task list query parameters:

- `skip`: number of records to skip, default `0`
- `limit`: number of records to return, default `10`, max `100`
- `completed`: optional `true` or `false`

## Run Tests

```bash
pytest
```

## Docker

Build the image:

```bash
docker build -t fastapi-task-manager .
```

Run the container:

```bash
docker run -p 8000:8000 --env-file .env fastapi-task-manager
```

## Deployment

This project is ready for Render or Railway.

For Render:

1. Push this repository to GitHub.
2. Create a new Web Service from the GitHub repository.
3. Use Docker deployment or set the start command to:

   ```bash
   uvicorn backend.main:app --host 0.0.0.0 --port $PORT
   ```

4. Create or attach a PostgreSQL database.
5. Add environment variables:
   - `SECRET_KEY`
   - `DATABASE_URL` using the PostgreSQL internal connection string
   - `ACCESS_TOKEN_EXPIRE_MINUTES`
6. Deploy and confirm:
   - `/` loads the frontend
   - `/docs` loads the API docs
   - register, login, create, complete, and delete task flows work

For production, use a strong `SECRET_KEY` and PostgreSQL so data survives app restarts and redeploys. SQLite remains the default for quick local development.

## Submission Links

- GitHub repository: https://github.com/MORWINS07/Task_Manager
- Live deployment: https://fastapi-task-manager-mwqh.onrender.com/
