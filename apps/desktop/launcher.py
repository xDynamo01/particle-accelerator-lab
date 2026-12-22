"""Windows controller. Data lives outside the replaceable distribution."""

import json
import logging
import multiprocessing
import os
import subprocess
import sys
import tkinter as tk
from logging.handlers import RotatingFileHandler
from pathlib import Path
from threading import Thread
from tkinter import messagebox, ttk

if __name__ == "__main__":
    multiprocessing.freeze_support()

home = Path(
    os.environ.get("ARK_HOME", Path(os.environ["LOCALAPPDATA"]) / "ARK Research Studio")
).resolve()
home.mkdir(exist_ok=True, parents=True)
os.environ["ARK_DB"] = str(home / "runs.sqlite3")
logger = logging.getLogger("ark.desktop")
settings = home / "settings.json"
logging.basicConfig(
    level=logging.INFO,
    handlers=[
        RotatingFileHandler(
            home / "ark.log", maxBytes=1000000, backupCount=3, encoding="utf8"
        )
    ],
    format="%(asctime)s %(levelname)s %(message)s",
)


def native_window(url):
    try:
        _native_window(url)
    except Exception:
        logger.exception("Falha na janela desktop")
        raise


def _native_window(url):
    import webview

    webview.settings["ALLOW_DOWNLOADS"] = True
    window = webview.create_window(
        "Particle Accelerator Lab", url, width=1440, height=900, min_size=(950, 650)
    )

    def check_interface():
        import time

        for _ in range(60):
            try:
                ready = window.evaluate_js(
                    "document.body.innerText.includes('API online') && !!document.querySelector('canvas')"
                )
                if ready:
                    logger.info("Janela desktop carregada e API online")
                    return
            except Exception:
                logger.exception("Falha ao verificar interface desktop")
                return
            time.sleep(0.5)
        logger.error("A interface desktop não ficou pronta")

    window.events.loaded += lambda: Thread(target=check_interface, daemon=True).start()
    webview.start(
        gui="edgechromium", private_mode=False, storage_path=str(home / "webview")
    )


