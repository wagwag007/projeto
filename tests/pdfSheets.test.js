import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { createSheetPdf, readSheetPdf } from "../src/pdfSheets.js";

const attributeGroups = {
  Físicos: ["Força"],
  Sociais: ["Carisma"],
  Mentais: ["Inteligência"],
};

const skillGroups = {
  Físicas: ["Briga"],
  Sociais: ["Lábia"],
  Mentais: ["Tecnologia"],
};

function createTestSheet() {
  return {
    name: "Teste áé",
    player: "Jogador",
    chronicle: "Crônica",
    concept: "Investigador",
    clan: "Tremere",
    predator: "Sangue",
    sire: "Mestre",
    generation: "13",
    ambition: "Poder",
    desire: "Conhecimento",
    attributes: { Força: 4, Carisma: 3, Inteligência: 2 },
    skills: { Briga: 3, Lábia: 2, Tecnologia: 1 },
    humanity: 7,
    hunger: 2,
    health: { current: 4, max: 5 },
    willpower: { current: 3, max: 6 },
    disciplines: Array.from({ length: 7 }, (_, index) => ({
      name: `Disciplina ${index + 1}`,
      level: (index % 5) + 1,
      notes: `Anotação ${index + 1}`,
    })),
    convictions: "Não trair aliados.",
    touchstones: "Irmã",
    advantages: "Refúgio",
    flaws: "Inimigo",
    customPowers: "Marca da noite",
  };
}

test("exports and imports all sheet data through a fillable PDF", async () => {
  const sheet = createTestSheet();
  const bytes = await createSheetPdf(sheet, attributeGroups, skillGroups);
  const document = await PDFDocument.load(bytes);
  const restored = await readSheetPdf(
    new Blob([bytes], { type: "application/pdf" }),
    attributeGroups,
    skillGroups,
  );

  assert.equal(document.getPageCount(), 5);
  assert.deepEqual(restored, sheet);
});

test("rejects files that are not PDFs", async () => {
  await assert.rejects(
    readSheetPdf(
      new Blob(["not a PDF"]),
      attributeGroups,
      skillGroups,
    ),
    /PDF válido/,
  );
});

test("rejects out-of-range values edited in the PDF", async () => {
  const bytes = await createSheetPdf(
    createTestSheet(),
    attributeGroups,
    skillGroups,
  );
  const document = await PDFDocument.load(bytes);
  const form = document.getForm();
  form.getTextField("attribute_forca").setText("6");
  form.updateFieldAppearances(
    await document.embedFont(StandardFonts.Helvetica),
  );

  const editedBytes = await document.save();
  await assert.rejects(
    readSheetPdf(
      new Blob([editedBytes], { type: "application/pdf" }),
      attributeGroups,
      skillGroups,
    ),
    /entre 0 e 5/,
  );
});
