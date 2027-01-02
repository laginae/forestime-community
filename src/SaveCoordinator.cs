// SPDX-License-Identifier: MPL-2.0
using System;

namespace Forestime
{
    // Submit、Flush 与状态读取由同一界面线程调用。后台只在取下一项时短暂持锁。
    // 同一时刻最多保留正在写入的一份快照和一份最新待写快照。
    internal sealed class LatestWriteQueue
    {
        readonly object gate=new object();
        System.Threading.Tasks.Task<bool> worker;
        Func<bool> next;
        bool running;
        internal bool Saving { get { return worker!=null && !worker.IsCompleted; } }
        internal bool HasResult { get { return worker!=null; } }

        internal void Submit(Func<bool> write)
        {
            lock(gate)
            {
                if(running) { next=write; return; }
                worker=System.Threading.Tasks.Task.Run(()=>Run(write));
                running=true;
            }
        }

        bool Run(Func<bool> write)
        {
            while(true)
            {
                bool saved;
                try { saved=write(); }
                catch(Exception) { saved=false; }
                lock(gate)
                {
                    if(next==null) { running=false; return saved; }
                    write=next;
                    next=null;
                }
            }
        }

        internal bool Flush()
        {
            if(worker==null) return true;
            bool result=worker.GetAwaiter().GetResult();
            worker=null;
            return result;
        }
    }

    // 只在调度器线程使用。工作快照交给 StateStore，界面不维护第二条写入队列。
    internal sealed class SaveCoordinator
    {
        readonly StateStore store;
        readonly ReviewLog review;
        readonly WorkStatistics work;
        readonly SavedState state;
        readonly Action<DateTime> capture;
        DateTime checkpoint = DateTime.MinValue;
        long workTicks, restTicks;
        internal int TreeCount { get; private set; }
        internal bool Dirty { get; set; }

        internal SaveCoordinator(StateStore storage, ReviewLog log, WorkStatistics totals,
            SavedState settings, Action<DateTime> collect)
        {
            store=storage; review=log; work=totals; state=settings; capture=collect;
            Accept(DateTime.MinValue);
        }

        internal void Accept(DateTime now)
        {
            workTicks=work.TotalTicks; restTicks=work.TotalRestTicks; TreeCount=work.TreeCount;
            Dirty=false;
            checkpoint=now;
        }

        internal bool Due(DateTime now)
        {
            if(store.WriteBlocked || store.AwaitingResult) return false;
            var elapsed=now-checkpoint;
            if(elapsed>=TimeSpan.Zero && elapsed.TotalSeconds<3) return false;
            return Dirty || TreeCount!=work.TreeCount ||
                work.TotalTicks-workTicks + (work.TotalRestTicks-restTicks)>=30*TimeSpan.TicksPerSecond ||
                (checkpoint!=DateTime.MinValue && checkpoint.ToLocalTime().Date!=now.ToLocalTime().Date) ||
                (!String.IsNullOrEmpty(review.LastError) && elapsed.TotalSeconds>=30);
        }

        void Failed(DateTime now) { Dirty=true; checkpoint=now; }
        internal bool Begin(DateTime now)
        {
            capture(now);
            if(!store.QueueAutosave(state,review,now)) { Failed(now); return false; }
            Accept(now);
            return true;
        }

        internal bool? Collect(DateTime now, bool wait=false)
        {
            if(!store.AwaitingResult || (!wait && store.Saving)) return null;
            if(!store.WaitForSave()) { Failed(now); return false; }
            if(review.NeedsUpdate && String.IsNullOrEmpty(review.LastError)) Dirty=true;
            // 旧结果不能确认刚输入的补记，避免短暂显示错误的“已保存”。
            return Dirty ? (bool?)null : true;
        }

        internal bool Flush(Func<SavedState,bool> write,DateTime now)
        {
            store.WaitForSave();
            capture(now);
            if(!write(state)) { Failed(now); return false; }
            Accept(now);
            review.Sync(work,now,false);
            return true;
        }
    }
}
