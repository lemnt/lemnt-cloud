"""商城开发环境的独立 HTTP 回调接收器，仅在本机确认报文，不写业务数据。"""

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Lock


class Receiver(BaseHTTPRequestHandler):
    """并发请求按业务单号和结果去重，进程重启后清空。"""

    timeout = 5
    received = {}
    lock = Lock()

    def do_POST(self):
        """只接受支付服务定义的两类 JSON 报文。"""
        if self.path not in ("/pay", "/refund"):
            return self.send_error(404)
        if self.headers.get_content_type() != "application/json":
            return self.send_error(415)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 4096:
                return self.send_error(400)
            data = json.loads(self.rfile.read(size))
        except (ValueError, RecursionError):
            return self.send_error(400)

        refund = self.path == "/refund"
        fields = {"orderNo", "paymentNo", "status"}
        if refund:
            fields.update(("afterSaleNo", "refundNo"))
        if not isinstance(data, dict) or data.keys() != fields:
            return self.send_error(400)
        if not all(isinstance(v, str) and v.strip() for v in data.values()):
            return self.send_error(400)
        if data["status"] != "SUCCESS" and not (refund and data["status"] == "FAILED"):
            return self.send_error(400)

        # 同键不同订单不能作为重复成功确认。锁内只登记报文，避免慢连接阻塞其他请求。
        key = (self.path, data["refundNo" if refund else "paymentNo"], data["status"])
        with self.lock:
            previous = self.received.setdefault(key, data)
        if previous != data:
            return self.send_error(409)
        print("接收" if previous is data else "重复", json.dumps(data), flush=True)
        body = b'{"code":200}'
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 19191), Receiver) as server:
        server.serve_forever()
