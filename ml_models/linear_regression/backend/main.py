from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
import joblib
import numpy as np
from fastapi.middleware.cors import CORSMiddleware
BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "model" / "linear_model.joblib"
ml_models: dict = {}
@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        ml_models["vivienda"] = joblib.load(MODEL_PATH)
    except Exception as e:
        raise RuntimeError(f"No se pudo cargar el modelo en {MODEL_PATH}: {e}")
    yield
    ml_models.clear()
app = FastAPI(title="Predicción Precio Vivienda", lifespan=lifespan)
class ViviendaEntrada(BaseModel):
    superficie_m2: float = Field(..., gt=0, description="Superficie en metros cuadrados")
@app.post("/predecir")
async def predecir(datos: ViviendaEntrada):
    modelo = ml_models.get("vivienda")
    if modelo is None:
        raise HTTPException(status_code=500, detail="Modelo no disponible.")
    entrada = np.array([[datos.superficie_m2]])
    prediccion = float(modelo.predict(entrada)[0])
    return {
        "superficie_m2": datos.superficie_m2,
        "precio_estimado_cop": round(prediccion, 2),
    }

app.add_middleware(CORSMiddleware, allow_origins=["*"],
    allow_methods=["*"], allow_headers=["*"])
