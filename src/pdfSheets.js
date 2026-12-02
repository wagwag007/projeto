import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const PAGE_MARGIN = 40;
const FORMAT_FIELD = "_cronicas_sheet_format";
const FORMAT_MARKER = "cronicas-da-noite-v5-pdf-1";
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const MAX_PDF_FIELDS = 500;
const MAX_DISCIPLINES = 60;
const DISCIPLINES_PER_PAGE = 6;
const SINGLE_LINE_LIMIT = 180;
const MULTILINE_LIMIT = 4000;

const identityFields = [
  ["name", "Nome do personagem"],
  ["player", "Jogador"],
  ["chronicle", "Crônica"],
  ["clan", "Clã"],
  ["concept", "Conceito"],
  ["predator", "Tipo de predador"],
  ["sire", "Senhor(a)"],
  ["generation", "Geração"],
  ["ambition", "Ambição"],
  ["desire", "Desejo"],
];

const noteFields = [
  ["convictions", "Convicções"],
  ["touchstones", "Âncoras"],
  ["advantages", "Vantagens / antecedentes"],
  ["flaws", "Complicações / defeitos"],
  ["customPowers", "Poderes e habilidades personalizados"],
];

const colors = {
  ink: rgb(0.12, 0.1, 0.14),
  muted: rgb(0.38, 0.33, 0.4),
  accent: rgb(0.67, 0.15, 0.29),
  border: rgb(0.72, 0.68, 0.74),
  input: rgb(0.98, 0.97, 0.98),
  rule: rgb(0.82, 0.78, 0.84),
};

function fieldKey(prefix, label) {
  const slug = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  return `${prefix}_${slug}`;
}

function toPdfText(value, fieldName, font, maxLength = SINGLE_LINE_LIMIT) {
  if (value === null || value === undefined) return "";
  if (typeof value !== "string" && typeof value !== "number") {
    throw new Error(`O campo "${fieldName}" tem um valor inválido.`);
  }

  const text = String(value);
  if (text.length > maxLength) {
    throw new Error(
      `O campo "${fieldName}" excede o limite de ${maxLength} caracteres do PDF.`,
    );
  }

  try {
    font.encodeText(text);
  } catch {
    throw new Error(
      `O campo "${fieldName}" contém caracteres não suportados pelo PDF.`,
    );
  }

  return text;
}

function toBoundedInteger(value, fieldName, min, max) {
  const text = String(value ?? "").trim();
  if (!/^\d+$/.test(text)) {
    throw new Error(`O campo "${fieldName}" precisa ser um número inteiro.`);
  }

  const number = Number(text);
  if (!Number.isSafeInteger(number) || number < min || number > max) {
    throw new Error(`O campo "${fieldName}" deve estar entre ${min} e ${max}.`);
  }

  return String(number);
}

function addHeader(page, section, pageNumber, pageCount, regular, bold) {
  page.drawText("CRÔNICAS DA NOITE · V5", {
    x: PAGE_MARGIN,
    y: PAGE_HEIGHT - 42,
    size: 15,
    font: bold,
    color: colors.accent,
  });
  page.drawText(section, {
    x: PAGE_MARGIN,
    y: PAGE_HEIGHT - 62,
    size: 9,
    font: regular,
    color: colors.muted,
  });
  page.drawText(`${pageNumber} / ${pageCount}`, {
    x: PAGE_WIDTH - PAGE_MARGIN - 42,
    y: PAGE_HEIGHT - 48,
    size: 8,
    font: regular,
    color: colors.muted,
  });
  page.drawLine({
    start: { x: PAGE_MARGIN, y: PAGE_HEIGHT - 74 },
    end: { x: PAGE_WIDTH - PAGE_MARGIN, y: PAGE_HEIGHT - 74 },
    thickness: 0.8,
    color: colors.rule,
  });
}

function addSectionTitle(page, title, y, bold) {
  page.drawText(title, {
    x: PAGE_MARGIN,
    y,
    size: 11,
    font: bold,
    color: colors.ink,
  });
}

function addTextField(form, page, options) {
  const {
    name,
    label,
    value,
    x,
    y,
    width,
    height = 20,
    font,
    bold,
    fontSize = 9,
    multiline = false,
    hidden = false,
  } = options;
  const maxLength = multiline ? MULTILINE_LIMIT : SINGLE_LINE_LIMIT;
  const text = toPdfText(value, label || name, font, maxLength);

  if (label) {
    page.drawText(label, {
      x,
      y: y + height + 4,
      size: 7.5,
      font,
      color: colors.muted,
    });
  }

  const field = form.createTextField(name);
  field.setMaxLength(maxLength);
  if (multiline) field.enableMultiline();
  field.setText(text);
  field.addToPage(page, {
    x,
    y,
    width,
    height,
    font,
    textColor: colors.ink,
    backgroundColor: colors.input,
    borderColor: colors.border,
    borderWidth: hidden ? 0 : 0.7,
    hidden,
  });
  field.setFontSize(fontSize);

  return field;
}

