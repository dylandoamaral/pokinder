import { allPokemonNames } from "../utils/pokemon";

const specialOptions = [
  { value: "All", label: "All" },
  { value: "Legendary", label: "Legendary" },
  { value: "Mythical", label: "Mythical" },
  { value: "Starter", label: "Starter" },
];

const pokemonOptions = allPokemonNames().map((name) => ({
  value: name,
  label: name,
}));

export const groupOptions = [
  {
    label: "Specials",
    options: specialOptions,
  },
  {
    label: "Pokemons",
    options: pokemonOptions,
  },
];

export const unlockStatusOptions = [
  {
    label: "Status",
    options: [
      { value: "All", label: "All" },
      { value: "Unlocked", label: "Unlocked" },
      { value: "Locked", label: "Locked" },
    ],
  },
];

export const findOptionByValue = (value, groups = groupOptions) => {
  for (const group of groups) {
    const foundOption = group.options.find((option) => option.value === value);
    if (foundOption) {
      return foundOption;
    }
  }
  return null;
};
