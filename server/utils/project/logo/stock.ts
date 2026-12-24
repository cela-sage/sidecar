import { createHash } from "node:crypto";

// The SHA-1 of every icon a starter puts in a new project, since one that is still there says nothing about the project.
const SHIPPED = {
  angular: ["22f6a4a3bcaafafb0254e0f2fa4ceb89e505e8b2", "9c39f434fe1261f68c5e3eefdf734630d99c5670"],
  capacitor: ["a7b7b6229e6b73866ff6de90569182789e9ab743"],
  docusaurus: ["a622347cc03967874a41c805e707be7bf7fde8c5", "f48693b2ee389ca3b40fb0bd69e7af3d30806084"],
  expo: [
    "70d562bacf9104f1c664c50eba0342b87200953c",
    "80bf044d3f2d87b752e55c7a5bcafc055a084224",
    "fbe0fbf086ad85f6c4de44f643cd26669dbc2834",
  ],
  next: ["9bd95591db1b6ee579ed9485a4d4a957e7a90354", "9ecfcc8f0ead0bf3d2d7c39e084b88f41cc89a2e"],
  nuxt: ["9fc7a0c84f6d71beec286affa5809a438b96ab12"],
  react: [
    "1120538c77ad1f28a89243b4b53fe2ac16cc3bc6",
    "46915f9d02694ed49bfc7a9534947684103dc3fe",
    "7f4f2d68782a7fafceda84554ecab9b489877500",
    "df904d014e54fb8b536f2fce3949d9f858d5a86a",
  ],
  storybook: ["d4b535bec19e48819fd5f444b839ce54549cd972"],
  svelte: ["0ba5eb8b0a781bbae08eb4f8205ac8fb4f1353b4", "d9713edb53a3ac89093c21335a9bcecbc5f397bf"],
  vite: ["3f5bb8f3a6a05b7ca68a62581d2dd5bc88812caf", "de31bfeee80cd2c0fc8295d7b332e9bb0ef3a9bc"],
  vue: ["c0605efed936ee2600284e6480521d06fa64f872", "dcedbf303deb6cd0899d1136877f3ed91735c699"],
};
const KNOWN = new Set(Object.values(SHIPPED).flat());

const printOf = (bytes: Buffer): string => createHash("sha1").update(bytes).digest("hex");
const holds = (print: string): boolean => KNOWN.has(print);

export const StockIcons = { holds, printOf };
