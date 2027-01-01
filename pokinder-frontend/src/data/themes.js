export function isThemeLight(theme) {
  switch (theme) {
    case "hyperball":
    case "masterball":
      return false;
    default:
      return true;
  }
}

export const themes = ["pokeball", "superball", "hyperball", "masterball", "premierball"];
