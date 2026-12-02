import html
import os
import random
import re
import time
import unicodedata
from datetime import datetime

import telebot
from dotenv import load_dotenv
from telebot import types

load_dotenv()
TOKEN = os.getenv("TELEGRAM_TOKEN")
if not TOKEN:
    raise SystemExit("Falta TELEGRAM_TOKEN en el archivo .env")

bot = telebot.TeleBot(TOKEN, parse_mode="HTML")
nombres = {}  # chat_id -> nombre del usuario

CHISTES = [
    "¿Por qué los programadores confunden Halloween con Navidad? Porque OCT 31 = DEC 25 🎃",
    "Un SQL entra a un bar, se acerca a dos mesas y pregunta: ¿puedo unirme? 🍻",
    "¿Cuál es el animal más antiguo? La cebra, porque está en blanco y negro 🦓",
    "Mi código funciona y no sé por qué. Mi código no funciona y tampoco sé por qué 😅",
]
DATOS = [
    "El primer bug informático fue una polilla real atrapada en un computador en 1947 🪲",
    "Python se llama así por el grupo de comedia Monty Python, no por la serpiente 🐍",
    "El primer sitio web de la historia sigue en línea 🌐",
]
FALLBACK = [
    "Mmm, no estoy seguro de entenderte 🤔 ¿me lo cuentas de otra forma?",
    "Todavía estoy aprendiendo 😅 prueba con /ayuda para ver qué sé hacer.",
    "Interesante... cuéntame más 👀",
]


def limpiar(texto):
    """Minúsculas y sin tildes, para comparar más fácil."""
    texto = unicodedata.normalize("NFD", texto.lower())
    return "".join(c for c in texto if unicodedata.category(c) != "Mn")


def coincide(claves, t, palabras):
    return any((k in t) if " " in k else (k in palabras) for k in claves)


def menu():
    m = types.InlineKeyboardMarkup(row_width=2)
    m.add(
        types.InlineKeyboardButton("😂 Chiste", callback_data="chiste"),
        types.InlineKeyboardButton("🕒 Hora", callback_data="hora"),
        types.InlineKeyboardButton("💡 Dato curioso", callback_data="dato"),
        types.InlineKeyboardButton("❓ Ayuda", callback_data="ayuda"),
    )
    return m


def escribir(chat_id, texto, markup=None):
    """Muestra 'escribiendo...' y espera un poco, como una persona."""
    bot.send_chat_action(chat_id, "typing")
    time.sleep(min(0.6 + len(texto) * 0.02, 2.5))
    bot.send_message(chat_id, texto, reply_markup=markup)


def nombre_de(chat_id):
    n = nombres.get(chat_id)
    return f" {html.escape(n)}" if n else ""


def ejecutar(chat_id, accion):
    if accion == "chiste":
        escribir(chat_id, random.choice(CHISTES), menu())
    elif accion == "dato":
        escribir(chat_id, "💡 " + random.choice(DATOS), menu())
    elif accion == "hora":
        ahora = datetime.now().strftime("%I:%M %p")
        escribir(chat_id, f"🕒 Son las <b>{ahora}</b>", menu())
    elif accion == "ayuda":
        escribir(
            chat_id,
            "Puedo:\n• Contarte chistes 😂\n• Decirte la hora 🕒\n"
            "• Darte datos curiosos 💡\n• Recordar tu nombre (dime «me llamo ...»)\n\n"
            "O simplemente conversa conmigo.",
            menu(),
        )


def generar_respuesta(chat_id, texto):
    t = limpiar(texto)
    palabras = set(re.findall(r"\w+", t))

    # Aprender el nombre
    m = re.search(
        r"(?:me llamo|mi nombre es)\s+([A-Za-zÁÉÍÓÚáéíóúÑñ]+)", texto, re.IGNORECASE
    )
    if m:
        nombres[chat_id] = m.group(1).capitalize()
        return f"¡Mucho gusto, <b>{html.escape(nombres[chat_id])}</b>! 😄 Ya no se me olvida."

    if coincide(["hola", "buenas", "hey", "buenos dias", "buenas tardes", "buenas noches"], t, palabras):
        return random.choice([
            f"¡Hola{nombre_de(chat_id)}! 👋 ¿Cómo estás?",
            f"¡Hey{nombre_de(chat_id)}! Qué bueno verte por aquí 😊",
        ])
    if coincide(["como estas", "como te va", "que tal"], t, palabras):
        return "¡Muy bien, gracias por preguntar! 😄 ¿Y tú, cómo vas?"
    if coincide(["bien", "genial", "excelente", "feliz"], t, palabras):
        return "¡Me alegra mucho! 🎉"
    if coincide(["mal", "triste", "cansado", "estresado"], t, palabras):
        return f"Uf, lo siento{nombre_de(chat_id)} 😔 Aquí estoy si quieres desahogarte, o puedo contarte un chiste."
    if coincide(["gracias", "muchas gracias"], t, palabras):
        return "¡De nada! 😊"
    if coincide(["quien eres", "como te llamas", "tu nombre"], t, palabras):
        return "Soy un chatbot hecho en Python 🐍 y estoy aprendiendo contigo."
    if coincide(["chiste", "chistoso", "hazme reir"], t, palabras):
        return random.choice(CHISTES)
    if coincide(["hora", "que hora es"], t, palabras):
        return f"🕒 Son las {datetime.now().strftime('%I:%M %p')}"
    if coincide(["adios", "chao", "hasta luego", "nos vemos"], t, palabras):
        return f"¡Hasta luego{nombre_de(chat_id)}! 👋 Vuelve cuando quieras."

    return random.choice(FALLBACK)


@bot.message_handler(commands=["start"])
def start(message):
    escribir(
        message.chat.id,
        f"¡Hola{html.escape(' ' + message.from_user.first_name) if message.from_user.first_name else ''}! 👋 "
        "Soy tu chatbot. Elige una opción o escríbeme lo que quieras:",
        menu(),
    )


@bot.message_handler(commands=["help", "ayuda"])
def ayuda(message):
    ejecutar(message.chat.id, "ayuda")


@bot.message_handler(commands=["chiste"])
def chiste(message):
    ejecutar(message.chat.id, "chiste")


@bot.message_handler(commands=["hora"])
def hora(message):
    ejecutar(message.chat.id, "hora")


@bot.callback_query_handler(func=lambda call: True)
def botones(call):
    bot.answer_callback_query(call.id)
    ejecutar(call.message.chat.id, call.data)


@bot.message_handler(content_types=["text"])
def texto(message):
    escribir(message.chat.id, generar_respuesta(message.chat.id, message.text))


@bot.message_handler(content_types=["photo", "sticker", "voice", "video", "document"])
def otros(message):
    escribir(message.chat.id, "¡Qué buen contenido! 😄 Pero por ahora solo entiendo texto.")


if __name__ == "__main__":
    print("Bot en marcha. Presione Ctrl + C para detenerlo.")
    bot.infinity_polling(skip_pending=True)