function addFormatMarker(form, page, font) {
  const marker = form.createTextField(FORMAT_FIELD);
  marker.setText(FORMAT_MARKER);
  marker.enableReadOnly();
  marker.addToPage(page, {
    x: 1,
    y: 1,
    width: 1,
    height: 1,
    font,
    hidden: true,
    borderWidth: 0,
  });
}

function addIdentityAndAttributes(doc, form, sheet, attributeGroups, pageCount, regular, bold) {
  const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  addHeader(page, "Identidade, atributos e recursos", 1, pageCount, regular, bold);
  addFormatMarker(form, page, regular);

  addSectionTitle(page, "Identidade", 746, bold);
  const rows = [
    [identityFields[0], identityFields[1]],
    [identityFields[2], identityFields[3]],
    [identityFields[4], identityFields[5]],
    [identityFields[6], identityFields[7]],
    [identityFields[8], identityFields[9]],
  ];
  const columns = [PAGE_MARGIN, 310];

  rows.forEach((row, rowIndex) => {
    const y = 700 - rowIndex * 37;
    row.forEach(([key, label], columnIndex) => {
      addTextField(form, page, {
        name: key,
        label,
        value: sheet[key],
        x: columns[columnIndex],
        y,
        width: 245,
        height: 19,
        font: regular,
      });
    });
  });

  addSectionTitle(page, "Atributos", 510, bold);
  const groupColumns = [PAGE_MARGIN, 222, 400];
  Object.entries(attributeGroups).forEach(([group, labels], groupIndex) => {
    const x = groupColumns[groupIndex];
    page.drawText(group, {
      x,
      y: 486,
      size: 8.5,
      font: bold,
      color: colors.ink,
    });
    labels.forEach((label, index) => {
      const y = 452 - index * 24;
      page.drawText(label, {
        x,
        y: y + 5,
        size: 7.5,
        font: regular,
        color: colors.ink,
      });
      addTextField(form, page, {
        name: fieldKey("attribute", label),
        value: toBoundedInteger(sheet.attributes?.[label], label, 0, 5),
        x: x + 110,
        y,
        width: 40,
        height: 17,
        font: regular,
        fontSize: 8,
      });
    });
  });

  addSectionTitle(page, "Recursos", 365, bold);
  const resources = [
    ["humanity", "Humanidade", 0, 0, 10],
    ["hunger", "Fome", 1, 0, 5],
    ["health_current", "Vitalidade atual", 2, 0, 99],
    ["health_max", "Vitalidade máxima", 0, 0, 99],
    ["willpower_current", "Força de vontade atual", 1, 0, 99],
    ["willpower_max", "Força de vontade máxima", 2, 0, 99],
  ];

  resources.forEach(([key, label, column, min, max], index) => {
    const row = index < 3 ? 0 : 1;
    const value =
      key === "health_current"
        ? sheet.health?.current
        : key === "health_max"
          ? sheet.health?.max
          : key === "willpower_current"
            ? sheet.willpower?.current
            : key === "willpower_max"
              ? sheet.willpower?.max
              : sheet[key];

    addTextField(form, page, {
      name: key,
      label,
      value: toBoundedInteger(value, label, min, max),
      x: groupColumns[column],
      y: row === 0 ? 326 : 279,
      width: 150,
      height: 19,
      font: regular,
    });
  });
}

function addSkills(doc, form, sheet, skillGroups, pageCount, regular, bold) {
  const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  addHeader(page, "Perícias", 2, pageCount, regular, bold);
  addSectionTitle(page, "Perícias (0 a 5)", 748, bold);

  const columns = [PAGE_MARGIN, 220, 400];
  Object.entries(skillGroups).forEach(([group, labels], groupIndex) => {
    const x = columns[groupIndex];
    page.drawText(group, {
      x,
      y: 716,
      size: 9,
      font: bold,
      color: colors.ink,
    });

    labels.forEach((label, index) => {
      const y = 686 - index * 25;
      page.drawText(label, {
        x,
        y: y + 4,
        size: 7.5,
        font: regular,
        color: colors.ink,
      });
      addTextField(form, page, {
        name: fieldKey("skill", label),
        value: toBoundedInteger(sheet.skills?.[label], label, 0, 5),
        x: x + 110,
        y,
        width: 40,
        height: 17,
        font: regular,
        fontSize: 8,
      });
    });
  });
}

