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
    [DataContract]
    public sealed class QuickIdea
    {
        [DataMember] public string Id;
        [DataMember] public string Text { get; set; }
        [DataMember] public DateTimeOffset Created;
        [DataMember(EmitDefaultValue=false)] public string TaskName;
        [DataMember(EmitDefaultValue=false)] public DateTimeOffset? Handled;
        [DataMember(EmitDefaultValue=false)] public DateTimeOffset? Edited;
        public bool IsHandled { get { return Handled.HasValue; } }
        public string Caption { get { return Created.ToString("yyyy-MM-dd HH:mm") + (String.IsNullOrEmpty(TaskName) ? "" : "  ·  " + TaskName) + (Edited.HasValue ? "  ·  已编辑" : ""); } }
    }

    [DataContract]
    public sealed class IdeaInbox
    {
        [DataMember] public string Draft = "";
        [DataMember(EmitDefaultValue=false)] public string DraftTaskName;
        [DataMember] public List<QuickIdea> Entries = new List<QuickIdea>();
        public int Pending { get { return Entries.Count(i => !i.IsHandled); } }
        internal void Normalize()
        {
            Draft = Draft ?? "";
            if (Entries == null) Entries = new List<QuickIdea>();
            Entries.RemoveAll(i => i == null || String.IsNullOrWhiteSpace(i.Text));
            var ids = new HashSet<string>(StringComparer.Ordinal);
            foreach (var idea in Entries) {
                if (!String.IsNullOrWhiteSpace(idea.Id) && ids.Add(idea.Id)) continue;
                string seed = idea.Created.ToString("O", CultureInfo.InvariantCulture) + "|" + idea.TaskName + "|" + idea.Text;
                int ordinal = 0;
                do { idea.Id = LocalFiles.Hash(seed + "|" + ordinal++).Substring(0,32); } while (!ids.Add(idea.Id));
            }
        }
        internal QuickIdea CommitDraft(DateTime utcNow)
        {
            if (String.IsNullOrWhiteSpace(Draft)) return null;
            var item = new QuickIdea { Id = Guid.NewGuid().ToString("N"), Text = Draft, Created = new DateTimeOffset(utcNow).ToLocalTime(), TaskName = DraftTaskName };
            Entries.Add(item); Draft = ""; DraftTaskName = null;
            return item;
        }
        [DataContract] sealed class Row
        {
            [DataMember(Name="想法ID", Order=0)] public string Id;
            [DataMember(Name="记录时间", Order=1)] public string Created;
            [DataMember(Name="当时任务", Order=2)] public string Task;
            [DataMember(Name="想法", Order=3)] public string Text;
            [DataMember(Name="已处理", Order=4)] public bool Done;
            [DataMember(Name="处理时间", Order=5)] public string Handled;
            [DataMember(Name="最后编辑时间", Order=6, EmitDefaultValue=false)] public string Edited;
        }
        internal int WriteExport(TextWriter writer)
        {
            var serializer = new DataContractJsonSerializer(typeof(Row));
            using (var buffer = new MemoryStream())
            {
                foreach (QuickIdea idea in Entries)
                {
                    buffer.SetLength(0);
                    serializer.WriteObject(buffer, new Row { Id = idea.Id, Created = idea.Created.ToString("O", CultureInfo.InvariantCulture),
                        Task = idea.TaskName, Text = idea.Text, Done = idea.IsHandled,
                        Handled = idea.Handled.HasValue ? idea.Handled.Value.ToString("O", CultureInfo.InvariantCulture) : null,
                        Edited = idea.Edited.HasValue ? idea.Edited.Value.ToString("O", CultureInfo.InvariantCulture) : null });
                    writer.WriteLine(Encoding.UTF8.GetString(buffer.GetBuffer(), 0, (int)buffer.Length));
                }
            }
            return Entries.Count;
        }
    }
}
