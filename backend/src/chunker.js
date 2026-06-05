function chunkText(text, chunkSize = 800, overlap = 100) {
  const chunks = [];
  let start = 0;

  const cleanText = text.replace(/\s+/g, " ").trim();

  while (start < cleanText.length) {
    const end = start + chunkSize;
    chunks.push(cleanText.slice(start, end));
    start += chunkSize - overlap;
  }

  return chunks;
}

module.exports = { chunkText };