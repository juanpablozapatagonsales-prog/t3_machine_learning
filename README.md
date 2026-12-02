# Machine Learning

Repositorio de prácticas de carga de datos y aprendizaje automático en Python.
Incluye notebooks y aplicaciones con FastAPI, Django, Streamlit, Telegram y Vite.

## URLs de despliegue

### Computer vision

- Frontend en Vercel: [https://computervision-umber.vercel.app](https://computervision-umber.vercel.app)
- API en Render: [https://t3-machine-learning.onrender.com/](https://t3-machine-learning.onrender.com/)

### Regresión lineal

- Frontend Django: pendiente; no hay URL pública registrada en los archivos.
- API FastAPI: pendiente; no hay URL pública registrada en los archivos.

### Chatbot

- Bot de Telegram: pendiente; no hay nombre de usuario ni URL pública registrados en el código.

### Random forest

- Aplicación Streamlit: pendiente; no hay URL pública registrada en los archivos.

### Carga de datos

- No hay un servicio desplegado ni una URL pública registrada; contiene notebooks locales.

Las URLs de computer vision aparecen en el README de ese módulo. Su disponibilidad
no se comprobó.

## Estructura

```text
data_load/                              Notebooks y archivos de ventas.
ml_models/
├── chatbot/                            Bot de Telegram.
├── computer_vision/
│   ├── app/                            API FastAPI y procesamiento OpenCV.
│   └── frontend/                       Interfaz JavaScript con Vite.
├── linear_regression/
│   ├── backend/                        API FastAPI y modelo de regresión.
│   └── frontend/                       Interfaz Django.
└── randomforest/
    ├── data/                           Dataset generado para entrenamiento.
    └── models/                         Modelo Random Forest serializado.
```

## Carga de datos

`data_load/1.load_excel.ipynb` lee el archivo de ventas en Excel y contiene
operaciones de limpieza, codificación, escalado y sobremuestreo. `2.load_csv.ipynb`
lee el archivo CSV de ventas. Los notebooks `3.load_api.ipynb` y
`3.load_webscraping.ipynb` están vacíos.

Tecnologías: Jupyter, pandas, openpyxl, scikit-learn e imbalanced-learn.
No hay `requirements.txt` ni variables de entorno para esta carpeta.

En PowerShell, desde la raíz:

```powershell
Set-Location .\data_load
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install jupyter pandas openpyxl scikit-learn imbalanced-learn
.\.venv\Scripts\python.exe -m jupyter notebook .\1.load_excel.ipynb
```

Para abrir el notebook CSV, ejecútalo desde el mismo directorio:

```powershell
.\.venv\Scripts\python.exe -m jupyter notebook .\2.load_csv.ipynb
```

Los archivos usados por esos notebooks están en `data_load/data/`.

## Chatbot

`ml_models/chatbot/bot.py` implementa un bot de Telegram con respuestas por
reglas, botones y comandos para ayuda, chistes y hora. No expone una API HTTP.

Tecnologías: Python, pyTelegramBotAPI y python-dotenv. No hay `.env.example`.
El código requiere `TELEGRAM_TOKEN`; se puede proporcionar como variable de
entorno o en un archivo `.env` dentro de `ml_models/chatbot/`.

En PowerShell:

```powershell
Set-Location .\ml_models\chatbot
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:TELEGRAM_TOKEN = Read-Host "Token de Telegram"
.\.venv\Scripts\python.exe .\bot.py
```

## Computer vision

El backend recibe imágenes y detecta rostros con OpenCV Haar Cascade. El
clasificador se encuentra en `ml_models/computer_vision/`. El frontend permite
subir imágenes y usar la cámara del navegador.

Tecnologías: FastAPI, Uvicorn, NumPy, OpenCV headless, JavaScript y Vite.
Las dependencias Python están fijadas en `requirements.txt`. El frontend usa
Vite `^7.3.1`.

### Backend local

En PowerShell, desde la raíz:

```powershell
Set-Location .\ml_models\computer_vision
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:ALLOWED_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"
.\.venv\Scripts\python.exe -m app.main
```

El backend escucha en `PORT`; si no se define, usa `8000`.

### Frontend local

En otra terminal, desde la raíz:

```powershell
Set-Location .\ml_models\computer_vision\frontend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm install
npm run dev
```

La variable `VITE_API_URL` contiene la URL base del backend. El archivo
`ml_models/computer_vision/frontend/.env.example` da como ejemplo
`http://localhost:8000`. La cámara requiere localhost o HTTPS.

También existe un `package.json` en la raíz que apunta al mismo frontend por
medio de `vite.config.mjs`. Para usar esos scripts desde la raíz:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm install
npm run dev
```

### Endpoints

- `GET /health`: devuelve `{"status":"ok"}`.
- `POST /detect-faces`: recibe un archivo de imagen multipart y devuelve el
  número de rostros, las dimensiones de la imagen y las coordenadas de cada
  rostro.

Variables de `ml_models/computer_vision/.env.example`:

- `PORT`: puerto del servidor; Render lo proporciona y localmente el código usa
  `8000` si no está definido.
- `ALLOWED_ORIGINS`: orígenes permitidos para CORS, separados por comas.

Variable de `ml_models/computer_vision/frontend/.env.example`:

- `VITE_API_URL`: URL base de la API FastAPI.

## Regresión lineal

`ml_models/linear_regression/backend/` contiene una API FastAPI que carga un
modelo de regresión lineal guardado en `model/linear_model.joblib`. La interfaz
en Django envía la superficie del inmueble a esa API y muestra el precio
estimado en COP.

Tecnologías del backend: FastAPI, Pydantic, scikit-learn, joblib, NumPy,
Matplotlib y Uvicorn. Tecnologías del frontend: Django, SQLite, requests,
Gunicorn y WhiteNoise. Los dos `requirements.txt` existen, pero no fijan
versiones.

Inicia el backend en una terminal:

```powershell
Set-Location .\ml_models\linear_regression\backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8001
```

Inicia Django en otra terminal:

```powershell
Set-Location .\ml_models\linear_regression\frontend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py runserver 8000
```

La página de Django está en `/`. La API ofrece `POST /predecir`; recibe
`superficie_m2` como número positivo y devuelve `superficie_m2` y
`precio_estimado_cop`.

No hay `.env.example`. El código de Django lee `BACKEND_URL` y, si no se define,
usa `http://localhost:8001`.

## Random forest

`ml_models/randomforest/1.Crear_dataset.py` genera un CSV sintético con cinco
clases. `2.Entrenar_modelo.py` entrena un `RandomForestClassifier` y guarda el
modelo. `3.Predecir_enfermedad.py` carga ese modelo y presenta un formulario
Streamlit con 34 variables.

Tecnologías: Streamlit, pandas, NumPy, scikit-learn, joblib y Plotly. Las
dependencias están en `requirements.txt`, sin versiones fijadas. El código no
lee variables de entorno.

En PowerShell, desde la raíz:

```powershell
Set-Location .\ml_models\randomforest
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe .\1.Crear_dataset.py
.\.venv\Scripts\python.exe .\2.Entrenar_modelo.py
.\.venv\Scripts\python.exe -m streamlit run .\3.Predecir_enfermedad.py
```

## Despliegue

### Computer vision

Render usa el `render.yaml` de la raíz:

- Root Directory: `ml_models/computer_vision`
- Build Command: `pip install -r requirements.txt`
- Start Command: `python -m app.main`
- Health Check Path: `/health`

Vercel usa `ml_models/computer_vision/frontend/vercel.json`. La raíz del
proyecto Vercel es `ml_models/computer_vision/frontend`.

- Build Command: `npm run build`
- Output Directory: `dist`

### Otros módulos

Los dos Dockerfiles de regresión lineal definen imágenes para el backend y
Django. No hay configuración de Render ni una URL pública registrada para ese
módulo. Django permite como origen CSRF el patrón `https://*.up.railway.app`,
pero no hay configuración de Railway que confirme un despliegue.

No hay configuración de despliegue ni URL pública registrada para el chatbot,
random forest o `data_load`.

## Versiones declaradas

- Python no tiene una versión global fijada. Los Dockerfiles de regresión lineal
  usan `python:3.10-slim` para la API y `python:3.11-slim` para Django. Los demás
  módulos no declaran una versión de Python.
- Node no tiene versión fijada en los archivos del repositorio. Los dos
  `package.json` declaran Vite `^7.3.1`.

## Autor

Juan Pablo Zapata González
