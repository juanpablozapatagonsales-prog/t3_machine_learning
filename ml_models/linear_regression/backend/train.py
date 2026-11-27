import joblib
from pathlib import Path
import numpy as np
import matplotlib.pyplot as plt
from sklearn.linear_model import LinearRegression
# predecir precios de viviendas segun la superficie en m2
# datos de entrenamiento X y Y
x = np.array([[70],[80],[90],[100],[110],[120],[130],[140],[150]]) # metros cuadrados de superficie
y = np.array([420000000,800000000,900000000,1500000000,1800000000,2100000000,2400000000,2700000000,3000000000]) # precios segun metros cuadrados
# entrenar el modelo de regresion lineal
model = LinearRegression()
model.fit(x,y)
# predicciones de prueba
# y_pred = model.predict(x)
# imprimir coeficientes del modelo
# print("Coeficiente de regresion:",model.coef_[0])
# print("Termino independiente:",model.intercept_)
# # graficar datos reales
# plt.scatter(x,y, color = "blue", label = "Datos Reales")
# # graficar la linea de regresion
# plt.plot(x,y_pred, color = "red", label = "Linea de regresion ")
# # agregar etiquetas y titulos
# plt.xlabel("superFicie (m2)")
# plt.ylabel("precio (COP)")
# plt.title ("Regresion lineal: Precio de viviendas segun la superficie (m2)")
# plt.legend()
# plt.grid(True)
# graficar la grafica de regresion
# plt.show()

# Guardar (serializar) el modelo entrenado en un archivo

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / 'model/linear_model.joblib'
MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
joblib.dump(model, MODEL_PATH)
