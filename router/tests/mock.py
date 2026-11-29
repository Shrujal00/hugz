import json, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, body, headers=None):
        b = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        for k, v in (headers or {}).items(): self.send_header(k, v)
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_POST(self):
        mode = self.path.strip("/").split("/")[0]
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        open(sys.argv[2], "a").write(json.dumps({"mode": mode, "model": body.get("model"), "auth": self.headers.get("Authorization"), "stream_options": body.get("stream_options")}) + "\n")
        if mode == "down": return self.send(503, {"error": "upstream overloaded"})
        if mode == "limited": return self.send(429, {"error": {"message": "Rate limit reached, slow down"}}, {"Retry-After": "30"})
        if mode == "badkey": return self.send(401, {"error": {"message": "Invalid API key"}})
        if mode == "quota": return self.send(429, {"error": {"message": "You exceeded your current quota for requests per day"}})
        if "BADREQ" in json.dumps(body.get("messages")): return self.send(400, {"error": {"message": "messages[0].role is required"}})
        if body.get("stream"):
            self.send_response(200); self.send_header("Content-Type", "text/event-stream"); self.end_headers()
            for word in ["Hi", " there", "!"]:
                self.wfile.write(("data: " + json.dumps({"choices": [{"delta": {"content": word}}]}) + "\n\n").encode()); self.wfile.flush(); time.sleep(0.05)
            self.wfile.write(("data: " + json.dumps({"choices": [], "usage": {"prompt_tokens": 20, "completion_tokens": 7}}) + "\n\n").encode())
            self.wfile.write(b"data: [DONE]\n\n"); self.wfile.flush(); return
        return self.send(200, {"id": "x", "object": "chat.completion", "model": body.get("model"), "choices": [{"index": 0, "message": {"role": "assistant", "content": "Hello from " + mode}, "finish_reason": "stop"}], "usage": {"total_tokens": 42}})
ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), H).serve_forever()
