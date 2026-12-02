# API de detección facial

Backend HTTP con FastAPI y OpenCV. Las imágenes se reciben como `multipart/form-data`,
se procesan en memoria y se detectan rostros con Haar Cascade.
COMPUTER VISION
URL FRONTEND VERCEL: https://computervision-umber.vercel.app
URL BACKEND RENDER : https://t3-machine-learning.onrender.com/

## Estructura

```text
computer_vision/
├── app/
│   ├── __init__.py
│   ├── main.py
│   ├── schemas.py
│   └── vision.py
├── frontend/
│   ├── css/styles.css
│   ├── js/
│   │   ├── api.js
│   │   ├── app.js
│   │   ├── canvas.js
│   │   ├── camera.js
│   │   └── config.js
│   ├── package.json
│   ├── vite.config.mjs
│   ├── vercel.json
│   └── index.html
├── haarcascade_frontalface_default.xml
├── requirements.txt
└── README.md
```

El XML está junto al paquete `app` y se carga una sola vez al iniciar el servidor.
Para usar otro clasificador, configura `HAAR_CASCADE_PATH` con su ruta.

## Instalación y ejecución

Desde la raíz del repositorio, abre una terminal para la API:

```powershell
Set-Location .\ml_models\computer_vision
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:ALLOWED_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"
.\.venv\Scripts\python.exe -m app.main
```

La API queda disponible en `http://127.0.0.1:8000`; la documentación interactiva
está en `http://127.0.0.1:8000/docs`. `PORT` usa `8000` por defecto y
`ALLOWED_ORIGINS` contiene los orígenes permitidos separados por comas.

## Desplegar el backend en Render

El archivo `render.yaml` está en la raíz del repositorio y configura el servicio
gratuito con `Root Directory` `ml_models/computer_vision`, instalación desde
`requirements.txt`, inicio con `python -m app.main` y comprobación en `/health`.
Render proporciona `PORT`; en local, el servidor escucha en el puerto `8000`
por defecto.

En Render crea la variable `ALLOWED_ORIGINS` con los dominios separados por
comas, por ejemplo `http://localhost:5173,https://tu-frontend.vercel.app`.
Reemplaza el dominio de ejemplo por el dominio real de tu frontend. El archivo
`.env.example` contiene estos nombres y valores de referencia; Render no carga
ese archivo automáticamente.

## Probar con una imagen real

En PowerShell:

```powershell
curl.exe -X POST "http://127.0.0.1:8000/detect-faces" `
  -F "file=@C:\ruta\a\una-imagen.jpg"
```

Los parámetros opcionales son `scale_factor` (por defecto `1.1`),
`min_neighbors` (por defecto `5`), `min_width` y `min_height` (ambos por defecto
`40`). Por ejemplo, se pueden enviar como query string:

```powershell
curl.exe -X POST "http://127.0.0.1:8000/detect-faces?scale_factor=1.1&min_neighbors=5&min_width=40&min_height=40" `
  -F "file=@C:\ruta\a\una-imagen.jpg"
```

Respuesta esperada:

```json
{
  "count": 1,
  "image_width": 640,
  "image_height": 480,
  "faces": [{ "x": 180, "y": 72, "width": 126, "height": 126 }]
}
```

Los valores de ejemplo son ilustrativos y dependen de la imagen y los parámetros.
Se devuelve `400` para formatos no soportados o imágenes inválidas, `422` para
parámetros fuera de rango y `500` si el clasificador no está disponible.

## Ejecutar el frontend

Desde la carpeta del frontend, copia `.env.example` a `.env` y ejecuta:

```powershell
Set-Location .\ml_models\computer_vision\frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Abre la dirección que muestra Vite (por defecto `http://localhost:5173`).
`VITE_API_URL` indica la URL base de FastAPI y no debe llevar `/detect-faces`
al final. El backend permite solamente los orígenes indicados por
`ALLOWED_ORIGINS`; configúrala en el entorno del backend. En producción,
añade el dominio exacto del frontend desplegado.

