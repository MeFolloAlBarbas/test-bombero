// Plan de nuevas de Monkey (18/12/2026): cuántas tarjetas nuevas salen cada día y qué plan gana al sincronizar. Antes estaba repartido
// entre main.js (cupo y ajustes del día) y sync.js (qué plan gana). Funciones puras: la pantalla les pasa los ajustes, el día y lo que
// ya se ha estudiado hoy. Pruebas en tests/plan.test.js.
//
// El plan (ajustes.loadPlan, v3) guarda el modo, el orden y los mazos que quedan fuera; «nuevas al día» es ajustes.globalNewLimit.
// Como en Anki, es un ajuste: al sincronizar gana el más reciente (su createdAt), venga con los demás ajustes o no.
import {effectiveFactor,diasDeEstudio} from './core.js?v=1';

/** El plan vigente (v3) o null. */
export const planFijo = ajustes => ajustes?.loadPlan?.v === 3 ? ajustes.loadPlan : null;

/** Nuevas que tocan ese día según el plan (null: sin plan o día de descanso). Antes del día elegido para empezar («empieza»), ninguna, haya plan o no. */
export function cupo(ajustes, dia) {
  if (ajustes.empieza > dia && effectiveFactor(dia, ajustes.week) > 0) return 0;
  const n = ajustes.globalNewLimit;
  return planFijo(ajustes) && n != null && effectiveFactor(dia, ajustes.week) > 0 ? n : null;
}

/** Los ajustes con los que se reparten las nuevas de ese día. techo(): el techo de hoy o null (solo se pide si hace falta: es caro);
 *  hechas(): nuevas ya vistas hoy. */
export function ajustesDelDia(ajustes, dia, { esHoy = false, techo = () => null, hechas = () => 0 } = {}) {
  const q = cupo(ajustes, dia), f = effectiveFactor(dia, ajustes.week);
  if (q != null) return { ...ajustes, globalNewLimit: f > 0 ? q / f : 0 };
  const t = ajustes.globalNewLimit == null && esHoy ? techo() : null;
  return t ? { ...ajustes, globalNewLimit: (t.nuevas + hechas()) / (f || 1) } : ajustes;
}

/** Nuevas al día para acabar «quedan» antes de «fecha», contando las ya vistas hoy («ayer»: el día anterior a hoy). */
export const nuevasPara = (quedan, fecha, week, { hechas = 0, ayer }) => Math.max(1, Math.ceil((quedan + hechas) / Math.max(1, diasDeEstudio(ayer, fecha, week))));

// De dos repartos de carga, el más reciente (createdAt = fecha de su última versión: crear, añadir mazos o quitar);
// «quitar reparto» se guarda como {removed:true,createdAt}. Un cambio que no sube la fecha pierde contra la copia
// local con la misma fecha (14/12: «Añadir al reparto» no la subía y los mazos nuevos no llegaban al otro dispositivo).
// Devuelve undefined si no hay que tocar nada (el local ya es el bueno).
export function newerPlan(local, remote) {
  const t = p => Number(p?.createdAt) || 0;
  // Dos dispositivos pueden haber añadido mazos al mismo reparto (mismo inicio, ya migrados a v2) con fechas
  // distintas: se unen para que el que llega tarde no borre los mazos del otro (14/12).
  if (local && remote && !local.removed && !remote.removed && local.v === 2 && remote.v === 2 && local.start && local.start === remote.start) {
    const ld = local.decks || [], rd = remote.decks || [], decks = [...new Set([...ld, ...rd])];
    if (decks.length > ld.length || decks.length > rd.length) return { ...(t(remote) > t(local) ? remote : local), decks, createdAt: Math.max(t(local), t(remote)) };
  }
  if (t(remote) > t(local)) return remote;
  if (t(local) > t(remote) || local) return local ?? undefined;
  return undefined;
}
// Desde el plan v3, «nuevas al día» (globalNewLimit) es el número del plan: viaja con el plan que gana, no con el resto de ajustes.
// Si no, un plan sin su número saca todas las nuevas (18/12, tras la mudanza: 465 nuevas con un plan de 69). undefined: no hay plan v3.
export function nuevasDelPlan(plan, local, remote) {
  return plan?.v === 3 ? ((plan === remote?.loadPlan && plan !== local?.loadPlan ? remote : local)?.globalNewLimit ?? null) : undefined;
}

/** Al sincronizar los ajustes: qué cambiar en «quedan» (los ajustes que van a quedar) para que lleven el plan que gana y sus nuevas.
 *  local y remoto: los ajustes de aquí y los que llegan. Devuelve {} si no hay que tocar nada. */
export function planTrasSincronizar(local, remoto, quedan) {
  const plan = newerPlan(local?.loadPlan, remoto?.loadPlan) ?? local?.loadPlan, out = {};
  if (JSON.stringify(quedan?.loadPlan ?? null) !== JSON.stringify(plan ?? null)) out.loadPlan = plan ?? null;
  const n = nuevasDelPlan(plan, local, remoto);
  if (n !== undefined && n !== (quedan?.globalNewLimit ?? null)) out.globalNewLimit = n;
  // Los días de estudio, igual (23/12: el domingo de descanso volvía solo): gana la semana cambiada más tarde (weekAt).
  const a = Number(local?.weekAt) || 0, b = Number(remoto?.weekAt) || 0, w = a > b ? local : b > a ? remoto : null;
  if (w?.week && (JSON.stringify(quedan?.week) !== JSON.stringify(w.week) || quedan?.weekAt !== w.weekAt)) { out.week = w.week; out.weekAt = w.weekAt; }
  return out;
}
