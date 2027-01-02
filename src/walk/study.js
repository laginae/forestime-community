// SPDX-License-Identifier: MPL-2.0
// H04-JS, H07: Study desk fixed interactive objects:
// 1. Project Sandtable (read-only miniature forest diorama, All vs Project, week<=12 / month>12 + drill-down,
//    dual-ring co-cultivation, "本周参与 N 棵", 12-min zero-tree-day readout, rotatable, click-to-real-tree & return-to-desk)
// 2. Desktop Notebook (CLOSED by default, strictly ONE of Today's Priority OR Unfinished Plan, native journal & preset bridge)
// 3. Wooden Milestone Rack (carved wooden date-tag pegs, add/rename/delete/undo, archived viewable, deleted -> "来源已移除")
// + Photo Privacy Mode (auto-closes notebook & hides project/milestone text during capture) & instant revocation clear.
// Strict CSP: ZERO runtime <style>, pure textContent DOM ONLY, ZERO external URLs, NEVER mutates atlas.days.

import * as T from './three.module.min.js';
import { clamp, mix, track, facing, dateText, weekKey } from './atlas.js';
import { Batch, TAU, disposeGroup, clearGroup } from './geometry.js';
import { Joinery, cedar, shade, honey, oak, deep, gold, paper, clay, group, own, luminous } from './craft.js';
import { PROJECT_COLORS, TOKEN_UNCLASSIFIED, TOKEN_UNKNOWN } from './grove.js';
import { STUDY_DESK_SPEC, rememberDrawer } from './home.js';
import { LIVE_MODES } from './modehub.js';
import { Yearbook } from './yearbook.js';

export const MAX_STUDY_COMMAND_LEN = 240;
export const MAX_INLINE_TITLE_LEN = 40;
export const QUICK_MILESTONE_TAGS = Object.freeze(['初稿', '送审', '返修']);

// Fixed desk-local positions (on deskTopAnchor where y = 0 is tabletop y = 0.760)
// Guaranteed >= 4cm pairwise 2D separation across all 5 tabletop items (deskLeft, deskRight, sandtable, notebook, rack)
export const STUDY_OBJECT_POSITIONS = Object.freeze({
  sandtable: Object.freeze({ x: -0.02, y: 0, z: -0.10, w: 0.54, d: 0.36 }),
  notebook: Object.freeze({ x: -0.43, y: 0, z: 0.22, yaw: 0.16 }),
  rack: Object.freeze({ x: 0.43, y: 0, z: 0.20, yaw: -0.18 })
});

const SPECIES_COLORS = Object.freeze(['#3a785f', '#6b9d45', '#d5a846', '#dc92a2']);
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

function isYmd(s) {
  return typeof s === 'string' && YMD_RE.test(s);
}

function toSafeInt(v, fallback = 0) {
  return Number.isSafeInteger(v) && v >= 0 ? v : fallback;
}

function toSafeToken(v) {
  const n = Number(v);
  return Number.isSafeInteger(n) && n >= -1 ? n : 0;
}

function sanitizeShortTitle(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/[\r\n\t|<>]/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.length > MAX_INLINE_TITLE_LEN ? cleaned.slice(0, MAX_INLINE_TITLE_LEN) : cleaned;
}

function formatDurationSec(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  if (s === 0) return '0 分钟';
  if (s < 60) return `${s} 秒`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return m > 0 ? `${h} 小时 ${m} 分钟` : `${h} 小时`;
  return `${m} 分钟`;
}

// ---------------------------------------------------------------------------
// Strict <=240-char WebView -> Host Command Builders (contract #267)
// ---------------------------------------------------------------------------
function finishCmd(parts) {
  const cmd = parts.join('|');
  return cmd.length <= MAX_STUDY_COMMAND_LEN ? cmd : null;
}

export function buildStudySyncCommand(session, seq, projectToken = null) {
  const parts = ['study', toSafeInt(session), toSafeInt(seq), 'sync'];
  if (projectToken !== null && projectToken !== undefined && projectToken !== 'all') {
    parts.push(toSafeToken(projectToken));
  }
  return finishCmd(parts);
}

export function buildStudySandtableCommand(session, seq, projectToken = 0, grain = 'auto', periodKey = '') {
  const g = (grain === 'week' || grain === 'month') ? grain : 'auto';
  const tk = (projectToken === null || projectToken === undefined || projectToken === 'all') ? 0 : toSafeToken(projectToken);
  const parts = ['study', toSafeInt(session), toSafeInt(seq), 'sandtable', tk, g];
  if (typeof periodKey === 'string' && /^[0-9-]{7,10}$/.test(periodKey)) parts.push(periodKey);
  return finishCmd(parts);
}

export function buildStudyOpenPresetCommand(session, seq) {
  return finishCmd(['study', toSafeInt(session), toSafeInt(seq), 'open-preset']);
}

export function buildStudyOpenJournalCommand(session, seq, dateKey = '') {
  const parts = ['study', toSafeInt(session), toSafeInt(seq), 'open-journal'];
  if (isYmd(dateKey)) parts.push(dateKey);
  return finishCmd(parts);
}

export function buildStudyMilestoneAddCommand(session, seq, projectToken = 0, dateKey = '', shortTitle = '') {
  const tk = (projectToken === null || projectToken === undefined || projectToken === 'all') ? 0 : toSafeToken(projectToken);
  const parts = ['study', toSafeInt(session), toSafeInt(seq), 'milestone-add', tk, isYmd(dateKey) ? dateKey : ''];
  const clean = sanitizeShortTitle(shortTitle);
  if (clean) parts.push(clean);
  return finishCmd(parts);
}

export function buildStudyMilestoneRenameCommand(session, seq, milestoneId, shortTitle = '') {
  if (typeof milestoneId !== 'string' || !/^[a-zA-Z0-9_-]{1,48}$/.test(milestoneId)) return null;
  const parts = ['study', toSafeInt(session), toSafeInt(seq), 'milestone-rename', milestoneId];
  const clean = sanitizeShortTitle(shortTitle);
  if (clean) parts.push(clean);
  return finishCmd(parts);
}

export function buildStudyMilestoneDeleteCommand(session, seq, milestoneId) {
  if (typeof milestoneId !== 'string' || !/^[a-zA-Z0-9_-]{1,48}$/.test(milestoneId)) return null;
  return finishCmd(['study', toSafeInt(session), toSafeInt(seq), 'milestone-delete', milestoneId]);
}

export function buildStudyMilestoneUndoCommand(session, seq) {
  return finishCmd(['study', toSafeInt(session), toSafeInt(seq), 'milestone-undo']);
}

export function buildStudyMilestoneJumpCommand(session, seq, milestoneId) {
  if (typeof milestoneId !== 'string' || !/^[a-zA-Z0-9_-]{1,48}$/.test(milestoneId)) return null;
  return finishCmd(['study', toSafeInt(session), toSafeInt(seq), 'milestone-jump', milestoneId]);
}

export function buildStudyPhotoPrivacyCommand(session, seq, masked = true) {
  return finishCmd(['study', toSafeInt(session), toSafeInt(seq), 'photo-privacy', masked ? 1 : 0]);
}

