"""Backend API tests for VulnAssist."""
import os
import time
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://evidenceai-4.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@vulnassist.io"
ADMIN_PASS = "Admin@12345"


@pytest.fixture(scope="session")
def admin_token():
    r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASS})
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="session")
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


@pytest.fixture(scope="session")
def demo_finding_id(admin_headers):
    r = requests.post(f"{API}/findings/demo/create", headers=admin_headers)
    assert r.status_code in (200, 201), r.text
    data = r.json()
    fid = data.get("finding_id") or data.get("id")
    assert fid, f"no finding_id in {data}"
    return fid


@pytest.fixture(scope="session")
def user2():
    import uuid
    email = f"TEST_user_{uuid.uuid4().hex[:8]}@example.com"
    r = requests.post(f"{API}/auth/register", json={"name": "TestUser", "email": email, "password": "Password@123"})
    assert r.status_code in (200, 201), r.text
    tok = r.json()["token"]
    return {"email": email, "token": tok, "headers": {"Authorization": f"Bearer {tok}"}}


# ---------- Auth ----------
class TestAuth:
    def test_login_admin(self, admin_token):
        assert admin_token

    def test_login_invalid(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"})
        assert r.status_code in (400, 401)

    def test_me(self, admin_headers):
        r = requests.get(f"{API}/auth/me", headers=admin_headers)
        assert r.status_code == 200
        assert r.json()["email"] == ADMIN_EMAIL

    def test_me_no_auth(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code in (401, 403)


# ---------- Findings ----------
class TestFindings:
    def test_dashboard_stats(self, admin_headers):
        r = requests.get(f"{API}/findings/dashboard/stats", headers=admin_headers)
        assert r.status_code == 200
        assert "total" in r.json() or isinstance(r.json(), dict)

    def test_demo_create(self, admin_headers, demo_finding_id):
        fid = demo_finding_id
        g = requests.get(f"{API}/findings/{fid}", headers=admin_headers)
        assert g.status_code == 200, g.text
        assert g.json().get("status") == "analyzed"

    def test_list_findings(self, admin_headers):
        r = requests.get(f"{API}/findings", headers=admin_headers)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_tenant_isolation(self, admin_headers, user2, demo_finding_id):
        # user2 shouldn't be able to GET admin's finding by id
        r = requests.get(f"{API}/findings/{demo_finding_id}", headers=user2["headers"])
        assert r.status_code == 404, f"expected 404, got {r.status_code}"


# ---------- Report ----------
class TestReport:
    def test_generate_report(self, admin_headers, demo_finding_id):
        fid = demo_finding_id
        r = requests.post(f"{API}/findings/{fid}/report", headers=admin_headers, timeout=120)
        assert r.status_code == 200, r.text
        assert "report" in r.json() or "title" in r.json() or isinstance(r.json(), dict)

    def test_quality_check(self, admin_headers, demo_finding_id):
        fid = demo_finding_id
        r = requests.post(f"{API}/findings/{fid}/report/quality-check", headers=admin_headers, timeout=120)
        assert r.status_code == 200
        j = r.json()
        assert "score" in j or "checklist" in j

    @pytest.mark.parametrize("fmt", ["md", "pdf", "txt", "json"])
    def test_export(self, admin_headers, demo_finding_id, fmt):
        fid = demo_finding_id
        r = requests.get(f"{API}/findings/{fid}/report/export?format={fmt}", headers=admin_headers, timeout=60)
        assert r.status_code == 200, f"{fmt}: {r.status_code}"
        assert len(r.content) > 10


# ---------- KB / Settings / Chat ----------
class TestMisc:
    def test_kb_list(self, admin_headers):
        r = requests.get(f"{API}/kb", headers=admin_headers)
        assert r.status_code == 200
        assert isinstance(r.json(), list) and len(r.json()) > 0

    def test_settings_get(self, admin_headers):
        r = requests.get(f"{API}/settings", headers=admin_headers)
        assert r.status_code == 200

    def test_settings_update(self, admin_headers):
        r = requests.put(f"{API}/settings", headers=admin_headers,
                         json={"author_name": "Admin Tester", "contact": "test@x.com", "retention_days": 30})
        assert r.status_code == 200

    def test_export_data(self, admin_headers):
        r = requests.get(f"{API}/account/export", headers=admin_headers)
        assert r.status_code == 200

    def test_chat(self, admin_headers):
        # create session
        r = requests.post(f"{API}/chat/sessions", headers=admin_headers, json={"title": "test"})
        assert r.status_code in (200, 201), r.text
        sid = r.json().get("id") or r.json().get("session_id")
        if not sid:
            pytest.skip("no session id")
        r2 = requests.post(f"{API}/chat/sessions/{sid}/message",
                           headers=admin_headers, json={"content": "What is XSS?"}, timeout=90)
        assert r2.status_code == 200, r2.text
