"""DataGuard — импорт рекламных отчётов без сохранения пользовательских файлов."""
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile, BadZipFile

import pandas as pd
from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent
app = FastAPI(title="DataGuard")
NUM = ["spend", "impressions", "clicks", "leads", "revenue"]
FIELDS = ["date", "channel", "campaign", *NUM]
LIMIT = 2_000_000


def parse(raw: bytes, ext: str):
    if len(raw) > LIMIT:
        raise ValueError("Файл больше 2 МБ")
    if ext == "xlsx":
        with ZipFile(BytesIO(raw)) as archive:
            if sum(f.file_size for f in archive.infolist()) > 16_000_000:
                raise ValueError("Слишком большой Excel после распаковки")
        book = load_workbook(BytesIO(raw), read_only=True, data_only=True)
        try:
            sheet = book.worksheets[0]
            if (sheet.max_column or 0) > 64 or (sheet.max_row or 0) > 10001:
                raise ValueError("Лимит Excel — 64 столбца и 10 000 строк данных")
            rows = sheet.iter_rows(values_only=True, max_col=64, max_row=10002)
            header = next(rows)
            df = pd.DataFrame(rows, columns=header).dropna(how="all")
        finally:
            book.close()
    elif ext == "csv":
        sep = ";" if b";" in raw.partition(b"\n")[0] else ","
        df = pd.read_csv(BytesIO(raw), sep=sep, encoding="utf-8-sig", nrows=10001,
                         keep_default_na=False, dtype=str, index_col=False)
    else:
        raise ValueError("Выберите CSV или XLSX")
    if df.empty or len(df) > 10000:
        raise ValueError("Нужно от 1 до 10 000 строк данных")
    missing = set(FIELDS) - set(df.columns)
    if missing:
        raise ValueError("Нет колонок: " + ", ".join(sorted(missing)))
    if any(list(df.columns).count(k) != 1 for k in FIELDS):
        raise ValueError("Повторяются названия колонок")
    df = df[FIELDS].copy()
    dates = pd.to_datetime(df.date, format="%Y-%m-%d", errors="coerce")
    if dates.isna().any():
        raise ValueError("Проверьте даты. Формат — ГГГГ-ММ-ДД")
    df["date"] = dates.dt.strftime("%Y-%m-%d")
    for key in ("channel", "campaign"):
        df[key] = df[key].fillna("").astype(str).str.strip()
        if not df[key].str.len().between(1, 100).all():
            raise ValueError(f"{key} — от 1 до 100 символов")
    for key in NUM:
        v = pd.to_numeric(df[key].astype(str).str.replace(",", ".", regex=False), errors="coerce")
        ok = v.between(0, 1e10) & v.notna()
        if key in ("impressions", "clicks", "leads"):
            ok &= v.mod(1).eq(0)
        else:
            ok &= v.round(2).eq(v)
        if not ok.all():
            raise ValueError(f"Проверьте {key}, запись {int((~ok).to_numpy().argmax()) + 1}")
        df[key] = v
    return df.groupby(FIELDS[:3], as_index=False)[NUM].sum().to_dict("records")


@app.get("/api/demo")
def demo():
    return parse((ROOT / "demo.csv").read_bytes(), "csv")


@app.get("/api/template")
def template():
    return FileResponse(ROOT / "demo.csv", filename="demo.csv")


@app.post("/api/import/{ext}")
async def upload(ext: str, request: Request):
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > LIMIT:
            raise HTTPException(413, "Файл больше 2 МБ")
        raw.extend(chunk)
    try:
        return await run_in_threadpool(parse, bytes(raw), ext)
    except (BadZipFile, UnicodeError, StopIteration, IndexError, KeyError, OSError):
        raise HTTPException(422, "Проверьте файл и кодировку UTF-8") from None
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from None
    except Exception:
        raise HTTPException(422, "Не удалось прочитать таблицу") from None


if (ROOT / "dist").exists():
    app.mount("/", StaticFiles(directory=ROOT / "dist", html=True))