// ---------------------------------------------------------------------------
// Read-Only Local Fallback Sandtable Projection (NEVER mutates atlas.days!)
// Used when offline / web-share before host sends authoritative `sandtable` payload.
// ---------------------------------------------------------------------------
export function buildLocalSandtableProjection(groveIndex, atlas, opts = {}) {
  const asOfDay = isYmd(opts.asOfDay)
    ? opts.asOfDay
    : (isYmd(groveIndex?.asOfDay) ? groveIndex.asOfDay : (isYmd(atlas?.today) ? atlas.today : ''));
  const rawToken = opts.projectToken;
  const filterToken = (rawToken === null || rawToken === undefined || rawToken === 'all' || rawToken === 0)
    ? null
    : Number(rawToken);
  const canFilter = !!(groveIndex && groveIndex.canFilter && filterToken !== null && Number.isSafeInteger(filterToken));
  const reqGrain = opts.grain || 'auto';
  const drillMonth = typeof opts.drillMonth === 'string' && /^\d{4}-\d{2}$/.test(opts.drillMonth) ? opts.drillMonth : '';

  const treeById = new Map();
  const rawDays = Array.isArray(atlas?.days) ? atlas.days : [];
  for (let i = 0; i < rawDays.length; i++) {
    const d = rawDays[i];
    if (!d || !isYmd(d.date) || !Array.isArray(d.trees)) continue;
    for (let j = 0; j < d.trees.length; j++) {
      const t = d.trees[j];
      if (!Array.isArray(t) || !Number.isSafeInteger(t[0])) continue;
      treeById.set(t[0], { treeIndex: t[0], day: d.date, species: t[1] || 0, category: t[2] || 0 });
    }
  }

  const dayMap = new Map(); // ymd -> { day, trees: [], workSeconds, firstTreeIndex }
  const ensureDay = ymd => {
    let rec = dayMap.get(ymd);
    if (!rec) {
      rec = { day: ymd, trees: [], workSeconds: 0, firstTreeIndex: -1 };
      dayMap.set(ymd, rec);
    }
    return rec;
  };

  let totalTrees = 0;
  let participatedTrees = 0;
  let coCultivatedTrees = 0;
  let totalWorkSeconds = 0;
  let carrySeconds = 0;
  let hasAnonymousOrLegacy = false;

  if (groveIndex && Array.isArray(groveIndex.rows)) {
    carrySeconds = Math.round((groveIndex.carryMs || 0) / 1000);
    for (let i = 0; i < groveIndex.rows.length; i++) {
      const r = groveIndex.rows[i];
      if (!isYmd(r.day)) continue;
      if (asOfDay && r.day > asOfDay) continue;
      totalTrees++;
      if (r.hasUnknown || r.hasUnclassified || r.incomplete) hasAnonymousOrLegacy = true;

      let matched = true;
      if (canFilter) {
        matched = r.shares.some(s => s.token === filterToken);
      }
      if (!matched) continue;

      participatedTrees++;
      if (r.coCultivated) coCultivatedTrees++;
      const atlasMeta = treeById.get(r.treeIndex);
      const dRec = ensureDay(r.day);
      if (dRec.firstTreeIndex < 0) dRec.firstTreeIndex = r.treeIndex;
      dRec.trees.push({
        treeIndex: r.treeIndex,
        day: r.day,
        species: atlasMeta ? atlasMeta.species : 0,
        category: atlasMeta ? atlasMeta.category : 0,
        coCultivated: !!r.coCultivated,
        incomplete: !!r.incomplete,
        projectTokens: r.knownTokens ? r.knownTokens.slice() : [],
        primaryToken: r.knownTokens && r.knownTokens.length ? r.knownTokens[0] : 0
      });
    }

    const activeDays = groveIndex.getActiveDays(canFilter ? filterToken : null, { includeWorkOnly: true });
    for (let i = 0; i < activeDays.length; i++) {
      const d = activeDays[i];
      if (!isYmd(d) || (asOfDay && d > asOfDay)) continue;
      const dIdx = groveIndex.findDayIndex(d);
      const ms = canFilter
        ? groveIndex.getProjectWorkOnDay(filterToken, groveIndex.dayOrdinals[dIdx])
        : (dIdx >= 0 ? groveIndex._totalWorkPerDay[dIdx] : 0);
      const sec = Math.round(ms / 1000);
      if (sec > 0) {
        const dRec = ensureDay(d);
        dRec.workSeconds += sec;
        totalWorkSeconds += sec;
      }
    }
  } else {
    // Pure atlas fallback (no groveIndex yet)
    for (const t of treeById.values()) {
      if (asOfDay && t.day > asOfDay) continue;
      totalTrees++;
      participatedTrees++;
      const dRec = ensureDay(t.day);
      if (dRec.firstTreeIndex < 0) dRec.firstTreeIndex = t.treeIndex;
      dRec.trees.push({
        treeIndex: t.treeIndex,
        day: t.day,
        species: t.species,
        category: t.category,
        coCultivated: false,
        incomplete: false,
        projectTokens: [],
        primaryToken: 0
      });
    }
    if (Array.isArray(atlas?.recentDays)) {
      for (let i = 0; i < atlas.recentDays.length; i++) {
        const rd = atlas.recentDays[i];
        if (!rd || !isYmd(rd.date)) continue;
        const sec = Number.isFinite(Number(rd.seconds)) ? Math.max(0, Math.floor(Number(rd.seconds))) : Math.max(0, Math.round(Number(rd.minutes) || 0) * 60);
        if (sec > 0) {
          const dRec = ensureDay(rd.date);
          if (dRec.workSeconds === 0) {
            dRec.workSeconds = sec;
            totalWorkSeconds += sec;
          }
        }
      }
    }
  }

  const allDaysSorted = Array.from(dayMap.values()).sort((a, b) => a.day.localeCompare(b.day));
  const weekSet = new Set();
  const zeroTreeDays = [];
  for (let i = 0; i < allDaysSorted.length; i++) {
    const d = allDaysSorted[i];
    weekSet.add(weekKey(d.day));
    if (d.trees.length === 0 && d.workSeconds > 0) {
      const workMinutes = Math.max(1, Math.round(d.workSeconds / 60));
      zeroTreeDays.push({
        day: d.day,
        workSeconds: d.workSeconds,
        workMinutes,
        label: `${dateText(d.day)} · ${formatDurationSec(d.workSeconds)}（未满一棵）`
      });
    }
  }

  const totalWeeks = weekSet.size;
  let grain = 'week';
  if (drillMonth) {
    grain = 'week';
  } else if (reqGrain === 'month') {
    grain = 'month';
  } else if (reqGrain === 'week') {
    grain = 'week';
  } else {
    grain = totalWeeks > 12 ? 'month' : 'week';
  }

  const bucketMap = new Map();
  for (let i = 0; i < allDaysSorted.length; i++) {
    const d = allDaysSorted[i];
    if (drillMonth && d.day.slice(0, 7) !== drillMonth) continue;
    const key = grain === 'month' ? d.day.slice(0, 7) : weekKey(d.day);
    let b = bucketMap.get(key);
    if (!b) {
      const label = grain === 'month'
        ? `${Number(key.slice(0, 4))}年${Number(key.slice(5, 7))}月`
        : `${dateText(key)} 周`;
      b = {
        key,
        label,
        fromDay: d.day,
        toDay: d.day,
        grain,
        treeCount: 0,
        participatedTrees: 0,
        coCultivatedTrees: 0,
        workSeconds: 0,
        hasZeroTreeWorkDay: false,
        participatedLabel: '',
        trees: [],
        days: []
      };
      bucketMap.set(key, b);
    }
    if (d.day < b.fromDay) b.fromDay = d.day;
    if (d.day > b.toDay) b.toDay = d.day;
    b.treeCount += d.trees.length;
    b.participatedTrees += d.trees.length;
    for (let j = 0; j < d.trees.length; j++) {
      if (d.trees[j].coCultivated) b.coCultivatedTrees++;
      b.trees.push(d.trees[j]);
    }
    b.workSeconds += d.workSeconds;
    const isZero = d.trees.length === 0 && d.workSeconds > 0;
    if (isZero) b.hasZeroTreeWorkDay = true;
    b.days.push({
      day: d.day,
      treeCount: d.trees.length,
      workSeconds: d.workSeconds,
      zeroTreeDay: isZero,
      firstTreeIndex: d.firstTreeIndex
    });
  }

  const buckets = Array.from(bucketMap.values()).sort((a, b) => a.key.localeCompare(b.key));
  for (let i = 0; i < buckets.length; i++) {
    const b = buckets[i];
    b.participatedLabel = grain === 'month'
      ? `本月参与 ${b.participatedTrees} 棵`
      : `本周参与 ${b.participatedTrees} 棵`;
  }

  const curWeekKey = asOfDay ? weekKey(asOfDay) : '';
  let currentWeekParticipated = 0;
  for (let i = 0; i < allDaysSorted.length; i++) {
    if (curWeekKey && weekKey(allDaysSorted[i].day) === curWeekKey) {
      currentWeekParticipated += allDaysSorted[i].trees.length;
    }
  }

  const projectName = canFilter
    ? (groveIndex.getProjectMeta(filterToken)?.name || `项目 #${filterToken}`)
    : '全部项目';

  return {
    kind: 'sandtable',
    schema: 1,
    sampleMode: !!opts.sampleMode,
    asOfDay,
    projectToken: canFilter ? filterToken : 0,
    projectName,
    grain,
    totalWeeks,
    drillMonth,
    totalTrees,
    participatedTrees,
    coCultivatedTrees,
    totalWorkSeconds,
    carrySeconds,
    currentWeekParticipated,
    currentWeekLabel: `本周参与 ${currentWeekParticipated} 棵`,
    buckets,
    zeroTreeDays,
    hasAnonymousOrLegacy,
    baselineMismatch: false
  };
}

// ---------------------------------------------------------------------------
// 3D Procedural Builders for the 3 Fixed Desk Objects (flush y = 0.000)
// ---------------------------------------------------------------------------
function buildSandtableBase(parent, h, theme, lowQ) {
  const b = new Joinery(1021);
  const { w, d } = STUDY_OBJECT_POSITIONS.sandtable;
  const frameH = 0.026;
  // Outer mitered wooden tray bezel resting flush on tabletop y = 0.000
  b.box(0, frameH * 0.5, -d * 0.5 + 0.014, w, frameH, 0.028, theme.deskFrame);
  b.box(0, frameH * 0.5, d * 0.5 - 0.014, w, frameH, 0.028, theme.deskFrame);
  b.box(-w * 0.5 + 0.014, frameH * 0.5, 0, 0.028, frameH, d - 0.056, theme.deskFrame);
  b.box(w * 0.5 - 0.014, frameH * 0.5, 0, 0.028, frameH, d - 0.056, theme.deskFrame);
  // Inner recessed base plate
  b.box(0, 0.006, 0, w - 0.04, 0.012, d - 0.04, '#5a4a39');
  // Subtle brass corner pins
  if (!lowQ) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.ell(sx * (w * 0.5 - 0.015), frameH + 0.002, sz * (d * 0.5 - 0.015), 0.006, 0.003, 0.006, theme.metal);
      }
    }
  }
  const m = b.mesh(parent, h.inner, false, true);
  if (m) m.userData.noOcclude = true;
}

