function encode(value) {
  return btoa(JSON.stringify(value));
}

/** Build a token readable by the frontend, which never verifies the signature. */
export function buildToken(subject) {
  return `${encode({ alg: "HS256" })}.${encode({ sub: subject })}.signature`;
}