function addDisciplines(doc, form, sheet, pageCount, regular, bold) {
  const slotCount = Math.max(DISCIPLINES_PER_PAGE, sheet.disciplines.length);
  const pageCountForDisciplines = Math.ceil(
    slotCount / DISCIPLINES_PER_PAGE,
  );

  for (let pageIndex = 0; pageIndex < pageCountForDisciplines; pageIndex += 1) {
    const pageNumber = pageIndex + 3;
    const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    addHeader(
      page,
      "Disciplinas e poderes",
      pageNumber,
      pageCount,
      regular,
      bold,
    );
    addSectionTitle(page, "Preencha os poderes escolhidos", 748, bold);

    for (let slot = 0; slot < DISCIPLINES_PER_PAGE; slot += 1) {
      const disciplineIndex = pageIndex * DISCIPLINES_PER_PAGE + slot;
      const discipline = sheet.disciplines[disciplineIndex];
      const y = 700 - slot * 94;

      addTextField(form, page, {
        name: `discipline_${disciplineIndex}_name`,
        label: `Disciplina ${disciplineIndex + 1}`,
        value: discipline?.name ?? "",
        x: PAGE_MARGIN,
        y,
        width: 310,
        height: 19,
        font: regular,
      });
      addTextField(form, page, {
        name: `discipline_${disciplineIndex}_level`,
        label: "Nível (1 a 5)",
        value: discipline
          ? toBoundedInteger(discipline.level, "Nível da disciplina", 1, 5)
          : "",
        x: 365,
        y,
        width: 75,
        height: 19,
        font: regular,
      });
      addTextField(form, page, {
        name: `discipline_${disciplineIndex}_notes`,
        label: "Poderes e anotações",
        value: discipline?.notes ?? "",
        x: PAGE_MARGIN,
        y: y - 57,
        width: PAGE_WIDTH - PAGE_MARGIN * 2,
        height: 37,
        font: regular,
        fontSize: 8,
        multiline: true,
      });
    }
  }
}

function addNotes(doc, form, sheet, pageCount, regular, bold) {
  const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  addHeader(page, "História e anotações", pageCount, pageCount, regular, bold);
  addSectionTitle(page, "História da personagem", 748, bold);

  const positions = [655, 555, 455, 355];
  noteFields.slice(0, 4).forEach(([key, label], index) => {
    addTextField(form, page, {
      name: key,
      label,
      value: sheet[key],
      x: PAGE_MARGIN,
      y: positions[index],
      width: PAGE_WIDTH - PAGE_MARGIN * 2,
      height: 65,
      font: regular,
      fontSize: 8,
      multiline: true,
    });
  });
  addTextField(form, page, {
    name: noteFields[4][0],
    label: noteFields[4][1],
    value: sheet[noteFields[4][0]],
    x: PAGE_MARGIN,
    y: 110,
    width: PAGE_WIDTH - PAGE_MARGIN * 2,
    height: 185,
    font: regular,
    fontSize: 8,
    multiline: true,
  });
}

export async function createSheetPdf(sheet, attributeGroups, skillGroups) {
  if (!Array.isArray(sheet.disciplines)) {
    throw new Error("A lista de disciplinas da ficha está inválida.");
  }
  if (sheet.disciplines.length > MAX_DISCIPLINES) {
    throw new Error(
      `O PDF suporta até ${MAX_DISCIPLINES} registros de disciplina por ficha.`,
    );
  }

  const disciplinePages = Math.ceil(
    Math.max(DISCIPLINES_PER_PAGE, sheet.disciplines.length) /
      DISCIPLINES_PER_PAGE,
  );
  const pageCount = 3 + disciplinePages;
  const document = await PDFDocument.create();
  document.setTitle("Crônicas da Noite - Ficha V5");
  document.setSubject(FORMAT_MARKER);
  document.setKeywords([FORMAT_MARKER]);

  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const form = document.getForm();

  addIdentityAndAttributes(
    document,
    form,
    sheet,
    attributeGroups,
    pageCount,
    regular,
    bold,
  );
  addSkills(document, form, sheet, skillGroups, pageCount, regular, bold);
  addDisciplines(document, form, sheet, pageCount, regular, bold);
  addNotes(document, form, sheet, pageCount, regular, bold);

  form.updateFieldAppearances(regular);
  return document.save();
}