function buildSandtableDiorama(rotorGroup, h, sandtable, selectedBucketKey, lowQ) {
  clearGroup(rotorGroup);
  const b = new Joinery(1049);
  const lit = new Batch(1063);
  const pw = 0.46, pd = 0.30;

  // Miniature terrain platter sitting cleanly inside bezel at y = 0.012..0.022
  b.box(0, 0.017, 0, pw, 0.010, pd, '#5f7c54');
  // Winding miniature pebble trail
  const pathSteps = lowQ ? 5 : 9;
  for (let i = 0; i < pathSteps; i++) {
    const u = (i / (pathSteps - 1)) - 0.5;
    const px = u * (pw - 0.08);
    const pz = Math.sin(u * Math.PI * 1.6) * 0.042;
    b.box(px, 0.023, pz, 0.038, 0.004, 0.026, '#c7b593', [0, u * 0.4, 0]);
  }

  const buckets = Array.isArray(sandtable?.buckets) ? sandtable.buckets : [];
  if (buckets.length === 0) {
    // 0-tree state: calm mossy stone marker, ZERO fabricated trees
    b.ell(0, 0.030, 0, 0.022, 0.010, 0.018, '#8a918a');
    b.ell(0.032, 0.027, 0.014, 0.012, 0.007, 0.011, '#9ca39b');
  } else {
    // Display up to 12 most recent buckets across the diorama tray
    const shown = buckets.slice(-12);
    const cols = Math.min(6, Math.max(1, shown.length));
    const rows = shown.length > 6 ? 2 : 1;
    const cellW = (pw - 0.06) / cols;
    const cellD = rows === 2 ? 0.115 : 0.14;

    for (let i = 0; i < shown.length; i++) {
      const bk = shown[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const bx = -((cols - 1) * 0.5) * cellW + col * cellW;
      const bz = rows === 2 ? ((row - 0.5) * cellD) : (Math.sin(i * 1.1) * 0.028);
      const isSelected = selectedBucketKey && bk.key === selectedBucketKey;

      // Miniature wooden plot disc
      const discCol = isSelected ? '#e8c474' : '#7a6349';
      b.tube(bx, 0.024, bz, 0.026, 0.006, 0.026, discCol, lowQ ? 6 : 10);

      // Co-cultivation dual-ring base highlight
      if (bk.coCultivatedTrees > 0) {
        const primaryTok = bk.trees && bk.trees.length ? (bk.trees[0].primaryToken || 1) : 1;
        const pCol = PROJECT_COLORS[Math.abs(primaryTok - 1) % PROJECT_COLORS.length];
        lit.tube(bx, 0.028, bz, 0.032, 0.003, 0.032, '#f0c66c', lowQ ? 8 : 12);
        lit.tube(bx, 0.029, bz, 0.027, 0.003, 0.027, pCol, lowQ ? 8 : 12);
      } else if (isSelected) {
        lit.tube(bx, 0.028, bz, 0.031, 0.003, 0.031, '#f4d98c', lowQ ? 8 : 12);
      }

      if (bk.participatedTrees > 0) {
        const count = lowQ ? 1 : Math.min(4, Math.max(1, Math.ceil(Math.log2(bk.participatedTrees + 1))));
        for (let k = 0; k < count; k++) {
          const ang = k * 2.399 + i * 0.7;
          const rad = count === 1 ? 0 : 0.011;
          const tx = bx + Math.cos(ang) * rad;
          const tz = bz + Math.sin(ang) * rad;
          const tr = bk.trees && bk.trees[k % bk.trees.length];
          const sp = tr ? (tr.species % 4) : (i % 4);
          const scale = 0.85 + Math.min(0.45, Math.log10(bk.participatedTrees + 1) * 0.25);
          const trunkH = 0.022 * scale;
          const crownH = 0.036 * scale;
          const crownR = 0.014 * scale;
          b.tube(tx, 0.027 + trunkH * 0.5, tz, 0.0032, trunkH, 0.0024, cedar, 5);
          if (sp === 0) {
            // Miniature spruce cone (bottom wider, top narrow)
            b.tube(tx, 0.027 + trunkH + crownH * 0.45, tz, crownR, crownH, 0.002, SPECIES_COLORS[0], 5);
          } else {
            b.ell(tx, 0.027 + trunkH + crownR * 0.75, tz, crownR, crownR * 0.92, crownR, SPECIES_COLORS[sp]);
          }
        }
      } else if (bk.hasZeroTreeWorkDay) {
        // Zero-tree work day marker (e.g. 12-min focus day): warm terracotta soil mound + sprout bud, NO fake tree!
        b.ell(bx, 0.030, bz, 0.014, 0.007, 0.014, '#7c5c3e');
        b.tube(bx, 0.038, bz, 0.0025, 0.010, 0.002, '#78b060', 4);
        lit.ell(bx, 0.044, bz, 0.006, 0.004, 0.006, '#d9e892');
      }
    }
  }

  const m = b.mesh(rotorGroup, h.inner, false, true);
  if (m) m.userData.noOcclude = true;
  const lm = luminous(lit, rotorGroup);
  if (lm) lm.userData.noOcclude = true;
}

function buildDesktopNotebook(parent, h, theme, lowQ) {
  // CLOSED by default! Base rests cleanly at y = 0.000
  const baseBatch = new Joinery(1087);
  const bw = 0.195, bd = 0.145;
  // Bottom leather/linen cover
  baseBatch.box(0, 0.003, 0, bw, 0.006, bd, '#35544a');
  // Cream page block (capped albedo <= #ddd2b8 so lamp never clips white)
  baseBatch.box(0.003, 0.013, 0, bw - 0.012, 0.014, bd - 0.010, '#dad0b8');
  // Spine binding on -X edge
  baseBatch.box(-bw * 0.5 + 0.005, 0.013, 0, 0.010, 0.026, bd, '#29423a');
  // Bookmark silk ribbon peeking cleanly from bottom edge
  baseBatch.fabric(0.022, 0.004, bd * 0.5 + 0.018, 0.014, 0.003, 0.044, '#a64d3b');
  const baseMesh = baseBatch.mesh(parent, h.inner, false, true);
  if (baseMesh) baseMesh.userData.noOcclude = true;

  // Hinged top cover (rotates gently around spine x = -bw * 0.5 ONLY when opened & not in photo privacy)
  const coverPivot = group(parent, -bw * 0.5 + 0.006, 0.022, 0);
  const coverBatch = new Joinery(1093);
  coverBatch.box(bw * 0.5 - 0.006, 0.003, 0, bw, 0.006, bd, '#3a5d52');
  // Subtle blind-embossed brass clasp & corner border (ZERO text exposed)
  coverBatch.box(bw - 0.018, 0.005, 0, 0.016, 0.008, 0.028, theme.metal);
  if (!lowQ) {
    coverBatch.box(bw * 0.5 - 0.006, 0.0065, 0, bw - 0.036, 0.0018, bd - 0.032, '#4a6f62');
  }
  const coverMesh = coverBatch.mesh(coverPivot, h.inner, false, true);
  if (coverMesh) coverMesh.userData.noOcclude = true;

  return coverPivot;
}

function buildMilestoneRackBase(parent, h, theme) {
  const b = new Joinery(1109);
  // Handcrafted wooden grooved base resting flush on tabletop y = 0.000
  b.box(0, 0.012, 0, 0.275, 0.024, 0.078, theme.deskFrame);
  b.box(0, 0.026, -0.024, 0.265, 0.018, 0.016, theme.deskTrim);
  b.box(0, 0.026, 0.022, 0.265, 0.012, 0.012, theme.deskTrim);
  // Two low upright end cheeks
  for (const sx of [-1, 1]) {
    b.box(sx * 0.130, 0.042, -0.012, 0.016, 0.068, 0.056, theme.deskFrame);
  }
  const m = b.mesh(parent, h.inner, false, true);
  if (m) m.userData.noOcclude = true;
}

function buildMilestoneRackPegs(pegsGroup, h, milestones, photoPrivacy, lowQ) {
  clearGroup(pegsGroup);
  const b = new Joinery(1123);
  const count = Array.isArray(milestones) ? Math.min(6, milestones.length) : 0;
  if (count === 0) {
    // Empty rack displays 2 neat blank wooden placeholder pegs ready for user tags
    for (let i = 0; i < 2; i++) {
      const px = -0.055 + i * 0.048;
      b.box(px, 0.056, 0.0, 0.028, 0.072, 0.010, '#c7b08a', [-0.14, 0, 0]);
    }
  } else {
    const span = Math.min(0.21, (count - 1) * 0.042);
    for (let i = 0; i < count; i++) {
      const ms = milestones[i];
      const px = count === 1 ? 0 : (-span * 0.5 + (i / (count - 1)) * span);
      const pegH = 0.078 + (i % 2) * 0.012;
      b.box(px, 0.022 + pegH * 0.5, 0.0, 0.030, pegH, 0.011, '#d2bc96', [-0.15, 0, 0]);
      // Color-coded top cap (muted in photoPrivacy or deleted state)
      let capCol = '#8a867c';
      if (!photoPrivacy && ms && ms.projectState !== 'deleted' && ms.projectToken > 0) {
        capCol = PROJECT_COLORS[Math.abs(ms.projectToken - 1) % PROJECT_COLORS.length];
      }
      b.box(px, 0.022 + pegH + 0.005, -0.006, 0.031, 0.014, 0.013, capCol, [-0.15, 0, 0]);
      if (!lowQ) {
        b.box(px, 0.022 + pegH * 0.52, 0.006, 0.020, 0.005, 0.002, '#8c7657', [-0.15, 0, 0]);
      }
    }
  }
  const m = b.mesh(pegsGroup, h.inner, false, true);
  if (m) m.userData.noOcclude = true;
}

// ---------------------------------------------------------------------------
// Pure DOM Helper (textContent only, zero raw HTML parsing, zero runtime style elements)
// ---------------------------------------------------------------------------
function makeEl(tag, cls = '', text = null, parent = null) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== null && text !== undefined) el.textContent = String(text);
  if (parent) parent.append(el);
  return el;
}

export class StudyDesk {
  constructor(park, home, opts = {}) {
    this.park = park;
    this.home = home;
    this.modeHub = opts.modeHub || null;
    this.sendRaw = typeof opts.sendRaw === 'function' ? opts.sendRaw : null;
    this.getGroveIndex = typeof opts.getGroveIndex === 'function' ? opts.getGroveIndex : () => null;
    this.getAtlas = typeof opts.getAtlas === 'function' ? opts.getAtlas : () => park?.atlas || null;
    this.onNotice = typeof opts.onNotice === 'function' ? opts.onNotice : null;
    this.onRequestLabels = typeof opts.onRequestLabels === 'function' ? opts.onRequestLabels : null;
    this.onFuture = opts.onFuture;

    this.session = 0;
    this.sampleMode = false;
    this.photoPrivacyDefault = true; // default: screenshots automatically close notebook & mask project/milestone text
    this.photoPrivacy = false;       // active capture/instant mask state (set true during photo capture or setPhotoPrivacy(true))
    this.cardOpen = false;
    this.activeTab = 'sandtable'; // 'sandtable' | 'notebook' | 'milestones'
    this.notebookOpened = false; // CLOSED by default!

    // State synced from host (contract #267)
    this.selectedProjectToken = 0; // 0 = all projects
    this.grainChoice = 'auto'; // 'auto' | 'week' | 'month'
    this.drillMonth = '';
    this.selectedBucketKey = '';
    this.sandtable = null;
    this._hostSandtable = null;
    this._lastSandtableSeq = 0;
    this._bucketLimit = 18;
    this._shortDayLimit = 4;
    this.studyProjects = [];
    this.hideProjectEntry = false;
    this.milestones = [];
    this.canUndoMilestone = false;
    this.studyCard = {
      closedByDefault: true,
      mode: 'empty',
      dateKey: '',
      heading: '桌面手账',
      text: '',
      hasContent: false,
      canEdit: true,
      noteId: ''
    };
    this.activePreset = {
      hasPreset: false,
      hasPausedWork: false,
      pausedWorkSummary: '',
      pausedRemainingSec: 0,
      projectToken: 0,
      projectName: '',
      explicitNone: false,
      durationText: '',
      durationSec: 0,
      taskName: '',
      needsReplaceConfirm: false
    };
    this.showPresetPreview = false;

    // Return-to-desk anchor when user jumps to a real tree in the forest
    this.returnDeskState = null;

    // 3D objects mounted on home.deskTopAnchor
    this.cabin = null;
    this.deskAnchor = null;
    this.root = null;
    this.sandtableRotor = null;
    this.notebookCover = null;
    this.rackPegsGroup = null;
    this.rotorYaw = 0;
    this.targetRotorYaw = 0;
    this._notebookAngle = 0;
    this._hits = [];

    // DOM elements
    this._cardEl = null;
    this._returnBar = null;
    this._localSeq = 0;
    this._unsubs = [];
    this._disposed = false;

    this._registerModeHub();
    this.book = new Yearbook(this, opts.app);
    if (this.home && typeof this.home.onDeskReady === 'function') {
      this._unsubs.push(this.home.onDeskReady((anchor, cabin) => this.attachDesk(anchor, cabin)));
    }
    if (this.home && typeof this.home.onThemeVisualChange === 'function') {
      this._unsubs.push(this.home.onThemeVisualChange(() => {
        if (this.deskAnchor && this.cabin) this.attachDesk(this.deskAnchor, this.cabin);
      }));
    }
    if (typeof document !== 'undefined') {
      this._mountReturnBar();
    }
  }