def launch():
    import uvicorn
    from api import app
    from fastapi.staticfiles import StaticFiles
    from starlette.responses import PlainTextResponse

    assets = (
        Path(sys._MEIPASS) / "web"
        if getattr(sys, "frozen", False)
        else Path(__file__).resolve().parents[1] / "frontend" / "dist"
    )
    app.mount("/", StaticFiles(directory=assets, html=True))
    prefs = {}
    if settings.exists():
        try:
            prefs = json.loads(settings.read_text(encoding="utf8"))
            if (
                not isinstance(prefs, dict)
                or type(prefs.get("port")) is not int
                or not 1024 <= prefs["port"] <= 65535
            ):
                raise ValueError("Invalid port")
        except (ValueError, OSError):
            logger.exception("Invalid settings")
            prefs = {}
    port = prefs.get("port", 8764)
    host = f"127.0.0.1:{port}"
    url = f"http://{host}"

    @app.middleware("http")
    async def local(request, call_next):
        if (
            request.headers.get("host") != host
            or request.headers.get("origin", url) != url
            or request.headers.get("sec-fetch-site") == "cross-site"
        ):
            return PlainTextResponse("Origem inválida", status_code=403)
        response = await call_next(request)
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    server = uvicorn.Server(
        uvicorn.Config(
            app,
            host="127.0.0.1",
            port=port,
            loop="asyncio",
            http="h11",
            ws="none",
            lifespan="on",
            log_config=None,
            access_log=False,
            proxy_headers=False,
        )
    )
    if "--headless" in sys.argv:
        server.run()
        return
    root = tk.Tk()
    root.title("Particle Accelerator Lab")
    root.resizable(False, False)
    root.report_callback_exception = lambda *exc: logger.error(
        "Controller", exc_info=exc
    )
    body = ttk.Frame(root, padding=22)
    body.pack()
    ttk.Label(
        body,
        text=f"Particle Accelerator Lab   {app.version}",
        font=("Segoe UI", 15, "bold"),
    ).pack(anchor="w")
    status = ttk.Label(body, text="Iniciando serviço local…", wraplength=380)
    status.pack(anchor="w", pady=12)

    native = None

    def show():
        nonlocal native
        if native is None or native.poll() is not None:
            command = (
                [sys.executable]
                if getattr(sys, "frozen", False)
                else [sys.executable, __file__]
            )
            native = subprocess.Popen([*command, "--native-window", url])
            root.iconify()

    button = ttk.Button(body, text="Abrir laboratório", command=show, state="disabled")
    button.pack(fill="x")
    ttk.Button(
        body, text="Abrir dados e registros", command=lambda: os.startfile(home)
    ).pack(fill="x", pady=5)
    from queue import SimpleQueue
    from threading import Event
    from tkinter import filedialog, simpledialog

    import jobs
    import shared
    import studies

    messages = SimpleQueue()
    closing = Event()

    def execute(plan):
        if closing.is_set():
            raise ValueError("Controlador fechado.")
        key = jobs.submit("grid", plan.model_dump())["id"]
        while not closing.wait(0.25):
            row = jobs.status(key)
            if row.get("result"):
                return studies.read(row["result"])["samples"]
            if row["state"] not in jobs.active:
                raise ValueError(row.get("error", "Tarefa interrompida."))
        raise ValueError("Controlador fechado.")

    def worker(path, password):
        try:
            result = shared.participate(path, execute, password)
            messages.put(
                f"Grade reunida em {result}"
                if result
                else "Outras partes em execução. O último participante grava global.json."
            )
        except Exception as exc:
            logger.exception("Grade compartilhada")
            messages.put(f"Grade interrompida · {exc}")

    def join():
        path = filedialog.askopenfilename(
            title="Escolha um plano confiável na pasta compartilhada",
            filetypes=[("Plano JSON", "*.json")],
        )
        if path:
            password = simpledialog.askstring(
                "Grade em pasta confiável",
                "Senha de grupo para autenticar resultados (mín. 12 caracteres).\nDeixe vazio para participar sem autenticação.",
                show="*",
            )
            if password is None:
                return
            share.configure(state="disabled")
            status.configure(text="Calculando partes livres. Acompanhe no console.")
            Thread(target=worker, args=(Path(path), password), daemon=True).start()

    share = ttk.Button(
        body, text="Participar de grade compartilhada", command=join, state="disabled"
    )
    share.pack(fill="x", pady=5)
    line = ttk.Frame(body)
    line.pack(fill="x", pady=8)
    ttk.Label(line, text="Porta no próximo início").pack(side="left")
    value = ttk.Entry(line, width=8)
    value.insert(0, str(port))
    value.pack(side="left", padx=8)

    def save():
        if not value.get().isdecimal() or not 1024 <= int(value.get()) <= 65535:
            messagebox.showerror(
                "Particle Accelerator Lab", "Informe uma porta de 1024 a 65535."
            )
            return
        settings.write_text(
            json.dumps({"port": int(value.get()), "auto": True}), encoding="utf8"
        )
        status.configure(text="Preferências salvas. Reinicie para aplicar.")

    ttk.Button(line, text="Salvar", command=save).pack(side="right")

    def close():
        closing.set()
        if native is not None and native.poll() is None:
            native.terminate()
            native.wait(timeout=5)
        server.should_exit = True
        root.destroy()

    root.protocol("WM_DELETE_WINDOW", close)
    ttk.Button(body, text="Encerrar serviço e sair", command=close).pack(fill="x")
    thread = Thread(target=server.run)
    thread.start()

    def check():
        nonlocal native
        if native is not None and native.poll() is not None:
            code = native.returncode
            native = None
            if code == 0:
                close()
                return
            root.deiconify()
            status.configure(text=f"A janela não iniciou. Consulte {home / 'ark.log'}.")
        if not thread.is_alive():
            status.configure(
                text=f"Serviço indisponível. Verifique a porta {port} e o arquivo ark.log."
            )
            button.configure(state="disabled")
        elif server.started:
            if not messages.empty():
                status.configure(text=messages.get())
                share.configure(state="normal")
            if button.instate(["disabled"]):
                share.configure(state="normal")
                status.configure(text=f"Online em {url} · mantenha esta janela aberta.")
                button.configure(state="normal")
                show()
            root.after(1000, check)
        else:
            root.after(150, check)

    root.after(100, check)
    root.mainloop()
    server.should_exit = True
    thread.join()


if __name__ == "__main__":
    try:
        if "--native-window" in sys.argv:
            native_window(sys.argv[sys.argv.index("--native-window") + 1])
        else:
            launch()
    except Exception:
        logger.exception("Startup")
        if "--headless" not in sys.argv:
            messagebox.showerror(
                "Particle Accelerator Lab",
                f"Falha ao iniciar. Consulte {home / 'ark.log'}",
            )
        sys.exit(1)
