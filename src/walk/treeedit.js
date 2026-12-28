// SPDX-License-Identifier: MPL-2.0
// 树牌只发送树序号和当前版本。项目、任务和改动确认都留在 Windows 本机窗口。
export function canEditTree(app,index,day){
  const source=app?.source,meta=app?.groveAsm?.latestMeta;
  return !!(source?.treeEdit&&app.inBreak&&!app.preview&&!app.inReplay&&!app.replayCtrl?.isReplay&&
    !app.replayCtrl?.liveUpdatePending&&!app._pendingAtlasRebuild&&!app.coach?.active&&
    meta&&!meta.sample&&meta.revision===source.revision&&Number.isInteger(meta.session)&&meta.session>0&&
    Number.isInteger(meta.projectRev)&&meta.projectRev>=0&&day===source.today&&
    Number.isInteger(index)&&index>=0&&index<source.total&&app.park?.map?.trees?.get(index)?.day===day);
}

export function editTree(app,index,day){
  if(!canEditTree(app,index,day))return false;
  const {session,revision,projectRev}=app.groveAsm.latestMeta;
  app.send('treeedit',session,revision,projectRev,index);
  return true;
}
