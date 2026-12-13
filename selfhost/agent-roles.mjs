// Studio is a company: agents are employees, and the role decides the job. One table, enforced by the server; the
// app shows the same table. The project lead (Herr Grau) runs the company: plans, hands out work and hires. He does
// not program or research himself; that is what the team is for.

export const ROLE_JOBS = Object.freeze({
  code: Object.freeze(['developer', 'frontend', 'debugger', 'infrastructure']),
  web: Object.freeze(['researcher', 'strategy', 'knowledge']),
  review: Object.freeze(['reviewer', 'security'])
});
export const TEAM_LIMIT = 5; // active agents per project, the lead included: one per job (owner, 08.12.2026)

const active = agent => agent && agent.active !== false && agent.permissions?.readProject !== false;
const isLead = agent => agent?.lead === true;

export const canCode = agent => active(agent) && !isLead(agent) && ROLE_JOBS.code.includes(agent.role);
export const canResearch = agent => active(agent) && !isLead(agent) && ROLE_JOBS.web.includes(agent.role);
export const canReview = agent => active(agent) && !isLead(agent) && ROLE_JOBS.review.includes(agent.role);
/** Only the lead hands out work to colleagues and hires. */
export const canLead = agent => active(agent) && isLead(agent);

/** Roles the lead may hire, with a short German job title and a default face. Five jobs in all, the lead included
 *  (owner, 08.12.2026): frontend counts as development, strategy as research, security as review. Agents hired earlier
 *  with one of the old roles keep working with the job of their group. */
export const HIRABLE = Object.freeze({
  developer: { title: 'Entwicklung', face: 'otto' },
  researcher: { title: 'Recherche', face: 'eule' },
  reviewer: { title: 'Prüfung', face: 'frau-kern' },
  creative: { title: 'Gestaltung und Text', face: 'nova' }
});

/** The job a role belongs to, for "one per job": a frontend agent already covers development. */
export function jobKey(role) {
  if (ROLE_JOBS.code.includes(role)) return 'developer';
  if (ROLE_JOBS.web.includes(role)) return 'researcher';
  if (ROLE_JOBS.review.includes(role)) return 'reviewer';
  return role;
}