  _registerModeHub() {
    if (!this.modeHub) return;
    this._unsubs.push(this.modeHub.registerLayer('study-card', {
      priority: 38,
      isOpen: () => this.cardOpen,
      close: ({ reason, immediate }) => {
        this.close({ reason: reason || 'close', immediate: !!immediate });
      }
    }));
    this._unsubs.push(this.modeHub.registerSubMode(LIVE_MODES.STUDY, {
      onExit: ({ immediate }) => {
        this._closeInternal({ immediate: !!immediate });
      },
      onBreakEnd: () => {
        this._closeInternal({ immediate: true });
        this.clearReturnBar();
      },
      onContextLost: () => {
        this._closeInternal({ immediate: true });
      }
    }));
    this._unsubs.push(this.modeHub.onHook('privacy-change', ({ active }) => {
      this._applyPhotoPrivacyLocal(!!active);
    }));
  }

  _nextSeq() {
    if (this.modeHub) return this.modeHub.nextRequestSeq();
    this._localSeq += 1;
    return this._localSeq;
  }

  // -------------------------------------------------------------------------
  // 3D Mounting onto home.deskTopAnchor (flush tabletop contact y = 0.000)
  // -------------------------------------------------------------------------
  attachDesk(deskTopAnchor, cabin) {
    if (this._disposed || !deskTopAnchor || !cabin) return false;
    this.detachDesk();

    this.deskAnchor = deskTopAnchor;
    this.cabin = cabin;
    this.root = group(deskTopAnchor, 0, 0, 0);
    this.root.name = 'StudyDeskFixedObjects';

    const theme = this.home?.getTheme?.() || { deskFrame: cedar, deskTrim: honey, metal: gold };
    const lowQ = this.park?.quality === 1;

    // 1. Project Sandtable
    const stPos = STUDY_OBJECT_POSITIONS.sandtable;
    const stGroup = group(this.root, stPos.x, stPos.y, stPos.z);
    stGroup.name = 'StudySandtable';
    buildSandtableBase(stGroup, cabin, theme, lowQ);
    this.sandtableRotor = group(stGroup, 0, 0, 0);
    this.sandtableRotor.rotation.y = this.rotorYaw;

    // 2. Desktop Notebook (CLOSED by default)
    const nbPos = STUDY_OBJECT_POSITIONS.notebook;
    const nbGroup = group(this.root, nbPos.x, nbPos.y, nbPos.z, nbPos.yaw);
    nbGroup.name = 'StudyNotebook';
    this.notebookCover = buildDesktopNotebook(nbGroup, cabin, theme, lowQ);
    this._notebookAngle = 0;
    this.notebookCover.rotation.z = 0;

    // 3. Wooden Milestone Rack
    const rkPos = STUDY_OBJECT_POSITIONS.rack;
    const rkGroup = group(this.root, rkPos.x, rkPos.y, rkPos.z, rkPos.yaw);
    rkGroup.name = 'StudyMilestoneRack';
    buildMilestoneRackBase(rkGroup, cabin, theme);
    this.rackPegsGroup = group(rkGroup, 0, 0, 0);

    // 在沙盘和桌沿之间折一架小纸飞机。模型不含信件内容、数量或收信状态。
    const plane=group(this.root,-.02,.007,.211,-.23);
    plane.name='TomorrowPaperPlane';
    const fold=new Batch(139);
    const nose=[0,.03,-.10],ridge=[0,.036,.066];
    for(const side of [-1,1]){
      const wing=[side*.113,.026,.081],tail=[side*.014,0,.064];
      fold.tri(nose,wing,tail,side<0?'#fdf3d3':'#f1dba8');
      fold.tri(nose,tail,ridge,side<0?'#b98c58':'#e6ba79');
      fold.tri([side*.087,.022,.045],[side*.096,.025,.056],[side*.048,.015,.057],'#62967e');
    }
    const folded=fold.mesh(plane,cabin.inner,false,true);
    if(folded)folded.userData.noOcclude=true;

    // Interactive world hits inside hut (transformed from deskTopAnchor local to world)
    // Desk local (dx, dy, dz) with yaw=-PI/2 -> cabin (DESK.x - dz, DESK.h + dy, DESK.z + dx)
    const toWorld = (dx, dy, dz) => new T.Vector3(
      cabin.x + STUDY_DESK_SPEC.x - dz,
      cabin.y + STUDY_DESK_SPEC.h + dy,
      cabin.z + STUDY_DESK_SPEC.z + dx
    );
    this._hits = [
      {
        action: { type: 'study-plane', title: '纸飞机 · 寄给明天', room: 'hut' },
        point: toWorld(-.02,.031,.211), r:.108
      },
      {
        action: { type: 'study-sandtable', title: '查看项目林桌沙盘', room: 'hut' },
        point: toWorld(stPos.x, 0.08, stPos.z),
        r: 0.30
      },
      {
        action: { type: 'study-notebook', title: '翻开桌面手账', room: 'hut' },
        point: toWorld(nbPos.x, 0.05, nbPos.z),
        r: 0.20
      },
      {
        action: { type: 'study-milestones', title: '查看木质进度架', room: 'hut' },
        point: toWorld(rkPos.x, 0.08, rkPos.z),
        r: 0.22
      }
    ];

    this.refreshSandtableVisual();
    this.refreshRackVisual();
    this.park?.markDirty?.();
    return true;
  }

  detachDesk() {
    if (this.root) disposeGroup(this.root);
    this.root = null;
    this.sandtableRotor = null;
    this.notebookCover = null;
    this.rackPegsGroup = null;
    this.deskAnchor = null;
    this.cabin = null;
    this._hits = [];
  }

  extraHits() {
    return this._hits;
  }

  _resolveSandtable() {
    if (this._hostSandtable) return this._hostSandtable;
    return buildLocalSandtableProjection(this.getGroveIndex(), this.getAtlas(), {
      projectToken: this.selectedProjectToken,
      grain: this.grainChoice,
      drillMonth: this.drillMonth,
      sampleMode: this.sampleMode
    });
  }

  refreshSandtableVisual() {
    this.sandtable = this._resolveSandtable();
    if (!this.sandtableRotor || !this.cabin) return;
    buildSandtableDiorama(
      this.sandtableRotor,
      this.cabin,
      this.sandtable,
      this.selectedBucketKey,
      this.park?.quality === 1
    );
    this.park?.markDirty?.();
  }

  refreshRackVisual() {
    if (!this.rackPegsGroup || !this.cabin) return;
    buildMilestoneRackPegs(
      this.rackPegsGroup,
      this.cabin,
      this.milestones,
      this.photoPrivacy,
      this.park?.quality === 1
    );
    this.park?.markDirty?.();
  }

  rotateSandtable(deltaRad) {
    this.targetRotorYaw += deltaRad;
    if (this.park?.soft && this.sandtableRotor) {
      this.rotorYaw = this.targetRotorYaw;
      this.sandtableRotor.rotation.y = this.rotorYaw;
    }
    this.park?.markDirty?.();
  }

