# Runs the BizBooks Pro MCP server (stdio) in a container, for MCP directories
# that start servers to inspect them (e.g. Glama). The server has no
# dependencies beyond Node.js. It starts without configuration and lists its
# tools; tool calls need CLAUDE_PLUGIN_OPTION_API_KEY (a read-only key from
# BizBooks Pro) and CLAUDE_PLUGIN_OPTION_BASE_URL (the app's address).
FROM node:22-alpine
WORKDIR /app
COPY plugins/bizbooks-pro/server/ ./server/
USER node
ENTRYPOINT ["node", "server/index.mjs"]
