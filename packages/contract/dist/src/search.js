// Message search (spec 01.8 and 03.6, U9). Contract only: GET /api/search answers 501 until the server lands.
export const SEARCH_LIMITS = { queryMin: 2, queryMax: 200, limitMax: 50, limitDefault: 20, snippetMax: 300 };
