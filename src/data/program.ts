import type {Category,DailyWorkoutTemplate,ExerciseDefinition,ExerciseKind,ExerciseTask,Mission} from '../types/schema';
// Approved V3 targets. Session adaptation never mutates these seed objects.
const rows: [string,string,string,string,Category,string][] = [
 ['全身力量与核心','gym','健身房','65–80 分钟','strength','中等强度下肢力量，配合胸、背、肩与腹部；腿部不练到力竭，为周二弹跳留体力'],
 ['篮球技术与弹跳专项','basketball','篮球场','60–90 分钟','power','提升弹跳、控球、投篮与个人进攻'],
 ['下肢力量与核心','gym','健身房','60–75 分钟','strength','提升下肢相对力量、后链力量与稳定性'],
 ['篮球技术专项','basketball','篮球场','60–75 分钟','handling','低强度技术日：弱手、投篮、脚步和节奏；不安排最大强度跳跃或冲刺'],
 ['上肢塑形与核心','gym','健身房','60–75 分钟','strength','发展肩宽、胸背、手臂线条与腹部'],
 ['篮球实战与爆发力','basketball','篮球场','75–90 分钟','game','发展加速、助跑弹跳、实战控球与比赛表现'],
 ['休息与身体恢复','recovery','家中或户外','20–30 分钟 · 自选','recovery','轻松活动、恢复身体；休息也是计划的一部分'],
];
// name | dosage | sets | min reps | max reps | rest seconds | kind | duration seconds | per side | shot target | target mode
const raw: [string,Category,string][] [] = [
 [ ['动态热身','warmup',`跑步机慢走|5 分钟|1|0|0|0|timed|300
徒手臀桥|2 × 12|2|12|12
徒手深蹲|2 × 10|2|10|10
手臂画圈|前后各 15 次
弹力带水平拉伸|2 组 × 15 次|2|15|15
肩胛俯卧撑|2 组 × 10 次|2|10|10
轻重量杠铃深蹲|2–3 组|2
轻重量上斜卧推|2 组|2`], ['全身力量','strength',`杠铃深蹲|3 × 5 · 中等重量，每组留 3–4 次余力|3|5|5|150|strength
罗马尼亚硬拉|2 × 8 · 偏轻，每组留 3–4 次余力|2|8|8|120|strength
上斜哑铃卧推|3 × 8–12|3|8|12|120|strength
高位下拉|3 × 8–12|3|8|12|90|strength
坐姿绳索划船|3 × 10–12|3|10|12|90|strength
哑铃侧平举|3 × 12–15|3|12|15|60|strength
绳索面拉|2 × 12–15|2|12|15|60|strength`],['核心训练','core',`绳索卷腹|3 × 12–15|3|12|15|60|strength
平板支撑|2 × 45 秒|2|0|0|45|timed|45`]],
 [['动态热身','warmup',`慢跑|3 分钟|1|0|0|0|timed|180
脚踝活动|每侧 10 次|1|10|10|0|check|0|1
动态摆腿|每侧 10 次|1|10|10|0|check|0|1
行进间弓步|每侧 8 次|1|8|8|0|check|0|1
横向滑步|2 × 15 米|2
渐进式加速跑|2 × 15 米|2`],['弹跳专项','power',`落地稳定|2 × 5 · 轻跳后稳住 2 秒|2|5|5|60|check
小弹跳|2 × 20 · 低而快，只用脚踝|2|20|20|60|check
原地纵跳|3 × 3|3|3|3|120|jump
助跑摸高|3 × 3|3|3|3|120|jump`],['运球专项','handling',`左右手低位大力运球|每侧 60 秒|1|0|0|0|handling|60|1
胯下运球|60 秒|1|0|0|0|handling|60
背后运球|60 秒|1|0|0|0|handling|60
组合变向运球|2 分钟|1|0|0|0|handling|120
弱侧手运球|3 分钟|1|0|0|0|handling|180
行进间变速变向|5 分钟|1|0|0|0|handling|300`],['投篮及突破','shooting',`近距离投篮定型|命中 25 球|1|0|0|0|shooting|0|0|25|makes
中距离投篮|命中 25 球|1|0|0|0|shooting|0|0|25|makes
三分球投篮|命中 20 球|1|0|0|0|shooting|0|0|20|makes
左右手突破上篮|每侧命中 10 球|1|0|0|0|shooting|0|1|20|makes
罚球|20 次出手|1|0|0|0|shooting|0|0|20|attempts`]],
 [['动态热身','warmup',`固定单车|5 分钟|1|0|0|0|timed|300
脚踝背屈活动|每侧 10 次|1|10|10|0|check|0|1
90/90 髋关节旋转|每侧 10 次|1|10|10|0|check|0|1
徒手臀桥|2 × 12|2|12|12
徒手深蹲|2 × 10|2|10|10
轻重量杠铃深蹲|2–3 组|2`],['下肢力量','strength',`杠铃深蹲|3 × 5–6|3|5|6|180|strength
罗马尼亚硬拉|3 × 8|3|8|8|120|strength
保加利亚分腿蹲|每侧 2 × 8|2|8|8|120|strength|0|1
坐姿腿弯举|2 × 10–12|2|10|12|90|strength
站姿提踵|3 × 12–15|3|12|15|60|strength
胫骨前肌提拉|2 × 15|2|15|15|60|strength`],['核心与稳定性','core',`绳索抗旋转推举|每侧 3 × 10|3|10|10|60|strength|0|1
侧平板支撑|每侧 2 × 30 秒|2|0|0|45|timed|30|1`]],
 [['动态热身','warmup',`轻松慢跑|3 分钟|1|0|0|0|timed|180
脚踝活动|每侧 10 次|1|10|10|0|check|0|1
肩关节环绕|各 15 次
手腕活动|1 分钟|1|0|0|0|timed|60
近距离热身投篮|3 分钟|1|0|0|0|timed|180`],['运球专项','handling',`左右手大力运球|每侧 60 秒|1|0|0|0|handling|60|1
体前交叉变向|2 分钟|1|0|0|0|handling|120
胯下及背后组合运球|3 分钟|1|0|0|0|handling|180
弱侧手专项|5 分钟|1|0|0|0|handling|300
绕桩运球|5 分钟|1|0|0|0|handling|300
犹豫步及节奏变化|5 分钟|1|0|0|0|handling|300`],['投篮及进攻脚步','shooting',`近距离投篮定型|命中 25 球|1|0|0|0|shooting|0|0|25|makes
接球中距离投篮|命中 25 球|1|0|0|0|shooting|0|0|25|makes
接球三分投篮|命中 25 球|1|0|0|0|shooting|0|0|25|makes
运球一步急停跳投|命中 15 球|1|0|0|0|shooting|0|0|15|makes
后撤步投篮|命中 10 球|1|0|0|0|shooting|0|0|25|makes
弱侧手上篮|命中 10 球|1|0|0|0|shooting|0|0|10|makes
罚球|20 次出手|1|0|0|0|shooting|0|0|20|attempts`]],
 [['动态热身','warmup',`固定单车|5 分钟|1|0|0|0|timed|300
弹力带水平拉伸|2 × 15|2|15|15
肩关节环绕|各 15 次
肩胛俯卧撑|2 × 10|2|10|10
轻重量哑铃卧推|2 组|2`],['上肢塑形','strength',`平板哑铃卧推|3 × 8–12|3|8|12|120|strength
引体向上或高位下拉|3 × 8–12|3|8|12|120|strength
哑铃肩上推举|3 × 8–10|3|8|10|90|strength
绳索夹胸|2 × 12–15|2|12|15|60|strength
哑铃侧平举|3 × 12–15|3|12|15|60|strength
单臂哑铃划船|每侧 3 × 10|3|10|10|90|strength|0|1
锤式弯举|2 × 10–12|2|10|12|60|strength
绳索三头肌下压|3 × 12|3|12|12|60|strength`],['核心训练','core',`悬垂举腿|3 × 8–12|3|8|12|60|strength
死虫式|每侧 2 × 10|2|10|10|45|strength|0|1`]],
 [['动态热身','warmup',`慢跑|3 分钟|1|0|0|0|timed|180
跳绳|2 × 60 秒|2|0|0|60|timed|60
动态摆腿|每侧 10 次|1|10|10|0|check|0|1
行进间弓步|每侧 8 次|1|8|8|0|check|0|1
渐进式加速跑|3 × 15 米|3
轻强度上篮|每侧 10 次|1|10|10|0|check|0|1`],['弹跳及爆发力','power',`减速急停|2 × 3 · 中速跑，三步内停稳|2|3|3|60|check
立定跳远|3 × 3|3|3|3|120|jump
助跑摸高|3 × 3|3|3|3|120|jump
短距离加速冲刺|3 × 15 米|3|0|0|90|jump`],['运球及实战技术','game',`左右手组合运球|3 分钟|1|0|0|0|handling|180
行进间变速变向|5 分钟|1|0|0|0|handling|300
突破及对抗终结|5 分钟|1|0|0|0|timed|300
防守滑步|2 × 20 秒，休息 60 秒|2|0|0|60|timed|20
实战速度投篮|命中 20 球|1|0|0|0|shooting|0|0|20|makes
野球或模拟比赛|30–45 分钟|1|0|0|0|game|1800
罚球|20 次出手|1|0|0|0|shooting|0|0|20|attempts`]],
 [['主动恢复','recovery',`轻松散步|15–20 分钟|1|0|0|0|timed|900
髋屈肌拉伸|每侧 2 × 30 秒|2|0|0|0|timed|30|1
大腿前侧拉伸|每侧 2 × 30 秒|2|0|0|0|timed|30|1
大腿后侧拉伸|每侧 2 × 30 秒|2|0|0|0|timed|30|1
小腿拉伸|每侧 2 × 30 秒|2|0|0|0|timed|30|1
胸椎旋转|每侧 10 次|1|10|10|0|check|0|1
轻柔脚踝活动|2 × 10|2|10|10`]],
];
// Original concise coaching cues. No third-party images or invented media URLs.
const cues: Record<string,[string,string,string,string]> = {
'跑步机慢走':['Treadmill walk','下肢','跑步机','从舒适速度开始，身体直立，步幅自然，不依赖扶手承重。'],
'手臂画圈':['Arm circles','肩部','徒手','双臂侧平举，由小到大缓慢画圈，前后方向分别完成。'],
'弹力带水平拉伸':['Band pull-apart','上背','弹力带','双手持带与肩同高，肘微屈，向两侧拉开并控制回程。'],
'肩胛俯卧撑':['Scapular push-up','前锯肌','徒手','支撑位保持肘伸直，肩胛缓慢靠近后主动推开地面。'],
'上斜哑铃卧推':['Incline dumbbell press','上胸','哑铃、上斜凳','凳背约 15–30 度，肩胛稳定，哑铃下放到舒适深度，向上推起。'],
'平板哑铃卧推':['Dumbbell bench press','胸部','哑铃、卧推凳','双脚稳踩地面，肩胛后收，前臂近垂直，控制下放并推起。'],
'高位下拉':['Lat pulldown','背阔肌','高位下拉器','躯干稳定，肘向下拉至身体两侧，拉杆接近上胸，再缓慢还原。'],
'坐姿绳索划船':['Seated cable row','上背','绳索器械','保持脊柱中立，向髋部方向拉肘，避免后仰借力。'],
'哑铃侧平举':['Dumbbell lateral raise','三角肌中束','哑铃','肘微屈，手臂略在身体前方，抬至舒适肩高，缓慢下放。'],
'绳索面拉':['Cable face pull','后三角肌','绳索器械','绳索设在面部高度，拉向眼睛两侧，外旋手臂，保持颈部放松。'],
'哑铃二头肌弯举':['Dumbbell curl','肱二头肌','哑铃','肘靠近身体，弯举时避免摆动躯干，控制下放。'],
'绳索卷腹':['Cable crunch','腹肌','绳索器械','髋部保持稳定，通过躯干卷曲缩短肋骨到骨盆距离，避免用手拉绳。'],
'平板支撑':['Plank','核心','垫子','肘在肩下，收紧臀腹，保持头、躯干、髋部成一直线。'],
'慢跑':['Jog','下肢','运动鞋','采用轻松可交谈的速度，步幅自然，平稳落地。'],
'脚踝活动':['Ankle mobility','踝周肌群','徒手','扶稳支撑，在无痛范围内缓慢屈伸和画圈，不强行压到末端。'],
'动态摆腿':['Leg swings','髋部','徒手','扶稳支撑，骨盆稳定，前后摆腿逐渐扩大无痛幅度。'],
'行进间弓步':['Walking lunge','臀腿','徒手','向前迈步，膝盖沿脚尖方向，躯干稳定，前脚发力起身。'],
'横向滑步':['Lateral shuffle','臀腿','球场','屈髋屈膝，侧向移动不交叉脚，重心保持平稳。'],
'渐进式加速跑':['Progressive acceleration','下肢','球场','从慢速逐步加速，在规定距离后留足减速空间。'],
'原地纵跳':['Standing vertical jump','下肢','平整场地','双脚站稳，下蹲摆臂起跳，轻柔屈髋屈膝落地，每次重新站稳。'],
'助跑摸高':['Approach jump','下肢','篮架或标尺','固定助跑步数，最后两步平稳转换，起跳摸高，落地缓冲并站稳。'],
'固定单车':['Stationary bike','下肢','固定单车','调整座高使最低点膝微屈，用低阻力平稳踩踏。'],
'脚踝背屈活动':['Ankle dorsiflexion','踝周肌群','墙面','脚跟着地，膝沿第二脚趾方向前移，保持足弓，勿强压疼痛点。'],
'90/90 髋关节旋转':['90/90 hip rotation','髋部','垫子','坐姿双膝约 90 度，双腿慢慢转向另一侧，保持无痛活动范围。'],
'徒手臀桥':['Glute bridge','臀肌','垫子','仰卧屈膝，脚掌着地，用臀部抬起髋部，不以腰部过度后伸代偿。'],
'徒手深蹲':['Bodyweight squat','股四头肌','徒手','脚掌三点着地，屈髋屈膝坐下，膝随脚尖方向，保持躯干稳定。'],
'杠铃深蹲':['Barbell squat','股四头肌','杠铃、深蹲架','安全杆调到合适高度，腹部支撑，膝随脚尖方向，下蹲到可控制深度再起身。'],
'罗马尼亚硬拉':['Romanian deadlift','腘绳肌','杠铃','膝微屈，髋向后移，杠铃贴近腿，脊柱中立，感到后侧拉伸后伸髋。'],
'保加利亚分腿蹲':['Bulgarian split squat','臀腿','哑铃、训练凳','后脚放稳在凳上，前脚全掌着地，垂直下蹲后由前腿推起。'],
'坐姿腿弯举':['Seated leg curl','腘绳肌','腿弯举器','膝关节对准器械轴心，臀部贴座椅，屈膝拉回后缓慢还原。'],
'站姿提踵':['Standing calf raise','小腿','提踵器或徒手','扶稳支撑，脚掌均匀受力，抬高脚跟后控制下放，不弹震。'],
'胫骨前肌提拉':['Tibialis raise','胫骨前肌','墙面','背靠墙，脚跟着地，抬起脚尖再缓慢放下。'],
'绳索抗旋转推举':['Pallof press','核心','绳索器械','侧对绳索站稳，双手从胸前推出，保持躯干不随阻力旋转。'],
'侧平板支撑':['Side plank','侧腹','垫子','侧卧肘在肩下，抬起髋部，头肩髋脚成一直线，必要时屈膝支撑。'],
'肩关节环绕':['Shoulder circles','肩部','徒手','双肩缓慢向上、向后、向下环绕，颈部保持放松。'],
'手腕活动':['Wrist mobility','前臂','徒手','缓慢屈伸、旋转手腕，在无痛范围活动，避免强行扳压。'],
'哑铃肩上推举':['Dumbbell overhead press','三角肌','哑铃','肋骨与骨盆对齐，从肩侧推起，手腕中立，避免塌腰。'],
'绳索夹胸':['Cable fly','胸部','绳索器械','肘微屈且角度稳定，双手向胸前合拢，控制打开至舒适范围。'],
'单臂哑铃划船':['One-arm dumbbell row','背阔肌','哑铃、训练凳','另一手稳固支撑，脊柱中立，肘向髋部拉，不扭转躯干。'],
'锤式弯举':['Hammer curl','肱肌','哑铃','掌心相对，肘靠近身体，控制弯举，手腕保持中立。'],
'绳索三头肌下压':['Triceps pushdown','肱三头肌','绳索器械','肘固定在身体两侧，仅伸展前臂下压，控制还原。'],
'悬垂举腿':['Hanging leg raise','腹肌','单杠','肩胛主动稳定，以腹部带动骨盆后倾抬腿，避免摆荡；可改屈膝。'],
'死虫式':['Dead bug','核心','垫子','仰卧抬起四肢，保持腰部位置稳定，缓慢伸展对侧手脚再回位。'],
'落地稳定':['Snap-down landing','下肢','平整场地','轻轻跳起，双脚同时落地，屈髋屈膝，膝盖对准脚尖，稳住 2 秒再做下一次。'],
'小弹跳':['Pogo jumps','小腿与跟腱','平整场地','膝盖微屈，主要用脚踝连续轻跳，跳得低、触地快，前脚掌先着地。'],
'跳绳':['Jump rope','小腿与跟腱','跳绳','手腕转绳，跳得低，落地轻，保持放松的节奏。'],
'减速急停':['Deceleration stop','臀腿','平整场地','中等速度跑几步，降低重心，用两三个小步停稳，膝盖不内扣。'],
'史密斯深蹲':['Smith machine squat','股四头肌','史密斯机','脚略放在杆的前方，调好安全挡，腹部支撑，下蹲到可控制深度再起身。各机器杆重不同，每次用同一种方式记重量。'],
'史密斯罗马尼亚硬拉':['Smith Romanian deadlift','腘绳肌','史密斯机','杆贴近大腿，膝微屈，髋向后移，脊柱中立，感到后侧拉伸后伸髋站起。'],
'哑铃罗马尼亚硬拉':['Dumbbell Romanian deadlift','腘绳肌','哑铃','哑铃贴近腿前侧，膝微屈，髋向后移，脊柱中立，感到后侧拉伸后伸髋站起。'],
'俯卧腿弯举':['Lying leg curl','腘绳肌','俯卧腿弯举器','俯卧，膝盖对准器械轴心，髋部贴紧垫子，屈膝拉回后缓慢还原。'],
'龙门架下拉':['Cable pulldown','背阔肌','龙门架','滑轮调到高处，坐或跪稳，肘向下拉至身体两侧，再缓慢还原。'],
'龙门架划船':['Cable row','上背','龙门架','滑轮调到腹部高度，躯干稳定，向髋部方向拉肘，避免后仰借力。'],
'仰卧举腿':['Lying leg raise','腹肌','垫子','仰卧，腰部贴地，双腿抬起后缓慢放下，腰快离地时就停；可改屈膝。'],
'悬垂高翻':['Hang power clean','臀腿与上背','杠铃','杠铃从大腿位置开始，背部稳定，快速伸髋并耸肩，让杠铃贴着身体上升，肘向前翻，屈膝接在肩前。速度变慢或接不稳就减重。'],
'哑铃高翻':['Dumbbell hang clean','臀腿与上背','哑铃','哑铃垂在大腿两侧，快速伸髋并耸肩，哑铃贴近身体上升，翻肘后屈膝接在肩上。速度变慢或接不稳就减重。'],
'弓步跳':['Split squat jump','臀腿','平整场地','弓步下蹲后全力向上跳，空中换腿，轻柔落成弓步，站稳后再跳下一次。'],
'哑铃负重蹲跳':['Dumbbell squat jump','下肢','哑铃','双手各持一只轻哑铃，下蹲到约四分之一深度后全力跳起，落地缓冲并重新站稳。跳得明显变低就减重。'],
'跳深':['Depth jump','下肢','约 30 厘米稳固台阶、平整场地','从约 30 厘米的稳固台子上迈步落下，不要往下跳；双脚同时落地后马上全力向上跳，再缓冲站稳。落地不稳或疼痛就停止。'],
'三连跳远':['Triple broad jump','下肢','约 8 米平整场地','双脚起跳，连续向前跳三次，前两次落地后马上再跳，最后一次屈髋屈膝停稳。场地不足 8 米时，替换为立定跳远。'],
'单脚起跳':['Single-leg jump','下肢','平整场地','向前走两三步，单脚起跳，另一侧膝盖上提，双脚轻柔落地并站稳。左右腿分别完成。'],
'滑冰跳':['Skater jump','臀腿','平整场地','单脚向侧面跳，用另一只脚落地，膝盖对准脚尖，停稳后再跳回来。'],
'单脚落地稳定':['Single-leg landing','臀腿','平整场地','向前轻跳一小步，单脚落地，屈髋屈膝，膝盖不内扣，稳住 2 秒。'],
'单腿提踵':['Single-leg calf raise','小腿','墙面或支撑物','扶稳，单脚站立抬高脚跟，最高处停一下，再缓慢放下。'],
'提踵静力保持':['Calf raise hold','小腿与跟腱','墙面或支撑物','扶稳，单脚抬起脚跟，停在中间高度，保持脚踝不晃动。'],
'单脚平衡':['Single-leg balance','踝周肌群','徒手','单脚站稳，膝微屈，足弓保持用力，视线向前，身边留好可扶的支撑。'],
'哑铃弓步蹲':['Dumbbell lunge','臀腿','哑铃','双手持哑铃，向前或向后迈步，垂直下蹲，前脚全掌发力站起，膝盖对准脚尖。'],
'原地踏步热身':['March in place','全身','徒手','原地高抬腿踏步并摆臂，由慢到快，直到身体发热。'],
'立定跳远':['Standing broad jump','下肢','平整场地','双脚平行，摆臂蹬地向前跳，双脚落地屈髋屈膝缓冲。'],
'短距离加速冲刺':['Short acceleration sprint','下肢','平整跑道','确认场地与减速空间，逐步加速，脚落在身体附近，保持动作质量。'],
'防守滑步':['Defensive slide','臀腿','球场','降低重心，脚步短而快，脚不交叉，膝盖对齐脚尖。'],
'野球或模拟比赛':['Pickup basketball','全身','篮球、球场','先充分热身，逐渐进入比赛强度，定期补水，疲劳时减少对抗。'],
'轻松散步':['Easy walk','下肢','舒适鞋','以可轻松交谈的速度行走，选择平整路线。'],
'髋屈肌拉伸':['Hip flexor stretch','髋屈肌','垫子','半跪位轻收骨盆，身体稍向前移，感到髋前轻微拉伸。'],
'大腿前侧拉伸':['Quadriceps stretch','股四头肌','支撑物','扶稳支撑，屈膝轻握脚踝，双膝靠近，避免腰部过度后伸。'],
'大腿后侧拉伸':['Hamstring stretch','腘绳肌','垫子','一腿伸出、膝微屈，髋部前倾至轻微拉伸，背部保持自然。'],
'小腿拉伸':['Calf stretch','小腿','墙面','扶墙弓步，后脚跟着地、脚尖向前，缓慢前移重心。'],
'胸椎旋转':['Thoracic rotation','胸椎周围','垫子','侧卧屈膝叠放，胸部缓慢向另一侧打开，骨盆尽量稳定。'],
};
const ballCues:Record<string,[string,string]>={
'左右手低位大力运球':['Low power dribble','降低重心，球在膝附近反弹，用指腹控制，左右手分别完成。'],
'左右手高位运球':['High dribble','球反弹至腰附近，手掌不托球，左右手分别控制。'],
'体前交叉变向':['Crossover','球从身体前方快速换手，肩髋配合变向，眼睛向前。'],
'胯下运球':['Between-the-legs dribble','前后站姿，球从两腿之间换手，重心保持低而稳定。'],
'背后运球':['Behind-the-back dribble','球从臀部后方换手，避免将球甩离身体。'],
'组合变向运球':['Combination dribble','串联体前、胯下与背后动作，先稳定控球，再提高节奏。'],
'弱侧手运球':['Weak-hand dribble','用非惯用手连续控球，抬头观察，降低速度以保证控制。'],
'行进间变速变向':['Change of pace dribble','在规定路线交替快慢和方向，每次变向保持球在可控范围。'],
'左右手大力运球':['Power dribble','双脚站稳，以指腹发力向下运球，左右手分别训练。'],
'胯下及背后组合运球':['Between-behind combo','依次完成胯下和背后换手，步伐与球的节奏一致。'],
'弱侧手专项':['Weak-hand control','用非惯用手完成低位、高位和移动控球，先追求稳定。'],
'绕桩运球':['Cone dribble','绕固定标志物变向，视线抬起，保持一致路线便于比较。'],
'犹豫步及节奏变化':['Hesitation dribble','短暂停顿抬高重心，再降低重心启动，保持合法运球。'],
'左右手组合运球':['Two-hand combinations','左右手交替完成变向组合，保持抬头与稳定节奏。'],
'近距离投篮定型':['Form shooting','靠近篮筐，投篮手在球下，辅助手轻扶，伸展手臂并自然压腕。'],
'中距离投篮':['Mid-range shooting','固定投篮点位，双脚平衡，统一出手节奏，记录命中与出手。'],
'三分球投篮':['Three-point shooting','记录使用的三分线标准，保持下肢到出手的连贯发力。'],
'左右手突破上篮':['Both-hand layup','从左右两侧分别突破上篮，最后两步有节奏，控制落地。'],
'罚球':['Free throw','采用固定站位与准备动作，每次保持同样的出手节奏。'],
'接球中距离投篮':['Catch-and-shoot mid-range','接球前准备脚步，接球后平衡起投，保持固定点位。'],
'接球三分投篮':['Catch-and-shoot three','接球前准备双脚，连贯起投，记录球场三分线标准。'],
'运球一步急停跳投':['One-dribble pull-up','一次运球后平稳制动，在重心稳定后出手，低强度练习。'],
'后撤步投篮':['Step-back shot','轻度后撤创造空间，双脚重新稳定后起投，避免大幅冲击。'],
'弱侧手上篮':['Weak-hand layup','用非惯用手终结，先慢速熟悉脚步，再逐渐衔接。'],
'实战速度投篮':['Game-speed shooting','模拟接球或移动后的出手，保证动作质量，疲劳时降低速度。'],
'近距离热身投篮':['Warm-up shooting','篮下轻松出手，逐渐找回手感，避免大强度起跳。'],
'轻强度上篮':['Easy layup','左右侧轻松上篮，控制速度与落地强度。'],
'突破及对抗终结':['Contact finishing','先无对抗熟悉路线，再增加轻度对抗，避免危险身体接触。'],
};
const alias:Record<string,string>={'轻重量上斜卧推':'上斜哑铃卧推','轻重量哑铃卧推':'平板哑铃卧推','轻重量杠铃深蹲':'杠铃深蹲','轻重量史密斯深蹲':'史密斯深蹲','轻重量悬垂高翻':'悬垂高翻','轻重量哑铃高翻':'哑铃高翻','轻松慢跑':'慢跑','轻柔脚踝活动':'脚踝活动','引体向上或高位下拉':'高位下拉'};
export const exercises:Record<string,ExerciseDefinition>={};
function stableId(name:string){return 'ex-'+Array.from(name).map(c=>c.codePointAt(0)!.toString(36)).join('-');}
function defineExercise(name:string,kind:ExerciseKind,category:Category):string{
 const exerciseId=stableId(name), cue=cues[alias[name]||name], ball=ballCues[name];
 if(!cue&&!ball)throw new Error('Missing instructions: '+name);
 exercises[exerciseId]??={id:exerciseId,name,english:cue?.[0]||ball[0],kind,category,primary:[cue?.[1]||'篮球技术'],secondary:category==='strength'?['核心稳定']:[],equipment:(cue?.[2]||'篮球、球场').split('、'),objective:category==='warmup'?'提高体温与动作准备':category==='recovery'?'舒适活动与恢复':ball?'提升动作控制与技术一致性':`发展${cue?.[1]}与动作控制`,instructions:[cue?.[3]||ball[1]],breathing:'保持自然呼吸；力量动作发力时呼气、回程吸气，避免长时间憋气。',mistakes:ball?['只盯球而忽视场地','疲劳后动作变形仍追求速度']:['失去躯干稳定','借力、弹震或强求动作幅度'],safety:'出现疼痛、关节不稳或症状加重时停止该动作，选择无痛替代；必要时咨询专业医护。',alternatives:[],loading:/哑铃|锤式|保加利亚/.test(name)?'single-dumbbell':/杠铃|高翻|史密斯|硬拉|绳索|下拉|龙门架|腿弯举/.test(name)?'total':kind==='strength'?'bodyweight':'none'};
 return exerciseId;
}
function buildMissions(prefix:string,missions:[string,Category,string][],optional=false):Mission[]{
 return missions.map(([title,category,lines],mi):Mission=>({id:`${prefix}-m${mi}`,title,category,tasks:lines.split('\n').map((line,ti):ExerciseTask=>{
  const [name,dose,sets='1',min='0',max=min,rest='0',kind='check',seconds='0',side='0',target,mode]=line.split('|');
  const exerciseId=defineExercise(name,kind as ExerciseKind,category);
  return {id:`${prefix}-m${mi}-t${ti}`,exerciseId,dose,sets:+sets,repsMin:+min,repsMax:+max,rest:+rest,seconds:+seconds,perSide:side==='1',optional,...(target?{target:+target,targetMode:mode as 'makes'|'attempts'}:{})};
 })}));
}
export const program:DailyWorkoutTemplate[]=raw.map((missions,day)=>({id:`v3-day-${day}`,day,title:rows[day][0],type:rows[day][1] as DailyWorkoutTemplate['type'],location:rows[day][2],duration:rows[day][3],objective:rows[day][5],missions:buildMissions(`d${day}`,missions,day===6)}));
// No longer planned, but older sessions, plan versions and backups still refer to it.
defineExercise('哑铃二头肌弯举','strength','strength');
defineExercise('左右手高位运球','handling','handling');
/** Strength-day swaps for a home gym with dumbbells, a Smith machine, a cable station and a lying leg curl. */
const homeSwapNames:[string,string,ExerciseKind,Category][]=[
 ['跑步机慢走','原地踏步热身','timed','warmup'],
 ['固定单车','原地踏步热身','timed','warmup'],
 ['轻重量杠铃深蹲','轻重量史密斯深蹲','check','warmup'],
 ['杠铃深蹲','史密斯深蹲','strength','strength'],
 ['罗马尼亚硬拉','史密斯罗马尼亚硬拉','strength','strength'],
 ['坐姿腿弯举','俯卧腿弯举','strength','strength'],
 ['高位下拉','龙门架下拉','strength','strength'],
 ['引体向上或高位下拉','龙门架下拉','strength','strength'],
 ['坐姿绳索划船','龙门架划船','strength','strength'],
 ['悬垂举腿','仰卧举腿','strength','core'],
];
export const homeSwaps:Record<string,string>=Object.fromEntries(homeSwapNames.map(([from,to,kind,category])=>[stableId(from),defineExercise(to,kind,category)]));
/** Monday's deadlift is light, so dumbbells are enough. */
export const homeMondaySwaps:Record<string,string>={[stableId('罗马尼亚硬拉')]:defineExercise('哑铃罗马尼亚硬拉','strength','strength')};
/** The exercise that marks each revised default day. Saved plans that never had it are offered the revision. */
export const REVISED_DAYS:{day:number;marker:string;summary:string}[]=[
 {day:0,marker:stableId('杠铃深蹲'),summary:'周一：加入中等重量深蹲和偏轻的罗马尼亚硬拉，去掉平板哑铃卧推和二头肌弯举'},
 {day:1,marker:stableId('小弹跳'),summary:'周二：加入落地稳定和小弹跳，去掉高位运球和体前交叉变向（组合运球里仍会练到变向）'},
 {day:5,marker:stableId('跳绳'),summary:'周六：加入跳绳和减速急停，慢跑减到 3 分钟，去掉热身里的横向滑步'},
];
// Same exercise occurs in warmup and work sets; preserve the most specific logging kind.
for(const d of program)for(const m of d.missions)for(const t of m.tasks){const e=exercises[t.exerciseId];if(m.category==='strength'||m.category==='core')e.category=m.category;}
program[3].missions[2].tasks.find(t=>exercises[t.exerciseId].name==='后撤步投篮')!.target=10;
// Elastic versions of the three basketball days, for days without a court. User-approved 2026-12-26.
// Tuesday and Saturday have three stages; the plan never contains them, they are derived when a date is resolved.
export type ElasticStage=1|2|3;
const VERTICAL_JUMPS:Record<ElasticStage,string>={
1:`原地纵跳|3 × 3 · 每次全力|3|3|3|120|jump
弓步跳|2 × 6 · 空中换腿，左右各 3 次|2|6|6|90|jump`,
2:`哑铃负重蹲跳|3 × 3 · 轻哑铃，跳得快|3|3|3|120|jump
跳深|2 × 3 · 约 30 厘米高，落地马上跳|2|3|3|120|jump
弓步跳|2 × 6 · 空中换腿，左右各 3 次|2|6|6|90|jump`,
3:`跳深|3 × 4 · 约 30 厘米高，落地马上跳|3|4|4|120|jump
弓步跳|2 × 6 · 空中换腿，左右各 3 次|2|6|6|90|jump`};
const FORWARD_JUMPS:Record<ElasticStage,string>={
1:`立定跳远|3 × 3 · 每次全力|3|3|3|120|jump`,
2:`三连跳远|3 × 3 · 三次连着跳，约需 8 米|3|3|3|120|jump
单脚起跳|每侧 2 × 3|2|3|3|90|jump|0|1`,
3:`三连跳远|3 × 3 · 三次连着跳，约需 8 米|3|3|3|120|jump
单脚起跳|每侧 3 × 3|3|3|3|90|jump|0|1`};
/** Hang cleans by stage. Dumbbells at home stay lighter, so they get more reps. */
function cleanLine(day:1|5,stage:ElasticStage,home:boolean){
 const sets=stage===3||day===1&&stage===2?4:3,reps=home?(stage===3?3:5):(stage===3?2:3);
 return `${home?'哑铃高翻':'悬垂高翻'}|${sets} × ${reps} · ${stage===3?'比之前重一点，仍要快':'每次都要快，接得稳'}|${sets}|${reps}|${reps}|120|strength`;
}
export function elasticDay(day:1|3|5,stage:ElasticStage,home:boolean):DailyWorkoutTemplate{
 const s=day===3?1:stage,atHome=home&&day!==3,prefix=`elastic-${day}-${s}`,id=prefix+(atHome?'-home':''),lightClean=`${atHome?'轻重量哑铃高翻':'轻重量悬垂高翻'}|2 组 · 很轻，找动作|2`;
 const base={id,day,type:'basketball' as const,location:day===3?'家里或空地':atHome?'家里':'健身房'};
 if(day===3)return {...base,title:'轻弹性与脚踝',duration:'约 35 分钟',objective:'前一天练过腿，今天只做轻弹性、脚踝力量和活动度，不全力跳',missions:buildMissions(prefix,[
  ['热身','warmup',`原地踏步热身|5 分钟|1|0|0|0|timed|300
脚踝活动|每侧 10 次|1|10|10|0|check|0|1
90/90 髋关节旋转|每侧 10 次|1|10|10|0|check|0|1`],
  ['轻弹性','power',`跳绳|3 × 60 秒 · 轻松节奏|3|0|0|60|timed|60
小弹跳|2 × 15 · 低而快，只用脚踝|2|15|15|60|check`],
  ['脚踝与活动度','core',`提踵静力保持|每侧 3 × 30 秒|3|0|0|45|timed|30|1
单脚平衡|每侧 2 × 30 秒|2|0|0|0|timed|30|1
髋屈肌拉伸|每侧 2 × 30 秒|2|0|0|0|timed|30|1
小腿拉伸|每侧 2 × 30 秒|2|0|0|0|timed|30|1
胸椎旋转|每侧 10 次|1|10|10|0|check|0|1`]])};
 if(day===1)return {...base,title:'弹性日：往上跳',duration:'约 60 分钟',objective:'高翻练快速发力，再全力往上跳；每次跳之前休息够',missions:buildMissions(prefix,[
  ['动态热身','warmup',`跳绳|2 × 60 秒|2|0|0|60|timed|60
脚踝活动|每侧 10 次|1|10|10|0|check|0|1
动态摆腿|每侧 10 次|1|10|10|0|check|0|1
行进间弓步|每侧 8 次|1|8|8|0|check|0|1
${lightClean}`],
  ['高翻','power',cleanLine(1,s,atHome)+(s===3?'\n原地纵跳|4 × 2 · 每组高翻后马上跳|4|2|2|120|jump':'')],
  ['弹跳专项','power',`落地稳定|2 × 5 · 轻跳后稳住 2 秒|2|5|5|60|check
小弹跳|2 × 20 · 低而快，只用脚踝|2|20|20|60|check
${VERTICAL_JUMPS[s]}`],
  ['小腿与核心','core',`单腿提踵|每侧 2 × 12|2|12|12|60|strength|0|1
死虫式|每侧 2 × 10|2|10|10|45|strength|0|1`]])};
 return {...base,title:'弹性日：往前跳和单脚跳',duration:'约 65 分钟',objective:'高翻之后练向前、侧向和单脚的爆发力；每次跳之前休息够',missions:buildMissions(prefix,[
  ['动态热身','warmup',`跳绳|2 × 60 秒|2|0|0|60|timed|60
动态摆腿|每侧 10 次|1|10|10|0|check|0|1
徒手深蹲|2 × 10|2|10|10
${lightClean}`],
  ['高翻','power',cleanLine(5,s,atHome)],
  ['弹跳及爆发力','power',`单脚落地稳定|每侧 2 × 3 · 稳住 2 秒|2|3|3|60|check|0|1
${FORWARD_JUMPS[s]}
滑冰跳|2 × 8 · 左右交替，每侧 4 次|2|8|8|60|jump`],
  ['腿部、体能与核心','core',`哑铃弓步蹲|每侧 2 × 8 · 中等重量|2|8|8|90|strength|0|1
防守滑步|4 × 20 秒，休息 60 秒|4|0|0|60|timed|20
平板支撑|2 × 45 秒|2|0|0|45|timed|45
侧平板支撑|每侧 2 × 30 秒|2|0|0|45|timed|30|1`]])};
}
// Build every version once, so all their exercises exist for saved sessions and imported backups.
for(const day of [1,3,5] as const)for(const stage of [1,2,3] as const)for(const home of [false,true])elasticDay(day,stage,home);
for(const e of Object.values(exercises))e.alternatives=Object.values(exercises).filter(x=>x.id!==e.id&&x.kind===e.kind&&(x.primary[0]===e.primary[0]||x.category===e.category)).slice(0,4).map(x=>x.id);
export const exerciseList=Object.values(exercises);
export const categoryLabels:Record<Category,string>={warmup:'动态热身',strength:'力量训练',core:'核心训练',power:'弹跳爆发力',handling:'运球专项',shooting:'投篮专项',game:'篮球实战',recovery:'主动恢复'};
