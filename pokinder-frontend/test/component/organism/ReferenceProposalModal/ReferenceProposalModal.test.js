import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";

import { mockBackend } from "../../../utils/backend";

import ReferenceProposalModal from "../../../../src/component/organism/ReferenceProposalModal/ReferenceProposalModal";

import { initInternationalization } from "../../../../src/context/internationalization";

const NINTENDO = { id: "nintendo", name: "Nintendo" };
const SEGA = { id: "sega", name: "Sega" };
const REFERENCES = [
  { id: "reference-1", name: "Sonic", family: SEGA },
  { id: "reference-2", name: "Mario", family: NINTENDO },
];

function renderModal({ fusionReferences, references = REFERENCES } = {}) {
  const requests = mockBackend({
    "GET /reference_family": () => ({ data: [NINTENDO, SEGA] }),
    "GET /reference": () => ({ data: references }),
    "POST /reference_proposal": () => ({ status: 201 }),
  });

  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReferenceProposalModal
        isVisible
        onClose={() => {}}
        fusionId="fusion"
        fusionPath="1.1"
        fusionReferences={fusionReferences}
      />
    </QueryClientProvider>,
  );

  return requests;
}

async function pick(label, input, option) {
  const select = screen.getByRole("combobox", { name: label });
  fireEvent.change(select, { target: { value: input } });
  fireEvent.click(await screen.findByRole("option", { name: option }));
}

function getSubmit() {
  return screen.getByRole("button", { name: "Propose a reference" });
}

async function expectProposal(requests, family, name) {
  fireEvent.click(getSubmit());

  await waitFor(() =>
    expect(requests.find(({ route }) => route === "POST /reference_proposal")?.body).toEqual({
      fusions_id: "fusion",
      reference_family_name: family,
      reference_name: name,
    }),
  );
}

describe("Test cases for ReferenceProposalModal component", () => {
  beforeAll(() => initInternationalization());

  it("Existing reference should be proposed without asking its family", async () => {
    const requests = renderModal();

    await pick("Reference", "mar", "Mario (Nintendo)");

    expect(screen.queryByRole("combobox", { name: "Family" })).toBeNull();
    await expectProposal(requests, "Nintendo", "Mario");
  });

  it("Existing reference should be found from its family", async () => {
    const requests = renderModal();

    await pick("Reference", "sega", "Sonic (Sega)");

    await expectProposal(requests, "Sega", "Sonic");
  });

  it("References should not be listed before searching", async () => {
    renderModal();

    fireEvent.keyDown(screen.getByRole("combobox", { name: "Reference" }), { key: "ArrowDown" });

    expect(await screen.findByText("Type a name or a family")).toBeTruthy();
    expect(screen.queryByRole("option")).toBeNull();
  });

  it.each([
    { device: "computer", hasPointer: true },
    { device: "phone", hasPointer: false },
  ])("Reference should be focused on a computer only, on a $device", ({ hasPointer }) => {
    const matchMedia = vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      matches: hasPointer && query === "(pointer: fine)",
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    renderModal();

    const select = screen.getByRole("combobox", { name: "Reference" });
    expect(document.activeElement === select).toBe(hasPointer);

    matchMedia.mockRestore();
  });

  it("Family should be focused when the reference is new", async () => {
    renderModal();

    await pick("Reference", "Tails", 'Propose "Tails" as a new reference');

    expect(document.activeElement).toBe(screen.getByRole("combobox", { name: "Family" }));
  });

  it("New reference should need a family", async () => {
    const requests = renderModal();

    await pick("Reference", "Tails", 'Propose "Tails" as a new reference');
    expect(getSubmit().disabled).toBe(true);
    await pick("Family", "Seg", "Sega");

    await expectProposal(requests, "Sega", "Tails");
  });

  it("Family should be forgotten when the new reference is replaced", async () => {
    renderModal();

    await pick("Reference", "Tails", 'Propose "Tails" as a new reference');
    await pick("Family", "Seg", "Sega");
    await pick("Reference", "Knuckles", 'Propose "Knuckles" as a new reference');

    await waitFor(() => expect(screen.queryByText("Sega")).toBeNull());
    expect(getSubmit().disabled).toBe(true);
  });

  it("User should know when some references are not displayed", async () => {
    const references = Array.from({ length: 51 }, (_, i) => ({
      id: `reference-${i}`,
      name: `Mario ${i}`,
      family: NINTENDO,
    }));
    renderModal({ references });

    fireEvent.change(screen.getByRole("combobox", { name: "Reference" }), {
      target: { value: "mario" },
    });

    const more = await screen.findByRole("option", { name: "Type to see more results" });
    expect(more.getAttribute("aria-disabled")).toBe("true");
  });

  it("Close reference should be suggested when the name has a typo", async () => {
    const requests = renderModal();

    await pick("Reference", "Mairo", "Mario (Nintendo)");

    await expectProposal(requests, "Nintendo", "Mario");
  });

  it("Reference should be proposed once with a double click", async () => {
    const requests = renderModal();
    await pick("Reference", "mar", "Mario (Nintendo)");

    fireEvent.click(getSubmit());
    await waitFor(() => expect(getSubmit().disabled).toBe(true));
    fireEvent.click(getSubmit());

    await expectProposal(requests, "Nintendo", "Mario");
    expect(requests.filter(({ route }) => route === "POST /reference_proposal")).toHaveLength(1);
  });

  it.each(["Mario", "MÁRIO", "Mario!"])(
    "Reference already linked as %j should not be proposed",
    async (name) => {
      renderModal({ fusionReferences: [{ family_name: "Nintendo", name }] });

      await pick("Reference", "mar", "Mario (Nintendo)");

      expect(screen.getByText("The reference is already linked.")).toBeTruthy();
      expect(getSubmit().disabled).toBe(true);
    },
  );

  it.each([
    { family_name: "Nintendo", name: "Wario" },
    { family_name: "Sega", name: "Mario" },
  ])("Reference should be proposed when only $name of $family_name is linked", async (linked) => {
    const requests = renderModal({ fusionReferences: [linked] });

    await pick("Reference", "mar", "Mario (Nintendo)");

    expect(screen.queryByText("The reference is already linked.")).toBeNull();
    await expectProposal(requests, "Nintendo", "Mario");
  });
});
