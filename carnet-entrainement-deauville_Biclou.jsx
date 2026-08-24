import React, { useState, useEffect, useMemo, useCallback } from "react";

/* ---------- Dates & constants ---------- */

const DOW_LABELS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const MONTH_LABELS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

const pad = (n) => String(n).padStart(2, "0");
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const sameDay = (a, b) => toKey(a) === toKey(b);
const addDays = (d, n) => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};
const startOfDay = (d) => {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
};

const RACE_DATE = startOfDay(new Date(2027, 5, 20)); // 20 juin 2027

// Tests seuil (FTP) : tous les jeudis matin, espacés d'~8 semaines,
// aucun pendant l'affûtage (jambes fraîches à préserver avant course).
const FTP_TEST_DATES = [
  new Date(2026, 7, 27),  // Test initial
  new Date(2026, 9, 22),  // Fin Base 1
  new Date(2026, 11, 17), // Fin Base 2
  new Date(2027, 1, 11),  // Milieu Build 1
  new Date(2027, 3, 8),   // Fin Build 2 / entrée Affûtage spécifique
].map(startOfDay);
const isFtpTestDay = (date) => FTP_TEST_DATES.some((d) => sameDay(d, date));

/* ---------- Nutrition ---------- */

function parseDurationMinutes(durationStr) {
  if (!durationStr) return null;
  const hMatch = durationStr.match(/(\d+)\s*h\s*(\d{1,2})?/);
  if (hMatch) return parseInt(hMatch[1], 10) * 60 + (hMatch[2] ? parseInt(hMatch[2], 10) : 0);
  const minMatch = durationStr.match(/(\d+)\s*min/);
  if (minMatch) return parseInt(minMatch[1], 10);
  return null;
}

const AVG_SPEED_BY_TYPE = {
  velo_recup: 20, velo_endurance: 23, velo_tempo: 25, velo_intervals: 24, velo_long: 23,
};

function estimateMinutes(type, durationStr, distanceKm) {
  const parsed = parseDurationMinutes(durationStr);
  if (parsed != null) return parsed;
  if (distanceKm != null) {
    return Math.round((distanceKm / (AVG_SPEED_BY_TYPE[type] || 23)) * 60);
  }
  return null;
}

function nutritionAdvice(type, durationStr, distanceKm) {
  if (type === "repos") return null;
  if (type === "muscu") return "Eau suffit pendant la séance. Un encas avec un peu de protéines dans l'heure qui suit aide à la récupération musculaire.";
  if (type === "test_ftp") return "Eau seule pendant l'effort (20 min, trop court pour manger). Une pastille TA caféine fruits rouges 15-20 min avant si vous voulez tester son effet sur un effort seuil — comme le jour de la course.";

  const minutes = estimateMinutes(type, durationStr, distanceKm);
  if (minutes == null) return null;
  if (minutes < 60) return "Eau seule, pas de ravitaillement nécessaire.";
  if (minutes < 90) return "Eau + 1 gel TA ou pâte de cacahuète TA vers le milieu de la séance, surtout si vous êtes à jeun ou si l'intensité est soutenue.";
  if (minutes < 150) return "Eau + 30-60 g de glucides/heure : alternez gel TA et barre Cliff ou Styrkr riz. Sur les séances clés (tempo/intervalles), une pastille TA caféine est un bon moment pour tester son effet à l'effort.";
  return "Eau + électrolytes + 60-90 g de glucides/heure : barre Cliff en début de sortie (estomac frais), puis alternez gel TA / pâte de cacahuète TA / barre Styrkr riz toutes les 30-40 min. Pastille TA caféine fruits rouges vers la 2ᵉ heure. C'est la sortie idéale pour tester un produit pas encore validé (jamais un nouveau produit le jour J).";
}

