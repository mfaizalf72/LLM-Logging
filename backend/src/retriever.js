const { getDb } = require('./db');
const { getAllowedDepartments } = require('./rbac');

const STOP_WORDS = new Set([
  'what',
  'when',
  'where',
  'which',
  'who',
  'whom',
  'whose',
  'why',
  'how',
  'many',
  'much',
  'are',
  'was',
  'were',
  'is',
  'am',
  'be',
  'been',
  'being',
  'the',
  'and',
  'or',
  'for',
  'with',
  'from',
  'this',
  'that',
  'these',
  'those',
  'can',
  'could',
  'should',
  'would',
  'will',
  'shall',
  'may',
  'might',
  'does',
  'did',
  'do',
  'have',
  'has',
  'had',
  'allowed'
]);

function getKeywords(query) {
  return query
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter(word => word.length > 2 && !STOP_WORDS.has(word));
}

function searchAuthorizedChunks(query, userRole) {
  const db = getDb();
  const allowedDepartments = getAllowedDepartments(userRole);
  const keywords = getKeywords(query);

  if (keywords.length === 0) return [];

  const placeholders = allowedDepartments.map(() => '?').join(',');

  const rows = db.prepare(`
    SELECT 
      id,
      document_id,
      chunk_text,
      chunk_index,
      department,
      source_title
    FROM document_chunks
    WHERE department IN (${placeholders})
    LIMIT 100
  `).all(...allowedDepartments);

  const scored = rows.map(row => {
    const text = row.chunk_text.toLowerCase();
    let score = 0;

    keywords.forEach(keyword => {
      if (text.includes(keyword)) score += 1;
    });

    return { ...row, score };
  });

  const minimumScore = keywords.length === 1 ? 1 : 2;

  return scored
    .filter(row => row.score >= minimumScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

module.exports = {
  searchAuthorizedChunks
};