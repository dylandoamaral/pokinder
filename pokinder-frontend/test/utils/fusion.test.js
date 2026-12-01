import { fusionUrl, parseFusionParameters, parseFusionPokemonIds } from "../../src/utils/fusion";

describe("parseFusionPokemonIds", () => {
  test.each([
    ["65.282", { head: 65, body: 282 }],
    ["65.282a", { head: 65, body: 282 }],
    ["65.282a$", { head: 65, body: 282 }],
    ["219.450_1", { head: 219, body: 450 }],
    ["146.450_1a", { head: 146, body: 450 }],
    ["421.074a$", { head: 421, body: 74 }],
  ])("parses Pokémon IDs from %s", (path, expected) => {
    expect(parseFusionPokemonIds(path)).toEqual(expected);
  });

  test.each(["invalid", "0.1", "1.000"])("returns null for invalid fusion path %s", (path) => {
    expect(parseFusionPokemonIds(path)).toBeNull();
  });
});

describe("fusion URLs", () => {
  const id = "12345678-1234-4234-8234-123456789012";

  test.each([
    ["219.450_1", "_1"],
    ["146.450_1a", "_1a"],
    ["421.074a$", "a"],
    ["65.282", ""],
  ])("round-trips the variant from %s", (path, variant) => {
    const url = fusionUrl(path, id, "Head", "Body");
    const params = new URLSearchParams(url.split("?")[1]);
    expect(parseFusionParameters(params)).toEqual({ head: "Head", body: "Body", variant, id });
  });

  test.each(["_abc", "_1_", "a/b"])("rejects malformed variant %s", (variant) => {
    expect(parseFusionParameters(new URLSearchParams({ head: "Head", body: "Body", variant }))).toBeNull();
  });
});
