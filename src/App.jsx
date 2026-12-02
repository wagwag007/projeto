import React, { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "cronicas-da-noite-v5-sheets";
const INTRO_DURATION_MS = 3100;

const ATTRIBUTE_GROUPS = {
  Físicos: ["Força", "Destreza", "Vigor"],
  Sociais: ["Carisma", "Manipulação", "Compostura"],
  Mentais: ["Inteligência", "Raciocínio", "Determinação"],
};

const SKILL_GROUPS = {
  Físicas: [
    "Atletismo",
    "Briga",
    "Ofícios",
    "Condução",
    "Armas de Fogo",
    "Furto",
    "Armas Brancas",
    "Furtividade",
    "Sobrevivência",
  ],
  Sociais: [
    "Adestramento",
    "Etiqueta",
    "Manha",
    "Intimidação",
    "Liderança",
    "Performance",
    "Persuasão",
    "Lábia",
    "Perspicácia",
  ],
  Mentais: [
    "Acadêmicos",
    "Prontidão",
    "Finanças",
    "Investigação",
    "Medicina",
    "Ocultismo",
    "Política",
    "Ciência",
    "Tecnologia",
  ],
};

const DISCIPLINES = [
  "Animalismo",
  "Auspícios",
  "Feitiçaria de Sangue",
  "Celeridade",
  "Dominação",
  "Fortitude",
  "Oblivion",
  "Ofuscação",
  "Potência",
  "Presença",
  "Metamorfose",
];

const ALL_ATTRIBUTES = Object.values(ATTRIBUTE_GROUPS).flat();
const ALL_SKILLS = Object.values(SKILL_GROUPS).flat();

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

function createSheet() {
  return {
    id: createId(),
    name: "Novo personagem",
    player: "",
    chronicle: "",
    concept: "",
    clan: "",
    predator: "",
    sire: "",
    generation: "",
    ambition: "",
    desire: "",
    attributes: Object.fromEntries(ALL_ATTRIBUTES.map((name) => [name, 1])),
    skills: Object.fromEntries(ALL_SKILLS.map((name) => [name, 0])),
    humanity: 7,
    hunger: 1,
    health: { current: 4, max: 4 },
    willpower: { current: 2, max: 2 },
    convictions: "",
    touchstones: "",
    advantages: "",
    flaws: "",
    disciplines: [],
    customPowers: "",
  };
}

function normalizeSheet(sheet) {
  const defaults = createSheet();

  return {
    ...defaults,
    ...sheet,
    attributes: { ...defaults.attributes, ...sheet.attributes },
    skills: { ...defaults.skills, ...sheet.skills },
    health: { ...defaults.health, ...sheet.health },
    willpower: { ...defaults.willpower, ...sheet.willpower },
    disciplines: Array.isArray(sheet.disciplines) ? sheet.disciplines : [],
  };
}

function loadSheets() {
  try {
    const savedSheets = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

    if (!Array.isArray(savedSheets)) {
      throw new Error("Os dados salvos não estão no formato esperado.");
    }

    return savedSheets
      .filter((sheet) => sheet && typeof sheet.id === "string")
      .map(normalizeSheet);
  } catch (error) {
    console.error("Não foi possível carregar as fichas salvas:", error);
    return [];
  }
}

function makePdfFileName(name) {
  const slug = String(name || "ficha")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return `cronicas-da-noite-${slug || "ficha"}.pdf`;
}

function SectionCard({ title, description, children }) {
  return (
    <section className="section-card">
      <div className="section-title">
        <h3>{title}</h3>
        {description && <span>{description}</span>}
      </div>
      {children}
    </section>
  );
}

function Field({ label, value, onChange, type = "text", min, max }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type={type}
        min={min}
        max={max}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function TextAreaField({ label, value, onChange }) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea value={value ?? ""} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function DotGroups({ groups, values, onChange }) {
  return (
    <div className="dot-list">
      {Object.entries(groups).map(([groupName, names]) => (
        <div key={groupName}>
          <p className="field-label">{groupName}</p>
          {names.map((name) => (
            <label className="dot-row" key={name}>
              <span>{name}</span>
              <select
                aria-label={`${name}: pontos`}
                value={values[name] ?? 0}
                onChange={(event) => onChange(name, Number(event.target.value))}
              >
                {Array.from({ length: 6 }, (_, points) => (
                  <option key={points} value={points}>
                    {points}
                    {points > 0 ? ` · ${"●".repeat(points)}` : ""}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ))}
    </div>
  );
}

function ResourceBox({ label, value, onChange, min = 0, max }) {
  return (
    <div className="resource-box">
      <strong>{label}</strong>
      <input
        aria-label={label}
        type="number"
        min={min}
        max={max}
        value={value ?? 0}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

function TrackBox({ label, current, max, onChange, hint }) {
  return (
    <div className="resource-box">
      <strong>{label}</strong>
      <div className="resource-inputs">
        <input
          aria-label={`${label} atual`}
          type="number"
          min="0"
          value={current ?? 0}
          onChange={(event) => onChange("current", Number(event.target.value))}
        />
        <span>/</span>
        <input
          aria-label={`${label} máxima`}
          type="number"
          min="1"
          value={max ?? 1}
          onChange={(event) => onChange("max", Number(event.target.value))}
        />
      </div>
      <div className="derived">{hint}</div>
    </div>
  );
}

function DisciplineFields({ disciplines, onChange, onAdd, onRemove }) {
  return (
    <SectionCard
      title="Disciplinas"
      description="Adicione níveis e registre poderes escolhidos"
    >
      {disciplines.length === 0 ? (
        <p className="muted">
          Nenhuma disciplina adicionada. Escolha as disciplinas da personagem.
        </p>
      ) : (
        <div className="discipline-list">
          {disciplines.map((discipline, index) => (
            <div className="discipline-row" key={index}>
              <label className="sr-only" htmlFor={`discipline-${index}`}>
                Disciplina
              </label>
              <select
                id={`discipline-${index}`}
                value={discipline.name}
                onChange={(event) => onChange(index, "name", event.target.value)}
              >
                <option value="">Escolha uma disciplina</option>
                {DISCIPLINES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>

              <label className="sr-only" htmlFor={`discipline-level-${index}`}>
                Nível
              </label>
              <select
                id={`discipline-level-${index}`}
                value={discipline.level}
                onChange={(event) =>
                  onChange(index, "level", Number(event.target.value))
                }
              >
                {Array.from({ length: 6 }, (_, level) => (
                  <option key={level} value={level}>
                    Nível {level}
                  </option>
                ))}
              </select>

              <label className="sr-only" htmlFor={`discipline-notes-${index}`}>
                Poderes escolhidos e anotações
              </label>
              <textarea
                id={`discipline-notes-${index}`}
                placeholder="Poderes escolhidos / anotações"
                value={discipline.notes ?? ""}
                onChange={(event) => onChange(index, "notes", event.target.value)}
              />

              <button
                className="button danger remove-row"
                type="button"
                onClick={() => onRemove(index)}
              >
                Remover
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="button-row discipline-actions">
        <button className="button small" type="button" onClick={onAdd}>
          + Adicionar disciplina
        </button>
      </div>
      <p className="privacy-note">
        Registre aqui poderes escolhidos e consulte o livro/mesa para seus efeitos.
      </p>
    </SectionCard>
  );
}

function IdentityFields({ sheet, onChange }) {
  const fields = [
    ["Nome do personagem", "name"],
    ["Jogador", "player"],
    ["Crônica", "chronicle"],
    ["Conceito", "concept"],
    ["Clã", "clan"],
    ["Tipo de predador", "predator"],
    ["Senhor(a)", "sire"],
    ["Geração", "generation"],
    ["Ambição", "ambition"],
    ["Desejo", "desire"],
  ];

  return (
    <SectionCard title="Identidade" description="Informações da crônica">
      <div className="form-grid">
        {fields.map(([label, key]) => (
          <Field
            key={key}
            label={label}
            value={sheet[key]}
            onChange={(value) => onChange(key, value)}
          />
        ))}
      </div>
    </SectionCard>
  );
}

function ResourceFields({ sheet, onResourceChange }) {
  return (
    <SectionCard
      title="Recursos e trilhas"
      description="Limites e totais podem variar conforme a crônica"
    >
      <div className="resource-grid">
        <ResourceBox
          label="Humanidade"
          value={sheet.humanity}
          max={10}
          onChange={(value) => onResourceChange("humanity", value)}
        />
        <ResourceBox
          label="Fome"
          value={sheet.hunger}
          max={5}
          onChange={(value) => onResourceChange("hunger", value)}
        />
        <TrackBox
          label="Vitalidade"
          current={sheet.health.current}
          max={sheet.health.max}
          hint="Referência: 3 + Vigor"
          onChange={(part, value) => onResourceChange("health", value, part)}
        />
        <TrackBox
          label="Força de vontade"
          current={sheet.willpower.current}
          max={sheet.willpower.max}
          hint="Referência: Compostura + Determinação"
          onChange={(part, value) => onResourceChange("willpower", value, part)}
        />
      </div>
    </SectionCard>
  );
}

function NotesFields({ sheet, onChange }) {
  const fields = [
    ["Convicções", "convictions"],
    ["Âncoras", "touchstones"],
    ["Vantagens / antecedentes", "advantages"],
    ["Complicações / defeitos", "flaws"],
    ["Poderes e habilidades personalizados", "customPowers"],
  ];

  return (
    <SectionCard
      title="História e anotações"
      description="Use para decisões e lembretes da mesa"
    >
      <div className="form-grid">
        {fields.map(([label, key]) => (
          <TextAreaField
            key={key}
            label={label}
            value={sheet[key]}
            onChange={(value) => onChange(key, value)}
          />
        ))}
      </div>
    </SectionCard>
  );
}

function RollBuilder({ sheet }) {
  const [attribute, setAttribute] = useState(ALL_ATTRIBUTES[0]);
  const [skill, setSkill] = useState("");
  const [modifier, setModifier] = useState(0);

  const dicePool = Math.max(
    0,
    Number(sheet.attributes[attribute] || 0) +
      Number(sheet.skills[skill] || 0) +
      Number(modifier || 0),
  );

  return (
    <SectionCard
      title="Montar parada de dados"
      description="Some atributo + perícia para orientar a decisão"
    >
      <div className="form-grid">
        <label className="field">
          <span>Atributo</span>
          <select
            value={attribute}
            onChange={(event) => setAttribute(event.target.value)}
          >
            {ALL_ATTRIBUTES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Perícia (opcional)</span>
          <select value={skill} onChange={(event) => setSkill(event.target.value)}>
            <option value="">Sem perícia</option>
            {ALL_SKILLS.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="Modificador (+/-)"
          type="number"
          value={modifier}
          min={-10}
          max={10}
          onChange={setModifier}
        />
      </div>
      <div className="roll-result" aria-live="polite">
        <strong>
          {dicePool} {dicePool === 1 ? "dado" : "dados"}
        </strong>{" "}
        na parada
        {skill ? ` · ${attribute} + ${skill}` : ` · ${attribute}`}
        {Number(modifier) !== 0 &&
          ` · modificador ${Number(modifier) > 0 ? "+" : ""}${modifier}`}
        {Number(sheet.hunger) > 0 &&
          ` · ${sheet.hunger} dado(s) de Fome para considerar`}
      </div>
    </SectionCard>
  );
}

function SheetEditor({ sheet, onChange, onDelete }) {
  if (!sheet) {
    return (
      <div className="panel empty-state">
        <h2>Comece uma nova crônica</h2>
        <p>
          Crie uma ficha para registrar personagem, atributos, perícias e
          disciplinas.
        </p>
      </div>
    );
  }

  function changeAttribute(name, value) {
    const attributes = { ...sheet.attributes, [name]: value };
    const healthMax = Math.max(1, Number(attributes.Vigor || 0) + 3);
    const willpowerMax = Math.max(
      1,
      Number(attributes.Compostura || 0) +
        Number(attributes.Determinação || 0),
    );

    onChange({
      attributes,
      health: {
        ...sheet.health,
        max: healthMax,
        current: Math.min(Number(sheet.health.current || 0), healthMax),
      },
      willpower: {
        ...sheet.willpower,
        max: willpowerMax,
        current: Math.min(Number(sheet.willpower.current || 0), willpowerMax),
      },
    });
  }

  function changeResource(key, value, part) {
    if (key === "health" || key === "willpower") {
      onChange({ [key]: { ...sheet[key], [part]: value } });
      return;
    }
    onChange({ [key]: value });
  }

  function changeDiscipline(index, key, value) {
    const disciplines = sheet.disciplines.map((discipline, itemIndex) =>
      itemIndex === index ? { ...discipline, [key]: value } : discipline,
    );
    onChange({ disciplines });
  }

  return (
    <>
      <div className="sheet-heading">
        <div>
          <h2>{sheet.name || "Personagem sem nome"}</h2>
          <span className="muted">{sheet.clan || "Clã não definido"}</span>
        </div>
        <div className="button-row">
          <span className="save-status" role="status">
            Salvo neste navegador
          </span>
          <button
            className="button danger small"
            type="button"
            onClick={onDelete}
          >
            Excluir ficha
          </button>
        </div>
      </div>

      <IdentityFields
        sheet={sheet}
        onChange={(key, value) => onChange({ [key]: value })}
      />

      <SectionCard title="Atributos" description="Distribua de 0 a 5 pontos">
        <DotGroups
          groups={ATTRIBUTE_GROUPS}
          values={sheet.attributes}
          onChange={changeAttribute}
        />
      </SectionCard>

      <SectionCard
        title="Perícias"
        description="As 27 perícias da V5 · de 0 a 5 pontos"
      >
        <DotGroups
          groups={SKILL_GROUPS}
          values={sheet.skills}
          onChange={(name, value) =>
            onChange({ skills: { ...sheet.skills, [name]: value } })
          }
        />
      </SectionCard>

      <ResourceFields sheet={sheet} onResourceChange={changeResource} />

      <DisciplineFields
        disciplines={sheet.disciplines}
        onChange={changeDiscipline}
        onAdd={() =>
          onChange({
            disciplines: [...sheet.disciplines, { name: "", level: 1, notes: "" }],
          })
        }
        onRemove={(index) =>
          onChange({
            disciplines: sheet.disciplines.filter(
              (_, itemIndex) => itemIndex !== index,
            ),
          })
        }
      />

      <NotesFields
        sheet={sheet}
        onChange={(key, value) => onChange({ [key]: value })}
      />

      <RollBuilder sheet={sheet} />
    </>
  );
}

function SheetList({ sheets, activeId, onSelect, onAdd }) {
  return (
    <aside className="panel sidebar">
      <div className="sidebar-header">
        <h2>Minhas fichas</h2>
        <button className="button primary small" type="button" onClick={onAdd}>
          + Nova
        </button>
      </div>

      <div className="sheet-list">
        {sheets.length === 0 ? (
          <p className="muted">Nenhuma ficha criada ainda.</p>
        ) : (
          sheets.map((sheet) => (
            <button
              className={`sheet-choice${sheet.id === activeId ? " active" : ""}`}
              key={sheet.id}
              type="button"
              onClick={() => onSelect(sheet.id)}
            >
              <strong>{sheet.name || "Personagem sem nome"}</strong>
              <span>{sheet.player || sheet.clan || "Sem jogador definido"}</span>
            </button>
          ))
        )}
      </div>
    </aside>
  );
}

function GmCard({ sheet, onEdit }) {
  const topSkills = Object.entries(sheet.skills)
    .filter(([, points]) => Number(points) > 0)
    .sort((first, second) => Number(second[1]) - Number(first[1]))
    .slice(0, 3);

  const disciplines = sheet.disciplines
    .filter((discipline) => discipline.name)
    .map(
      (discipline) =>
        `${discipline.name} ${discipline.level || 0}${
          discipline.notes ? ` — ${discipline.notes}` : ""
        }`,
    )
    .join("\n");

  return (
    <article className="panel gm-card">
      <h3>{sheet.name || "Personagem sem nome"}</h3>
      <div className="gm-meta">
        {[sheet.player, sheet.clan, sheet.chronicle]
          .filter(Boolean)
          .join(" · ") || "Sem jogador, clã ou crônica definidos"}
      </div>

      <div className="gm-stats">
        <span className="pill">Fome {sheet.hunger ?? 0}</span>
        <span className="pill">Humanidade {sheet.humanity ?? 0}</span>
        <span className="pill">
          Vitalidade {sheet.health?.current ?? 0}/{sheet.health?.max ?? 0}
        </span>
        <span className="pill">
          Força de vontade {sheet.willpower?.current ?? 0}/
          {sheet.willpower?.max ?? 0}
        </span>
      </div>

      <p>
        <strong>Conceito:</strong> {sheet.concept || "—"}
      </p>
      <p>
        <strong>Ambição / Desejo:</strong>{" "}
        {[sheet.ambition, sheet.desire].filter(Boolean).join(" / ") || "—"}
      </p>
      <p>
        <strong>Perícias destacadas:</strong>{" "}
        {topSkills.map(([name, points]) => `${name} ${points}`).join(", ") || "—"}
      </p>

      <details className="gm-details">
        <summary>Ver ficha completa</summary>
        <p>
          <strong>Senhor(a):</strong> {sheet.sire || "—"} ·{" "}
          <strong>Geração:</strong> {sheet.generation || "—"} ·{" "}
          <strong>Predador:</strong> {sheet.predator || "—"}
        </p>
        <p>
          <strong>Atributos:</strong>{" "}
          {Object.entries(sheet.attributes)
            .map(([name, points]) => `${name} ${points}`)
            .join(" · ")}
        </p>
        <p>
          <strong>Perícias:</strong>{" "}
          {Object.entries(sheet.skills)
            .map(([name, points]) => `${name} ${points}`)
            .join(" · ")}
        </p>
        <p>
          <strong>Convicções:</strong> {sheet.convictions || "—"}
        </p>
        <p>
          <strong>Âncoras:</strong> {sheet.touchstones || "—"}
        </p>
        <p>
          <strong>Vantagens:</strong> {sheet.advantages || "—"}
        </p>
        <p>
          <strong>Complicações:</strong> {sheet.flaws || "—"}
        </p>
        <p>
          <strong>Disciplinas:</strong> {disciplines || "—"}
        </p>
        <p>
          <strong>Outros poderes/anotações:</strong> {sheet.customPowers || "—"}
        </p>
        <button
          className="button small"
          type="button"
          onClick={() => onEdit(sheet.id)}
        >
          Abrir para editar
        </button>
      </details>
    </article>
  );
}

function GmView({ sheets, onEdit }) {
  return (
    <section className="view" aria-label="Visão do mestre">
      <div className="section-title">
        <h2>Fichas da crônica</h2>
        <span>
          {sheets.length} {sheets.length === 1 ? "ficha" : "fichas"}
        </span>
      </div>

      {sheets.length === 0 ? (
        <div className="panel empty-state">
          <h2>Nenhuma ficha disponível</h2>
          <p>
            Crie uma ficha ou importe o PDF preenchível enviado por um jogador.
          </p>
        </div>
      ) : (
        <div className="gm-grid">
          {sheets.map((sheet) => (
            <GmCard key={sheet.id} sheet={sheet} onEdit={onEdit} />
          ))}
        </div>
      )}

      <p className="privacy-note">
        Esta tela não possui autenticação: qualquer pessoa com acesso a este
        navegador pode abrir e editar as fichas. Para uma mesa com acesso remoto
        e permissões reais, é necessário conectar a aplicação a um servidor.
      </p>
    </section>
  );
}

function App() {
  const [sheets, setSheets] = useState(loadSheets);
  const [activeId, setActiveId] = useState(sheets[0]?.id ?? null);
  const [activeView, setActiveView] = useState("player");
  const [showIntro, setShowIntro] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [saveMessage, setSaveMessage] = useState("");
  const importInput = useRef(null);
  const activeSheet = sheets.find((sheet) => sheet.id === activeId) ?? null;

  useEffect(() => {
    if (!showIntro) return undefined;

    const timeout = window.setTimeout(
      () => setShowIntro(false),
      INTRO_DURATION_MS,
    );

    return () => window.clearTimeout(timeout);
  }, [showIntro]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sheets));
        setSaveMessage("");
      } catch (error) {
        console.error("Não foi possível salvar as fichas:", error);
        setSaveMessage(
          "Erro ao salvar neste navegador. Baixe um PDF da ficha como cópia.",
        );
      }
    }, 200);

    return () => window.clearTimeout(timeout);
  }, [sheets]);

  function addSheet() {
    const sheet = createSheet();
    setSheets((currentSheets) => [...currentSheets, sheet]);
    setActiveId(sheet.id);
    setActiveView("player");
  }

  function updateActiveSheet(changes) {
    setSheets((currentSheets) =>
      currentSheets.map((sheet) =>
        sheet.id === activeId ? { ...sheet, ...changes } : sheet,
      ),
    );
  }

  function deleteActiveSheet() {
    if (!activeSheet) return;
    if (
      !window.confirm(
        `Excluir a ficha de ${activeSheet.name || "personagem"}? Esta ação não pode ser desfeita.`,
      )
    ) {
      return;
    }

    const remainingSheets = sheets.filter((sheet) => sheet.id !== activeId);
    setSheets(remainingSheets);
    setActiveId(remainingSheets[0]?.id ?? null);
  }

  async function exportActiveSheetPdf() {
    if (!activeSheet) return;

    try {
      const { createSheetPdf } = await import("./pdfSheets.js");
      const pdf = await createSheetPdf(
        activeSheet,
        ATTRIBUTE_GROUPS,
        SKILL_GROUPS,
      );
      const url = URL.createObjectURL(
        new Blob([pdf], { type: "application/pdf" }),
      );
      const link = document.createElement("a");

      link.href = url;
      link.download = makePdfFileName(activeSheet.name);
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error("Falha ao exportar ficha em PDF:", error);
      const message =
        error instanceof Error ? error.message : "Erro inesperado ao gerar o PDF.";
      window.alert(`Não foi possível exportar o PDF: ${message}`);
    }
  }

  async function importSheetPdf(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const { readSheetPdf } = await import("./pdfSheets.js");
      const sheetData = await readSheetPdf(
        file,
        ATTRIBUTE_GROUPS,
        SKILL_GROUPS,
      );
      const importedSheet = normalizeSheet(sheetData);

      setSheets((currentSheets) => [...currentSheets, importedSheet]);
      setActiveId(importedSheet.id);
      setActiveView("player");
      window.alert(
        `Ficha "${importedSheet.name || "Personagem sem nome"}" importada do PDF.`,
      );
    } catch (error) {
      console.error("Falha ao importar ficha PDF:", error);
      const message =
        error instanceof Error ? error.message : "Erro inesperado ao ler o PDF.";
      window.alert(`Não foi possível importar o PDF: ${message}`);
    } finally {
      event.target.value = "";
    }
  }

  function editSheet(id) {
    setActiveId(id);
    setActiveView("player");
  }

  return (
    <>
      {showIntro && (
        <div
          className="intro-screen"
          role="status"
          aria-label="Crônicas da Noite"
        >
          <div className="intro-content">
            <div className="intro-emblem" aria-hidden="true">
              <svg
                className="intro-core"
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M12 1C13.5 8.5 15.5 10.5 23 12C15.5 13.5 13.5 15.5 12 23C10.5 15.5 8.5 13.5 1 12C8.5 10.5 10.5 8.5 12 1Z" />
              </svg>
            </div>
            <div className="intro-title">
              <p>Crônicas da Noite</p>
              <span>Vampiro: A Máscara · V5</span>
            </div>
          </div>
        </div>
      )}
      <main
        className="app-shell"
        aria-hidden={showIntro}
        inert={showIntro ? "" : undefined}
      >
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <img src="/cronicas-logo.png" alt="" />
          </div>
          <div>
            <h1>Crônicas da Noite</h1>
            <p className="subtitle">Ficha de personagem · Vampiro: A Máscara · V5</p>
          </div>
        </div>

        <div className="top-actions">
          <button
            className="button"
            type="button"
            onClick={exportActiveSheetPdf}
            disabled={!activeSheet}
          >
            Baixar ficha PDF
          </button>
          <button
            className="button"
            type="button"
            onClick={() => importInput.current?.click()}
          >
            Importar ficha PDF
          </button>
          <input
            ref={importInput}
            className="sr-only"
            type="file"
            accept="application/pdf,.pdf"
            onChange={importSheetPdf}
          />
        </div>
      </header>

      <div className="notice">
        As fichas ficam somente neste navegador. Exporte a ficha atual como PDF
        preenchível para compartilhar ou restaurar; o arquivo não é criptografado,
        então envie-o apenas por um canal confiável. Não há contas nem
        sincronização online.
      </div>

      {saveMessage && (
        <div className="notice save-error" role="alert">
          {saveMessage}
        </div>
      )}

      <nav className="tabs" aria-label="Seções da aplicação">
        <button
          className={`tab${activeView === "player" ? " active" : ""}`}
          type="button"
          aria-selected={activeView === "player"}
          onClick={() => setActiveView("player")}
        >
          Jogador · fichas
        </button>
        <button
          className={`tab${activeView === "gm" ? " active" : ""}`}
          type="button"
          aria-selected={activeView === "gm"}
          onClick={() => setActiveView("gm")}
        >
          Mestre · visualizar
        </button>
      </nav>

      {activeView === "player" ? (
        <section className="view" aria-label="Gerenciar fichas">
          <div className="layout">
            <SheetList
              sheets={sheets}
              activeId={activeId}
              onSelect={setActiveId}
              onAdd={addSheet}
            />
            <div className="sheet-content">
              <SheetEditor
                sheet={activeSheet}
                onChange={updateActiveSheet}
                onDelete={deleteActiveSheet}
              />
              {!activeSheet && (
                <button
                  className="button primary empty-add"
                  type="button"
                  onClick={addSheet}
                >
                  Criar ficha
                </button>
              )}
            </div>
          </div>
        </section>
      ) : (
        <GmView sheets={sheets} onEdit={editSheet} />
      )}
      </main>
    </>
  );
}

export default App;