Para revisar el código y preparar la versión de producción, ejecuta desde la
carpeta `frontend`:

```powershell
npm run build
```

## Desplegar el frontend en Vercel

La carpeta `frontend` es el proyecto independiente de Vite para Vercel. Configura
`VITE_API_URL` en el proyecto de Vercel con la URL HTTPS pública de la API
FastAPI. Añade también el dominio desplegado del frontend a `ALLOWED_ORIGINS`
del backend para permitir las solicitudes CORS.

Desde PowerShell, instala la CLI una vez y luego inicia sesión:

```powershell
npm install --global vercel
vercel login
Set-Location .\ml_models\computer_vision\frontend
vercel link
vercel env add VITE_API_URL production
npm install
npm run build
vercel --prod
```

Cuando la CLI solicite el valor de `VITE_API_URL`, introduce la URL base HTTPS
de FastAPI, sin añadir `/detect-faces`. Para publicar cambios posteriores,
ejecuta `vercel --prod` desde `frontend`.

## Detección con cámara

Con Uvicorn y Vite activos, abre el frontend desde `localhost` (contexto seguro
para `getUserMedia`) y elige **Cámara en vivo**.
Concede permiso al navegador; la lista de cámaras se actualizará con los nombres
disponibles. Selecciona la cámara o la preferencia frontal/trasera, ajusta FPS,
`scaleFactor`, `minNeighbors` y tamaño mínimo, y pulsa **Iniciar cámara**.

La cámara se captura en el navegador. El cliente reduce cada fotograma a un
máximo de 640 píxeles de ancho y lo envía como JPEG al mismo endpoint
`POST /detect-faces`; las solicitudes son secuenciales y no se acumulan si el
backend tarda. La cascada ya cargada por FastAPI procesa cada imagen y devuelve
las coordenadas para dibujarlas sobre el video. No se usa `VideoCapture` ni una
ventana gráfica en el servidor.

**Detener cámara** cancela la petición pendiente, para todas las pistas del
`MediaStream` y borra la vista de video. Cambiar al modo imagen y cerrar o
recargar la página también libera la cámara. **Capturar y descargar foto** guarda
un JPEG con las opciones visuales actuales; **Analizar captura como imagen**
la transfiere al flujo estático existente.

La API recibe los ajustes `scale_factor`, `min_neighbors`, `min_width` y
`min_height` como parámetros de consulta. Si el navegador no ofrece acceso a
cámara, no hay dispositivo o el permiso se deniega, la interfaz muestra un error
accesible y el modo de imagen sigue disponible.

## Errores comunes

- `No module named fastapi` o `No module named uvicorn`: instala dependencias
  con `.\.venv\Scripts\python.exe -m pip install -r requirements.txt` y ejecuta
  `.\.venv\Scripts\python.exe -m app.main` desde `computer_vision`.
- `ERR_CONNECTION_REFUSED`: el servidor indicado no está ejecutándose. Mantén
  abiertas las dos terminales: una para Uvicorn y otra para `npm run dev`.
- `WinError 10048` o “address already in use”: ya hay un proceso usando el
  puerto. No inicies otra copia; usa la instancia activa o detén la instancia
  anterior desde la terminal que la inició.
- `404` al abrir el frontend: inicia `npm run dev` desde la raíz del repositorio.
- Si no aparece la cámara, abre la página desde `localhost` o `127.0.0.1`,
  concede el permiso en el navegador y comprueba que otra aplicación no esté
  usando el dispositivo.

## Auditoría Lighthouse

Con ambos servidores activos, abre Chrome DevTools en la página del frontend,
selecciona Lighthouse y ejecuta una auditoría para móvil y otra para escritorio.
Para reducir interferencias, usa un perfil limpio o una ventana de incógnito sin
extensiones habilitadas. Los resultados pueden variar según el equipo, la red y
la disponibilidad del CDN; ningún puntaje específico se puede garantizar.
