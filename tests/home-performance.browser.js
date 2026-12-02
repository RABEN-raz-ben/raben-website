// Run with playwright-cli run-code --filename=tests/home-performance.browser.js.
async preview => {
  const url = new URL('/', preview.url());
  if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('Open the local preview first');
  const runs = [];
  for (let sample = 0; sample < 3; sample++) {
    const context = await preview.context().browser().newContext({
      viewport: {width: 390, height: 844}, deviceScaleFactor: 2, isMobile: true, hasTouch: true
    });
    try {
      const page = await context.newPage();
      await page.bringToFront();
      // Compare first-party code under identical conditions, independent of the analytics provider.
      await page.route('https://static.cloudflareinsights.com/**', route => route.abort());
      const session = await context.newCDPSession(page);
      await session.send('Network.enable');
      await session.send('Network.setCacheDisabled', {cacheDisabled: true});
      await session.send('Network.emulateNetworkConditions', {
        offline: false, latency: 80, downloadThroughput: 500000, uploadThroughput: 125000
      });
      await page.addInitScript(() => {
        window.homeMetrics = {lcp: 0, cls: 0};
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) window.homeMetrics.lcp = entry.startTime;
        }).observe({type: 'largest-contentful-paint', buffered: true});
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.homeMetrics.cls += entry.value;
        }).observe({type: 'layout-shift', buffered: true});
      });
      await page.goto(url.href);
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => window.homeMetrics.lcp > 0, null, {timeout:10000});
      const metrics = await page.evaluate(() => {
        const resources = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
          .filter(entry => new URL(entry.name).origin === location.origin);
        return {
          lcpMs: Math.round(window.homeMetrics.lcp),
          cls: Number(window.homeMetrics.cls.toFixed(4)),
          bytes: resources.reduce((sum, entry) => sum + entry.transferSize, 0),
          primaryActionTop: Math.round(document.getElementById('home-contact').getBoundingClientRect().top)
        };
      });
      if (!metrics.lcpMs || !metrics.bytes) throw new Error('Incomplete sample for ' + url.href + ': ' + JSON.stringify(metrics));
      runs.push(metrics);
    } finally {
      await context.close();
    }
  }
  const median = key => runs.map(run => run[key]).sort((a, b) => a - b)[1];
  return {runs, median: Object.fromEntries(Object.keys(runs[0]).map(key => [key, median(key)]))};
}