function readTextField(form, fields, name, maxLength = MULTILINE_LIMIT) {
  if (!fields.has(name)) {
    throw new Error("Este PDF está incompleto ou não é uma ficha compatível.");
  }

  const value = form.getTextField(name).getText() ?? "";
  if (typeof value !== "string" || value.length > maxLength) {
    throw new Error(`O campo "${name}" excede o limite permitido.`);
  }

  return value;
}

function readIntegerField(form, fields, name, min, max) {
  const value = readTextField(form, fields, name, 12).trim();
  if (!/^\d+$/.test(value)) {
    throw new Error(`O campo "${name}" precisa ser um número inteiro.`);
  }

  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) {
    throw new Error(`O campo "${name}" deve estar entre ${min} e ${max}.`);
  }

  return number;
}

export async function readSheetPdf(file, attributeGroups, skillGroups) {
  if (!file || !Number.isFinite(file.size) || file.size <= 0) {
    throw new Error("Selecione um arquivo PDF válido.");
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new Error("O PDF excede o limite de 10 MB.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (
    bytes.byteLength > MAX_PDF_BYTES ||
    !new TextDecoder().decode(bytes.slice(0, 1024)).includes("%PDF-")
  ) {
    throw new Error("O arquivo selecionado não é um PDF válido.");
  }

  const document = await PDFDocument.load(bytes, { updateMetadata: false });
  const pageCount = document.getPageCount();
  const maxPages =
    3 + Math.ceil(MAX_DISCIPLINES / DISCIPLINES_PER_PAGE);
  if (pageCount < 4 || pageCount > maxPages) {
    throw new Error("O número de páginas não corresponde a uma ficha válida.");
  }

  const form = document.getForm();
  if (form.hasXFA()) {
    throw new Error("O PDF contém um formulário XFA não compatível.");
  }

  const fields = new Set(form.getFields().map((field) => field.getName()));
  if (fields.size > MAX_PDF_FIELDS) {
    throw new Error("O PDF contém campos demais para ser importado com segurança.");
  }
  if (
    !fields.has(FORMAT_FIELD) ||
    readTextField(form, fields, FORMAT_FIELD, 80) !== FORMAT_MARKER
  ) {
    throw new Error(
      "Este PDF não foi exportado como ficha preenchível por Crônicas da Noite.",
    );
  }

  const sheet = {};
  identityFields.forEach(([key]) => {
    sheet[key] = readTextField(form, fields, key, SINGLE_LINE_LIMIT);
  });

  sheet.attributes = {};
  Object.values(attributeGroups)
    .flat()
    .forEach((label) => {
      sheet.attributes[label] = readIntegerField(
        form,
        fields,
        fieldKey("attribute", label),
        0,
        5,
      );
    });

  sheet.skills = {};
  Object.values(skillGroups)
    .flat()
    .forEach((label) => {
      sheet.skills[label] = readIntegerField(
        form,
        fields,
        fieldKey("skill", label),
        0,
        5,
      );
    });

  sheet.humanity = readIntegerField(form, fields, "humanity", 0, 10);
  sheet.hunger = readIntegerField(form, fields, "hunger", 0, 5);
  sheet.health = {
    current: readIntegerField(form, fields, "health_current", 0, 99),
    max: readIntegerField(form, fields, "health_max", 0, 99),
  };
  sheet.willpower = {
    current: readIntegerField(form, fields, "willpower_current", 0, 99),
    max: readIntegerField(form, fields, "willpower_max", 0, 99),
  };

  sheet.disciplines = [];
  for (let index = 0; index < MAX_DISCIPLINES; index += 1) {
    const nameField = `discipline_${index}_name`;
    if (!fields.has(nameField)) break;

    const name = readTextField(form, fields, nameField, SINGLE_LINE_LIMIT);
    const rawLevel = readTextField(
      form,
      fields,
      `discipline_${index}_level`,
      12,
    ).trim();
    const notes = readTextField(
      form,
      fields,
      `discipline_${index}_notes`,
      MULTILINE_LIMIT,
    );

    if (name || rawLevel || notes) {
      const level = rawLevel
        ? readIntegerField(
            form,
            fields,
            `discipline_${index}_level`,
            1,
            5,
          )
        : 1;
      sheet.disciplines.push({ name, level, notes });
    }
  }

  noteFields.forEach(([key]) => {
    sheet[key] = readTextField(form, fields, key, MULTILINE_LIMIT);
  });

  return sheet;
}
