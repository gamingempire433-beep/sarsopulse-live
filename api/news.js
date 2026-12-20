module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=3600');

  const feeds = [
    {
      tag: 'Mustard',
      url: 'https://news.google.com/rss/search?q=mustard+seed+OR+mustard+oil+price+India&hl=en-IN&gl=IN&ceid=IN:en'
    },
    {
      tag: 'Edible Oil',
      url: 'https://news.google.com/rss/search?q=edible+oil+soybean+palm+oil+India+rate&hl=en-IN&gl=IN&ceid=IN:en'
    },
    {
      tag: 'Hindi Mandi',
      url: 'https://news.google.com/rss/search?q=%E0%A4%B8%E0%A4%B0%E0%A4%B8%E0%A5%8B%E0%A4%82+%E0%A4%AD%E0%A4%BE%E0%A4%B5+%E0%A4%AF%E0%A4%BE+%E0%A4%B8%E0%A4%B0%E0%A4%B8%E0%A5%8B%E0%A4%82+%E0%A4%A4%E0%A5%87%E0%A4%B2&hl=hi&gl=IN&ceid=IN:hi'
    }
  ];

  const cleanText = (str = '') =>
    str
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .trim();

  const parseRSS = (xml, tag) => {
    const items = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match;

    while ((match = itemRegex.exec(xml)) !== null) {
      const block = match[1];
      const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
      const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
      const dateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
      const sourceMatch = block.match(/<source[^>]*>([\s\S]*?)<\/source>/);

      if (titleMatch && linkMatch) {
        const pubDate = dateMatch ? cleanText(dateMatch[1]) : '';
        items.push({
          title: cleanText(titleMatch[1]),
          link: cleanText(linkMatch[1]),
          source: sourceMatch ? cleanText(sourceMatch[1]) : 'News',
          pubDate,
          timestamp: pubDate ? new Date(pubDate).getTime() : 0,
          tag
        });
      }
    }
    return items.slice(0, 12);
  };

  try {
    const results = await Promise.all(
      feeds.map(async (feed) => {
        const response = await fetch(feed.url, {
          headers: { 'User-Agent': 'Mozilla/5.0' }
        });
        if (!response.ok) return [];
        const xml = await response.text();
        return parseRSS(xml, feed.tag);
      })
    );

    const seen = new Set();
    const articles = results
      .flat()
      .filter((item) => {
        const key = item.title.toLowerCase().slice(0, 50);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 30);

    res.status(200).json({
      updatedAt: new Date().toISOString(),
      count: articles.length,
      articles
    });
  } catch (error) {
    res.status(500).json({ error: 'News fetch failed', details: error.message });
  }
};