  // Zero-allocation per-frame update
  update(t, dt) {
    if (this._disposed || !this.root) return;
    const soft = !!this.park?.soft;
    if (this.sandtableRotor && Math.abs(this.targetRotorYaw - this.rotorYaw) > 1e-4) {
      this.rotorYaw = soft ? this.targetRotorYaw : mix(this.rotorYaw, this.targetRotorYaw, 1 - Math.exp(-10 * Math.max(0, dt)));
      this.sandtableRotor.rotation.y = this.rotorYaw;
    }
    if (this.notebookCover) {
      const targetOpen = (this.cardOpen && this.activeTab === 'notebook' && this.notebookOpened && !this.photoPrivacy) ? 0.62 : 0;
      if (Math.abs(targetOpen - this._notebookAngle) > 1e-4) {
        this._notebookAngle = soft || this.photoPrivacy
          ? targetOpen
          : mix(this._notebookAngle, targetOpen, 1 - Math.exp(-12 * Math.max(0, dt)));
        this.notebookCover.rotation.z = this._notebookAngle;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Open / Close Study Desk UI & Sub-Mode Coordination
  // -------------------------------------------------------------------------
  open(tab = 'sandtable') {
    if (this._disposed || !this.park) return false;
    if (tab==='yearbook') return this.book.open();
    if (this.modeHub) {
      this.modeHub.selectDrawer?.('study-card');
      const res = this.modeHub.enterLiveMode(LIVE_MODES.STUDY, { allowSample: true, reason: 'open-study:' + tab });
      if (!res.ok) {
        this.onNotice?.('当前模式暂时无法打开书房桌面');
        return false;
      }
    }
    if (this.park.room !== 'hut') {
      this.park.enter('hut', true);
    }

    const nextTab = (tab === 'notebook' || tab === 'milestones') ? tab : 'sandtable';
    this.activeTab = nextTab;
    this.cardOpen = true;
    // Notebook stays CLOSED unless explicitly clicked onto the notebook tab (and auto-closes on photo privacy!)
    this.notebookOpened = nextTab === 'notebook' && !this.photoPrivacy;
    this.showPresetPreview = false;

    this.home?.playCamera?.('desk-vista');
    this.onRequestLabels?.();
    this.requestStudySync();
    this.refreshSandtableVisual();
    this._ensureCard();
    if (this._cardEl) this._cardEl.hidden = false;
    this._syncBodyPanelClass();
    this._renderCard();
    return true;
  }

  close(opts = {}) {
    if (!this.cardOpen) return false;
    if (this.modeHub && this.modeHub.liveMode === LIVE_MODES.STUDY) {
      this.modeHub.exitLiveMode(opts.reason || 'close-study', { immediate: !!opts.immediate });
    } else {
      this._closeInternal({ immediate: !!opts.immediate });
    }
    return true;
  }

  _closeInternal({ immediate = false } = {}) {
    this.cardOpen = false;
    this.notebookOpened = false;
    this.showPresetPreview = false;
    if (this._cardEl) {
      this._cardEl.hidden = true;
      // Clear DOM children so zero private diary/milestone text remains in hidden DOM during capture!
      this._cardEl.replaceChildren();
    }
    this._syncBodyPanelClass();
    if (this.notebookCover && immediate) {
      this._notebookAngle = 0;
      this.notebookCover.rotation.z = 0;
    }
    if (immediate) this.home?.stopCamera?.();
  }

  _syncBodyPanelClass() {
    if (typeof document === 'undefined' || !document.body) return;
    const decoEl = document.getElementById('homeDecorateDrawer');
    const anyOpen = this.cardOpen || !!(decoEl && !decoEl.hidden);
    document.body.classList.toggle('home-panel-open', anyOpen);
  }

  selectTab(tab) {
    if (tab !== 'sandtable' && tab !== 'notebook' && tab !== 'milestones') return;
    this.activeTab = tab;
    this.notebookOpened = tab === 'notebook' && !this.photoPrivacy;
    this.showPresetPreview = false;
    if (tab === 'sandtable') this.refreshSandtableVisual();
    this._renderCard();
  }

  // -------------------------------------------------------------------------
  // Sandtable Project/Grain Controls & Click-to-Real-Tree + Return-to-Desk
  // -------------------------------------------------------------------------
  selectProject(token) {
    const tk = (token === 'all' || token === null || token === undefined || token === '') ? 0 : toSafeToken(token);
    this.selectedProjectToken = tk;
    this._bucketLimit = 18;
    this._shortDayLimit = 4;
    this.drillMonth = '';
    this.selectedBucketKey = '';
    this._hostSandtable = null;
    this.requestSandtable();
    this.refreshSandtableVisual();
    this._renderCard();
  }

  setGrain(grain, periodKey = '') {
    this._bucketLimit = 18;
    this._shortDayLimit = 4;
    this.grainChoice = (grain === 'week' || grain === 'month') ? grain : 'auto';
    this.drillMonth = (grain === 'week' && /^\d{4}-\d{2}$/.test(periodKey)) ? periodKey : '';
    this.selectedBucketKey = '';
    this._hostSandtable = null;
    this.requestSandtable();
    this.refreshSandtableVisual();
    this._renderCard();
  }

  drillIntoMonth(monthKey) {
    if (!/^\d{4}-\d{2}$/.test(monthKey)) return;
    this.setGrain('week', monthKey);
  }

  exitMonthDrill() {
    this.setGrain('month');
  }

  selectBucket(bucketKey) {
    this.selectedBucketKey = bucketKey || '';
    this.refreshSandtableVisual();
    this._renderCard();
  }

  jumpToRealTree(treeIndex, dateKey = '', label = '') {
    const p = this.park;
    if (!p || !p.map) return false;

    this.returnDeskState = {
      tab: this.activeTab,
      projectToken: this.selectedProjectToken,
      bucketKey: this.selectedBucketKey,
      label: label || (isYmd(dateKey) ? dateText(dateKey) : '林间真树')
    };

    // Close study desk card cleanly without mutating atlas.days
    this.close({ immediate: true, reason: 'jump-to-tree' });
    if (p.indoor) p.leave(false);

    let targetTree = Number.isSafeInteger(treeIndex) && treeIndex >= 0 ? p.map.trees.get(treeIndex) : null;
    if (!targetTree && isYmd(dateKey)) {
      const dayRow = p.map.days.find(d => d.day === dateKey);
      if (dayRow && dayRow.trees && dayRow.trees.length > 0) {
        targetTree = dayRow.trees[0];
      }
    }

    if (targetTree) {
      const s = Math.max(0, targetTree.s - 4.8);
      const x = track(s);
      const yaw = Math.atan2(targetTree.x - x, -(targetTree.z - (-s)));
      p.setAt(s, x, yaw, 0.08, false);
      if (!p.canStand(p.x, p.z)) {
        const safe = p.findSafeStand(p.x, p.z);
        p.setAt(-safe.z, safe.x, yaw, 0.08, false);
      }
      this.onNotice?.(`已定位到 ${dateText(targetTree.day)} 种下的真实树 #${targetTree.id + 1}`);
    } else if (isYmd(dateKey)) {
      // Zero-tree day or milestone on a date with no planted tree: locate nearest day on trail without creating any tree!
      let nearest = null;
      let bestDiff = Infinity;
      const targetMs = Date.parse(dateKey + 'T12:00:00Z');
      for (let i = 0; i < p.map.days.length; i++) {
        const d = p.map.days[i];
        const diff = Number.isFinite(targetMs)
          ? Math.abs(Date.parse(d.day + 'T12:00:00Z') - targetMs)
          : (d.day === dateKey ? 0 : 1);
        if (!nearest || diff < bestDiff) {
          nearest = d;
          bestDiff = diff;
        }
      }
      if (nearest) {
        const s = Math.max(0, nearest.s - 5.0);
        p.setAt(s, track(s), facing(s), 0.06, false);
      } else {
        p.home();
      }
      this.onNotice?.(`${dateText(dateKey)} 尚未种下新树，已停靠在相邻林段`);
    } else {
      p.home();
      this.onNotice?.('当前尚无已种下的树，已回到林地入口');
    }

    this._syncReturnBar();
    return true;
  }

  returnToDesk() {
    if (!this.park) return false;
    const saved = this.returnDeskState;
    this.clearReturnBar();
    this.park.enter('hut', true);
    this.home?.playCamera?.('desk-vista', { immediate: !!this.park.soft });
    this.open(saved?.tab || 'sandtable');
    this.onNotice?.('已回到木屋书桌');
    return true;
  }

  clearReturnBar() {
    this.returnDeskState = null;
    this._syncReturnBar();
  }

  // -------------------------------------------------------------------------
  // Native Editor / Preset / Milestone Bridge Commands
  // -------------------------------------------------------------------------
  requestStudySync() {
    if (!this.sendRaw) return false;
    const cmd = buildStudySyncCommand(this.session, this._nextSeq(), this.selectedProjectToken);
    if (cmd) { this.sendRaw(cmd); return true; }
    return false;
  }

  requestSandtable() {
    if (!this.sendRaw) return false;
    const seq = this._nextSeq();
    const cmd = buildStudySandtableCommand(
      this.session,
      seq,
      this.selectedProjectToken,
      this.grainChoice,
      this.drillMonth
    );
    if (cmd) {
      this._lastSandtableSeq = seq;
      this.sendRaw(cmd);
      return true;
    }
    return false;
  }

  openNativeJournal() {
    if (this.sampleMode) {
      this.onNotice?.('示例模式不编辑个人手账');
      return false;
    }
    if (!this.sendRaw) {
      this.onNotice?.('离线浏览模式无法打开原生编辑器');
      return false;
    }
    const cmd = buildStudyOpenJournalCommand(this.session, this._nextSeq(), this.studyCard?.dateKey || '');
    if (cmd) { this.sendRaw(cmd); return true; }
    return false;
  }

  openNativePreset() {
    if (this.sampleMode) {
      this.onNotice?.('示例模式不修改下轮工作预设');
      return false;
    }
    if (!this.sendRaw) {
      this.onNotice?.('离线浏览模式无法打开原生下轮预设');
      return false;
    }
    const cmd = buildStudyOpenPresetCommand(this.session, this._nextSeq());
    if (cmd) { this.sendRaw(cmd); return true; }
    return false;
  }

  addMilestone(shortTitle = '', dateKey = '') {
    if (this.sampleMode) {
      this.onNotice?.('示例模式不写入个人进度节点');
      return false;
    }
    const targetDay = isYmd(dateKey) ? dateKey : (this.sandtable?.asOfDay || this.getAtlas()?.today || '');
    if (!this.sendRaw) {
      this.onNotice?.('离线浏览模式仅支持查看进度架');
      return false;
    }
    const cmd = buildStudyMilestoneAddCommand(
      this.session,
      this._nextSeq(),
      this.selectedProjectToken,
      targetDay,
      shortTitle
    );
    if (cmd) { this.sendRaw(cmd); return true; }
    return false;
  }

  renameMilestone(milestoneId) {
    if (this.sampleMode || !this.sendRaw) return false;
    // Omit title so host opens native rename dialog (long text stays in native UI)
    const cmd = buildStudyMilestoneRenameCommand(this.session, this._nextSeq(), milestoneId);
    if (cmd) { this.sendRaw(cmd); return true; }
    return false;
  }

  deleteMilestone(milestoneId) {
    if (this.sampleMode || !this.sendRaw) return false;
    const cmd = buildStudyMilestoneDeleteCommand(this.session, this._nextSeq(), milestoneId);
    if (cmd) { this.sendRaw(cmd); return true; }
    return false;
  }

  undoMilestone() {
    if (this.sampleMode || !this.sendRaw || !this.canUndoMilestone) return false;
    const cmd = buildStudyMilestoneUndoCommand(this.session, this._nextSeq());
    if (cmd) { this.sendRaw(cmd); return true; }
    return false;
  }

  jumpToMilestone(ms) {
    if (!ms) return false;
    if (this.sendRaw && ms.id) {
      const cmd = buildStudyMilestoneJumpCommand(this.session, this._nextSeq(), ms.id);
      if (cmd) this.sendRaw(cmd);
    }
    return this.jumpToRealTree(-1, ms.dateKey, ms.title || ms.dateKey);
  }

  // -------------------------------------------------------------------------
  // Photo Privacy Mode & Instant Privacy Revocation
  // -------------------------------------------------------------------------
  handleAction(action) {
    if (!action || typeof action.type !== 'string') return false;
    switch (action.type) {
      case 'study-plane':
        this.book.open('letters');
        return true;
      case 'study-desk':
        this.home?.playCamera?.('desk-vista');
        this.open('sandtable');
        return true;
      case 'study-sandtable':
        this.open('sandtable');
        return true;
      case 'study-notebook':
        this.open('notebook');
        return true;
      case 'study-milestones':
        this.open('milestones');
        return true;
      case 'home-decorate':
        this.home?.enterDecorate?.('deskLeft');
        return true;
      default:
        return false;
    }
  }

  setPhotoPrivacyPreference(masked) {
    this.photoPrivacyDefault = !!masked;
    if (this.sendRaw) {
      const cmd = buildStudyPhotoPrivacyCommand(this.session, this._nextSeq(), this.photoPrivacyDefault);
      if (cmd) this.sendRaw(cmd);
    }
    if (this.cardOpen) this._renderCard();
    return this.photoPrivacyDefault;
  }

  beginPhotoCapture() {
    if (!this.photoPrivacyDefault) return false;
    this.setPhotoPrivacy(true, { reason: 'photo-capture', notifyHost: false });
    return true;
  }

  endPhotoCapture() {
    if (this.photoPrivacy) {
      this.setPhotoPrivacy(false, { reason: 'photo-done', notifyHost: false });
    }
  }

  setPhotoPrivacy(active, opts = {}) {
    const next = !!active;
    this._applyPhotoPrivacyLocal(next);
    if (this.modeHub && !opts.fromHub) {
      this.modeHub.setPhotoPrivacy(next, opts.reason || 'study');
    }
    if (this.sendRaw && opts.notifyHost !== false) {
      const cmd = buildStudyPhotoPrivacyCommand(this.session, this._nextSeq(), next);
      if (cmd) this.sendRaw(cmd);
    }
    return next;
  }

  _applyPhotoPrivacyLocal(masked) {
    if(masked) this.book?.revoke('privacy');
    this.photoPrivacy = !!masked;
    this._syncReturnBar();
    if (this.photoPrivacy) {
      // Immediately close notebook cover & purge any private text from hidden DOM
      this.notebookOpened = false;
      this.showPresetPreview = false;
      if (this.notebookCover) {
        this._notebookAngle = 0;
        this.notebookCover.rotation.z = 0;
      }
      if (this.cardOpen && this.activeTab === 'notebook') {
        this.close({ immediate: true, reason: 'photo-privacy' });
      } else if (this._cardEl && this._cardEl.hidden) {
        this._cardEl.replaceChildren();
      }
    }
    this.refreshRackVisual();
    if (this.cardOpen) this._renderCard();
  }

  // -------------------------------------------------------------------------
  // Host -> WebView Message Receivers (strict contract #267 + handle* aliases)
  // -------------------------------------------------------------------------
  handleState(msg) { return this.receiveState(msg); }
  handleSandtable(msg) { return this.receiveSandtable(msg); }
  handleAck(ack) { return this.receiveStudyAck(ack); }
  handleRevoke(msg) { return this.receiveRevoke(msg); }

  receiveState(msg) {
    if (!msg || typeof msg !== 'object') return false;
    this.book?.state(msg);
    if ((Number.isSafeInteger(msg.session) && msg.session !== this.session) || this.sampleMode !== !!msg.sampleMode) {
      this._lastSandtableSeq = 0;
      this._hostSandtable = null;
      this.selectedProjectToken = 0;
      this.selectedBucketKey = '';
      this.grainChoice = 'auto';
      this.drillMonth = '';
      this.clearReturnBar();
    }
    if (Number.isSafeInteger(msg.session) && msg.session >= 0) this.session = msg.session;
    this.sampleMode = !!msg.sampleMode;
    if (typeof msg.hideProjectEntry === 'boolean') this.hideProjectEntry = msg.hideProjectEntry;
    if (Array.isArray(msg.studyProjects)) this.studyProjects = msg.studyProjects.slice();
    if (typeof msg.photoPrivacyDefault === 'boolean') {
      this.photoPrivacyDefault = msg.photoPrivacyDefault;
    }
    if (Array.isArray(msg.milestones)) this.milestones = msg.milestones.slice();
    if (typeof msg.canUndoMilestone === 'boolean') this.canUndoMilestone = msg.canUndoMilestone;
    if (msg.studyCard && typeof msg.studyCard === 'object') {
      this.studyCard = {
        closedByDefault: msg.studyCard.closedByDefault !== false,
        mode: (msg.studyCard.mode === 'priority' || msg.studyCard.mode === 'plan') ? msg.studyCard.mode : 'empty',
        dateKey: typeof msg.studyCard.dateKey === 'string' ? msg.studyCard.dateKey : '',
        heading: typeof msg.studyCard.heading === 'string' ? msg.studyCard.heading : '桌面手账',
        text: typeof msg.studyCard.text === 'string' ? msg.studyCard.text : '',
        hasContent: !!msg.studyCard.hasContent,
        canEdit: msg.studyCard.canEdit !== false,
        noteId: typeof msg.studyCard.noteId === 'string' ? msg.studyCard.noteId : ''
      };
    }
    if (msg.activePreset && typeof msg.activePreset === 'object') {
      this.activePreset = { ...this.activePreset, ...msg.activePreset };
    }
    if (msg.sandtable && typeof msg.sandtable === 'object') {
      // 宿主的全量刷新通常只带默认视图，不能覆盖已选项目、按周展开的月份。
      const st = msg.sandtable;
      const matches = toSafeToken(st.projectToken) === this.selectedProjectToken &&
        (this.grainChoice === 'auto' || st.grain === this.grainChoice) &&
        (st.drillMonth || '') === this.drillMonth;
      if (this.photoPrivacy || this.sampleMode || matches) this._hostSandtable = st;
      else if (this.cardOpen) this.requestSandtable();
    }
    this.refreshSandtableVisual();
    this.refreshRackVisual();
    if (this.cardOpen) this._renderCard();
    return true;
  }

  receiveSandtable(msg) {
    if (!msg || typeof msg !== 'object' || msg.kind !== 'sandtable') return false;
    if (Number.isSafeInteger(msg.session) && this.session > 0 && msg.session !== this.session) return false;
    if (Number.isSafeInteger(msg.seq) && msg.seq > 0 && msg.seq < this._lastSandtableSeq) return false;
    if (this.sampleMode && !msg.sampleMode) return false;
    if (Number.isSafeInteger(msg.projectToken)) this.selectedProjectToken = toSafeToken(msg.projectToken);
    this._hostSandtable = msg;
    this.refreshSandtableVisual();
    if (this.cardOpen) this._renderCard();
    return true;
  }

  receiveStudyAck(ack) {
    if (!ack || typeof ack !== 'object' || ack.kind !== 'study-ack') return false;
    if (Number.isSafeInteger(ack.session) && this.session > 0 && ack.session !== this.session) return false;
    if (Array.isArray(ack.milestones)) this.milestones = ack.milestones.slice();
    if (typeof ack.canUndoMilestone === 'boolean') this.canUndoMilestone = ack.canUndoMilestone;
    if (ack.studyCard && typeof ack.studyCard === 'object') this.studyCard = { ...this.studyCard, ...ack.studyCard };
    if (ack.activePreset && typeof ack.activePreset === 'object') this.activePreset = { ...this.activePreset, ...ack.activePreset };
    if (ack.message) this.onNotice?.(ack.message);
    // 新增、编辑也可能附带日期。只有点击「跳至当日林径」才由 jumpToMilestone 导航一次。
    this.refreshRackVisual();
    if (this.cardOpen) this._renderCard();
    return true;
  }

  receiveRevoke(msg) {
    if (!msg || typeof msg !== 'object') return false;
    this.clearReturnBar();
    if (msg.clearMilestones !== false) {
      this.milestones = [];
      this.canUndoMilestone = false;
    }
    if (msg.clearStudyCard !== false) {
      this.notebookOpened = false;
      this.showPresetPreview = false;
      this.activePreset = {};
      this.studyCard = {
        closedByDefault: true,
        mode: 'empty',
        dateKey: '',
        heading: '桌面手账',
        text: '',
        hasContent: false,
        canEdit: false,
        noteId: ''
      };
    }
    if (msg.clearSandtable !== false) {
      this._hostSandtable = null;
      this.studyProjects = [];
      this.selectedProjectToken = 0;
      this.drillMonth = '';
      this.selectedBucketKey = '';
    }
    if (msg.reason === 'photo') {
      this._applyPhotoPrivacyLocal(true);
    } else {
      this.close({ immediate: true, reason: msg.reason || 'revoke' });
    }
    this.refreshSandtableVisual();
    this.refreshRackVisual();
    return true;
  }

  // -------------------------------------------------------------------------
  // CSP-Safe Pure-DOM UI (Right-side Study Card + Footer Return-to-Desk Pill)
  // -------------------------------------------------------------------------
  _mountReturnBar() {
    if (this._returnBar || typeof document === 'undefined') return;
    const footer = document.querySelector('#hud footer');
    if (!footer) return;
    const bar = document.getElementById('studyReturnBar') || makeEl('div', 'glass studyReturnBar', null, null);
    bar.id = 'studyReturnBar';
    bar.hidden = true;
    bar.setAttribute('role', 'status');

    const modes = document.getElementById('modes');
    if (modes && modes.parentNode === footer) footer.insertBefore(bar, modes);
    else footer.append(bar);
    this._returnBar = bar;
  }

  _syncReturnBar() {
    if (!this._returnBar) return;
    const st = this.returnDeskState;
    this._returnBar.replaceChildren();
    if (!st || this.park?.room === 'hut' || this.photoPrivacy) {
      this._returnBar.hidden = true;
      return;
    }
    this._returnBar.hidden = false;
    makeEl('span', '', `正在林中查看：${st.label}`, this._returnBar);
    const backBtn = makeEl('button', 'action', '← 返回书桌', this._returnBar);
    backBtn.type = 'button';
    backBtn.onclick = () => this.returnToDesk();
    const dismissBtn = makeEl('button', 'minor', '收起', this._returnBar);
    dismissBtn.type = 'button';
    dismissBtn.onclick = () => this.clearReturnBar();
  }

  _ensureCard() {
    if (this._cardEl || typeof document === 'undefined') return;
    const hud = document.getElementById('hud') || document.body;
    const el = makeEl('aside', 'studyCard', null, hud);
    el.id = 'studyDeskCard';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '木屋书桌互动');
    this._cardEl = el;
  }

  _renderCard() {
    if (!this._cardEl) return;
    const viewKey = this.activeTab === 'sandtable'
      ? [this.activeTab, this.selectedProjectToken, this.grainChoice, this.drillMonth].join('|')
      : this.activeTab;
    const restore = rememberDrawer(this._cardEl, viewKey);
    this._cardEl.replaceChildren();

    const titles = {
      sandtable: ['项目林桌', '按时间回看每个项目的生长'],
      notebook: ['桌面手账', '把今天的重点带到下一轮'],
      milestones: ['木质进度架', '为重要的一天添一枚木签']
    };
    const [hTitle, hSub] = titles[this.activeTab] || titles.sandtable;

    const head = makeEl('div', 'studyCardHead', null, this._cardEl);
    const titleWrap = makeEl('div', '', null, head);
    makeEl('h2', '', hTitle, titleWrap);
    makeEl('span', 'studyCardSub', hSub, titleWrap);
    const closeBtn = makeEl('button', 'studyCardClose', '✕', head);
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '关闭书桌面板');
    closeBtn.onclick = () => this.close();

    // 3 fixed object tabs
    const tabs = makeEl('div', 'studyTabs', null, this._cardEl);
    tabs.setAttribute('role', 'tablist');
    const tabDefs = [
      ['sandtable', '项目林桌'],
      ['notebook', '桌面手账'],
      ['milestones', '进度架']
    ];
    for (let i = 0; i < tabDefs.length; i++) {
      const [id, label] = tabDefs[i];
      const b = makeEl('button', '', label, tabs);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(this.activeTab === id));
      b.onclick = () => this.selectTab(id);
    }

    const body = makeEl('div', 'studyCardBody', null, this._cardEl);
    if (this.sampleMode) {
      makeEl('div', 'homeBanner', '示例模式：仅展示安全演示数据，不含个人项目与手账文本。', body);
    }

    if (this.activeTab === 'sandtable') this._renderSandtableTab(body);
    else if (this.activeTab === 'notebook') this._renderNotebookTab(body);
    else this._renderMilestonesTab(body);

    // Footer: Photo privacy preference toggle (default masked during screenshots)
    const foot = makeEl('div', 'studyCardFoot', null, this._cardEl);
    const pRow = makeEl('div', 'studyPrivacyRow', null, foot);
    const labelTxt = this.photoPrivacy
      ? '隐私遮罩生效中（已合起手账并隐藏名称）'
      : (this.photoPrivacyDefault ? '拍照隐私：默认隐藏项目名与手账' : '拍照隐私：已允许分享图带项目名');
    makeEl('span', '', labelTxt, pRow);
    const pBtn = makeEl('button', '', this.photoPrivacy ? '退出遮罩' : (this.photoPrivacyDefault ? '拍照允许带名' : '恢复拍照遮罩'), pRow);
    pBtn.type = 'button';
    pBtn.setAttribute('aria-pressed', String(this.photoPrivacy || this.photoPrivacyDefault));
    pBtn.onclick = () => {
      if (this.photoPrivacy) this.setPhotoPrivacy(false);
      else this.setPhotoPrivacyPreference(!this.photoPrivacyDefault);
    };
    restore(body);
  }

