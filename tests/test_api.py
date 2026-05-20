import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.database import Base, get_db
from backend.main import app


TEST_DATABASE_URL = "sqlite://"
engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(autouse=True)
def reset_database():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    app.dependency_overrides[get_db] = override_get_db
    yield
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client():
    return TestClient(app)


def register(client, username="alice", password="secret123"):
    return client.post("/register", json={"username": username, "password": password})


def login(client, username="alice", password="secret123"):
    return client.post("/login", data={"username": username, "password": password})


def auth_headers(client, username="alice", password="secret123"):
    register(client, username, password)
    response = login(client, username, password)
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def create_task(client, headers, title="Task", description="Details"):
    return client.post(
        "/tasks",
        json={"title": title, "description": description},
        headers=headers,
    )


def test_register_user(client):
    response = register(client)

    assert response.status_code == 201
    assert response.json()["username"] == "alice"
    assert "hashed_password" not in response.json()


def test_duplicate_registration_fails(client):
    register(client)
    response = register(client)

    assert response.status_code == 400


def test_login_success_and_failure(client):
    register(client)

    success = login(client)
    failure = login(client, password="wrong-password")

    assert success.status_code == 200
    assert success.json()["token_type"] == "bearer"
    assert success.json()["access_token"]
    assert failure.status_code == 401


def test_create_task_requires_auth(client):
    response = client.post("/tasks", json={"title": "No auth"})

    assert response.status_code == 401


def test_create_and_get_task(client):
    headers = auth_headers(client)
    created = create_task(client, headers, "Write API", "Use FastAPI")

    response = client.get(f"/tasks/{created.json()['id']}", headers=headers)

    assert created.status_code == 201
    assert response.status_code == 200
    assert response.json()["title"] == "Write API"


def test_users_only_see_their_own_tasks(client):
    alice_headers = auth_headers(client, "alice", "secret123")
    bob_headers = auth_headers(client, "bob", "secret123")
    alice_task = create_task(client, alice_headers, "Alice task")
    create_task(client, bob_headers, "Bob task")

    alice_list = client.get("/tasks", headers=alice_headers)
    bob_get_alice_task = client.get(
        f"/tasks/{alice_task.json()['id']}",
        headers=bob_headers,
    )

    assert alice_list.status_code == 200
    assert len(alice_list.json()) == 1
    assert alice_list.json()[0]["title"] == "Alice task"
    assert bob_get_alice_task.status_code == 404


def test_update_task_completed(client):
    headers = auth_headers(client)
    task = create_task(client, headers)

    response = client.put(
        f"/tasks/{task.json()['id']}",
        json={"completed": True},
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["completed"] is True


def test_delete_task(client):
    headers = auth_headers(client)
    task = create_task(client, headers)

    deleted = client.delete(f"/tasks/{task.json()['id']}", headers=headers)
    fetched = client.get(f"/tasks/{task.json()['id']}", headers=headers)

    assert deleted.status_code == 204
    assert fetched.status_code == 404


def test_filter_completed(client):
    headers = auth_headers(client)
    open_task = create_task(client, headers, "Open").json()
    done_task = create_task(client, headers, "Done").json()
    client.put(f"/tasks/{done_task['id']}", json={"completed": True}, headers=headers)

    completed = client.get("/tasks?completed=true", headers=headers)
    open_items = client.get("/tasks?completed=false", headers=headers)

    assert [task["id"] for task in completed.json()] == [done_task["id"]]
    assert [task["id"] for task in open_items.json()] == [open_task["id"]]


def test_pagination(client):
    headers = auth_headers(client)
    for index in range(3):
        create_task(client, headers, f"Task {index}")

    first_page = client.get("/tasks?skip=0&limit=2", headers=headers)
    second_page = client.get("/tasks?skip=2&limit=2", headers=headers)

    assert first_page.status_code == 200
    assert len(first_page.json()) == 2
    assert len(second_page.json()) == 1
