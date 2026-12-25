/** The tools agents speak and read in a channel with, apart from their words so the server can name one. */
export const ChannelTool = {
  POST: { ID: "mcp__sidecar__post", NAME: "post" },
  READ: { ID: "mcp__sidecar__channel", NAME: "channel" },
} as const;
