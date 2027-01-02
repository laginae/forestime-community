// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Text;

namespace Forestime
{
    // 本机扩展隐私隔离检查器（T05）：用于验证云同步、AI 提示词、默认迁移包与示例模式零泄漏。
    public static class HomePrivacyGuard
    {
        static readonly string[] ReservedKeyMarkers =
        {
            "homeLayout", "HomeLayout",
            "projectMilestones", "ProjectMilestones", "ProjectMilestone",
            "companionPrefs", "CompanionPrefs",
            "natureNotes", "NatureNoteEntry",
            "readingState", "ReadingState",
            "readingPrefs", "ReadingPrefs",
            "ReadingCardRecord", "ReadingReviewRecord",
            "miniCursorCardKey", "academyCursorCardKey", "pavilionCursorCardKey",
            "shanshuiStyleEnabled",
            "leisurePrefs", "LeisurePrefs",
            "fieldGuide", "LeisureFieldGuideEntry",
            "lastSafeSpot", "preferredBoatRoute", "preferredBikeRoute",
            "autoCruiseDefault", "anglingMode"
        };

        public static List<string> CollectSensitiveStrings(LocalExtensionEnvelope envelope, ProjectBook book)
        {
            var tokens = new List<string>();
            var seen = new HashSet<string>(StringComparer.Ordinal);
            Action<string> add = delegate(string s)
            {
                if (!String.IsNullOrWhiteSpace(s) && s.Length >= 3 && seen.Add(s))
                    tokens.Add(s);
            };

            if (book != null && book.Projects != null)
            {
                for (int i = 0; i < book.Projects.Count; i++)
                {
                    var p = book.Projects[i];
                    if (p == null) continue;
                    add(p.Id);
                    add(p.Name);
                }
            }
            if (envelope != null)
            {
                if (envelope.ProjectMilestones != null && envelope.ProjectMilestones.Items != null)
                {
                    for (int i = 0; i < envelope.ProjectMilestones.Items.Count; i++)
                    {
                        var m = envelope.ProjectMilestones.Items[i];
                        if (m == null) continue;
                        add(m.Id);
                        add(m.Title);
                    }
                }
                if (envelope.HomeLayout != null && envelope.HomeLayout.Slots != null)
                {
                    foreach (var kv in envelope.HomeLayout.Slots)
                    {
                        if (!HomeCatalog.IsValidItemForSlot(kv.Key, kv.Value)) add(kv.Value);
                    }
                }
                if (envelope.CompanionPrefs != null)
                {
                    add(envelope.CompanionPrefs.Nickname);
                    if (!CompanionCatalog.IsSupportedCompanionSpecies(envelope.CompanionPrefs.SpeciesKey))
                        add(envelope.CompanionPrefs.SpeciesKey);
                    if (envelope.CompanionPrefs.NatureNotes != null)
                    {
                        for (int i = 0; i < envelope.CompanionPrefs.NatureNotes.Count; i++)
                        {
                            var n = envelope.CompanionPrefs.NatureNotes[i];
                            if (n != null) add(n.Note);
                        }
                    }
                }
                if (envelope.ReadingState != null)
                {
                    if (envelope.ReadingState.Groups != null)
                    {
                        for (int i = 0; i < envelope.ReadingState.Groups.Count; i++)
                        {
                            var g = envelope.ReadingState.Groups[i];
                            if (g != null && !g.IsBuiltin && !g.Deleted) add(g.GroupName);
                        }
                    }
                    if (envelope.ReadingState.Cards != null)
                    {
                        for (int i = 0; i < envelope.ReadingState.Cards.Count; i++)
                        {
                            var c = envelope.ReadingState.Cards[i];
                            if (c == null || c.Deleted) continue;
                            if (!c.IsBuiltin)
                            {
                                add(c.CardKey);
                                if (String.IsNullOrEmpty(c.GroupKey) || !c.GroupKey.StartsWith("builtin.", StringComparison.Ordinal))
                                    add(c.GroupName);
                                add(c.Title);
                                add(c.Line1);
                                add(c.Line2);
                                add(c.SourceBook);
                                add(c.JuanChapter);
                                add(c.Edition);
                                add(c.VariantNote);
                                add(c.GlossNote);
                            }
                            else if (c.UserEdited)
                            {
                                bool scoped = c.EditedFields != null && c.EditedFields.Count > 0;
                                if (!scoped || c.EditedFields.Contains("title")) add(c.Title);
                                if (!scoped || c.EditedFields.Contains("line1")) add(c.Line1);
                                if (!scoped || c.EditedFields.Contains("line2")) add(c.Line2);
                                if (!scoped || c.EditedFields.Contains("sourceBook")) add(c.SourceBook);
                                if (!scoped || c.EditedFields.Contains("juanChapter")) add(c.JuanChapter);
                                if (!scoped || c.EditedFields.Contains("edition")) add(c.Edition);
                                if (!scoped || c.EditedFields.Contains("variantNote")) add(c.VariantNote);
                                if (!scoped || c.EditedFields.Contains("glossNote")) add(c.GlossNote);
                            }
                        }
                    }
                }
                if (envelope.LeisurePrefs != null)
                {
                    if (!LeisureCatalog.IsValidSafeSpot(envelope.LeisurePrefs.LastSafeSpot))
                        add(envelope.LeisurePrefs.LastSafeSpot);
                    if (!String.IsNullOrEmpty(envelope.LeisurePrefs.PreferredRouteKey) &&
                        !LeisureCatalog.IsValidBoatRoute(envelope.LeisurePrefs.PreferredRouteKey) &&
                        !LeisureCatalog.IsValidBikeRoute(envelope.LeisurePrefs.PreferredRouteKey))
                        add(envelope.LeisurePrefs.PreferredRouteKey);
                    if (envelope.LeisurePrefs.FieldGuide != null)
                    {
                        for (int i = 0; i < envelope.LeisurePrefs.FieldGuide.Count; i++)
                        {
                            var fg = envelope.LeisurePrefs.FieldGuide[i];
                            if (fg != null && !LeisureCatalog.IsValidEntryKeyForKind(fg.Kind, fg.EntryKey))
                                add(fg.EntryKey);
                        }
                    }
                }
            }
            return tokens;
        }

