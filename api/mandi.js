module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=7200');

  const apiKey = process.env.DATA_GOV_API_KEY;
  if (!apiKey) {
    return res.status(200).json({
      configured: false,
      records: [],
      message: 'Live mandi rates ke liye Vercel mein DATA_GOV_API_KEY add karein.'
    });
  }

  const state = req.query.state || '';
  const baseUrl =
    'https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070';

  const params = new URLSearchParams({
    'api-key': apiKey,
    format: 'json',
    limit: '60',
    'filters[commodity]': 'Mustard'
  });

  if (state && state !== 'All') {
    params.append('filters[state]', state);
  }

  try {
    const response = await fetch(`${baseUrl}?${params.toString()}`);
    if (!response.ok) {
      throw new Error(`API status ${response.status}`);
    }
    const data = await response.json();
    const records = (data.records || []).map((r) => ({
      state: r.state,
      district: r.district,
      market: r.market,
      variety: r.variety,
      min: Number(r.min_price) || 0,
      max: Number(r.max_price) || 0,
      modal: Number(r.modal_price) || 0,
      date: r.arrival_date
    }));

    const validModals = records.map((r) => r.modal).filter((v) => v > 0);
    const avgModal = validModals.length
      ? Math.round(validModals.reduce((a, b) => a + b, 0) / validModals.length)
      : 0;

    res.status(200).json({
      configured: true,
      updatedAt: new Date().toISOString(),
      avgModal,
      count: records.length,
      records
    });
  } catch (error) {
    res.status(500).json({
      configured: true,
      error: 'Mandi data fetch failed',
      details: error.message
    });
  }
};
