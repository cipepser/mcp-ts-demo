import express, { Request, Response } from "express";
import cors from "cors";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";

function createMcpServer() {
  const server = new McpServer({ name: "mcp-ts-demo", version: "1.0.0" });

  server.registerTool(
    "add",
    {
      title: "Add two numbers",
      description: "Return a+b",
      inputSchema: { a: z.number(), b: z.number() },
    },
    async ({ a, b }) => ({
      content: [{ type: "text", text: String(a + b) }],
    })
  );

  server.registerTool(
    "echo",
    {
      title: "Echo",
      description: "Echo text",
      inputSchema: { text: z.string() },
    },
    async ({ text }) => ({ content: [{ type: "text", text }] })
  );

  server.registerResource(
    "user-info",
    new ResourceTemplate("user://{id}", { list: undefined }),
    { title: "User Info" },
    async (uri, { id }) => ({
      contents: [{ uri: uri.href, text: `User ${id} info: (demo resource)` }],
    })
  );

  server.registerPrompt(
    "review-code",
    {
      title: "Code Review",
      description: "Review code for potential issues",
      argsSchema: { code: z.string() },
    },
    ({ code }) => ({
      messages: [
        {
          role: "user",
          content: { type: "text", text: `Please review this code:\n\n${code}` },
        },
      ],
    })
  );

  return server;
}

const sessionTransports: Record<string, StreamableHTTPServerTransport> = {};

const app = express();
app.use(express.json());

app.use(
  cors({
    origin: "*",
    exposedHeaders: ["Mcp-Session-Id"],
    allowedHeaders: ["Content-Type", "Mcp-Session-Id", "mcp-session-id"],
  })
);

// ---- POST /mcp (requests) ----
app.post("/mcp", async (req: Request, res: Response) => {
  // ★ タイプミス修正: mcp-session-id
  const sessionId = (req.headers["mcp-session-id"] as string | undefined) || undefined;

  let transport = sessionId ? sessionTransports[sessionId] : undefined;

  // 既存セッション
  if (transport) {
    await transport.handleRequest(req, res, req.body);
    return;
  }

  // 新規セッション
  if (!isInitializeRequest(req.body)) {
    console.log("sessionTransports: ", sessionTransports);
    res.status(400).json({
      jsonrpc: "2.0",
      error: { code: -32001, message: "Bad Request: No valid session ID provided" },
      id: null,
    });
    return;
  }

  // constにすることで後続のコールバックから“確定値”として参照
  const httpTransport = new StreamableHTTPServerTransport({
    sessionIdGenerator: () => randomUUID(),
    enableDnsRebindingProtection: true,
    allowedHosts: ["127.0.0.1", "localhost", "127.0.0.1:8000", "localhost:8000"],
    onsessioninitialized: (sid: string) => {
      sessionTransports[sid] = httpTransport;
    },
    onsessionclosed: (sid: string) => {
      delete sessionTransports[sid];
    },
  });

  const server = createMcpServer();
  await server.connect(httpTransport);

  await httpTransport.handleRequest(req, res, req.body);
});

// ---- GET /mcp (SSE notifications) ----
app.get("/mcp", async (req: Request, res: Response) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;
  const transport = sessionId ? sessionTransports[sessionId] : undefined;
  if (!transport) {
    res.status(400).send("Invalid or missing session ID");
    return;
  }
  await transport.handleRequest(req, res);
});

// ---- DELETE /mcp (close session) ----
app.delete("/mcp", async (req: Request, res: Response) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;
  const transport = sessionId ? sessionTransports[sessionId] : undefined;
  if (!transport) {
    res.status(400).send("Invalid or missing session ID");
    return;
  }
  await transport.handleRequest(req, res);
});

const PORT = Number(process.env.PORT || 8000);
app.listen(PORT, () => {
  console.log(`MCP Streamable HTTP server listening on http://localhost:${PORT}/mcp`);
});
