import { setTimeout as sleep } from "node:timers/promises";
import { Cdp } from "../support/browser/cdp.ts";
import { launchChrome } from "../support/browser/chrome.ts";
import { IdleFixture } from "./fixture.ts";
import { attachProbe, type IdleWindow } from "./probe.ts";
import { IsolatedServer } from "../support/server/isolated.ts";
import { openPage, Report, until } from "../support/browser/page.ts";

const { check } = Report;

const SIZE = {
  conversations: 450,
  online: 12,
  working: 8,
  workstreams: 30,
  pages: 750,
  chatRows: 4000,
  channelPosts: 80,
  longChannelPosts: 600,
  raises: 6,
};
const WINDOW_SECONDS = 20;
const SETTLE_MS = 15_000;
const MAIN_THREAD_MOST = 25;
const HEAP_GROWTH_MOST_MB = 20;

const megabytes = (bytes: number): number => Math.round(bytes / 1e6);

const summaryOf = ({ heapBytes, ...window }: IdleWindow): string =>
  JSON.stringify({ ...window, heapMB: megabytes(heapBytes) });

const server = await IsolatedServer.start();
const fixture = IdleFixture.plant(server, SIZE);
const chrome = await launchChrome(1440, 900, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

try {
  const page = await openPage(cdp);
  const probe = await attachProbe(cdp, page);
  const rows = `document.querySelectorAll('[data-region="org-tree"] [role="treeitem"]').length`;
  await page.send("Page.navigate", { url: `${server.url}/c/${fixture.front}` });
  const isDrawn = await until(async () => (await page.run<number>(rows)) >= SIZE.conversations, 120_000);
  check("the tree draws every conversation", isDrawn, String(await page.run<number>(rows)));
  await sleep(SETTLE_MS);

  const conversation = await probe.measure(WINDOW_SECONDS);
  console.log(`conversation ${summaryOf(conversation)}`);
  check(
    `the main thread of a quiet conversation stays under ${MAIN_THREAD_MOST}%`,
    conversation.mainThreadPercent < MAIN_THREAD_MOST,
    `${conversation.mainThreadPercent}%`,
  );

  const store = `document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.get('task')`;
  await page.run(`${store}.show({ slug: ${JSON.stringify(fixture.frontSlug)} })`);
  await until(() => page.run<boolean>(`document.querySelectorAll('article.post').length > ${SIZE.longChannelPosts}`), 60_000);
  await sleep(SETTLE_MS);

  const before = await probe.settled();
  const channel = await probe.measure(WINDOW_SECONDS);
  const later = await probe.measure(WINDOW_SECONDS);
  console.log(`channel ${summaryOf(channel)}`);
  check(
    `the main thread of a quiet channel stays under ${MAIN_THREAD_MOST}%`,
    channel.mainThreadPercent < MAIN_THREAD_MOST,
    `${channel.mainThreadPercent}%`,
  );
  const growth = megabytes(later.heapBytes - before.heapBytes);
  check(
    `the heap grows under ${HEAP_GROWTH_MOST_MB} MB over ${WINDOW_SECONDS * 2} quiet seconds`,
    growth < HEAP_GROWTH_MOST_MB,
    `${growth} MB, from ${megabytes(before.heapBytes)} to ${megabytes(later.heapBytes)}`,
  );
} catch (error) {
  check("the check ran to its end", false, String(error));
} finally {
  cdp.close();
  chrome.stop();
  await server.close();
}
Report.finish();
