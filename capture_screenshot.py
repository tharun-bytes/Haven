import sys
import subprocess
import os
import time

def capture(url, output_path, width=1400, height=900, delay=1.5):
    edge_path = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
    if not os.path.exists(edge_path):
        edge_path = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
    
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    
    # We can also add a virtual delay or execute headless
    cmd = [
        edge_path,
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        f"--window-size={width},{height}",
        f"--screenshot={os.path.abspath(output_path)}",
        url
    ]
    
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    if os.path.exists(output_path):
        print(f"Captured: {output_path} ({os.path.getsize(output_path)} bytes)")
        return True
    else:
        print(f"Failed to capture: {res.stderr}")
        return False

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python capture_screenshot.py <url> <output_path> [width] [height]")
        sys.exit(1)
    url = sys.argv[1]
    output_path = sys.argv[2]
    w = int(sys.argv[3]) if len(sys.argv) > 3 else 1400
    h = int(sys.argv[4]) if len(sys.argv) > 4 else 900
    capture(url, output_path, w, h)