const BLOCKS = [
  {
    id: "base1", label: "Base 1 — Endurance fondamentale", color: "#4fb0d9",
    start: startOfDay(new Date(2026, 7, 27)), end: startOfDay(new Date(2026, 10, 1)),
    startLong: 30, endLong: 60, recovery: true,
    days: [
      { type: "repos", label: "Repos" },
      [
        { type: "velo_endurance", label: "Vélo + gammes", duration: "1h - 1h15", intensity: "Z2-Z3 (3×5 min Z3)" },
        { type: "velo_endurance", label: "Vélo cadence", duration: "1h - 1h15", intensity: "Z2 + 5×3 min cadence >100 rpm" },
        { type: "velo_endurance", label: "Vélo technique", duration: "1h", intensity: "Z2, travail virages/freinage sur circuit connu" },
      ],
      { type: "muscu", label: "Renfo — Bas du corps",
        exercises: [
          "Presse à cuisses : 3x12-15, charge modérée",
          "Squat gobelet ou squat guidé (smith machine) : 3x12",
          "Fentes marchées (mains libres ou petits haltères) : 3x10/jambe",
          "Leg curl (ischios) : 3x12",
          "Mollets debout sur machine ou step : 3x15",
        ],
      },
      { type: "repos", label: "Repos" },
      { type: "muscu", label: "Renfo — Gainage & haut du corps",
        exercises: [
          "Tirage horizontal poulie basse : 3x12",
          "Développé couché haltères ou pompes : 3x10-12",
          "Rowing haltère unilatéral : 3x10/bras",
          "Planche : 3x30-45s",
          "Gainage latéral : 3x30s/côté",
        ],
      },
      [
        { type: "velo_endurance", label: "Sortie moyenne vallonnée", kmRole: "medium", factor: 0.55, intensity: "Z2-Z3, terrain vallonné" },
        { type: "velo_endurance", label: "Sortie moyenne, position aéro", kmRole: "medium", factor: 0.55, intensity: "Z2, insister sur le placement sur le cintre" },
        { type: "velo_endurance", label: "Sortie moyenne, nouveau parcours", kmRole: "medium", factor: 0.55, intensity: "Z2-Z3, va explorer une route que tu ne connais pas" },
      ],
      { type: "velo_long", label: "Sortie longue", kmRole: "long", intensity: "Z2 strict" },
    ],
  },
  {
    id: "base2", label: "Base 2 — Volume + tempo", color: "#4fb0d9",
    start: startOfDay(new Date(2026, 10, 1)), end: startOfDay(new Date(2027, 0, 1)),
    startLong: 50, endLong: 78, recovery: true,
    days: [
      { type: "repos", label: "Repos" },
      { type: "velo_tempo", label: "Vélo tempo", duration: "1h15", intensity: "Z2 + 4×6 min Z3", detail: "Nuit tombée, verglas, pluie glacée ? Fais cette séance en intérieur sur un vélo de salle, mêmes zones de FC." },
      { type: "muscu", label: "Renfo — Force générale/max",
        exercises: [
          "Squat (barre libre si à l'aise, sinon smith machine) : 4x6-8, charge lourde",
          "Presse à cuisses unilatérale : 3x8/jambe",
          "Soulevé de terre roumain (barre ou haltères) : 3x8",
          "Fentes bulgares (pied arrière surélevé) : 3x8/jambe",
          "Gainage lesté (disque sur le dos, planche) : 3x30s",
        ],
      },
      { type: "repos", label: "Repos" },
      { type: "muscu", label: "Renfo — Force générale/max",
        exercises: [
          "Squat : 4x6-8, charge lourde",
          "Presse à cuisses unilatérale : 3x8/jambe",
          "Soulevé de terre roumain : 3x8",
          "Fentes bulgares : 3x8/jambe",
          "Gainage lesté : 3x30s",
        ],
      },
      { type: "velo_tempo", label: "Sortie moyenne", kmRole: "medium", factor: 0.55, intensity: "Z3, terrain vallonné" },
      { type: "velo_long", label: "Sortie longue", kmRole: "long", intensity: "Z2, 20 dernières min en Z3" },
    ],
  },
  {
    id: "build1", label: "Build 1 — Seuil & bosses", color: "#e0713c",
    start: startOfDay(new Date(2027, 0, 1)), end: startOfDay(new Date(2027, 2, 1)),
    startLong: 78, endLong: 90, recovery: true,
    days: [
      { type: "repos", label: "Repos" },
      { type: "velo_intervals", label: "Intervalles seuil", duration: "1h15-1h30", intensity: "4-6×5 min Z4", detail: "En intérieur (vélo de salle) si nuit/verglas, c'est même idéal pour ce type d'intervalles précis." },
      { type: "muscu", label: "Renfo — Force max",
        exercises: [
          "Squat : 4-5x4-6, charge lourde (proche de l'échec technique, pas au-delà)",
          "Presse à cuisses : 3x6, lourd",
          "Soulevé de terre roumain : 3x6",
          "Fentes bulgares chargées (haltères en main) : 3x6/jambe",
          "Gainage avancé (planche + levée de jambe alternée) : 3x10 levées/côté",
        ],
      },
      { type: "velo_recup", label: "Récup active", duration: "45 min", intensity: "Z1", detail: "Peut se faire en intérieur (vélo de salle ou tapis) si conditions difficiles dehors." },
      { type: "muscu", label: "Renfo — Force max",
        exercises: [
          "Squat : 4-5x4-6, charge lourde",
          "Presse à cuisses : 3x6, lourd",
          "Soulevé de terre roumain : 3x6",
          "Fentes bulgares chargées : 3x6/jambe",
          "Gainage avancé : 3x10 levées/côté",
        ],
      },
      { type: "velo_tempo", label: "Bosses enchaînées", kmRole: "medium", factor: 0.55, intensity: "Z3-Z4" },
      { type: "velo_long", label: "Sortie longue", kmRole: "long", intensity: "Z2 → Z3 en fin de sortie" },
    ],
  },
  {
    id: "build2", label: "Build 2 — Simulation course", color: "#e0713c",
    start: startOfDay(new Date(2027, 2, 1)), end: startOfDay(new Date(2027, 4, 1)),
    startLong: 90, endLong: 110, recovery: true,
    days: [
      { type: "repos", label: "Repos" },
      { type: "velo_intervals", label: "Seuil / VO2max", duration: "1h30", intensity: "5×6 min Z4 ou 8×3 min Z5" },
      { type: "muscu", label: "Renfo — Puissance",
        exercises: [
          "Squat sauté (poids du corps ou charge légère) : 4x5, vitesse maximale",
          "Presse à cuisses rapide (~40-50% de la charge Build 1) : 3x6",
          "Fentes sautées alternées : 3x6/jambe",
          "Gainage dynamique (mountain climbers ou planche + rotation) : 3x20s",
        ],
      },
      { type: "velo_recup", label: "Vélo récup", duration: "1h", intensity: "Z1-Z2" },
      { type: "repos", label: "Repos" },
      { type: "velo_tempo", label: "Simulation D+", kmRole: "medium", factor: 0.65, intensity: "Z3, chercher du dénivelé" },
      { type: "velo_long", label: "Sortie très longue", kmRole: "long", intensity: "Z2" },
    ],
  },
  {
    id: "peak", label: "Affûtage spécifique", color: "#c6f135",
    start: startOfDay(new Date(2027, 4, 1)), end: startOfDay(new Date(2027, 5, 1)),
    startLong: 100, endLong: 70, recovery: false,
    days: [
      { type: "repos", label: "Repos" },
      { type: "velo_intervals", label: "Allure course", duration: "1h15", intensity: "Blocs à ~25-26 km/h" },
      { type: "muscu", label: "Renfo maintenance",
        exercises: [
          "Squat : 2-3x5, charge modérée, jamais à l'échec",
          "Gainage : 2x30-45s",
        ],
      },
      { type: "velo_recup", label: "Vélo récup", duration: "45 min", intensity: "Z1" },
      { type: "repos", label: "Repos" },
      { type: "velo_tempo", label: "Sortie vive", kmRole: "medium", factor: 0.6, intensity: "Z3" },
      { type: "velo_long", label: "Sortie longue allure cible", kmRole: "long", intensity: "Z2-Z3, reconnaissance si possible" },
    ],
  },
  {
    id: "taper", label: "Affûtage final", color: "#e0c23c",
    start: startOfDay(new Date(2027, 5, 1)), end: RACE_DATE,
    startLong: 45, endLong: 15, recovery: false,
    days: [
      { type: "repos", label: "Repos" },
      { type: "velo_endurance", label: "Vélo + activations", duration: "45 min", intensity: "Z2 + 3×1 min Z4" },
      { type: "muscu", label: "Renfo très léger",
        exercises: [
          "Squat au poids du corps : 2x10",
          "Gainage léger : 2x20s",
          "Mobilisations articulaires (chevilles, hanches)",
        ],
      },
      { type: "repos", label: "Repos" },
      { type: "velo_recup", label: "Réveil musculaire", duration: "30-40 min", intensity: "Z2 + accélérations" },
      { type: "repos", label: "Repos" },
      { type: "velo_recup", label: "Sortie courte", kmRole: "long", intensity: "Z2" },
    ],
  },
];

