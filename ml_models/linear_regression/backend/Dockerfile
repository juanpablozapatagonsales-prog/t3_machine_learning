FROM python:3.10-slim
WORKDIR /backend
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
# entrena y genera el artefacto en build
RUN python train.py
EXPOSE 8000
CMD ["sh" , "main:app", "--host", "0.0.0.0", "--port", "8000"]
