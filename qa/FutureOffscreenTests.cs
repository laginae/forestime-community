// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.IO;
using System.Net.Http;
using System.Threading.Tasks;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Collections.Generic;
using Forestime;

static partial class JournalOffscreenTests
{
    static void FutureWindows(Application app,string output)
    {
        var initial=new SavedState { StartOnPlans=true,HideDiaryPrompt=true,SoundEnabled=false };
        initial.Notebook.Enabled=true;
        var hidden=new ScheduledPlan{Title="PRIVATE-PLAN"};initial.Planner.Put(hidden);
        var old=Environment.GetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY");
        try
        {
            Environment.SetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY","isolated-planner-fixture");
            WithController(app,Path.Combine(output,"assistant"),initial,delegate(DesktopController d,Window w,StateStore st){
                var panes=new List<Window>();QuietPresenter(d,panes);
                var handler=new DigestReplies();
                var flags=BindingFlags.Instance|BindingFlags.NonPublic;
                var f=typeof(DesktopController).GetField("digestClient",flags);
                f.SetValue(d,Activator.CreateInstance(f.FieldType,flags,null,new object[]{handler},null));
                var live=Field<SavedState>(d,"settings");
                Click(PlanButton(w,"PlanAssistant"));
                var desk=panes.Last();
                var input=In<TextBox>(desk).Single(t=>t.Name=="AssistantGoal");
                input.Text="整理样本 2番茄\n检查数据 30分钟\n撰写结论 45分钟";
                Click(ActionButton(desk,"今天"));
                Render(desk,Path.Combine(output,"assistant.png"));
                Click(PlanButton(desk,"AssistantLocal"));
                Render(desk,Path.Combine(output,"draft.png"));
                Check(handler.Count==0&&st.Load().Planner.Items.Count==1,"local draft is offline and provisional");
                Check(In<TextBox>(desk).First(t=>t.Name=="DraftMinutes").Text=="50","parse tomato duration");
                CheckBoxClick(In<CheckBox>(desk).Last(c=>c.Name=="DraftInclude"),false);
                Click(PlanButton(desk,"AssistantApply"));
                Check(st.Load().Planner.Items.Count==3,"selected plans applied");
                Click(PlanButton(w,"PlanReflection"));var review=panes.Last();
                Render(review,Path.Combine(output,"review.png"));
                Click(PlanButton(review,"AllTomorrow"));Click(PlanButton(review,"ApplyReview"));
                Check(st.Load().Planner.Items.Values.Count(p=>p.Start==DateTime.Today.AddDays(1))==2,"defer open plans together");
                Click(PlanButton(w,"PlanUndo"));
                Check(st.Load().Planner.Items.Values.Count(p=>p.Start==DateTime.Today)==2,"undo rescheduling");
                Click(PlanButton(w,"PlanReflection"));review=panes.Last();
                In<TextBox>(review).Single(t=>t.Name=="TomorrowPriority").Text="为明天保留一件事";
                Click(PlanButton(review,"ApplyReview"));
                Check(st.Load().Planner.Items.Values.Any(p=>p.Title=="为明天保留一件事"&&p.Priority&&p.Start==DateTime.Today.AddDays(1)),"set priority at close");
                Click(PlanButton(w,"PlanUndo"));
                Click(PlanButton(w,"PlanReflection"));review=panes.Last();Click(PlanButton(review,"PlanFollowingWeek"));
                desk=panes.Last();
                Check(In<TextBox>(desk).Any(t=>t.Name=="DraftActionTitle"&&t.Text=="PRIVATE-PLAN"),"next week carries backlog locally");
                Click(PlanButton(desk,"AssistantApply"));
                Check(st.Load().Planner.Find(hidden.Id).Start==WorkStatistics.WeekStart(DateTime.Today).AddDays(7),"next Monday carry uses original ID");
                Click(PlanButton(w,"PlanUndo"));review.Close();
                Click(PlanButton(w,"PlanAssistant"));desk=panes.Last();
                In<TextBox>(desk).Single(t=>t.Name=="AssistantGoal").Text="用两周时间完成观察报告";
                Click(ActionButton(desk,"三周"));
                Click(PlanButton(desk,"AssistantPreview"));
                var preview=In<TextBox>(desk).Single(t=>t.Name=="AssistantPayload").Text;
                Render(desk,Path.Combine(output,"request.png"));
                Check(!preview.Contains("PRIVATE-")&&!preview.Contains("fixture")&&handler.Count==0,"no upload on preview");
                handler.Pending=new TaskCompletionSource<HttpResponseMessage>();
                Click(PlanButton(desk,"AssistantSend"));PumpDigest(()=>handler.Count==1);
                Check(!handler.Body.Contains("PRIVATE-")&&!handler.Body.Contains("fixture"),"no private data in prompt");
                string day=WorkStatistics.WeekStart(DateTime.Today).AddDays(7).ToString("yyyy-MM-dd");
                string reply="{\"reason\":\"先完成可核对的图表，再开始写作。\",\"items\":[{\"title\":\"绘图与复核\",\"category\":3,\"start\":\""+day+"\",\"due\":\""+day+"\",\"minutes\":75,\"important\":true,\"steps\":[\"整理数据\",\"绘图并检查单位\"]}]}";
                handler.Reply(200,"{\"choices\":[{\"finish_reason\":\"stop\",\"message\":{\"content\":\""+reply.Replace("\"","\\\"")+"\"}}]}");
                PumpDigest(()=>{Layout(desk);return In<Button>(desk).Any(b=>b.Name=="AssistantApply"&&b.Visibility==Visibility.Visible);});
                Render(desk,Path.Combine(output,"mimo.png"));
                Check(st.Load().Planner.Items.Count==3,"reply not committed until reviewed");
                Click(PlanButton(desk,"AssistantApply"));
                var state=st.Load();
                var added=state.Planner.Items.Values.Single(p=>p.Title=="绘图与复核");
                Check(added.Lines.Count==2&&added.Estimate==75&&added.Category==3,"structured MiMo plan saved with steps");
                Click(PlanButton(w,"PlanUndo"));Check(st.Load().Planner.Items.Count==3,"undo new plan batch");
                Click(PlanButton(w,"PlanAssistant"));desk=panes.Last();
                In<TextBox>(desk).Single(t=>t.Name=="AssistantGoal").Text="cancel";
                Click(PlanButton(desk,"AssistantPreview"));
                handler.Pending=new TaskCompletionSource<HttpResponseMessage>();
                Click(PlanButton(desk,"AssistantSend"));PumpDigest(()=>handler.Count==2);
                Click(PlanButton(desk,"AssistantBack"));
                handler.Reply(200,"{}");desk.Close();
                Check(st.Load().Planner.Items.Count==3,"cancel pending request");
                Click(PlanButton(w,"FutureGrove"));
                var session=Field<object>(d,"walk");
                Check(session!=null&&Field<bool>(session,"PendingFuture"),"open future grove from plan list");
                Call(d,"ReceiveWalk",session,"ready");Call(d,"ReceiveWalk",session,"rendered");
                var data=Call(d,"FutureView",session,0,false,false);
                var plots=(Array)data.GetType().GetProperty("plots").GetValue(data,null);
                Check(plots.Length==3&&!plots.GetValue(0).ToString().Contains("PRIVATE-")&&plots.Cast<object>().All(p=>p.GetType().GetProperty("title").GetValue(p,null)==null),"default masks all titles");
                Call(d,"ReceiveWalk",session,"future|day|0|1");
                Check(Field<object>(d,"walk")==session,"stale token does not navigate");
                var version=Field<int>(session,"FutureVersion");
                Call(d,"ReceiveWalk",session,"future|day|"+version+"|1");
                Check(Field<object>(d,"walk")==null&&Field<DateTime>(d,"planAnchor")==DateTime.Today.AddDays(1)&&st.Load().Work.Trees.Count==0,"return to date without minting trees");
                Check(panes.All(b=>!b.IsVisible),"assistant offscreen");
            });
        }
        finally{Environment.SetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY",old);}
    }
}