const TYPE_COLORS = {
  repos: "#454b57",
  muscu: "#9b7fd4",
  velo_recup: "#3f7f9f",
  velo_endurance: "#4fb0d9",
  velo_tempo: "#e0c23c",
  velo_intervals: "#e0713c",
  velo_long: "#c6f135",
  course: "#ffd23c",
  test_ftp: "#ff6b9d",
  none: "#2a2e36",
};

const TYPE_TEXT_DARK = new Set(["velo_long", "velo_tempo", "course", "test_ftp"]);

const LEGEND = [
  ["repos", "Repos"],
  ["velo_endurance", "Vélo endurance"],
  ["velo_tempo", "Tempo / bosses"],
  ["velo_intervals", "Intervalles"],
  ["velo_long", "Sortie longue"],
  ["muscu", "Renfo"],
  ["test_ftp", "Test seuil"],
  ["course", "Course"],
];

function getDayInfo(date) {
  const key = toKey(date);
  if (sameDay(date, RACE_DATE)) {
    return {
      key, type: "course", label: "Jour J — Triathlon L Deauville (relais, vélo seul)",
      detail: "90 km · env. 1290 m D+ · objectif 3h30 - 3h45",
      nutrition: "Reprenez exactement le protocole validé sur vos sorties longues de Build 2 / Affûtage : barre Cliff en début, puis gel TA / pâte cacahuète TA / barre Styrkr riz en rotation, pastille TA caféine vers la 2ᵉ heure. Rien de nouveau aujourd'hui — et comme vous partez frais (relais), pensez au repas pré-course 2-3h avant votre départ, pas seulement à l'effort en lui-même.",
      blockLabel: "Course", blockColor: "#ffd23c", distanceKm: 90, role: null,
    };
  }
  const block = BLOCKS.find((b) => date.getTime() >= b.start.getTime() && date.getTime() < b.end.getTime());
  if (!block) {
    return {
      key, type: "none",
      label: date.getTime() < BLOCKS[0].start.getTime() ? "Avant le plan" : "Après la course",
      blockLabel: null, distanceKm: null, role: null,
    };
  }
  const dow = (date.getDay() + 6) % 7;

  // weekIndex est calculé ici, AVANT la sélection du template, pour pouvoir
  // faire tourner les variantes de séance quand block.days[dow] est un tableau.
  const totalWeeks = Math.max(1, Math.round((block.end.getTime() - block.start.getTime()) / (7 * 86400000)));
  const weekIndex = Math.min(totalWeeks - 1, Math.floor((date.getTime() - block.start.getTime()) / (7 * 86400000)));

  let tpl = block.days[dow];
  if (Array.isArray(tpl)) {
    tpl = tpl[weekIndex % tpl.length];
  }

  const daysToRace = Math.round((RACE_DATE.getTime() - date.getTime()) / 86400000);
  if (block.id === "taper") {
    if (daysToRace === 1) tpl = { type: "repos", label: "Repos complet", detail: "Vérifie ton matériel : pression pneus, freins, sacoches, gels prêts." };
    else if (daysToRace === 2) tpl = { type: "velo_recup", label: "Réveil musculaire", duration: "20-25 min", intensity: "Z2 + 3-4 accélérations de 20s" };
    else if (daysToRace === 3) tpl = { type: "repos", label: "Repos", detail: "Dernière grosse récup avant le rush final." };
  }

  if (isFtpTestDay(date)) {
    tpl = {
      type: "test_ftp",
      label: "Test seuil (FTP) — 20 min",
      duration: "≈ 50 min (éch. + test + retour au calme)",
      intensity: "20 min à l'effort le plus rapide soutenable",
      detail:
        "Échauffement 15 min progressif Z1→Z3 avec 2-3 accélérations de 1 min. " +
        "Puis 20 min non-stop à l'allure la plus rapide que tu peux tenir sur toute la durée " +
        "(sur ta piste de 10 km : fais un aller-retour ou plusieurs boucles pour totaliser les 20 min sans interruption). " +
        "Note distance, vitesse moyenne et FC moyenne sur ces 20 min. Retour au calme 10 min. " +
        "FC seuil ≈ FC moyenne du test. Vitesse seuil = distance / 20 min, sert de repère pour caler tes zones Z2-Z4. " +
        "Avec capteur de puissance : FTP ≈ 95% de la puissance moyenne des 20 min. À refaire à l'identique dans ~8 semaines pour suivre ta progression.",
    };
  }

  const fraction = totalWeeks > 1 ? weekIndex / (totalWeeks - 1) : 0;
  const isRecoveryWeek = block.recovery && (weekIndex + 1) % 4 === 0;
  let longKm = Math.round(block.startLong + (block.endLong - block.startLong) * fraction);
  if (isRecoveryWeek) longKm = Math.round(longKm * 0.75);

  let distanceKm = null;
  if (tpl.kmRole === "long") distanceKm = longKm;
  else if (tpl.kmRole === "medium") distanceKm = Math.round(longKm * (tpl.factor || 0.55));

  return {
    key, type: tpl.type, label: tpl.label, duration: tpl.duration || null,
    intensity: tpl.intensity || null, detail: tpl.detail || null,
    exercises: tpl.exercises || null,
    nutrition: nutritionAdvice(tpl.type, tpl.duration, distanceKm),
    distanceKm, role: tpl.kmRole || null,
    blockLabel: block.label, blockColor: block.color,
    isRecoveryWeek, weekIndex: weekIndex + 1, totalWeeks,
  };
}

