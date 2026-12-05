#!/usr/bin/env python3
"""Exercise Knowledge Embed Nginx: CSP frame-ancestors, SPA fallback, API/files proxy.

Does not start the full WeKnora stack. Run:
  python3 scripts/test_knowledge_embed_nginx.py [nginx-image]
"""
import json
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
IMAGE = sys.argv[1] if len(sys.argv) > 1 else "nginx:alpine"
ALLOWED = "http://ai.superic.com:8092"


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True).strip()


def check():
    with tempfile.TemporaryDirectory(prefix="weknora-kb-embed-nginx-") as folder:
        work = Path(folder)
        (work / "web").mkdir()
        (work / "web/knowledge-embed.html").write_text(
            '<html data-weknora-app="knowledge-embed">knowledge-embed</html>'
        )
        (work / "web/50x.html").write_text("backend unavailable")
        (work / "web/assets").mkdir()
        (work / "web/assets/app.js").write_text("asset")
        config = (ROOT / "frontend/nginx-knowledge-embed.conf").read_text()
        for key, value in {
            "APP_SCHEME": "http",
            "APP_HOST": "127.0.0.1",
            "APP_PORT": "18082",
            "MAX_FILE_SIZE": "50m",
            "KB_EMBED_FRAME_ANCESTORS": ALLOWED,
        }.items():
            config = config.replace("${" + key + "}", value)
        config = config.replace("/usr/share/nginx/html", "/check/web")
        config = config.replace("/etc/nginx/api-proxy.conf", "/check/api-proxy.conf")
        assert "X-Frame-Options" not in config
        assert "frame-ancestors *" not in config
        (work / "api-proxy.conf").write_text((ROOT / "frontend/nginx-api-proxy.conf").read_text())
        fixture = """
        server {
            listen 18082;
            location /api/ { return 200 "backend-api"; }
            location = /files { return 200 "backend-files"; }
            location /files/ { return 200 "backend-files-prefix"; }
            location /r/ { return 200 "backend-r"; }
            location /health { return 200 "ok"; }
            location /mcp/ { return 200 "backend-mcp"; }
        }
        """
        (work / "nginx.conf").write_text(
            "events {}\nhttp {\n" + (ROOT / "frontend/nginx-http.conf").read_text() + config + fixture + "\n}"
        )
        work.chmod(0o755)
        cid = docker(
            "create", "-p", "127.0.0.1::80",
            "--entrypoint", "nginx", IMAGE, "-c", "/check/nginx.conf", "-g", "daemon off;",
        )
        try:
            docker("cp", str(work), cid + ":/check")
            docker("start", cid)
            info = json.loads(docker("inspect", cid))[0]
            port = info["NetworkSettings"]["Ports"]["80/tcp"][0]["HostPort"]
            base = f"http://127.0.0.1:{port}"

            def request(path, method="GET"):
                req = urllib.request.Request(base + path, method=method)
                try:
                    return urllib.request.urlopen(req, timeout=3)
                except urllib.error.HTTPError as error:
                    return error

            for attempt in range(30):
                try:
                    with request("/") as response:
                        assert response.status == 200
                    break
                except (urllib.error.URLError, ConnectionError):
                    if attempt == 29:
                        raise
                    time.sleep(0.1)

            with request("/") as response:
                body = response.read()
                assert b"knowledge-embed" in body
                csp = response.headers.get("Content-Security-Policy", "")
                assert f"frame-ancestors {ALLOWED}" in csp, csp
                assert "*" not in csp
                assert "X-Frame-Options" not in response.headers

            with request("/platform/knowledge-bases") as response:
                assert response.status == 200
                assert b"knowledge-embed" in response.read()
                assert f"frame-ancestors {ALLOWED}" in response.headers.get("Content-Security-Policy", "")

            with request("/platform/agents") as response:
                assert response.status == 200
                assert b"knowledge-embed" in response.read()

            with request("/api/v1/auth/config") as response:
                assert response.read().decode() == "backend-api"

            with request("/files") as response:
                assert response.read().decode() == "backend-files"

            with request("/r/token") as response:
                assert response.read().decode() == "backend-r"

            with request("/mcp/test") as response:
                body = response.read()
                assert b"backend-mcp" not in body
                assert b"knowledge-embed" in body

            with request("/embed/channel") as response:
                body = response.read()
                assert b"embed entry" not in body
                assert b"knowledge-embed" in body
        finally:
            subprocess.call(["docker", "rm", "-f", cid], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


if __name__ == "__main__":
    check()
    print("knowledge-embed nginx checks passed")
