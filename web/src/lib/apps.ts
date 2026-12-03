export type AppAuth = "oauth" | "token" | "url";

export type AppDef = {
  id: string;
  name: string;
  blurb: string;
  url: string;
  transport: "http" | "sse";
  auth: AppAuth;
  logo: string;
  group: "work" | "creative" | "build" | "custom";
  tokenHelp?: string;
  tokenUrl?: string;
};

export const APPS: AppDef[] = [
  {
    id: "linear",
    name: "Linear",
    blurb: "Read and create issues, projects and comments",
    url: "https://mcp.linear.app/mcp",
    transport: "http",
    auth: "oauth",
    logo: "/logos/apps/linear.svg",
    group: "work",
  },
  {
    id: "notion",
    name: "Notion",
    blurb: "Search, read and write pages and databases",
    url: "https://mcp.notion.com/mcp",
    transport: "http",
    auth: "oauth",
    logo: "/logos/apps/notion.svg",
    group: "work",
  },
  {
    id: "slack",
    name: "Slack",
    blurb: "Read channels, search messages, post as you (always asks first)",
    url: "https://mcp.slack.com/mcp",
    transport: "http",
    auth: "token",
    logo: "/logos/apps/slack.svg",
    group: "work",
    tokenHelp: "Slack's MCP server works with Slack apps your workspace approved. Paste the user token (xoxp-…) of your Slack app.",
    tokenUrl: "https://api.slack.com/apps",
  },
  {
    id: "github",
    name: "GitHub",
    blurb: "Issues, pull requests, repositories and notifications",
    url: "https://api.githubcopilot.com/mcp/",
    transport: "http",
    auth: "token",
    logo: "/logos/apps/github.svg",
    group: "build",
    tokenHelp: "A fine-grained personal access token with the repositories and permissions you want Hugz to use.",
    tokenUrl: "https://github.com/settings/personal-access-tokens/new",
  },
  {
    id: "vercel",
    name: "Vercel",
    blurb: "Projects, deployments and logs",
    url: "https://mcp.vercel.com",
    transport: "http",
    auth: "oauth",
    logo: "/logos/apps/vercel.svg",
    group: "build",
  },
  {
    id: "cloudflare",
    name: "Cloudflare",
    blurb: "Workers, storage and DNS on your Cloudflare account",
    url: "https://bindings.mcp.cloudflare.com/mcp",
    transport: "http",
    auth: "oauth",
    logo: "/logos/apps/cloudflare.svg",
    group: "build",
  },
  {
    id: "n8n",
    name: "Your n8n",
    blurb: "Run your own n8n workflows (paste the link of an MCP Server Trigger)",
    url: "",
    transport: "http",
    auth: "url",
    logo: "/logos/apps/n8n.svg",
    group: "work",
    tokenHelp: "In n8n, add an MCP Server Trigger to a workflow, copy its production URL, and the bearer token if you set one.",
    tokenUrl: "https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-langchain.mcptrigger/",
  },
  {
    id: "elevenlabs",
    name: "ElevenLabs",
    blurb: "Voices, speech, sound effects and music",
    url: "https://api.elevenlabs.io/v1/mcp",
    transport: "http",
    auth: "token",
    logo: "/logos/creative/elevenlabs.svg",
    group: "creative",
    tokenHelp: "Your ElevenLabs API key. Generations use your ElevenLabs credits, so Hugz asks before each one.",
    tokenUrl: "https://elevenlabs.io/app/settings/api-keys",
  },
  {
    id: "higgsfield",
    name: "Higgsfield",
    blurb: "Images and video from 30+ models",
    url: "https://mcp.higgsfield.ai/mcp",
    transport: "http",
    auth: "oauth",
    logo: "/logos/creative/higgsfield.png",
    group: "creative",
  },
  {
    id: "fal",
    name: "fal",
    blurb: "Image, video and audio models",
    url: "https://mcp.fal.ai/mcp",
    transport: "http",
    auth: "token",
    logo: "/logos/creative/fal.svg",
    group: "creative",
    tokenHelp: "Your fal API key. Generations use your fal credits, so Hugz asks before each one.",
    tokenUrl: "https://fal.ai/dashboard/keys",
  },
  {
    id: "replicate",
    name: "Replicate",
    blurb: "Thousands of open models",
    url: "https://mcp.replicate.com/",
    transport: "http",
    auth: "token",
    logo: "/logos/creative/replicate.svg",
    group: "creative",
    tokenHelp: "Your Replicate API token. Runs use your Replicate credits, so Hugz asks before each one.",
    tokenUrl: "https://replicate.com/account/api-tokens",
  },
  {
    id: "custom",
    name: "Any MCP server",
    blurb: "Paste the link of any remote MCP server",
    url: "",
    transport: "http",
    auth: "url",
    logo: "/logos/providers/hugz-router.svg",
    group: "custom",
    tokenHelp: "Paste the server's link. If it needs a token, add it too; otherwise Hugz tries signing in.",
  },
];

const BY_ID = new Map(APPS.map((a) => [a.id, a]));

export function appById(id: string) {
  return BY_ID.get(id);
}
