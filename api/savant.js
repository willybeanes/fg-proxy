export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = url.searchParams.get('path');

  const ALLOWED = ['/leaderboard/statcast', '/leaderboard/expected_statistics', '/statcast_search/csv', '/leaderboard/bat-tracking', '/leaderboard/custom', '/leaderboard/batted-ball', '/leaderboard/bat-tracking/swing-timing-miss-distance'];
  if (!path || !ALLOWED.includes(path)) {
    return res.status(400).json({ error: 'Invalid path' });
  }

  const params = new URLSearchParams(url.searchParams);
  params.delete('path');

  const savantUrl = `https://baseballsavant.mlb.com${path}?${params.toString()}`;

  try {
    const r = await fetch(savantUrl, {
      headers: {
        'Accept': 'text/csv,text/plain,*/*',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://baseballsavant.mlb.com/',
      }
    });
    const text = await r.text();
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    // Savant answers change at most daily, so let the CDN reuse one for 12 hours instead of
    // re-running this function and re-sending multi-MB CSVs. Don't keep an error that long.
    if (!r.ok) {
      res.setHeader('Cache-Control', 's-maxage=60');
      return res.status(r.status).send(text);
    }
    res.setHeader('Cache-Control', 'public, s-maxage=43200, stale-while-revalidate=86400');
    return res.status(200).send(text);
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
