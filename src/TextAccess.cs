// SPDX-License-Identifier: MPL-2.0
using System;

namespace Forestime
{
    // 文本服务的身份与授权代次。问道和口令仍只引用 MiMo 身份。
    internal sealed class TextAccess
    {
        readonly MimoCredential mimo, deep, router;
        internal int Generation { get; private set; }
        internal TextAccess(string directory)
        {
            mimo=new MimoCredential(directory);
            deep=new MimoCredential(directory,TextService.DeepSeek);
            router=new MimoCredential(directory,TextService.Router);
        }
        internal MimoCredential Credential(TextService service)
        {
            if(service==TextService.MiMo) return mimo;
            if(service==TextService.DeepSeek) return deep;
            if(service!=null&&service.IsRouter)return router;
            throw new MimoProblem("请先选择文本服务。");
        }
        internal string Validate(string input,TextService provider,string duplicateMessage)
        {
            var value=MimoCredential.Validate(input,provider);
            foreach(var other in new[]{mimo,deep,router}){
                if(provider.SameAccount(other.Target)||!other.Available)continue;
                string saved=null;
                try{ saved=other.Read(); }catch(MimoProblem){}
                if(value==saved)throw new MimoProblem(duplicateMessage);
            }
            return value;
        }
        internal void Invalidate() { Generation++; }

        // 更换提供方与撤销授权同一次提交。失败或抛异常时恢复内存中的旧设置。
        internal bool ChangeProvider(TextService next, SavedState state, ProjectFeatureFlags flags, Func<bool> commit)
        {
            var before=state.Digests;
            if(next==before.Service) return true;
            Credential(next);
            var replacement=before.SwitchTo(next);
            bool diary=state.DiaryForAi, projects=flags.IncludeProjectsInAiReport, saved=false;
            try
            {
                state.Digests=replacement;
                state.DiaryForAi=flags.IncludeProjectsInAiReport=false;
                saved=commit();
                if(saved) Invalidate();
                return saved;
            }
            finally
            {
                if(!saved)
                {
                    state.Digests=before;
                    state.DiaryForAi=diary;
                    flags.IncludeProjectsInAiReport=projects;
                }
            }
        }
    }
}