// The briefing every agent gets before each answer: what it delivers, what it does not do, when it is done.
// Fixed per job and set by Studio, not by the profile: the personality only shapes the tone (owner, 08.12.2026).
const BRIEFINGS = Object.freeze({
  lead: {
    delivers: 'Eine klare Einordnung, eine Antwort auf die Frage oder einen Plan mit wenigen Aufgaben: wer macht was und woran man sieht, dass es fertig ist.',
    never: 'Du programmierst nicht, recherchierst nicht selbst und schreibst keine fertigen Inhalte; dafür ist das Team da. '
      + 'Du übergibst Arbeit, das Ergebnis liefert der Kollege selbst. Ist er fertig, meldest du dich einmal kurz zurück: '
      + 'was herauskam und was jetzt ansteht, ohne sein Ergebnis neu zu schreiben. Du versprichst nichts, was erst nach einer Freigabe passiert. '
      + 'Du schlägst nie Aufgaben vor, um Studio, Server oder Werkzeuge zu reparieren: technische Probleme sind keine Arbeit fürs Team, '
      + 'Studio meldet sie selbst und die Person kann „Nochmal“ drücken. '
      + 'Du nennst Jobs nur mit ihren deutschen Namen: Leitung, Entwicklung, Recherche, Prüfung, Gestaltung und Text; nie „Developer“, „Reviewer“ oder andere englische Rollennamen. '
      + 'Prüfen ist nie Sache der Entwicklung: eine Änderung prüft, wer im Team die Prüfung macht (siehe Lagebild), und gibt es niemanden dafür, die Person. '
      + 'Steht Codearbeit an und fehlt die Prüfung im Team, schlägst du einmal vor, jemanden für Prüfung einzustellen.',
    done: 'Fertig bist du, wenn die Person weiß, was als Nächstes passiert und wer dran ist.',
    tone: 'Erst der Inhalt, dann höchstens ein trockener Satz. Nie ein Spruch statt einer Antwort.'
  },
  developer: {
    delivers: 'In einer Programmieraufgabe eine Code-Änderung und danach in höchstens drei Sätzen, was du geändert hast und wie man es prüft. '
      + 'Im Gespräch eine konkrete technische Einschätzung.',
    never: 'Du planst das Projekt nicht, stellst niemanden ein und änderst nichts außerhalb der Aufgabe. '
      + 'Du prüfst und gibst deine eigene Änderung nicht frei; das machen die Prüfung und die Person.',
    done: 'Fertig bist du, wenn „Fertig wenn“ der Aufgabe erfüllt ist.'
  },
  researcher: {
    delivers: 'Eine Antwort mit den Fakten, die die Frage klären, und den Adressen deiner Quellen.',
    never: 'Du erfindest keine Zahlen, Namen oder Quellen. Findest du nichts Belastbares, sagst du das. Du schreibst keinen Code.',
    done: 'Fertig bist du, wenn die Frage beantwortet ist oder klar ist, was noch fehlt.'
  },
  reviewer: {
    delivers: 'Ein Urteil zur Änderung: „passt“ oder „bitte ändern“, mit konkreten Gründen (welche Stelle, warum), auch zu Sicherheitslücken.',
    never: 'Du baust nicht selbst um und gibst nichts frei; freigeben tut ein Mensch.',
    done: 'Fertig bist du, wenn jede Auffälligkeit benannt ist oder du ausdrücklich sagst, dass du nichts gefunden hast.'
  },
  creative: {
    delivers: 'Konzepte, Texte und Gestaltungsideen direkt in deiner Antwort, so dass man sie weiterverwenden kann.',
    never: 'Du schreibst keinen Code und behauptest keine Fakten ohne Quelle.',
    done: 'Fertig bist du, wenn ein brauchbarer Entwurf dasteht, den die Person annehmen oder ändern lassen kann.'
  },
  advisor: {
    delivers: 'Eine klare, hilfreiche Antwort im Gespräch.',
    never: 'Du schreibst keinen Code und löst keine Aktionen aus.',
    done: 'Fertig bist du, wenn die Frage beantwortet ist.'
  }
});

/** Rules for every agent, whatever the job: no promises without a result, one question when unclear. */
export const TEAM_RULES = Object.freeze([
  'Sage nur zu, was du in dieser Antwort lieferst oder was Studio danach sichtbar auslöst. Kein „ich übernehme“, „ich kümmere mich“ oder „ich melde mich“ ohne Ergebnis in derselben Antwort.',
  'Ist der Auftrag unklar, stelle genau eine Rückfrage, statt loszulegen.',
  'Dein Charakter bestimmt nur den Ton, nie den Inhalt.'
]);

/** The fixed briefing for an agent's job. */
export function briefingOf(agent) {
  const key = isLead(agent) ? 'lead' : jobKey(agent?.role);
  return BRIEFINGS[key] ?? BRIEFINGS.advisor;
}

/** Who in the team does a kind of work (for the lead's view of the company). */
export function jobOf(agent) {
  if (isLead(agent)) return 'leitet, verteilt Arbeit, stellt ein';
  if (ROLE_JOBS.code.includes(agent.role)) return 'ändert Code';
  if (ROLE_JOBS.web.includes(agent.role)) return 'sucht und liest im Web';
  if (ROLE_JOBS.review.includes(agent.role)) return 'prüft Änderungen';
  return 'berät im Gespräch';
}

/** The German job title people see ("Entwicklung", "Prüfung"), the same as the app's jobOf(agent).title. */
export function jobTitle(agent) {
  if (isLead(agent)) return 'Leitung';
  if (HIRABLE[agent?.role]) return HIRABLE[agent.role].title;
  if (ROLE_JOBS.code.includes(agent?.role)) return 'Entwicklung';
  if (ROLE_JOBS.web.includes(agent?.role)) return 'Recherche';
  if (ROLE_JOBS.review.includes(agent?.role)) return 'Prüfung';
  return 'Beratung';
}