function shortCellLabel(info, adjKm) {
  if (info.type === "none") return "";
  if (info.type === "course") return "🏁 COURSE";
  if (info.type === "repos") return "Repos";
  if (info.type === "muscu") return "Renfo";
  if (info.type === "test_ftp") return "Test FTP";
  if (info.type === "velo_intervals") return "Intervalles";
  if (info.distanceKm != null) return `${adjKm} km`;
  if (info.type === "velo_recup") return "Récup";
  return "Vélo";
}

function rpeColor(rpe) {
  if (rpe == null) return "#6b7280";
  if (rpe >= 8) return "#e05a4a";
  if (rpe >= 6) return "#e0c23c";
  return "#4fbf8b";
}

/* ---------- Adaptive logic ---------- */

function useAdjustment(logs) {
  return useMemo(() => {
    const today = startOfDay(new Date());
    const entries = Object.entries(logs)
      .filter(([, v]) => v && v.rpe != null)
      .map(([k, v]) => ({ date: new Date(k + "T00:00:00"), ...v }))
      .filter((e) => e.date.getTime() < today.getTime())
      .sort((a, b) => b.date - a.date)
      .slice(0, 5);

    if (entries.length === 0) return { factor: 1, note: null };

    const avgRpe = entries.reduce((s, e) => s + Number(e.rpe || 0), 0) / entries.length;
    let factor = 1;
    let note = null;
    if (avgRpe >= 8) {
      factor = 0.85;
      note = "Ressenti élevé sur tes dernières séances (RPE moyen ≥ 8) → charge réduite d'environ 15% sur les prochaines sorties chiffrées, en attendant que ça redescende.";
    } else if (avgRpe <= 4) {
      factor = 1.08;
      note = "Bonnes sensations récentes (RPE moyen ≤ 4) → léger supplément de volume proposé sur les prochaines sorties.";
    }

    const lastLong = entries.find((e) => e.role === "long" && e.plannedKm && e.actualKm != null);
    if (lastLong && lastLong.actualKm < lastLong.plannedKm * 0.8) {
      const ratio = Math.max(0.6, lastLong.actualKm / lastLong.plannedKm);
      if (ratio < factor) factor = ratio;
      note = "Ta dernière sortie longue n'a pas été complétée en totalité → la distance des prochaines sorties longues est recalée sur ce que tu as réellement tenu.";
    }

    return { factor, note };
  }, [logs]);
}

