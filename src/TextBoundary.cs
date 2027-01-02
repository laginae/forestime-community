// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace Forestime
{
    internal enum TextPurpose { Report, Plan, Conversation, Coach, ExerciseReview, GuideQuestion }

    // 最终发送前只认可明确列出的字段和结构。短名称可作为正常中文，不以子串猜测授权。
    internal static class TextBoundary
    {
        const string Report="records";
        const string Plan="language goal from until recentEstimateResults weekdaysOnly minutesPerDay activeDaysLast28 medianMinutes alreadyWorkedToday committedMinutes openPlans workResults diaryPriority";
        const string Chat="language today goal from until weekdaysOnly minutesPerDay sessionMinutes datesConfirmed budgetConfirmed history selectedDraft message requestDraft selectedReview";
        const string Coach="goal availableEquipment budget sessions overhead gap rest offers";
        const string Training="rows";
        static readonly Regex Hidden=new Regex(@"[\p{Cf}\u00ad\u034f\ufe00-\ufe0f]");
        static readonly Regex Escaped=new Regex(@"\\+u([a-fA-F0-9]{4})");
        static readonly Regex PrivateAssignment=new Regex(@"(?i)(?:^|[\s,{;])[""']?(?:homeLayout|projectMilestones|companionPrefs|natureNotes|readingState|readingPrefs|leisurePrefs|fieldGuide|lastSafeSpot|projectId|reviewId|privateKey|deviceSecret|nutstorePassword|apiToken|access[_-]?token|refresh[_-]?token|client[_-]?secret|authorization)[""']?\s*[=:：]");
        internal static bool Unsafe(string text,string key)
        {
            if(String.IsNullOrEmpty(text))return false;
            if(text.Length>262144)return true;
            string clean=text;
            for(int i=0;i<3&&clean.IndexOf("\\u",StringComparison.OrdinalIgnoreCase)>=0;i++)
                clean=Escaped.Replace(clean,m=>((char)Convert.ToInt32(m.Groups[1].Value,16)).ToString());
            try{clean=Hidden.Replace(clean.Normalize(NormalizationForm.FormKC),"");}
            catch(ArgumentException){return true;}
            return PlanDialogue.ContainsCredential(clean)||PrivateAssignment.IsMatch(clean.Replace("\\\"","\""))||
                (!String.IsNullOrEmpty(key)&&key.Length>=8&&clean.IndexOf(key,StringComparison.Ordinal)>=0);
        }
        static void Deny(){throw new MimoProblem("发送内容超出当前允许的字段或包含敏感资料，未发送。请核对预览。");}
        static void Inspect(object obj,string schema,string key)
        {
            var fields=obj as Dictionary<string,object>;
            if(fields==null)Deny();
            var allowed=schema.Split(' ');
            if(fields.Count!=allowed.Length||allowed.Any(k=>!fields.ContainsKey(k)))Deny();
            foreach(var pair in fields){
                object v=pair.Value;
                string nested=null;
                switch(pair.Key){
                    case "recentEstimateResults":nested="category completed estimatedMinutes actualMinutes";break;
                    case "history":nested="speaker text";break;
                    case "selectedDraft":nested="row position title minutes category important start due steps";break;
                    case "rows":nested="evidence kind outcome minutes planned";break;
                    case "offers":nested="code total steps";break;
                }
                if(nested!=null){
                    var list=v as object[];
                    if(list==null||list.Length>512||(pair.Key=="rows"&&list.Length>40)||(pair.Key=="history"&&list.Length>10))Deny();
                    foreach(var record in list)Inspect(record,nested,key);
                }else if(v is object[]){
                    if(!new[]{"steps","openPlans","workResults","committedMinutes"}.Contains(pair.Key))Deny();
                    if(pair.Key=="steps"&&schema=="code total steps"&&((object[])v).Any(i=>!(i is string)||!Regex.IsMatch((string)i,@"\A[a-zA-Z0-9_-]{1,64}\*[1-3]\z")))Deny();
                    foreach(object item in (object[])v)if(!(item is string)||Unsafe((string)item,key))Deny();
                }else if(v is string){
                    if(Unsafe((string)v,key))Deny();
                    if(schema==Training||schema==Coach||schema=="code total steps"||schema=="evidence kind outcome minutes planned"){
                        if(!Regex.IsMatch((string)v,pair.Key=="availableEquipment"?@"\A[a-z_-]{1,32}(,[a-z_-]{1,32}){0,8}\z":@"\A[A-Za-z0-9_-]{1,80}\z"))Deny();
                    }
                }else if(v!=null&&!(v is int||v is long||v is decimal||v is double||v is bool))Deny();
            }
        }
        internal static void Validate(TextPurpose purpose,string body,string key)
        {
            try{
                if(String.IsNullOrEmpty(body)||body.Length>262144)Deny();
                var obj=new JavaScriptSerializer{MaxJsonLength=262144,RecursionLimit=12}.DeserializeObject(body);
                string schema;
                switch(purpose){
                    case TextPurpose.GuideQuestion:schema="message history";break;
                    case TextPurpose.Report:schema=Report;break;
                    case TextPurpose.Plan:schema=Plan;break;
                    case TextPurpose.Conversation:schema=Chat;break;
                    case TextPurpose.Coach:schema=Coach;break;
                    case TextPurpose.ExerciseReview:schema=Training;break;
                    default:throw new MimoProblem("未指定发送用途。");
                }
                Inspect(obj,schema,key);
            }catch(Exception e){
                if(e is ArgumentException||e is InvalidOperationException||e is FormatException||e is OverflowException)Deny();
                throw;
            }
        }
        internal static void CheckReport(DigestFacts facts,bool numbers,bool journal,bool projects,bool automatic)
        {
            if(facts==null||facts.Text==null||
                (numbers&&(facts.UsesDiary||facts.UsesProjects||facts.Sources.Count>0))||
                (facts.UsesDiary&&!journal)||(facts.UsesProjects&&(!projects||automatic))||
                (!facts.UsesDiary&&facts.Text.Contains("本人填写的三行日志（"))||
                (!facts.UsesProjects&&facts.Text.Contains("按项目汇总（用户已明确授权包含）")))Deny();
            MimoClient.CheckInput(facts.Text);
        }
    }
}