  _renderSandtableTab(body) {
    if (!this.photoPrivacy && !this.sampleMode) {
      const actions=makeEl('div','ybDesk',null,body);
      if(this.onFuture && this.getAtlas()?.futureHost) {
        const b=makeEl('button','studyMiniBtn','未来林地',actions);
        b.type='button';b.onclick=()=>this.onFuture();
      }
      for(const [label,target] of [['本周成林','week'],['年轮册','pages'],['纸飞机','letters'],['诗路','poem']]){
        const b=makeEl('button','studyMiniBtn',label,actions);
        b.type='button'; b.onclick=()=>this.book.open(target);
      }
    }
    const st = this.sandtable || this._resolveSandtable();
    const g = this.getGroveIndex();
    const canFilter = !!(g && g.canFilter && !this.sampleMode);

    // Project selector + grain controls
    const filterRow = makeEl('div', 'studyFilterRow', null, body);
    const hasHostProjects = Array.isArray(this.studyProjects) && this.studyProjects.length > 0;
    const allowProjectSelect = !this.hideProjectEntry && !this.sampleMode && !this.photoPrivacy && (canFilter || hasHostProjects);
    const sel = makeEl('select', '', null, filterRow);
    sel.setAttribute('aria-label', '选择沙盘项目');
    const optAll = makeEl('option', '', '全部项目', sel);
    optAll.value = '0';

    if (allowProjectSelect) {
      const seenTok = new Set();
      if (hasHostProjects) {
        for (let i = 0; i < this.studyProjects.length; i++) {
          const sp = this.studyProjects[i];
          const tk = toSafeToken(sp?.token);
          if (tk <= 0 || seenTok.has(tk)) continue;
          seenTok.add(tk);
          const label = `${sp.name || ('项目 #' + tk)}${sp.archived ? '（已归档）' : ''}`;
          const opt = makeEl('option', '', label, sel);
          opt.value = String(tk);
        }
      } else if (canFilter) {
        const projs = g.listProjects({ includeArchived: true, includeSpecial: true });
        for (let i = 0; i < projs.length; i++) {
          const pm = projs[i];
          if (pm.token === TOKEN_UNCLASSIFIED || pm.token === TOKEN_UNKNOWN || seenTok.has(pm.token)) continue;
          seenTok.add(pm.token);
          const label = `${pm.symbol || '●'} ${pm.name}${pm.archived ? '（已归档）' : ''}`;
          const opt = makeEl('option', '', label, sel);
          opt.value = String(pm.token);
        }
      }
    }
    sel.value = String(this.selectedProjectToken || 0);
    sel.disabled = !allowProjectSelect;
    sel.onchange = () => this.selectProject(sel.value);

    const gGroup = makeEl('div', 'studyGrainGroup', null, filterRow);
    for (const [gk, gl] of [['auto', '自动'], ['week', '按周'], ['month', '按月']]) {
      const gb = makeEl('button', '', gl, gGroup);
      gb.type = 'button';
      gb.setAttribute('aria-pressed', String(this.grainChoice === gk && !this.drillMonth));
      gb.onclick = () => this.setGrain(gk);
    }

    if (this.drillMonth) {
      const drillBtn = makeEl('button', 'studyMiniBtn', `← 返回按月总览（当前展开 ${this.drillMonth}）`, body);
      drillBtn.type = 'button';
      drillBtn.onclick = () => this.exitMonthDrill();
    }

    // Summary readout (explicit "本周参与 N 棵" + co-cultivation)
    const sumBox = makeEl('div', 'studySummaryBox', null, body);
    const projDisplay = this.photoPrivacy
      ? '林地概览'
      : (st.projectName || '全部项目');
    const weekStr = st.currentWeekLabel || `本周参与 ${st.currentWeekParticipated || 0} 棵`;
    makeEl('div', 'studySummaryMain', `${projDisplay} · ${weekStr}`, sumBox);

    const subParts = [
      `累计参与 ${st.participatedTrees || 0} 棵`,
      st.coCultivatedTrees > 0 ? `其中 ${st.coCultivatedTrees} 棵共同培育（双圈）` : '',
      st.totalWorkSeconds > 0 ? `专注 ${formatDurationSec(st.totalWorkSeconds)}` : '',
      st.carrySeconds > 0 ? `余量 ${formatDurationSec(st.carrySeconds)} / 25 分钟` : ''
    ].filter(Boolean);
    makeEl('div', 'studySummarySub', subParts.join(' · ') || '尚未种下第一棵树，随时可以从今天开始', sumBox);
    if (st.hasAnonymousOrLegacy) {
      makeEl('div', 'studySummarySub', '含未归类的历史记录', sumBox);
    }

    // Tabletop rotation controls
    const spinRow = makeEl('div', 'studySpinRow', null, body);
    makeEl('small', '', `${st.grain === 'month' ? '按月' : '按周'} · 共 ${st.totalWeeks || 0} 周`, spinRow);
    const spinBtns = makeEl('div', 'studyBucketActions', null, spinRow);
    const rotL = makeEl('button', '', '⟲ 左转', spinBtns);
    rotL.type = 'button';
    rotL.onclick = () => this.rotateSandtable(-Math.PI / 4);
    const rotR = makeEl('button', '', '右转 ⟳', spinBtns);
    rotR.type = 'button';
    rotR.onclick = () => this.rotateSandtable(Math.PI / 4);

    // Zero-tree work day explicit readout (e.g., 12-min day)
    if (Array.isArray(st.zeroTreeDays) && st.zeroTreeDays.length > 0) {
      const zBox = makeEl('div', 'studyZeroDayBox', null, body);
      makeEl('b', '', '还没种下新树的日子', zBox);
      const shownZero = st.zeroTreeDays.slice(-this._shortDayLimit).reverse();
      for (let i = 0; i < shownZero.length; i++) {
        const zd = shownZero[i];
        const row = makeEl('div', 'studyZeroDayItem', null, zBox);
        makeEl('span', '', zd.label || `${zd.day} · ${formatDurationSec(zd.workSeconds)}`, row);
        const go = makeEl('button', 'studyMiniBtn', '查看', row);
        go.type = 'button';
        go.onclick = () => this.jumpToRealTree(-1, zd.day, zd.day);
      }
      if (shownZero.length < st.zeroTreeDays.length) {
        const more = makeEl('button', 'studyMiniBtn', '更早的专注日', zBox);
        more.type = 'button';
        more.onclick = () => { this._shortDayLimit += 8; this._renderCard(); };
      }
    }

    // Bucket list (newest first for convenient inspection)
    const buckets = Array.isArray(st.buckets) ? st.buckets.slice().reverse() : [];
    const list = makeEl('div', 'studyBucketList', null, body);
    if (buckets.length === 0) {
      makeEl('div', 'homeBanner muted', '当前筛选下还没有树木或工时记录。无论 0 棵还是千棵，都可以随时回到窗边书桌。', list);
      return;
    }

    const maxShown = this._bucketLimit;
    for (let i = 0; i < Math.min(maxShown, buckets.length); i++) {
      const bk = buckets[i];
      const item = makeEl('div', 'studyBucketItem' + (this.selectedBucketKey === bk.key ? ' active' : ''), null, list);
      const meta = makeEl('div', 'studyBucketMeta', null, item);
      makeEl('b', '', bk.label || bk.key, meta);
      const infoParts = [
        bk.participatedLabel || `${bk.grain === 'month' ? '本月' : '本周'}参与 ${bk.participatedTrees || 0} 棵`,
        bk.coCultivatedTrees > 0 ? `双圈 ${bk.coCultivatedTrees}` : '',
        bk.workSeconds > 0 ? formatDurationSec(bk.workSeconds) : '',
        bk.hasZeroTreeWorkDay ? '含零树专注日' : ''
      ].filter(Boolean);
      makeEl('small', '', infoParts.join(' · '), meta);

      const acts = makeEl('div', 'studyBucketActions', null, item);
      if (bk.grain === 'month') {
        const zoomBtn = makeEl('button', 'studyMiniBtn', '按周展开', acts);
        zoomBtn.type = 'button';
        zoomBtn.onclick = () => this.drillIntoMonth(bk.key);
      }
      const firstTree = bk.trees && bk.trees.length ? bk.trees[bk.trees.length - 1] : null;
      const goBtn = makeEl('button', 'studyMiniBtn primary', firstTree ? '定位真树' : '查看林径', acts);
      goBtn.type = 'button';
      goBtn.onclick = () => {
        this.selectBucket(bk.key);
        this.jumpToRealTree(
          firstTree ? firstTree.treeIndex : -1,
          firstTree ? firstTree.day : bk.toDay,
          bk.label || bk.key
        );
      };
    }
    if (buckets.length > maxShown) {
      const more = makeEl('button', 'studyMiniBtn', '查看更早记录', list);
      more.type = 'button';
      more.onclick = () => { this._bucketLimit += 18; this._renderCard(); };
    }
  }

