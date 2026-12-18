from datetime import date
from typing import Optional
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session
from database import Base, engine, get_db
from models import User, Task
from auth import hash_password, verify_password, create_access_token, get_current_user
import os

Base.metadata.create_all(bind=engine)
app = FastAPI(title="TaskFlow API", version="1.0.0")
app.add_middleware(
    CORSMiddleware, allow_origins=["http://127.0.0.1:8000", "http://localhost:8000"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"]
)

class RegisterInput(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

class LoginInput(BaseModel):
    email: EmailStr
    password: str

class TaskInput(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=2000)
    priority: str = "Medium"
    status: str = "Pending"
    due_date: Optional[date] = None

def task_output(task):
    return {"id": task.id, "title": task.title, "description": task.description or "",
            "priority": task.priority, "status": task.status,
            "due_date": task.due_date.isoformat() if task.due_date else None}

@app.get("/api/health")
def health():
    return {"status": "ok", "message": "TaskFlow API is running"}

@app.post("/api/register", status_code=status.HTTP_201_CREATED)
def register(data: RegisterInput, db: Session = Depends(get_db)):
    email = data.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    user = User(name=data.name.strip(), email=email, password_hash=hash_password(data.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"message": "Account created successfully."}

@app.post("/api/login")
def login(data: LoginInput, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email.lower().strip()).first()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password.")
    return {"access_token": create_access_token(user.id), "token_type": "bearer",
            "name": user.name, "email": user.email}

@app.get("/api/me")
def me(user: User = Depends(get_current_user)):
    return {"id": user.id, "name": user.name, "email": user.email}

@app.get("/api/tasks")
def list_tasks(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    tasks = db.query(Task).filter(Task.owner_id == user.id).order_by(Task.id.desc()).all()
    return [task_output(t) for t in tasks]

@app.post("/api/tasks", status_code=status.HTTP_201_CREATED)
def create_task(data: TaskInput, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if data.priority not in ["Low", "Medium", "High"] or data.status not in ["Pending", "In Progress", "Completed"]:
        raise HTTPException(status_code=422, detail="Invalid priority or status.")
    task = Task(**data.model_dump(), owner_id=user.id)
    db.add(task)
    db.commit()
    db.refresh(task)
    return task_output(task)

@app.put("/api/tasks/{task_id}")
def update_task(task_id: int, data: TaskInput, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = db.query(Task).filter(Task.id == task_id, Task.owner_id == user.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    if data.priority not in ["Low", "Medium", "High"] or data.status not in ["Pending", "In Progress", "Completed"]:
        raise HTTPException(status_code=422, detail="Invalid priority or status.")
    for key, value in data.model_dump().items():
        setattr(task, key, value)
    db.commit()
    db.refresh(task)
    return task_output(task)

@app.delete("/api/tasks/{task_id}")
def delete_task(task_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = db.query(Task).filter(Task.id == task_id, Task.owner_id == user.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    db.delete(task)
    db.commit()
    return {"message": "Task deleted successfully."}

FRONTEND = os.path.join(os.path.dirname(__file__), "..", "frontend")
app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND, "assets")), name="assets")

@app.get("/")
def home():
    return FileResponse(os.path.join(FRONTEND, "index.html"))
