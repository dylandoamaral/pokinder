const PATH_PATTERN = /^(0*[1-9]\d*)\.(0*[1-9]\d*)([a-z]*(?:_[0-9]+[a-z]*)?)(\$?)$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function fusionUrl(path, id, head, body) {
  const match = PATH_PATTERN.exec(path);
  if (!match || !UUID_PATTERN.test(id) || !head || !body) {
    throw new Error(`Invalid fusion identity: ${path}`);
  }

  const params = new URLSearchParams({ head, body });
  if (match[3]) params.set("variant", match[3]);
  params.set("id", id);
  return `/fusion?${params.toString()}`;
}

export function parseFusionPokemonIds(path) {
  const match = PATH_PATTERN.exec(path);
  if (!match) return null;

  return {
    head: Number(match[1]),
    body: Number(match[2]),
  };
}

export function parseFusionParameters(params) {
  for (const key of ["head", "body", "variant", "id"]) {
    if (params.getAll(key).length > 1) return null;
  }
  const head = params.get("head");
  const body = params.get("body");
  const variant = params.get("variant") || "";
  const id = params.get("id");
  if (
    !head?.trim() ||
    !body?.trim() ||
    head.length > 100 ||
    body.length > 100 ||
    !/^[a-z]*(?:_[0-9]+[a-z]*)?$/.test(variant) ||
    (id !== null && !UUID_PATTERN.test(id))
  ) {
    return null;
  }
  return { head, body, variant, id };
}