  _renderNotebookTab(body) {
    if (this.photoPrivacy) {
      makeEl('div', 'homeBanner', '隐私遮罩生效中，桌面手账保持合上以保护个人文字。如需查看请点击底部「退出遮罩」。', body);
      return;
    }

    // Closed-by-default cover guard if user hasn't explicitly flipped it open
    if (!this.notebookOpened) {
      const closedBox = makeEl('div', 'studyNotePaper', null, body);
      makeEl('span', 'studyNoteKind', '手账已合上', closedBox);
      makeEl('p', 'studyNoteText', '桌面手账默认合上，不会将原始日志铺在墙面或桌面。点击下方翻开本轮焦点。', closedBox);
      const openBtn = makeEl('button', 'action', '翻开桌面手账', closedBox);
      openBtn.type = 'button';
      openBtn.onclick = () => {
        this.notebookOpened = true;
        this._renderCard();
      };
      return;
    }

    // Strictly ONE of Today's Priority OR Unfinished Plan
    const sc = this.studyCard || { mode: 'empty', text: '' };
    const paperBox = makeEl('div', 'studyNotePaper', null, body);
    const modeLabel = sc.mode === 'priority'
      ? '今日最重要的事'
      : sc.mode === 'plan'
        ? '未完成计划'
        : '今日留白';
    makeEl('span', 'studyNoteKind', sc.dateKey ? `${modeLabel} · ${dateText(sc.dateKey)}` : modeLabel, paperBox);
    makeEl(
      'p',
      'studyNoteText',
      sc.hasContent && sc.text ? sc.text : '今天还没有写下重点或未完成计划，可点击「编辑」在原生手账中记下一句。',
      paperBox
    );

    const actions = makeEl('div', 'studyActionPair', null, body);
    const editBtn = makeEl('button', 'minor', '编辑手账', actions);
    editBtn.type = 'button';
    editBtn.disabled = this.sampleMode || !sc.canEdit;
    editBtn.onclick = () => this.openNativeJournal();

    const nextBtn = makeEl('button', 'action', '带到下一轮', actions);
    nextBtn.type = 'button';
    nextBtn.disabled = this.sampleMode;
    nextBtn.onclick = () => {
      this.showPresetPreview = !this.showPresetPreview;
      this._renderCard();
      this._cardEl?.querySelector('.studyPresetBox')?.scrollIntoView({ block: 'nearest' });
    };

    // Show project + duration before launching RestWorkEditor (preserves paused work vs next-round draft!)
    if (this.showPresetPreview) {
      const ap = this.activePreset || {};
      const box = makeEl('div', 'studyPresetBox', null, body);
      makeEl('b', '', '下一轮预设确认', box);
      const projTxt = ap.explicitNone
        ? '不归入项目'
        : (ap.projectName || '沿用当前或于编辑器中自选项目');
      const durTxt = ap.durationText || '25 分钟（可在编辑器调整）';
      makeEl('small', '', `项目：${projTxt}`, box);
      makeEl('small', '', `时长：${durTxt}`, box);
      if (ap.taskName) {
        makeEl('small', '', `任务：${ap.taskName}`, box);
      }
      if (ap.hasPausedWork) {
        makeEl('small', '', `保护提示：暂停中的原轮（${ap.pausedWorkSummary || '继续原计时'}）不会被覆盖。`, box);
      }
      if (ap.needsReplaceConfirm) {
        makeEl('small', '', '已有下轮预设，打开原生编辑器后需显式确认替换。', box);
      }
      const goPreset = makeEl('button', 'action', '打开下轮预设编辑器', box);
      goPreset.type = 'button';
      goPreset.onclick = () => this.openNativePreset();
    }

    const closeBook = makeEl('button', 'minor', '合上手账', body);
    closeBook.type = 'button';
    closeBook.onclick = () => {
      this.notebookOpened = false;
      this.showPresetPreview = false;
      this._renderCard();
    };
  }

