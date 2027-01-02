/**
 * Simplify a text to search in it, without case, accents and punctuation.
 */
export function normalize(text) {
  return text
    .normalize("NFD")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .toLowerCase()
    .trim();
}

export function levenshtein(word1, word2) {
  word1 = word1.toLowerCase();
  word2 = word2.toLowerCase();

  const len1 = word1.length;
  const len2 = word2.length;
  const dp = Array(len1 + 1)
    .fill()
    .map(() => Array(len2 + 1).fill(0));

  for (let i = 0; i <= len1; i++) {
    for (let j = 0; j <= len2; j++) {
      if (i === 0) {
        dp[i][j] = j;
      } else if (j === 0) {
        dp[i][j] = i;
      } else if (word1[i - 1] === word2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
  }
  return dp[len1][len2];
}

export function capitalize(val) {
  return String(val).charAt(0).toUpperCase() + String(val).slice(1).toLocaleLowerCase();
}
