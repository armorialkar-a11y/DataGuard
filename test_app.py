from io import BytesIO
from fastapi.testclient import TestClient
from openpyxl import Workbook
from app import app, FIELDS

client = TestClient(app)
header = ",".join(FIELDS) + "\n"
line = "2026-11-01,VK,Test,100,1000,40,2,500\n"

def test_demo():
    data = client.get("/api/demo").json()
    assert len(data) == 9 and sum(r["spend"] for r in data) == 121000

def test_csv():
    data = client.post("/api/import/csv", content=header + line * 2).json()
    assert len(data) == 1 and data[0]["leads"] == 4

def test_invalid():
    for body in ("bad", header + line.replace("100,", "-1,"), header + line.replace("11-01","11-40")):
        assert client.post("/api/import/csv", content=body).status_code == 422

def test_excel():
    book = Workbook()
    book.active.append(FIELDS)
    book.active.append(line.strip().split(","))
    buf = BytesIO()
    book.save(buf)
    assert client.post("/api/import/xlsx", content=buf.getvalue()).json()[0]["revenue"] == 500

def test_size():
    assert client.post("/api/import/csv", content=b" " * 2000001).status_code == 413