  _renderMilestonesTab(body) {
    if (this.photoPrivacy) {
      makeEl('div', 'homeBanner', '拍照隐私遮罩已开启，进度架节点标题与项目名称已隐藏。', body);
      return;
    }

    // Quick add row + native custom milestone button + Undo button
    const quickRow = makeEl('div', 'studyQuickTags', null, body);
    for (let i = 0; i < QUICK_MILESTONE_TAGS.length; i++) {
      const tag = QUICK_MILESTONE_TAGS[i];
      const qb = makeEl('button', '', `+ ${tag}`, quickRow);
      qb.type = 'button';
      qb.disabled = this.sampleMode;
      qb.onclick = () => this.addMilestone(tag);
    }
    const customBtn = makeEl('button', '', '+ 自定义节点…', quickRow);
    customBtn.type = 'button';
    customBtn.disabled = this.sampleMode;
    customBtn.onclick = () => this.addMilestone('');

    const undoBtn = makeEl('button', 'studyMiniBtn', '撤销上一步', quickRow);
    undoBtn.type = 'button';
    undoBtn.disabled = this.sampleMode || !this.canUndoMilestone;
    undoBtn.onclick = () => this.undoMilestone();

    const list = makeEl('div', 'studyMilestoneList', null, body);
    if (!this.milestones || this.milestones.length === 0) {
      makeEl('div', 'homeBanner muted', '上方选一个阶段，或写一枚自己的日期签。以后可以从这里回到当天的林径。', list);
      return;
    }

    for (let i = 0; i < this.milestones.length; i++) {
      const ms = this.milestones[i];
      const row = makeEl('div', 'studyMilestoneRow', null, list);

      const top = makeEl('div', 'studyMilestoneTop', null, row);
      makeEl('b', '', ms.title || '未命名节点', top);
      makeEl('span', 'studyMilestoneDate', ms.dateKey ? dateText(ms.dateKey) : '', top);

      const meta = makeEl('div', 'studyMilestoneMeta', null, row);
      const projLabel = ms.projectState === 'deleted'
        ? '来源已移除'
        : (ms.projectName || '未关联项目');
      makeEl('span', '', projLabel, meta);
      if (ms.projectState === 'archived') {
        makeEl('span', 'studyStateTag', '已归档（可回看）', meta);
      } else if (ms.projectState === 'deleted') {
        makeEl('span', 'studyStateTag deleted', '来源已移除', meta);
      }

      const btns = makeEl('div', 'studyMilestoneBtns', null, row);
      const jumpBtn = makeEl('button', '', '跳至当日林径', btns);
      jumpBtn.type = 'button';
      jumpBtn.onclick = () => this.jumpToMilestone(ms);

      const renBtn = makeEl('button', '', '改名', btns);
      renBtn.type = 'button';
      renBtn.disabled = this.sampleMode;
      renBtn.onclick = () => this.renameMilestone(ms.id);

      const delBtn = makeEl('button', '', '移除', btns);
      delBtn.type = 'button';
      delBtn.disabled = this.sampleMode;
      delBtn.onclick = () => this.deleteMilestone(ms.id);
    }
  }

  onRoomChange(room) {
    if (room !== 'hut' && this.cardOpen) {
      this.close({ immediate: true, reason: 'leave-room' });
    }
    this._syncReturnBar();
  }

  dispose() {
    if (this._disposed) return;
    this.book?.close();
    this._disposed = true;
    this._closeInternal({ immediate: true });
    this.clearReturnBar();
    this.detachDesk();
    for (let i = 0; i < this._unsubs.length; i++) {
      try { this._unsubs[i](); } catch {}
    }
    this._unsubs.length = 0;
    if (this._cardEl && this._cardEl.parentNode) this._cardEl.remove();
    if (this._returnBar && this._returnBar.parentNode) this._returnBar.remove();
    this._cardEl = null;
    this._returnBar = null;
    this._syncBodyPanelClass();
  }
}
