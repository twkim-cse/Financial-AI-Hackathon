import type { Express, Request } from "express";

const ALLOWED_PATH = /^\/(?:auth\/(?:register|login|refresh|logout)|cards(?:\/.*)?|benefits(?:\/.*)?|recommendations)$/;

export function registerBackendApiProxy(app: Express) {
  app.use("/backend-api", async (req, res) => {
    const apiPath = req.path;
    if (!ALLOWED_PATH.test(apiPath)) {
      res.status(404).json({ success: false, data: null, message: "지원하지 않는 API 요청입니다." });
      return;
    }

    const backendUrl = (process.env.BACKEND_API_URL || "http://localhost:8090").replace(/\/$/, "");

    try {
      const authorization = authorizationHeader(req);
      const hasBody = !["GET", "HEAD"].includes(req.method);
      const response = await fetch(`${backendUrl}${req.url}`, {
        method: req.method,
        headers: {
          ...(hasBody ? { "Content-Type": "application/json" } : {}),
          ...(authorization ? { Authorization: authorization } : {}),
        },
        body: hasBody && req.body !== undefined ? JSON.stringify(req.body) : undefined,
      });
      const body = await response.text();
      res.status(response.status).type(response.headers.get("content-type") || "application/json").send(body);
    } catch (error) {
      console.error("[Backend API Proxy]", error);
      res.status(502).json({
        success: false,
        data: null,
        message: "백엔드 서버에 연결할 수 없어요. 서버가 8090 포트에서 실행 중인지 확인해 주세요.",
      });
    }
  });
}

function authorizationHeader(req: Request) {
  const value = req.headers.authorization;
  return typeof value === "string" ? value : undefined;
}
