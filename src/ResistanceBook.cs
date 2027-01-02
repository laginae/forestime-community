// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Media;

namespace Forestime
{
    // 固定在程序内的资料。只允许打开下列机构的固定 HTTPS 来源，网页消息不接收地址。
    internal static class ResistanceBook
    {
        internal static readonly Dictionary<char,string[]> Sources=new Dictionary<char,string[]> {
            {'s',new[]{"Royal Devon NHS · 用带安全","https://www.royaldevon.nhs.uk/media/uxkc332o/exercise-band-advice-726-v1.pdf"}},
            {'h',new[]{"NHS · 座椅和坐姿","https://www.nhs.uk/live-well/exercise/sitting-exercises/"}},
            {'b',new[]{"BHF · 上下肢训练","https://www.bhf.org.uk/informationsupport/heart-matters-magazine/activity/resistance-bands"}},
            {'k',new[]{"Manitoba Renal Program · 坐姿弯举","https://www.kidneyhealth.ca/wp/wp-content/uploads/exercisebands.pdf#page=1"}},
            {'a',new[]{"Alabama Extension · 上肢与腿部","https://www.aces.edu/blog/topics/for-you/stronger-every-move-resistance-band-exercises/"}},
            {'n',new[]{"NUHS · 弹力带肩前举","https://www.nup.com.sg/docs/nuplibraries/content-document/for-patients-and-caregivers/care-for-chronic-medical-conditions/fitness-101-your-exercise-guide-%28english%29.pdf#page=7"}},
            {'p',new[]{"Patient.info · 坐姿侧举","https://patient.info/video/seated-banded-lateral-raise"}},
            {'r',new[]{"Alberta Hip & Knee Clinic · 伸膝","https://www.albertahipandknee.ca/assets/phase-2-knee-exersices.pdf#page=1"}},
            {'m',new[]{"NAFC · 坐姿抬膝","https://nafc.org/s/Seated-Marching-with-Elastic-Band.pdf"}},
            {'g',new[]{"Grand Valley State University · 髋后伸","https://www.gvsu.edu/cms4/asset/FFC13A3B-9BB9-F6D5-B74C859EEF3EED6D/glut_max_strengthening_exercises_1.pdf"}},
            {'w',new[]{"Prehab · 扶墙后伸","https://theprehabguys.com/vimeo-video/standing-hip-extension-band-at-ankles-wall-supported/"}},
            {'u',new[]{"AAOS · 肩袖训练","https://www.orthoinfo.org/en/recovery/rotator-cuff-and-shoulder-conditioning-program/"}},
            {'t',new[]{"Mayo Clinic · 俯身划船","https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/bent-over-row/vid-20084668"}},
            {'j',new[]{"Mayo Clinic · 弹力管深蹲","https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/squat/vid-20084672"}},
            {'l',new[]{"Nebraska Extension · 分腿蹲","https://food.unl.edu/article/nutrition-education-program/resistance-band-workout/"}},
            {'y',new[]{"UCSF · 蚌式与桥式","https://sportsrehab.ucsf.edu/sites/g/files/tkssra10961/files/doc/Knee_Strengthening_Protocol_Nov2025.pdf#page=2"}},
            {'z',new[]{"Worcestershire NHS · 抗旋转推","https://www.worcsacute.nhs.uk/~documents/documents/patient-information-leaflets-a-z/lower-back-pain-a-self-management-guide/?layout=file#page=14"}},
            {'f',new[]{"United Lincolnshire NHS · 踝关节","https://www.ulh.nhs.uk/patients/patient-information-library/ankle-sprain-exercises/"}},
            {'e',new[]{"NHS · 踝部抗阻练习","https://northcheshireandmersey.nhs.uk/media/r0qhyaba/ankle-strengthening-exercises-patient-advice-sheet.pdf"}},
            {'c',new[]{"CUNY · 家庭抗阻训练","https://pressbooks.cuny.edu/homefitness/chapter/resistance-band-training-at-home/"}},
            {'i',new[]{"NHS · 活动前热身","https://www.nhs.uk/live-well/exercise/how-to-warm-up-before-exercising/"}},
            {'v',new[]{"Worcestershire NHS · 侧向步行","https://www.worcsacute.nhs.uk/~documents/documents/patient-information-leaflets-a-z/lower-back-pain-a-self-management-guide/?layout=file#page=19"}}
        };
        // 0 示范 ID，1/2 名称，3 部位，4 器材，5–7 中文步骤，8–10 英文步骤，11 参考资料。
        internal static readonly string[][] Methods={
            new[]{"band-curl","坐姿弯举","Seated curl","胸臂","长带","坐稳，双脚用鞋底中段踩实带中央，两端从鞋外侧握在同侧手中。","掌心向前，上臂贴近躯干，弯肘提起后慢慢伸回。","手腕别折，身体不后仰。完全卸力后再松手。","Sit with the middle of the band under both midfeet. Grip each end outside the shoe.","Keep upper arms close. Curl palms up and lower slowly.","Keep wrists straight and torso still. Unload before releasing.","kbc"},
            new[]{"band-front-raise","坐姿前举","Seated front raise","肩背","长带","坐姿改编。双脚踩稳带中段，两手垂在身侧，先在低位试张力。","肘微弯，手臂朝前轻抬至舒适位置，再匀速放下。","不上举过肩。若需挺腰或耸肩才抬得动，缩小幅度或改徒手。","Seated adaptation. Pin the middle under both shoes and test the pull with hands low.","Lift both arms forward in a small arc with soft elbows. Lower steadily.","Stay at or below shoulder height. Reduce range if you shrug or lean back.","nhc"},
            new[]{"band-lateral-raise","坐姿侧举","Seated lateral raise","肩背","长带","坐姿改编。两脚中段分别压稳带子，手从两侧握紧带端。","双肘保留小弯曲，两臂向侧前方展开，再有控制地靠回身体。","肩膀别往耳边挤。幅度以无痛为限，不高过肩。","Seated adaptation. Pin the band under both midfeet and grip the ends at your sides.","With elbows soft, lift out and slightly forward, then return slowly.","Avoid shrugging. Stop at a comfortable height below the shoulders.","pan"},
            new[]{"band-knee-extend","坐姿伸膝","Seated knee extension","下肢","环带","坐在稳固无轮椅上，环带平展在两侧脚踝上方，双脚先落地。","一脚留在地面，另一侧小腿向前伸，缓慢放回再换边。","膝盖不猛顶。若支撑脚被带起，换更轻的带或先徒手。","Sit on a stable chair. Place a flat loop just above both ankles, feet down.","Keep one foot planted. Straighten the other knee comfortably and return before switching.","Avoid snapping the knee straight. Use less tension if the support foot moves.","rh"},
            new[]{"band-march","坐姿抬膝","Seated march","下肢","环带","坐稳，带子平铺在膝盖上方的大腿下段，双脚与髋同宽。","单脚保持着地，另一侧膝盖缓慢提起，再落脚换边。","骨盆保持平稳。不要靠后仰或扭动把腿甩起来。","Sit upright. Set the loop around the lower thighs above the knees, feet hip-width apart.","Lift one knee a little, keeping the other foot down. Lower and change sides.","Keep the pelvis level. Do not lean back or swing the leg.","mh"},
            new[]{"band-hip-back","扶墙后伸","Wall-supported hip extension","下肢","环带","先坐稳套环带至踝上，靠近实墙再站起，双手扶稳，后方留空。","稳定支撑腿，另一条腿朝后小幅移动。脚放稳后再换边。","脚尖朝前，腰不塌。若站立不稳，改做坐姿开膝。","Fit the loop above the ankles while seated. Stand facing a solid wall with both hands supported and room behind.","Move one leg a short way back. Return under control and reset before switching.","Keep toes forward. Avoid arching the back. Choose a seated option if unsteady.","gw"},
            new[]{"band-rotation","屈肘外旋","Bilateral external rotation","肩背","长带","站稳，双肘弯曲约直角，靠近两侧肋骨。握一小段轻阻力带。","前臂向两边缓慢打开，停在肩膀放松的位置，再慢慢合拢。","上臂不要离开身体，手腕不向外折。","Stand with elbows bent at your sides. Hold a lightly tensioned section of band.","Rotate forearms outward within a comfortable range, then close slowly.","Keep elbows tucked and wrists straight.","b"},
            new[]{"band-open","胸前拉开","Standing pull-apart","肩背","长带","两脚站稳，双手在胸前握带，带子的回弹方向避开脸。","肘微屈，双臂横向拉开，再缓慢回到起点。","不要为了幅度向前探头或过度挺胸，回程保持握力。","Stand with a light band across the chest, away from the face.","Open both arms out to the sides and return under control.","Avoid jutting the head forward or thrusting the ribs out. Maintain your grip.","ba"},
            new[]{"band-low-pull-proto","低位轻拉","Low pull-apart","肩背","长带","低位改编。身体站稳，两手在腰腹前握住一段轻带，左右留空。","双手向外轻拉，体会回收，先让带子变松再放下。","全程低于胸口，绝不在带子绷紧时松手。","Low adaptation. Stand steady with hands in front of the waist and space on both sides.","Open gently and return, easing all tension before lowering the band.","Keep below chest height. Never let go while stretched.","bs"},
            new[]{"band-seated","坐姿开膝","Seated hip abduction","下肢","环带","把环带套在大腿上，避开膝关节。坐稳，两脚踩地。","两膝同时轻轻分开，保持足底接触，再控制合回。","脚掌不要翻向外沿，背不后倒。","Fit the loop on the thighs above the knees. Sit with feet planted.","Gently open both knees, then bring them back under control.","Keep the soles down and avoid leaning back.","bh"},
            new[]{"band-side-tap","扶墙侧点","Supported side tap","下肢","环带","由站姿外展改编。坐稳把环带放至脚踝上方，站起后双手扶实墙。","一侧脚向外轻点地，收回站稳，再做对侧。","支撑膝微松，脚尖向前，避免倾斜躯干代替外展。","Adapted from standing abduction. Fit the loop above the ankles while seated. Stand with both hands on a solid wall.","Tap one foot out to the side. Return and settle before changing sides.","Keep toes forward and avoid leaning to lift the leg.","bh"},
            new[]{"band-seated-open","坐姿舒背","Seated pull-apart","肩背","长带","坐稳，双脚着地，两手在胸前持带，双肩放松。","手臂横向分开，让肩胛自然靠拢，控制回程。","不要抬高到面前，不用身体后仰增加幅度。","Sit with feet planted and hands at chest level. Relax the shoulders.","Open the arms, allowing the shoulder blades to move together, then return slowly.","Keep the band clear of the face and avoid leaning backward.","bh"},
            new[]{"band-chest-press","坐姿向前推胸","Seated chest press","胸臂","长带","让长带平贴上背，避开颈部，两端从腋下穿到胸侧。","双手朝前推，手臂接近伸直时慢慢收回。","勿锁死肘关节。带子上滑或卷边时先卸力再整理。","Lay the band flat across the upper back, below the neck. Bring the ends under the arms.","Press forward to almost straight elbows, then return slowly.","Do not lock the elbows. Unload if the band rolls or slips.","ba"},
            new[]{"band-triceps","坐姿单臂伸肘","Seated triceps extension","胸臂","长带","一手将带端按在对侧大腿上，另一手在同侧髋旁握带，肘朝后。","上臂保持相对稳定，前臂向后伸展再控制收回。卸力后换边。","不要甩动上臂或塌腰。按带的手若滑动就停。","Pin one end to the opposite thigh. Hold the other near that hip with the elbow pointing back.","Keeping the upper arm still, extend the forearm back, then return. Unload before switching.","Avoid swinging the arm or arching the back. Stop if the grip slips.","b"},
            new[]{"-","俯身划船","Bent-over row","肩背","长带","用鞋底踩实长带中央。双膝微屈，髋向后折，上身前倾。","肘沿身侧向后上方拉，再平稳还原。","背部保持自然，别拧腰或借突然直起身体带动。","Pin the band under your shoes. Soften the knees and hinge from the hips.","Guide the elbows back close to the sides, then lower under control.","Keep a neutral back. Avoid twisting or jerking upright.","tka"},
            new[]{"-","站姿单臂划船","Standing row","肩背","固定点","面向专用固定点，肘屈曲在身侧，先轻拉确认不会滑脱。","贴着躯干向后拉肘，肩胛自然收拢，再缓慢还原。","固定点或接头若移动立即卸力。不借后仰加大幅度。","Face a rated anchor. Bend the elbow at your side and test light tension.","Draw the elbow back close to your trunk and return slowly.","Unload if the anchor shifts. Stay tall throughout.","us"},
            new[]{"-","单侧肩内旋","Anchored internal rotation","肩背","固定点","靠近固定点的一手握带，肘弯曲靠身，前臂向前。","上臂保持贴身，手向腹前转动，再慢慢回位。两侧分别练习。","不转腰，不强拉到肩部不适的角度。","Hold the band with the hand nearest a rated anchor. Bend the elbow against the side.","Rotate the forearm toward the abdomen. Return slowly, then change sides.","Keep the trunk still and use a comfortable range.","us"},
            new[]{"-","单侧肩外旋","Anchored external rotation","肩背","固定点","远离固定点的一手握带，屈肘贴身，手从腹前开始。","前臂向外打开，控制返回，换侧前先卸力。","肩不抬，肘不张开。固定点不牢就改做双手屈肘外旋。","Use the hand farthest from a rated anchor. Keep the elbow tucked and the forearm across the abdomen.","Rotate outward and return with control. Release tension before switching.","Keep the shoulder low and elbow still. Use the two-handed version if no secure anchor is available.","us"},
            new[]{"-","脚踩长带浅蹲","Band squat","下肢","长带","双脚分开，鞋底中段压稳带子。双手把两端握在腰侧。","髋向后移，双膝随脚尖方向弯曲。保持全脚掌着地，再起身。","先徒手试。只下到能稳定控制的位置，不让膝盖向内塌。","Stand on the band with feet apart. Hold the ends at your waist.","Sit the hips back, tracking knees over feet. Stand back up with the feet flat.","Try without the band first. Stay within a stable range and avoid inward knee collapse.","bj"},
            new[]{"-","长带坐站转换","Banded sit-to-stand","下肢","长带","把无轮椅靠墙固定。双脚踩住带子，两手握在腰旁。","身体从髋部略向前移，双脚均匀发力站起，缓慢坐回。","若平时起身需要扶手，先不用弹力带。避免坐下时失控。","Secure a non-rolling chair against a wall. Step on the band and hold both ends at the hips.","Lean forward from the hips, rise evenly and sit down slowly.","Skip the band if you need your hands to stand. Do not drop into the seat.","bh"},
            new[]{"-","原地分腿蹲","Stationary split squat","下肢","长带","前脚掌和足跟踩稳，中足压住带子。后脚向后放，前后分腿，双手握带。","身躯竖直小幅下沉，前脚发力站起。双脚站稳、卸力再换侧。","不交叉站位。若身体容易侧晃，换成徒手浅蹲。","Pin the band under the front midfoot, holding both ends. Step back into a stable split stance.","Lower vertically a little, then rise through the front foot. Unload before switching.","Keep feet on separate tracks. Use an unresisted squat if balance is uncertain.","lc"},
            new[]{"-","坐姿单腿蹬伸","Seated leg press","下肢","长带","坐稳，将带子中段宽面兜在一只鞋底中部，向下握牢两端。","在带子稳固且回弹避脸的前提下向前下方蹬出，缓慢屈膝收回。","不要套在脚尖。若有滑脱趋势，先放下脚并卸力。","Sit securely and centre the band under one shoe. Hold the ends low.","Keeping the recoil path away from your face, press forward and down. Return slowly.","Avoid the toes. Lower the foot and slacken the band if it starts to slip.","bs"},
            new[]{"-","侧卧蚌式","Side-lying clamshell","下肢","环带","在防滑垫上侧卧，髋膝屈曲，环带位于膝上。双脚并拢。","双脚相贴，缓慢抬起上方膝盖，再轻轻合回。","上侧髋部不要向后倒。能安全上下地面时再选。","Lie on one side on a mat, hips and knees bent. Set the loop above the knees.","Keep feet together. Open the upper knee slightly, then lower.","Do not roll the pelvis backward. Choose only if getting down and up is comfortable.","y"},
            new[]{"-","仰卧环带桥式","Supine bridge","下肢","环带","仰卧屈膝，脚掌踩稳，与髋同宽。环带平放在大腿下段。","维持膝间距，双脚压地带动髋部离垫，再慢慢落下。","不让膝内扣，不追求高度，避免腰部过伸。","Lie on your back with knees bent and feet down. Place the loop on the thighs above the knees.","Keep the knees spaced. Press through the feet to raise the hips, then lower slowly.","Avoid inward knee movement and excessive arching. Height is secondary.","y"},
            new[]{"band-loop-step","环带侧向小步","Lateral band walk","下肢","环带","膝上套带，膝髋轻屈，左右清空，先确认站立稳定。","向侧面小步移动，后脚跟进但不交叉。站稳后朝反向走。","脚尖朝前，膝盖不内扣。保持均匀小步，不弹跳。","Set the loop above the knees. Bend hips and knees slightly and clear the space to both sides.","Take a short side step. Follow with the other foot without crossing. Reset and reverse.","Keep toes forward and knees aligned. Avoid bouncing.","v"},
            new[]{"-","抗旋转前推","Anti-rotation press","躯干","固定点","身体侧对专用固定点，双手将带子握在胸前。两脚踩稳。","手向正前方慢推，抵抗侧向牵拉。收回胸前，卸力再转向。","胸口和髋部保持朝前。无法稳定时减小阻力，勿用临时门把手固定。","Stand side-on to a rated anchor with both hands at the chest and feet stable.","Press forward without turning toward the band. Return and unload before turning.","Keep chest and hips facing forward. Reduce tension if you rotate. Avoid makeshift anchors.","zcs"},
            new[]{"-","踝跖屈","Ankle plantar flexion","足踝","长带","坐稳，一腿伸出。用带子宽面兜稳鞋底前部，双手在低处握牢。","从脚踝缓慢向前下方压脚，像轻踩踏板，再平稳回位。","只有脚踝活动。保持带子远离脸，避免滑到脚趾尖。","Sit with one leg supported. Place the flat band across the ball of the shoe and grip the ends low.","Gently point the foot down against resistance and return.","Move at the ankle. Keep the band away from the toes and the face.","ef"},
            new[]{"-","踝背屈","Ankle dorsiflexion","足踝","固定点","坐稳，腿伸向前，低位专用固定点在脚前方，环带绕过鞋面。","脚尖朝小腿方向勾起，缓慢回到中立位。","脚跟保持支撑，避免靠抬起整条腿拉带。","Sit with the leg supported and a rated low anchor in front. Fit the band over the forefoot.","Draw the forefoot toward the shin, then return slowly.","Keep the heel supported. Do not lift the whole leg.","ef"},
            new[]{"-","踝外翻","Ankle eversion","足踝","环带","坐姿双脚平放，带子套在双脚前部，另一脚踩稳。","脚跟保持支撑，让一侧前脚掌小幅向外，再控制回正。","膝盖保持朝前，不把整条腿转出去。","Sit with a loop around the forefeet. Keep one foot still.","Support the heel and bring the other forefoot gently outward. Return to neutral.","Keep the knee facing ahead. Avoid turning the entire leg.","ef"},
            new[]{"-","踝内翻","Ankle inversion","足踝","长带","坐稳，弹力带绕过前脚掌外侧，手在该脚外侧低处握稳，脚跟有支撑。","前脚掌轻柔向内移动，慢慢回正，另一侧重复。","不靠膝或髋旋转，幅度以舒适为限。","Sit with the heel supported. Hold the band low on the outside of the foot, around the forefoot.","Move the forefoot gently inward, then return to neutral. Switch sides.","Avoid twisting the knee or hip. Use only a comfortable range.","ef"}
        };
    }
    public sealed partial class DesktopController
    {
        ToolPane bandBookPane;
        void OpenBandBook(Window owner)
        {
            if(bandBookPane!=null){ShowTool(bandBookPane,false);return;}
            bool english=LanguageEnglish;
            var layout=new Grid();
            var pane=bandBookPane=new ToolPane(window,L("弹力带手册","Resistance band guide"),872,682,layout);
            pane.View.ResizeMode=ResizeMode.CanResize;
            pane.View.MinWidth=390;pane.View.MinHeight=420;
            if(owner!=null&&owner.IsVisible)pane.View.Owner=owner;
            pane.View.Closed+=delegate { bandBookPane=null; };
            var head=new DockPanel();
            pane.Body.Children.Add(head);
            var count=PText("",12,"Muted",true);count.Name="BandCount";PDock(head,count,Dock.Right);
            head.Children.Add(PText(L("弹力带手册","Resistance band guide"),21,"Ink",true));
            var warning=ToolPane.Label(L("先检查带子、握点和支撑。拉力避开面部，回程不松手。出现疼痛、头晕或不稳时停下。","Check band, grip and support. Keep recoil away from your face. Stop if dizzy, unsteady or in pain."),false);
            warning.Margin=new Thickness(0,4,0,9);pane.Body.Children.Add(warning);
            var filters=ToolPane.Row(pane.Body);
            var search=new TextBox{Name="BandFind",Width=154,Height=31,Style=(Style)window.FindResource("Field"),
                VerticalContentAlignment=VerticalAlignment.Center,Margin=new Thickness(0,0,7,6),ToolTip=L("按动作或关键词搜索","Search exercises")};
            System.Windows.Automation.AutomationProperties.SetName(search,(string)search.ToolTip);
            var searchArea=new Grid();searchArea.Children.Add(search);
            var hint=PText(L("搜索动作或部位","Find a movement"),12);
            hint.Margin=new Thickness(10,0,16,6);hint.IsHitTestVisible=false;
            search.TextChanged+=delegate{hint.Visibility=search.Text.Length==0?Visibility.Visible:Visibility.Collapsed;};
            searchArea.Children.Add(hint);filters.Children.Add(searchArea);
            var areas=new[]{"全部部位","肩背","胸臂","下肢","躯干","足踝"};
            var kits=new[]{"所有带型","长带","环带","固定点"};
            var body=ToolPane.Choices(filters,L("部位","Area"),english?new[]{"All areas","Back / shoulder","Chest / arms","Legs","Core","Ankle"}:areas,0);
            var kit=ToolPane.Choices(filters,L("器材","Band"),english?new[]{"All types","Long band","Loop","Anchor"}:kits,0);
            var type=ToolPane.Choices(filters,L("类型","View"),english?new[]{"All","3D demos","New demos","Reading only","In evaluation"}:new[]{"全部内容","可跟练","本次新增","仅阅读","待评估"},0);
            Func<string[],bool> recent=row=>row[0]=="band-chest-press"||row[0]=="band-triceps"||row[0]=="band-loop-step";
            Func<string[],bool> evaluating=row=>row[0]=="-"&&(row[4]=="固定点"||row[1]=="长带坐站转换"||row[1]=="原地分腿蹲"||row[1]=="脚踩长带浅蹲");
            body.Width=english?151:108;kit.Width=type.Width=english?132:108;
            body.Name="BandArea";kit.Name="BandKit";type.Name="BandType";
            foreach(var c in new[]{body,kit,type}){c.Margin=new Thickness(0,0,7,6);c.Height=31;}
            var clear=PButton(L("重置","Reset"),()=>{search.Clear();body.SelectedIndex=kit.SelectedIndex=type.SelectedIndex=0;},"BandReset","SoftButton");
            clear.Margin=new Thickness(0,0,0,6);filters.Children.Add(clear);
            var list=new ListBox{Name="BandExercises",BorderThickness=new Thickness(0),Background=Brushes.Transparent,
                HorizontalContentAlignment=HorizontalAlignment.Stretch,Padding=new Thickness(1)};
            ScrollViewer.SetHorizontalScrollBarVisibility(list,ScrollBarVisibility.Disabled);
            var left=PCard(list,"Soft",14,7);
            var content=new StackPanel();
            var scroll=new ScrollViewer{Content=content,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled,VerticalScrollBarVisibility=ScrollBarVisibility.Auto};
            var right=PCard(scroll,"Paper",14,16,true);
            layout.ColumnDefinitions.Add(new ColumnDefinition());layout.ColumnDefinitions.Add(new ColumnDefinition());
            layout.RowDefinitions.Add(new RowDefinition());layout.RowDefinitions.Add(new RowDefinition());
            layout.Children.Add(left);layout.Children.Add(right);
            Action resize=()=>{
                bool narrow=(layout.ActualWidth>0?layout.ActualWidth:pane.View.Width-46)<625;
                layout.ColumnDefinitions[0].Width=narrow?new GridLength(0):new GridLength(248);
                layout.RowDefinitions[0].Height=narrow?new GridLength(Math.Max(65,Math.Min(114,layout.ActualHeight*.29))):new GridLength(0);
                Grid.SetColumn(left,narrow?1:0);Grid.SetRow(left,narrow?0:1);
                Grid.SetColumn(right,1);Grid.SetRow(right,1);
                left.Margin=narrow?new Thickness(0,0,0,7):new Thickness(0,0,10,0);
            };
            layout.SizeChanged+=delegate{resize();};resize();
            Action<string,bool> para=(s,heading)=>{
                var label=ToolPane.Label(s,heading);label.FontSize=14;label.LineHeight=22;
                label.Margin=new Thickness(0,heading?11:2,8,0);label.Foreground=UiTheme.Get(heading?"Ink":"Text");content.Children.Add(label);
            };
            Action<char> link=key=>{
                var src=ResistanceBook.Sources[key];
                var label=ToolPane.Label("",false);
                var lnk=new Hyperlink(new Run(english?src[0].Split('·')[0].Trim():src[0])){Foreground=UiTheme.Get("Ink"),ToolTip=src[1]};
                lnk.Click+=delegate{
                    try{Process.Start(new ProcessStartInfo(src[1]){UseShellExecute=true});}
                    catch(System.ComponentModel.Win32Exception){pane.Status.Text=L("无法打开系统浏览器。","Could not open the browser.");}
                };
                label.Inlines.Add(lnk);content.Children.Add(label);
            };
            Action<int> show=n=>{
                content.Children.Clear();scroll.ScrollToHome();
                if(n<0){
                    para(L("开始之前","Before starting"),true);
                    para(L("选外观完好、阻力轻且长度合适的带子。发现裂口、针孔、发粘或接头松动就停用。对乳胶敏感时用无乳胶材质。摘掉可能划伤带子的饰品。","Use an intact light band of suitable length. Discard torn, sticky or punctured bands or loose fittings. Choose latex-free material if needed and remove sharp jewellery."),false);
                    para(L("先热身，在无带状态下试做。固定点必须按器材说明设置。不要把弹力带挂在门把手、带轮椅或临时家具上。脚踩带子时用防滑鞋压住带中部。","Warm up and rehearse without the band. Use only a rated anchor as directed by its manufacturer. Avoid handles, rolling chairs and improvised anchors. Use non-slip shoes when pinning a band."),false);
                    para(L("选择稳固、无轮、不会滑动的椅子。正常呼吸，不追速度、次数或最大拉伸。缓慢卸力后再取下。时间不够可以只休息。","Choose a stable non-rolling chair. Breathe normally. Do not chase speed, repetitions or a maximal stretch. Unload slowly before removing. Resting is always an option."),false);
                    para(L("动作仅作学习示意，不提供个体处方。受伤、术后、有疾病或拿不准动作是否适合时，请先咨询专业人员。","These are learning examples. Seek individual guidance for injury, medical conditions, recent surgery or uncertainty."),false);
                    foreach(char key in "shic")link(key);return;
                }
                var row=ResistanceBook.Methods[n];
                var title=PText(row[english?2:1],20,"Ink",true);title.TextWrapping=TextWrapping.Wrap;
                title.Margin=new Thickness(0,0,0,6);content.Children.Add(title);
                string where=row[0]!="-"?L("实验示范 · 在跟练的弹力带专题手选，先核对器材与支撑。","Experimental demo · Choose from Bands and check your setup."):
                  evaluating(row)?L("待评估 · 涉及固定点或站立负荷，只有文字说明。","In evaluation · Anchored or standing load. Text only."):
                  L("仅供阅读 · 暂无跟练示范。","Reading only · No demo available.");
                content.Children.Add(PCard(ToolPane.Label(where,false),"Soft",10,9));
                if(row[0]!="-"){
                    using(var stream=typeof(ResistanceBook).Assembly.GetManifestResourceStream("Forestime.Bands."+row[0]+".png")){
                        if(stream!=null){
                            var bitmap=new System.Windows.Media.Imaging.BitmapImage();
                            bitmap.BeginInit();bitmap.CacheOption=System.Windows.Media.Imaging.BitmapCacheOption.OnLoad;
                            bitmap.StreamSource=stream;bitmap.EndInit();bitmap.Freeze();
                            var picture=new Image{Name="BandSequence",Source=bitmap,Stretch=Stretch.Uniform,Margin=new Thickness(0,10,8,0)};
                            System.Windows.Automation.AutomationProperties.SetName(picture,row[english?2:1]);
                            content.Children.Add(picture);
                            var caption=PText(L("准备姿势　　·　　运动方向　　·　　侧面观察","Setup     ·     Movement     ·     Side view"),11);
                            caption.HorizontalAlignment=HorizontalAlignment.Center;
                            caption.Margin=new Thickness(0,3,8,0);content.Children.Add(caption);
                        }
                    }
                }
                string[] labels=english?new[]{"Setup","Movement","Watch for"}:new[]{"准备与固定","动作与回程","容易忽略的地方"};
                for(int i=0;i<3;i++){para(labels[i],true);para(row[(english?8:5)+i],false);}
                para(L("动作参考 · 点击在浏览器打开","References · Open in browser"),true);
                foreach(char key in row[11])link(key);
            };
            list.SelectionChanged+=delegate{var selected=list.SelectedItem as ListBoxItem;if(selected!=null)show((int)selected.Tag);};
            Action rebuild=delegate{
                list.Items.Clear();string term=search.Text.Trim();
                for(int i=0;i<ResistanceBook.Methods.Length;i++){
                    var row=ResistanceBook.Methods[i];
                    if(body.SelectedIndex>0&&areas[body.SelectedIndex]!=row[3]||kit.SelectedIndex>0&&kits[kit.SelectedIndex]!=row[4]||
                       type.SelectedIndex==1&&row[0]=="-"||type.SelectedIndex==2&&!recent(row)||
                       type.SelectedIndex==3&&(row[0]!="-"||evaluating(row))||type.SelectedIndex==4&&!evaluating(row)||
                       term.Length>0&&String.Join(" ",row).IndexOf(term,StringComparison.CurrentCultureIgnoreCase)<0)continue;
                    var panel=new StackPanel();var title=PText(row[english?2:1],14,"Ink",true);title.TextWrapping=TextWrapping.Wrap;panel.Children.Add(title);
                    string tool=english?kit.Items[Array.IndexOf(kits,row[4])].ToString():row[4];
                    panel.Children.Add(PText(tool+"  ·  "+(recent(row)?L("新示范","New demo"):row[0]!="-"?L("可跟练","3D demo"):evaluating(row)?L("待评估","Evaluate"):L("仅阅读","Read")),11));
                    list.Items.Add(new ListBoxItem{Tag=i,Content=panel,Padding=new Thickness(8,5,8,5)});
                }
                count.Text=list.Items.Count+" / "+ResistanceBook.Methods.Length;
                if(list.Items.Count>0){list.SelectedIndex=0;list.ScrollIntoView(list.SelectedItem);}
                else{content.Children.Clear();para(L("没有匹配动作。换个关键词或重置筛选。","No matches. Try a different search or clear the filters."),true);}
            };
            body.SelectionChanged+=delegate{rebuild();};kit.SelectionChanged+=delegate{rebuild();};type.SelectionChanged+=delegate{rebuild();};
            search.TextChanged+=delegate{rebuild();};
            pane.Button(pane.Actions,L("开始前检查","Before starting"),delegate{list.SelectedIndex=-1;show(-1);},false).Name="BandSafety";
            pane.Button(pane.Actions,L("关闭","Close"),pane.View.Close,true).Name="BandClose";
            pane.Status.Text=L("支持中英文关键词。参考资料含姿势改编，示范不代表个人训练剂量。","Search in English or Chinese. Adapted demos are not an individual training prescription.");
            EnableDialogEscapeClose(pane);
            rebuild();ShowTool(pane,false);
        }
    }
}
