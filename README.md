## server起動
```
pnpm run build
pnpm run start
```

## client

初期化
```sh
❯ curl -s -D tmp/mcp.hdr -o tmp/mcp.init.json \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{
    "jsonrpc":"2.0",
    "id":1,
    "method":"initialize",
    "params":{
      "protocolVersion":"2025-03-26",
      "capabilities":{"sampling":{},"roots":{"listChanged":true}},
      "clientInfo":{"name":"curl-client","version":"0.1.0"}
    }
  }' \
  http://localhost:8000/mcp
```

`tmp/mcp.hdr`からsession idを取り出す

```sh
export MCP_SID=$(awk '/^mcp-session-id:/ {print $2}' tmp/mcp.hdr | tr -d '\r') &&
echo "MCP_SID=$MCP_SID"
MCP_SID=43b29f43-cffd-4630-b44d-ecc56076fb8b
```

初期化の通知

```sh
❯ curl -s -i \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "Mcp-Session-Id: $MCP_SID" \
  -d '{"jsonrpc":"2.0","method":"notifications/initialized"}' \
  http://localhost:8000/mcp
HTTP/1.1 202 Accepted
X-Powered-By: Express
Access-Control-Allow-Origin: *
Access-Control-Expose-Headers: Mcp-Session-Id
Date: Wed, 27 Aug 2025 05:23:57 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

ツール一覧
```sh
❯ curl -s \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "Mcp-Session-Id: $MCP_SID" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' \
  http://localhost:8000/mcp
event: message
data: {"result":{"tools":[{"name":"add","title":"Add two numbers","description":"Return a+b","inputSchema":{"type":"object","properties":{"a":{"type":"number"},"b":{"type":"number"}},"required":["a","b"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"echo","title":"Echo","description":"Echo text","inputSchema":{"type":"object","properties":{"text":{"type":"string"}},"required":["text"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"}}]},"jsonrpc":"2.0","id":2}
```
上記レスポンスのフォーマット

```json
{
   "result":{
      "tools":[
         {
            "name":"add",
            "title":"Add two numbers",
            "description":"Return a+b",
            "inputSchema":{
               "type":"object",
               "properties":{
                  "a":{
                     "type":"number"
                  },
                  "b":{
                     "type":"number"
                  }
               },
               "required":[
                  "a",
                  "b"
               ],
               "additionalProperties":false,
               "$schema":"http://json-schema.org/draft-07/schema#"
            }
         },
         {
            "name":"echo",
            "title":"Echo",
            "description":"Echo text",
            "inputSchema":{
               "type":"object",
               "properties":{
                  "text":{
                     "type":"string"
                  }
               },
               "required":[
                  "text"
               ],
               "additionalProperties":false,
               "$schema":"http://json-schema.org/draft-07/schema#"
            }
         }
      ]
   },
   "jsonrpc":"2.0",
   "id":2
}
```

ツール実行（add(41,1) = 42）
```sh
❯ curl -s \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "Mcp-Session-Id: $MCP_SID" \
  -d '{
    "jsonrpc":"2.0","id":3,"method":"tools/call",
    "params":{"name":"add","arguments":{"a":41,"b":1}}
  }' \
  http://localhost:8000/mcp
event: message
data: {"result":{"content":[{"type":"text","text":"42"}]},"jsonrpc":"2.0","id":3}
```

ツール実行（echo）

```sh
❯ curl -s \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "Mcp-Session-Id: $MCP_SID" \
  -d '{
    "jsonrpc":"2.0","id":4,"method":"tools/call",
    "params":{"name":"echo","arguments":{"text":"こんにちは"}}
  }' \
  http://localhost:8000/mcp
event: message
data: {"result":{"content":[{"type":"text","text":"こんにちは"}]},"jsonrpc":"2.0","id":4}
```

