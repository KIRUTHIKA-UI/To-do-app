# TaskFlow — Full Stack Task Management Application

A responsive task manager with account registration/login, per-user authorization, task CRUD, search, filters, status tracking, priority and due dates.

## Stack
- Frontend: HTML, CSS, JavaScript
- Backend: Python, FastAPI, SQLAlchemy
- Database: SQLite (created automatically as `backend/taskflow.db`)
- Authentication: JWT bearer tokens; passwords stored as salted PBKDF2-SHA256 hashes

## Requirements
- Python 3.10+
- Internet is not required after Python dependencies are installed.

## Run on Windows (VS Code terminal)
1. Open this project folder in VS Code.
2. Open Terminal → New Terminal.
3. Run:

   ```powershell
   cd backend
   py -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   uvicorn main:app --reload
   ```

4. Open **http://127.0.0.1:8000** in your browser.
5. Create an account, sign in, and start adding tasks.
6. API documentation: **http://127.0.0.1:8000/docs**

## Implemented features
- Register and sign in
- JWT-protected API endpoints
- Users can only view, edit or delete their own tasks
- Create, list, update and delete tasks
- Pending / In Progress / Completed statuses
- Low / Medium / High priorities and due dates
- Search, status filters, sorting and dashboard counts
- Responsive desktop and mobile layout
- Persistent database storage

## Notes
- The database is local to the machine running the backend. The app is not publicly hosted.
- This starter project uses SQLite to make local setup simple; SQLite is a real relational database. PostgreSQL can be configured later if your internship specifically requires it.
- WebSocket updates are not included because they were listed as optional. The UI refreshes after each API action.
- Before public deployment, set a strong random `TASKFLOW_SECRET` environment variable, configure allowed origins, use HTTPS, and review production security settings.