/* ---------- Storage helpers ---------- */

const STORAGE_KEY = "training-logs";

/* ---------- UI ---------- */

const STATUS_OPTIONS = [
  { id: "done", label: "Fait comme prévu" },
  { id: "swapped", label: "Remplacé (autre activité)" },
  { id: "modified", label: "Fait, modifié" },
  { id: "missed", label: "Non fait" },
  { id: "rest_taken", label: "Repos pris" },
];

const STATUS_ICON = { done: "✓", swapped: "↔", modified: "±", missed: "✕", rest_taken: "☾" };
const STATUS_ICON_COLOR = {
  done: "#8fd97f", swapped: "#4fa8e0", modified: "#e0c23c", missed: "#e05a4a", rest_taken: "#9aa0a8",
};

function DayCell({ date, inMonth, info, adjKm, log, isToday, onClick }) {
  const color = TYPE_COLORS[info.type] || TYPE_COLORS.none;
  const darkText = TYPE_TEXT_DARK.has(info.type);
  const label = shortCellLabel(info, adjKm);
  const adjusted = info.distanceKm != null && adjKm !== info.distanceKm;

  return (
    <button
      onClick={() => info.type !== "none" && onClick()}
      className="dc"
      style={{
        opacity: inMonth ? 1 : 0.35,
        cursor: info.type === "none" ? "default" : "pointer",
        outline: isToday ? "2px solid #c6f135" : "none",
        outlineOffset: "-2px",
      }}
    >
      <div className="dc-top">
        <span className="dc-date">{date.getDate()}</span>
        {log && (
          <span
            className="dc-status-badge"
            style={{ background: STATUS_ICON_COLOR[log.status] || "#6b7280" }}
            title={STATUS_OPTIONS.find((o) => o.id === log.status)?.label || ""}
          >
            {STATUS_ICON[log.status] || "•"}
          </span>
        )}
      </div>
      {info.type !== "none" && (
        <div
          className="dc-chip"
          style={{
            background: color,
            color: darkText ? "#12151a" : "#f4f5f6",
          }}
        >
          {label}
          {adjusted && <span className="dc-adj">{adjKm < info.distanceKm ? " ↓" : " ↑"}</span>}
        </div>
      )}
    </button>
  );
}

