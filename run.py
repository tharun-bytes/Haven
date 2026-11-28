"""
Heaven Application Runner
Starts the FastAPI backend, CSI simulator stream, and opens the dashboard in the default browser.
"""
import sys
import os
import time
import webbrowser
import subprocess

def main():
    print("=" * 60)
    print("  HEAVEN - ESP32 CSI Elderly Safety Monitoring System")
    print("=" * 60)

    # Resolve Python executable
    venv_python = os.path.join(os.path.dirname(__file__), ".venv", "Scripts", "python.exe")
    python_exe = venv_python if os.path.exists(venv_python) else sys.executable

    print(f"[*] Using Python: {python_exe}")
    print("[*] Starting backend on http://127.0.0.1:8000 ...")

    # Launch browser after a short delay
    def open_browser():
        time.sleep(1.5)
        print("[*] Opening Heaven dashboard in browser...")
        webbrowser.open("http://127.0.0.1:8000")

    import threading
    t = threading.Thread(target=open_browser, daemon=True)
    t.start()

    # Run uvicorn
    cmd = [
        python_exe, "-m", "uvicorn",
        "backend.app.main:app",
        "--host", "127.0.0.1",
        "--port", "8000",
        "--reload"
    ]
    
    try:
        subprocess.run(cmd)
    except KeyboardInterrupt:
        print("\n[*] Heaven server stopped gracefully.")

if __name__ == "__main__":
    main()