        public static bool ContainsSensitiveDataLeak(string payload, LocalExtensionEnvelope envelope, ProjectBook book, IEnumerable<string> extraCanaries = null)
        {
            if (String.IsNullOrEmpty(payload)) return false;
            var tokens = CollectSensitiveStrings(envelope, book);
            for (int i = 0; i < tokens.Count; i++)
            {
                if (payload.IndexOf(tokens[i], StringComparison.Ordinal) >= 0) return true;
            }
            if (extraCanaries != null)
            {
                foreach (string c in extraCanaries)
                {
                    if (!String.IsNullOrEmpty(c) && payload.IndexOf(c, StringComparison.Ordinal) >= 0) return true;
                }
            }
            return false;
        }

        public static bool ContainsAnyLeak(string payload, LocalExtensionEnvelope envelope, ProjectBook book, IEnumerable<string> extraCanaries = null)
        {
            if (String.IsNullOrEmpty(payload)) return false;
            for (int i = 0; i < ReservedKeyMarkers.Length; i++)
            {
                if (payload.IndexOf(ReservedKeyMarkers[i], StringComparison.Ordinal) >= 0) return true;
            }
            return ContainsSensitiveDataLeak(payload, envelope, book, extraCanaries);
        }

        public static bool ContainsCloudLeak(Dictionary<string, string> cloudRows, LocalExtensionEnvelope envelope, ProjectBook book, IEnumerable<string> extraCanaries = null)
        {
            if (cloudRows == null) return false;
            if (book != null && CloudData.ContainsProjectMetadataLeak(cloudRows, book)) return true;
            foreach (var kv in cloudRows)
            {
                string key = kv.Key ?? "";
                if (key.StartsWith("home/", StringComparison.OrdinalIgnoreCase) ||
                    key.StartsWith("milestone/", StringComparison.OrdinalIgnoreCase) ||
                    key.StartsWith("companion/", StringComparison.OrdinalIgnoreCase) ||
                    key.StartsWith("reading/", StringComparison.OrdinalIgnoreCase) ||
                    key.StartsWith("leisure/", StringComparison.OrdinalIgnoreCase))
                    return true;
                if (ContainsAnyLeak(kv.Value, envelope, book, extraCanaries))
                    return true;
            }
            return false;
        }
    }
}