function DayModal({ date, info, adjKm, log, onClose, onSave, onDelete }) {
  const isFuture = date.getTime() > startOfDay(new Date()).getTime();
  const [status, setStatus] = useState(log?.status || "done");
  const [altActivity, setAltActivity] = useState(log?.altActivity ?? "");
  const [rpe, setRpe] = useState(log?.rpe ?? 5);
  const [actualKm, setActualKm] = useState(log?.actualKm ?? "");
  const [duration, setDuration] = useState(log?.duration ?? "");
  const [elevation, setElevation] = useState(log?.elevation ?? "");
  const [hr, setHr] = useState(log?.hr ?? "");
  const [notes, setNotes] = useState(log?.notes ?? "");

  const dateLabel = date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const handleSubmit = () => {
    onSave({
      status, altActivity: altActivity || null, rpe: Number(rpe),
      actualKm: actualKm === "" ? null : Number(actualKm),
      duration: duration || null,
      elevation: elevation === "" ? null : Number(elevation),
      hr: hr === "" ? null : Number(hr),
      notes: notes || null,
      plannedKm: info.distanceKm,
      role: info.role,
      type: info.type,
      savedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div className="modal-block" style={{ color: info.blockColor }}>{info.blockLabel}</div>
            <div className="modal-date">{dateLabel}</div>
          </div>
          <button className="icon-btn" onClick={onClose}>✕</button>
        </div>

        <div className="modal-session" style={{ borderLeftColor: TYPE_COLORS[info.type] }}>
          <div className="modal-session-label">{info.label}</div>
          {info.detail && <div className="modal-session-sub">{info.detail}</div>}
          <div className="modal-session-meta">
            {info.duration && <span>{info.duration}</span>}
            {info.intensity && <span>{info.intensity}</span>}
            {info.distanceKm != null && (
              <span>
                {adjKm} km{adjKm !== info.distanceKm ? ` (prévu ${info.distanceKm} km)` : ""}
              </span>
            )}
          </div>
          {info.isRecoveryWeek && <div className="modal-tag">Semaine de récupération — volume allégé</div>}
          {info.exercises && (
            <ul className="modal-exercises">
              {info.exercises.map((ex, i) => (
                <li key={i}>{ex}</li>
              ))}
            </ul>
          )}
          {info.nutrition && (
            <div className="modal-nutrition">
              <span className="modal-nutrition-label">🍌 Nutrition</span>
              <p>{info.nutrition}</p>
            </div>
          )}
        </div>

        {info.type === "none" ? (
          <div className="modal-empty">Hors plan.</div>
        ) : isFuture ? (
          <div className="modal-empty">Séance à venir — reviens ici après l'avoir faite pour noter ton ressenti.</div>
        ) : (
          <div className="modal-form">
            <label className="f-label">Statut</label>
            <div className="f-status-row">
              {STATUS_OPTIONS.map((o) => (
                <button
                  key={o.id}
                  className={`f-status ${status === o.id ? "active" : ""}`}
                  onClick={() => setStatus(o.id)}
                >
                  {o.label}
                </button>
              ))}
            </div>

            {(status === "swapped" || status === "modified") && (
              <>
                <label className="f-label">Qu'avez-vous fait à la place ?</label>
                <input
                  className="f-input"
                  type="text"
                  value={altActivity}
                  onChange={(e) => setAltActivity(e.target.value)}
                  placeholder="ex : vélo 1h Z2 (pas de salle disponible)"
                  style={{ width: "100%" }}
                />
              </>
            )}

            <label className="f-label">Ressenti (RPE 1 = très facile — 10 = épuisant)</label>
            <div className="f-rpe-row">
              <input type="range" min="1" max="10" value={rpe} onChange={(e) => setRpe(e.target.value)} />
              <span className="f-rpe-value" style={{ color: rpeColor(Number(rpe)) }}>{rpe}</span>
            </div>

            <div className="f-grid">
              <div>
                <label className="f-label">Distance réelle (km)</label>
                <input className="f-input" type="number" value={actualKm} onChange={(e) => setActualKm(e.target.value)} placeholder={info.distanceKm ?? "—"} />
              </div>
              <div>
                <label className="f-label">Durée réelle</label>
                <input className="f-input" type="text" value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="ex: 1h20" />
              </div>
              <div>
                <label className="f-label">D+ réel (m)</label>
                <input className="f-input" type="number" value={elevation} onChange={(e) => setElevation(e.target.value)} />
              </div>
              <div>
                <label className="f-label">FC moyenne (bpm)</label>
                <input className="f-input" type="number" value={hr} onChange={(e) => setHr(e.target.value)} />
              </div>
            </div>

            <label className="f-label">Notes</label>
            <textarea className="f-textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Sensations, météo, douleurs, matériel..." />

            <div className="modal-actions">
              {log && <button className="btn btn-ghost" onClick={onDelete}>Effacer</button>}
              <button className="btn btn-primary" onClick={handleSubmit}>Enregistrer</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TrainingCalendar() {
  const [logs, setLogs] = useState({});
  const [loaded, setLoaded] = useState(false);
  const [viewMonth, setViewMonth] = useState(new Date(2026, 7, 1));
  const [selectedKey, setSelectedKey] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get(STORAGE_KEY, false);
        if (res && res.value) setLogs(JSON.parse(res.value));
      } catch (e) {
        // no data yet, that's fine
      }
      setLoaded(true);
    })();
  }, []);

  const persist = useCallback(async (next) => {
    setLogs(next);
    try {
      const res = await window.storage.set(STORAGE_KEY, JSON.stringify(next), false);
      if (!res) setError("La sauvegarde a échoué, réessaie.");
      else setError(null);
    } catch (e) {
      setError("La sauvegarde a échoué, réessaie.");
    }
  }, []);

  const { factor, note } = useAdjustment(logs);
  const today = startOfDay(new Date());

  const cells = useMemo(() => {
    const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
    const gridStart = addDays(first, -((first.getDay() + 6) % 7));
    const daysInMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0).getDate();
    const rows = Math.ceil(((first.getDay() + 6) % 7 + daysInMonth) / 7);
    const arr = [];
    for (let i = 0; i < rows * 7; i++) {
      const d = addDays(gridStart, i);
      arr.push(d);
    }
    return arr;
  }, [viewMonth]);

  const selectedDate = selectedKey ? new Date(selectedKey + "T00:00:00") : null;
  const selectedInfo = selectedDate ? getDayInfo(selectedDate) : null;

  const daysToRace = Math.round((RACE_DATE.getTime() - today.getTime()) / 86400000);

  if (!loaded) {
    return <div className="tc-loading">Chargement du carnet…</div>;
  }

  return (
    <div className="tc-app">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        .tc-app {
          font-family: 'Space Grotesk', system-ui, sans-serif;
          background: #12151a;
          color: #eef0f2;
          border-radius: 16px;
          padding: 20px;
          max-width: 100%;
        }
        .tc-loading { color: #9aa1ac; padding: 24px; font-family: 'Space Grotesk', sans-serif; }

        .tc-header { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-end; gap:12px; margin-bottom:14px; }
        .tc-title { font-size: 20px; font-weight:700; margin:0; letter-spacing:-0.01em; }
        .tc-sub { color:#9aa1ac; font-size:13px; margin-top:2px; font-family:'JetBrains Mono', monospace; }
        .tc-race { text-align:right; }
        .tc-race-num { font-family:'JetBrains Mono', monospace; font-size:26px; font-weight:600; color:#c6f135; line-height:1; }
        .tc-race-label { font-size:11px; color:#9aa1ac; text-transform:uppercase; letter-spacing:0.06em; }

        .tc-legend { display:flex; flex-wrap:wrap; gap:10px; margin-bottom:14px; }
        .tc-legend-item { display:flex; align-items:center; gap:5px; font-size:11px; color:#9aa1ac; }
        .tc-legend-swatch { width:9px; height:9px; border-radius:2px; }

        .tc-banner { background:#1b1f26; border:1px solid #2f3542; border-left:3px solid #c6f135; border-radius:8px; padding:10px 12px; font-size:12.5px; color:#c9cdd3; margin-bottom:14px; line-height:1.5; }
        .tc-error { background:#2a1616; border:1px solid #5a2a2a; color:#f0a; color:#e0a3a3; border-radius:8px; padding:8px 12px; font-size:12px; margin-bottom:12px; }

        .tc-nav { display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; }
        .tc-nav-title { font-weight:600; font-size:15px; text-transform:capitalize; }
        .tc-nav-btns { display:flex; gap:6px; }
        .nav-btn { background:#1b1f26; border:1px solid #2f3542; color:#eef0f2; border-radius:6px; padding:5px 10px; font-size:12px; cursor:pointer; font-family:'Space Grotesk', sans-serif; }
        .nav-btn:hover { background:#232833; }

        .tc-dow { display:grid; grid-template-columns:repeat(7,1fr); gap:4px; margin-bottom:4px; }
        .tc-dow span { text-align:center; font-size:10px; color:#6b7280; text-transform:uppercase; letter-spacing:0.05em; }

        .tc-grid { display:grid; grid-template-columns:repeat(7,1fr); gap:4px; }
        .dc { background:#181b21; border:1px solid #262b33; border-radius:8px; padding:6px; min-height:64px; display:flex; flex-direction:column; justify-content:space-between; text-align:left; font-family:inherit; }
        .dc-top { display:flex; justify-content:space-between; align-items:center; }
        .dc-date { font-size:11px; color:#7d8590; font-family:'JetBrains Mono', monospace; }
        .dc-status-badge { width:15px; height:15px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:10px; font-weight:700; color:#12151a; line-height:1; }
        .dc-chip { margin-top:4px; font-size:10.5px; font-weight:600; border-radius:5px; padding:3px 5px; line-height:1.2; }
        .dc-adj { opacity:0.8; }

        .modal-overlay { position:fixed; inset:0; background:rgba(8,10,13,0.7); display:flex; align-items:center; justify-content:center; z-index:1000; padding:16px; }
        .modal { background:#181b21; border:1px solid #2f3542; border-radius:14px; padding:20px; max-width:440px; width:100%; max-height:88vh; overflow-y:auto; font-family:'Space Grotesk', sans-serif; }
        .modal-head { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:14px; }
        .modal-block { font-size:11px; text-transform:uppercase; letter-spacing:0.05em; font-weight:600; }
        .modal-date { font-size:16px; font-weight:600; text-transform:capitalize; margin-top:2px; }
        .icon-btn { background:transparent; border:none; color:#9aa1ac; font-size:16px; cursor:pointer; }

        .modal-session { border-left:3px solid; padding-left:12px; margin-bottom:16px; }
        .modal-session-label { font-weight:600; font-size:15px; }
        .modal-session-sub { color:#9aa1ac; font-size:12.5px; margin-top:2px; }
        .modal-session-meta { display:flex; flex-wrap:wrap; gap:10px; margin-top:6px; font-family:'JetBrains Mono', monospace; font-size:12px; color:#c6f135; }
        .modal-tag { margin-top:8px; display:inline-block; background:#2a2416; color:#e0c23c; font-size:11px; padding:3px 8px; border-radius:5px; }
        .modal-exercises { margin:10px 0 0; padding-left:18px; font-size:12.5px; color:#c9cdd3; line-height:1.6; }
        .modal-exercises li { margin-bottom:2px; }
        .modal-nutrition { margin-top:12px; background:#171f16; border:1px solid #2c3d2a; border-radius:8px; padding:9px 11px; }
        .modal-nutrition-label { font-size:11px; font-weight:600; color:#8fd97f; text-transform:uppercase; letter-spacing:0.04em; }
        .modal-nutrition p { margin:5px 0 0; font-size:12.5px; color:#c9cdd3; line-height:1.5; }

        .modal-empty { color:#7d8590; font-size:13px; padding:8px 0; }

        .f-label { display:block; font-size:11px; color:#9aa1ac; text-transform:uppercase; letter-spacing:0.04em; margin:12px 0 6px; }
        .f-status-row { display:flex; flex-wrap:wrap; gap:6px; }
        .f-status { background:#1e222a; border:1px solid #2f3542; color:#c9cdd3; border-radius:6px; padding:6px 10px; font-size:12px; cursor:pointer; font-family:'Space Grotesk', sans-serif; }
        .f-status.active { background:#c6f135; color:#12151a; border-color:#c6f135; font-weight:600; }
        .f-rpe-row { display:flex; align-items:center; gap:12px; }
        .f-rpe-row input[type=range] { flex:1; }
        .f-rpe-value { font-family:'JetBrains Mono', monospace; font-weight:700; font-size:16px; width:24px; text-align:center; }
        .f-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px 12px; }
        .f-input, .f-textarea { width:100%; background:#1e222a; border:1px solid #2f3542; color:#eef0f2; border-radius:6px; padding:8px; font-size:13px; font-family:'Space Grotesk', sans-serif; }
        .f-textarea { min-height:60px; resize:vertical; }

        .modal-actions { display:flex; justify-content:flex-end; gap:8px; margin-top:18px; }
        .btn { border-radius:7px; padding:9px 16px; font-size:13px; font-weight:600; cursor:pointer; border:none; font-family:'Space Grotesk', sans-serif; }
        .btn-primary { background:#c6f135; color:#12151a; }
        .btn-ghost { background:transparent; color:#e0a3a3; border:1px solid #4a2e2e; }

        @media (max-width: 520px) {
          .dc { min-height:52px; padding:4px; }
          .dc-chip { font-size:9px; padding:2px 4px; }
          .tc-title { font-size:17px; }
          .f-grid { grid-template-columns:1fr; }
        }
      `}</style>

      <div className="tc-header">
        <div>
          <p className="tc-title">Carnet d'entraînement — Deauville L</p>
          <p className="tc-sub">relais, vélo seul · 90 km · 3h30-3h45 · 20 juin 2027</p>
        </div>
        <div className="tc-race">
          <div className="tc-race-num">J-{daysToRace}</div>
          <div className="tc-race-label">avant la course</div>
        </div>
      </div>

      <div className="tc-legend">
        {LEGEND.map(([type, label]) => (
          <div className="tc-legend-item" key={type}>
            <span className="tc-legend-swatch" style={{ background: TYPE_COLORS[type] }} />
            {label}
          </div>
        ))}
      </div>

      {error && <div className="tc-error">{error}</div>}

      {note && <div className="tc-banner">🎯 {note}</div>}

      <div className="tc-nav">
        <div className="tc-nav-title">{MONTH_LABELS[viewMonth.getMonth()]} {viewMonth.getFullYear()}</div>
        <div className="tc-nav-btns">
          <button className="nav-btn" onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))}>←</button>
          <button className="nav-btn" onClick={() => setViewMonth(new Date(today.getFullYear(), today.getMonth(), 1))}>Aujourd'hui</button>
          <button className="nav-btn" onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))}>→</button>
        </div>
      </div>

      <div className="tc-dow">
        {DOW_LABELS.map((d) => <span key={d}>{d}</span>)}
      </div>

      <div className="tc-grid">
        {cells.map((d) => {
          const info = getDayInfo(d);
          const key = toKey(d);
          const log = logs[key];
          const isFutureOrToday = d.getTime() >= today.getTime();
          const adjKm = info.distanceKm != null && isFutureOrToday && !log
            ? Math.max(0, Math.round(info.distanceKm * factor))
            : info.distanceKm;
          return (
            <DayCell
              key={key}
              date={d}
              inMonth={d.getMonth() === viewMonth.getMonth()}
              info={info}
              adjKm={adjKm}
              log={log}
              isToday={sameDay(d, today)}
              onClick={() => setSelectedKey(key)}
            />
          );
        })}
      </div>

      {selectedDate && selectedInfo && (
        <DayModal
          date={selectedDate}
          info={selectedInfo}
          adjKm={
            selectedInfo.distanceKm != null && selectedDate.getTime() >= today.getTime() && !logs[selectedKey]
              ? Math.max(0, Math.round(selectedInfo.distanceKm * factor))
              : selectedInfo.distanceKm
          }
          log={logs[selectedKey]}
          onClose={() => setSelectedKey(null)}
          onSave={(entry) => {
            persist({ ...logs, [selectedKey]: entry });
            setSelectedKey(null);
          }}
          onDelete={() => {
            const next = { ...logs };
            delete next[selectedKey];
            persist(next);
            setSelectedKey(null);
          }}
        />
      )}
    </div>
  );
}
