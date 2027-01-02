// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;

namespace Forestime
{
    // 仅由当前计划页持有。离开或重绘时清空，不挂全局事件，不重建滚动区。
    internal sealed class PlannerProgressBindings
    {
        readonly Dictionary<string,List<Action<PlanSummary>>> targets = new Dictionary<string,List<Action<PlanSummary>>>();
        readonly List<Action> totals = new List<Action>();
        internal void Clear(){targets.Clear();totals.Clear();}
        internal void Register(ScheduledPlan plan,Action<PlanSummary> update){
            List<Action<PlanSummary>> list;
            if(!targets.TryGetValue(plan.Id,out list))targets.Add(plan.Id,list=new List<Action<PlanSummary>>());
            list.Add(update);
        }
        internal void RegisterTotal(Action refresh){totals.Add(refresh);}
        internal void Refresh(ScheduledPlan active,Func<ScheduledPlan,PlanSummary> read)
        {
            List<Action<PlanSummary>> views;
            if(active!=null&&targets.TryGetValue(active.Id,out views)){
                var value=read(active);
                foreach(var update in views)update(value);
            }
            foreach(var refresh in totals)refresh();
        }
    }
}