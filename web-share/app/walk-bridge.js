// SPDX-License-Identifier: MPL-2.0
// 浏览器 / macOS 离线分享版 WebView2 协议桥接层（零改动复用全部 3D 林间漫步模块）
(function(){
  // 确保浏览器 WebGL 画布支持即时截图与林间明信片合成
  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(kind, attrs){
    if(kind === 'webgl2' || kind === 'webgl'){
      return origGetContext.call(this, kind, Object.assign({}, attrs || {}, { preserveDrawingBuffer: true }));
    }
    return origGetContext.call(this, kind, attrs);
  };

  const listeners = new Set();
  function emitHost(data){
    for(const fn of listeners){
      try { fn({ data }); } catch(e) { console.error(e); }
    }
  }

  function downloadDataUrl(url, filename){
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
  }

  const VALID_PLACES = new Set([
    'pavilion','waterfall','camp','bamboo','observatory','skyisland',
    'meadow','mirror','grotto','worldtree','cliff','skybridge',
    'hotspring','coast','wetland','ruins',
    'sakurabridge','bamboospring','autumnridge','deepcavern','cloudchain'
  ]);
  const GROUND_PLACES = new Set([
    'pavilion','waterfall','camp','bamboo','observatory',
    'meadow','mirror','grotto','worldtree','cliff',
    'hotspring','coast','wetland','ruins',
    'sakurabridge','bamboospring','autumnridge','deepcavern'
  ]);
  const VALID_HUBS = new Set(['home','hut','bridge','lake','library']);
  const VALID_REGIONS = new Set([
    'valley','sakura','bamboo','autumn','hotspring',
    'coast','wetland','clouds','underground','ruins'
  ]);
  const REQ_ID_RE = /^r:([A-Za-z0-9_-]{1,24})$/;
  const communityProfile=document.querySelector('meta[name="forestime-profile"]')?.content || 'temporary';
  const LS_WAYPOINTS_KEY = 'forestime.community.walk.'+communityProfile+'.waypoints.v1';
  const LS_FAV_SPOT_KEY = 'forestime.community.walk.'+communityProfile+'.favoriteSpot.v1';
  const LS_TRAVELER_STYLE_KEY = 'forestime.community.walk.'+communityProfile+'.travelerStyle.v1';
  const LS_FLIGHT_MODE_KEY = 'forestime.community.walk.'+communityProfile+'.flightMode.v1';
  const LS_HOME_STATE_KEY = 'forestime.community.walk.'+communityProfile+'.homeState.v1';
  const HOME_THEMES = ['morning-oak', 'rainy-study', 'bamboo-zen'];
  const HOME_SLOTS = {
    deskLeft: ['lamp-warm', 'vase-celadon'],
    deskRight: ['bookend-oak', 'brushpot-bamboo'],
    windowSill: ['plant-fern', 'tray-moss'],
    wallFrame: ['frame-shanshui', 'board-blank'],
    rug: ['rug-linen', 'rug-indigo'],
    curtain: ['curtain-linen', 'blind-bamboo']
  };
  const HOME_RECOMMENDED = {
    'morning-oak': { deskLeft: 'lamp-warm', deskRight: 'bookend-oak', windowSill: 'plant-fern', wallFrame: 'board-blank', rug: 'rug-linen', curtain: 'curtain-linen' },
    'rainy-study': { deskLeft: 'lamp-warm', deskRight: 'bookend-oak', windowSill: 'tray-moss', wallFrame: 'frame-shanshui', rug: 'rug-indigo', curtain: 'curtain-linen' },
    'bamboo-zen': { deskLeft: 'vase-celadon', deskRight: 'brushpot-bamboo', windowSill: 'plant-fern', wallFrame: 'frame-shanshui', rug: 'rug-linen', curtain: 'blind-bamboo' }
  };
  const homeDedupe = new Map();
  const petDedupe = new Map();
  const readingDedupe = new Map();
  const leisureDedupe = new Map();
  let homeUndoItems = null;
  const LEISURE_KINDS = ['boat', 'fish', 'bike'];
  const LEISURE_SAFE_SPOTS = ['cabin-porch', 'cove-dock', 'angling-pier', 'bike-stand'];
  const LEISURE_BOAT_ROUTES = ['shore-loop', 'free'];
  const LEISURE_BIKE_ROUTES = ['cabin-bamboo-lake', 'free'];
  const LEISURE_ANGLING_MODES = ['watch', 'cast'];
  const LEISURE_SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  const LEISURE_REGIONS = ['cabin', 'porch', 'valley', 'sakura', 'bamboo', 'autumn', 'hotspring', 'coast', 'wetland', 'clouds', 'underground', 'ruins', 'library', 'grove', 'cove', 'lake', 'shore', 'academy'];
  const LEISURE_ENTRY_KEYS = {
    boat: ['boat.cove-launch', 'boat.reed-loop', 'boat.mirror-glide', 'boat.dusk-lantern', 'boat.rain-ripples', 'boat.winter-shore'],
    fish: ['fish.koi-kohaku', 'fish.koi-yamabuki', 'fish.koi-sanke', 'fish.koi-shusui', 'fish.shore-watch', 'fish.gentle-release', 'fish.winter-ice-view'],
    bike: ['bike.cabin-start', 'bike.bamboo-breeze', 'bike.lake-shore', 'bike.loop-complete', 'bike.auto-cruise', 'bike.safe-dismount']
  };
  const LEISURE_CATALOG = {
    kinds: LEISURE_KINDS.slice(),
    safeSpots: LEISURE_SAFE_SPOTS.slice(),
    boatRoutes: LEISURE_BOAT_ROUTES.slice(),
    bikeRoutes: LEISURE_BIKE_ROUTES.slice(),
    anglingModes: LEISURE_ANGLING_MODES.slice(),
    seasons: LEISURE_SEASONS.slice(),
    regions: LEISURE_REGIONS.slice(),
    entryKeys: {
      boat: LEISURE_ENTRY_KEYS.boat.slice(),
      fish: LEISURE_ENTRY_KEYS.fish.slice(),
      bike: LEISURE_ENTRY_KEYS.bike.slice()
    }
  };
  function defaultLeisurePrefsObj(){
    return {
      schemaVersion: 1, enabled: true, reducedMotion: false, autoCruiseDefault: false,
      preferredBoatRoute: 'shore-loop', preferredBikeRoute: 'cabin-bamboo-lake',
      anglingMode: 'watch', soundEnabled: true, lastSafeSpot: 'cabin-porch',
      fieldGuide: [], revision: 0, updatedUtcTicks: 0
    };
  }
  function ensureLeisurePrefsObj(env){
    if(!env.leisurePrefs || typeof env.leisurePrefs !== 'object') env.leisurePrefs = defaultLeisurePrefsObj();
    const lp = env.leisurePrefs;
    let recovered = false;
    if(typeof lp.enabled !== 'boolean') lp.enabled = true;
    if(typeof lp.reducedMotion !== 'boolean') lp.reducedMotion = false;
    if(typeof lp.autoCruiseDefault !== 'boolean') lp.autoCruiseDefault = false;
    const legacy = typeof lp.preferredRouteKey === 'string' ? lp.preferredRouteKey : '';
    if(!LEISURE_BOAT_ROUTES.includes(lp.preferredBoatRoute)) lp.preferredBoatRoute = LEISURE_BOAT_ROUTES.includes(legacy) ? legacy : 'shore-loop';
    if(!LEISURE_BIKE_ROUTES.includes(lp.preferredBikeRoute)) lp.preferredBikeRoute = LEISURE_BIKE_ROUTES.includes(legacy) ? legacy : 'cabin-bamboo-lake';
    if(!LEISURE_ANGLING_MODES.includes(lp.anglingMode)) lp.anglingMode = 'watch';
    if(typeof lp.soundEnabled !== 'boolean') lp.soundEnabled = true;
    if(typeof lp.lastSafeSpot !== 'string' || !LEISURE_SAFE_SPOTS.includes(lp.lastSafeSpot)){
      if(lp.lastSafeSpot && lp.lastSafeSpot !== 'cabin-porch') recovered = true;
      lp.lastSafeSpot = 'cabin-porch';
    }
    if(!Array.isArray(lp.fieldGuide)) lp.fieldGuide = [];
    if(!Number.isSafeInteger(lp.revision) || lp.revision < 0) lp.revision = 0;
    if(!Number.isFinite(lp.updatedUtcTicks) || lp.updatedUtcTicks < 0) lp.updatedUtcTicks = 0;
    lp._safeSpotRecovered = recovered;
    return lp;
  }
  function buildLeisurePrefsPayload(lp){
    const enabled = !!lp.enabled;
    const soundEnabled = !!lp.soundEnabled;
    return {
      schemaVersion: lp.schemaVersion || 1,
      enabled,
      reducedMotion: !!lp.reducedMotion,
      autoCruiseDefault: !!lp.autoCruiseDefault,
      preferredBoatRoute: lp.preferredBoatRoute,
      preferredBikeRoute: lp.preferredBikeRoute,
      anglingMode: lp.anglingMode,
      soundEnabled,
      soundEffective: enabled && soundEnabled,
      lastSafeSpot: lp.lastSafeSpot,
      safeSpotRecovered: !!lp._safeSpotRecovered,
      revision: lp.revision || 0,
      updatedUtcTicks: lp.updatedUtcTicks || 0
    };
  }
  function buildStandaloneLeisureState(session, seq){
    const env = readStandaloneHome();
    const lp = ensureLeisurePrefsObj(env);
    const guide = lp.fieldGuide.slice();
    return {
      kind: 'leisure-state', schema: 1, session, rev: lp.revision || 0, seq,
      sampleMode: false, readOnly: isHomeReadOnlyObj(env), readOnlyReason: '',
      photoMasked: false, todayDateKey: todayKey(),
      prefs: buildLeisurePrefsPayload(lp),
      fieldGuide: guide, fieldGuideCount: guide.length, fieldGuideCap: 256,
      catalog: LEISURE_CATALOG
    };
  }
  const READ_SURFACES = ['pavilion', 'academy'];
  const READ_CHOICES = ['remembered', 'again-today', 'again-tomorrow'];
  const READ_BUILTIN_GROUPS = [
    { groupKey: 'builtin.sutra.prajna', groupName: '坛经无相颂 · 般若品', isBuiltin: true, order: 0 },
    { groupKey: 'builtin.sutra.questions', groupName: '坛经无相颂 · 疑问品', isBuiltin: true, order: 1 },
    { groupKey: 'builtin.yangming', groupName: '阳明选读 · 传习录与年谱', isBuiltin: true, order: 2 },
    { groupKey: 'builtin.shanshui', groupName: '山林清读 · 经典偶得', isBuiltin: true, order: 3 }
  ];
  const READ_BUILTIN_CARDS = [
    ["builtin.sutra.prajna.01","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其一","说通及心通，如日处虚空。","唯传见性法，出世破邪宗。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","言教通达且心领自性，犹如明朗日光映照虚空；此法直指明心见性，用以破除执相偏见。"],
    ["builtin.sutra.prajna.02","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其二","法即无顿渐，迷悟有迟疾。","只此见性门，愚人不可悉。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","真法本身无所谓顿渐之分，只在修学者迷悟快慢有别；此见性法门微细，执迷者难以尽解。"],
    ["builtin.sutra.prajna.03","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其三","说即虽万般，合理还归一。","烦恼暗宅中，常须生慧日。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","方便言说虽有千端万绪，归于实理仍是一味；身处烦恼幽暗之时，须常生清明智慧之光。"],
    ["builtin.sutra.prajna.04","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其四","邪来烦恼至，正来烦恼除。","邪正俱不用，清净至无余。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","偏执生起则烦恼随之而至，正见现前则烦恼消融；若连对立分别亦不执著，便入澄明清净之境。"],
    ["builtin.sutra.prajna.05","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其五","菩提本自性，起心即是妄。","净心在妄中，但正无三障。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","觉悟本具于自心本性，刻意起念造作反成妄想；清净心本不离尘劳妄念，心念端正则不为业障所蔽。"],
    ["builtin.sutra.prajna.06","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其六","世人若修道，一切尽不妨。","常自见己过，与道即相当。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","常人若真心修身求道，日常诸事本不相碍；能够时常反省自身过失，便与大道相应。"],
    ["builtin.sutra.prajna.07","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其七","色类自有道，各不相妨恼。","离道别觅道，终身不见道。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","万物各具其自然之理，彼此本不相妨扰；若离开眼前日用而另向外苦觅，终身难以见道。"],
    ["builtin.sutra.prajna.08","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其八","波波度一生，到头还自懊。","欲得见真道，行正即是道。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","部分流传本及程序旧版作「到头还自怜」，本处依 CBETA 宗宝本 T48n2008 校作「到头还自懊」。","若奔忙逐外虚度一生，终究只剩追悔懊恼；欲求真道，踏实端正行事即是道本身。"],
    ["builtin.sutra.prajna.09","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其九","自若无道心，暗行不见道。","若真修道人，不见世间过。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","部分流传本及程序旧版作「闲行不见道」，本处依 CBETA 宗宝本 T48n2008 校作「暗行不见道」。","自身若无清明求道之心，犹如暗夜盲行难以见道；真正修心之人专务自省，不以苛责世人过失为务。"],
    ["builtin.sutra.prajna.10","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其十","若见他人非，自非却是左。","他非我不非，我非自有过。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","若总盯着他人的过错，自己反倒先陷入偏颇；他人有过我不必苛责，己心生非才是真过失。"],
    ["builtin.sutra.prajna.11","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其十一","但自却非心，打除烦恼破。","憎爱不关心，长伸两脚卧。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","只要卸下好挑是非之心，缠绕的烦恼便自然瓦解；不为怨憎贪爱牵动心神，便能坦然安睡。"],
    ["builtin.sutra.prajna.12","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其十二","欲拟化他人，自须有方便。","勿令彼有疑，即是自性现。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","想要启发助益他人，自身须具善巧分寸；使对方澄明无惑而不生疑惧，便是清净自性的流露。"],
    ["builtin.sutra.prajna.13","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其十三","佛法在世间，不离世间觉。","离世觅菩提，恰如求兔角。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","觉悟之道就在日常世间之中，并非脱离生活另觅高玄；若弃离现实去寻觉悟，好比在兔子头上找角。"],
    ["builtin.sutra.prajna.14","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其十四","正见名出世，邪见是世间。","邪正尽打却，菩提性宛然。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","澄明正见即称超脱，迷执邪见即落尘俗；待正邪二元执念都放下时，本然觉性清晰显现。"],
    ["builtin.sutra.prajna.15","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其十五","此颂是顿教，亦名大法船。","迷闻经累劫，悟则刹那间。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","此无相颂直示顿悟之旨，如渡人过岸之大船；执迷时虽听闻累世犹茫然，一旦契悟只在刹那之间。"],
    ["builtin.sutra.questions.01","builtin.sutra.questions","坛经无相颂 · 疑问品","疑问品无相颂 · 其一","心平何劳持戒，行直何用修禅。","恩则孝养父母，义则上下相怜。","《六祖大师法宝坛经》","卷一 · 疑问品第三 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0352b2801，简体现代标点）","敦煌写本系统此颂位置与句序略有出入，本处全依 CBETA 宗宝本 T48n2008。","内心平和端正本已合于戒律与禅定真义；在伦常日用中知恩孝亲、上下互恤即是修行。"],
    ["builtin.sutra.questions.02","builtin.sutra.questions","坛经无相颂 · 疑问品","疑问品无相颂 · 其二","让则尊卑和睦，忍则众恶无喧。","若能钻木出火，淤泥定生红莲。","《六祖大师法宝坛经》","卷一 · 疑问品第三 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0352b2801，简体现代标点）","「淤泥」宗宝本原作「瘀泥」，今按简体通行规范作「淤泥」，义同。","谦让可令长幼和睦，包容可止息纷争；正如锲而不舍钻木能生火，红莲亦自尘泥中挺然盛开。"],
    ["builtin.sutra.questions.03","builtin.sutra.questions","坛经无相颂 · 疑问品","疑问品无相颂 · 其三","苦口的是良药，逆耳必是忠言。","改过必生智慧，护短心内非贤。","《六祖大师法宝坛经》","卷一 · 疑问品第三 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0352b2801，简体现代标点）","","良药常苦口，逆耳多忠言；勇于改过自能增长明智，一味掩饰护短则难成贤德。"],
    ["builtin.sutra.questions.04","builtin.sutra.questions","坛经无相颂 · 疑问品","疑问品无相颂 · 其四","日用常行饶益，成道非由施钱。","菩提只向心觅，何劳向外求玄。","《六祖大师法宝坛经》","卷一 · 疑问品第三 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0352b2801，简体现代标点）","","日常言行常存利他之心，修道不单在于钱财布施；觉悟只须向内反观自心，不必向外追逐玄虚。"],
    ["builtin.sutra.questions.05","builtin.sutra.questions","坛经无相颂 · 疑问品","疑问品无相颂 · 其五","听说依此修行，","西方只在目前。","《六祖大师法宝坛经》","卷一 · 疑问品第三 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0352b2801，简体现代标点）","原颂共九联，此为末联独句；迷你窗双行轮播末页循环衔接首联，书院单卡依句中逗号人工断为两行以便遮句回想，原字与标点不改。","听闻此颂后若能依之踏实躬行，清净自在之境就在当下眼前。"],
    ["builtin.yangming.01","builtin.yangming","阳明选读 · 传习录与年谱","知行合一 · 未知","未有知而不行者，","知而不行，只是未知。","《传习录》","卷上 · 徐爱录","《王文成公全书》本（简体现代标点）","","真正的认识必然落实于行动；口称知晓却全不践行，本质上仍未真知。"],
    ["builtin.yangming.02","builtin.yangming","阳明选读 · 传习录与年谱","持志如心痛","持志如心痛。一心在痛上，","岂有工夫说闲话，管闲事？","《传习录》","卷上 · 陆澄录","《王文成公全书》本（简体现代标点）","常见通行简注本及程序旧版作「功夫」，《王文成公全书》本作「工夫」，本处依《全书》本。","持守志向好比心口剧痛，全副心力专注其上，自然无暇分心于闲谈琐事。"],
    ["builtin.yangming.03","builtin.yangming","阳明选读 · 传习录与年谱","天泉四句教 · 上半","无善无恶是心之体，","有善有恶是意之动。","《传习录》","卷下 · 钱德洪录（四句教上半）","《王文成公全书》本（简体现代标点）","《传习录》卷下明刻原文作「无善无恶心之体，有善有恶意之动」，通行引录常补「是」字作七言句，本处沿用既有选读录文。","心之本然湛然至善、超于相对名相；及至念头发动处，便生善恶之分。"],
    ["builtin.yangming.04","builtin.yangming","阳明选读 · 传习录与年谱","天泉四句教 · 下半","知善知恶是良知，","为善去恶是格物。","《传习录》","卷下 · 钱德洪录（四句教下半）","《王文成公全书》本（简体现代标点）","与上一卡合称「四句教」，记嘉靖六年丁亥九月天泉桥答王畿、钱德洪问。","明辨善恶的本心自觉即是良知，落实于行善除弊即是格物功夫。"],
    ["builtin.yangming.05","builtin.yangming","阳明选读 · 传习录与年谱","乐是心之本体","乐是心之本体，虽不同于七情之乐，","而亦不外于七情之乐。","《传习录》","卷中 · 答陆原静书（节选）","《王文成公全书》本（简体现代标点）","","从容愉悦本是心灵本体的自然气象，既不等同于一时感官喜怒，也不脱离日常人情而孤立存在。"],
    ["builtin.yangming.06","builtin.yangming","阳明选读 · 传习录与年谱","反身而诚","但一念开明，反身而诚，","则即此而在矣。","《传习录》","卷中 · 答陆原静书（同段后文）","《王文成公全书》本（简体现代标点）","承接前卡「乐是心之本体」同段下文。","只要一念澄明觉醒、反求诸己而真诚不欺，自在真乐便在当下显现。"],
    ["builtin.yangming.07","builtin.yangming","阳明选读 · 传习录与年谱","龙场悟道 · 吾性自足","始知圣人之道，吾性自足，","向之求理于事物者误也。","《王文成公全书》","卷三十二 · 年谱一（正德三年戊辰 · 龙场悟道）","明隆庆谢廷杰刻《王文成公全书》本系统（简体现代标点）","此句出《年谱》而非《传习录》正文；旧版曾单列分组，现并入阳明选读组并保留独立出处。","龙场困顿中忽有所悟：圣贤之道本自具足于人心本性，从前只向外在事物逐一求理是走了弯路。"],
    ["builtin.yangming.08","builtin.yangming","阳明选读 · 传习录与年谱","知行始成","知是行之始，","行是知之成。","《传习录》","卷上 · 徐爱录","《王文成公全书》本（简体现代标点）","","真知开启实践的方向，笃行完成认知的验证，知与行本为一事之两端。"],
    ["builtin.yangming.09","builtin.yangming","阳明选读 · 传习录与年谱","事上磨练","人须在事上磨，方立得住，","方能静亦定，动亦定。","《传习录》","卷上 · 陆澄录","《王文成公全书》本（简体现代标点）","","修养必须在具体事务中历练打磨才能站稳脚跟，如此无论静处还是应事皆能保持定力。"],
    ["builtin.yangming.10","builtin.yangming","阳明选读 · 传习录与年谱","立志如种树","立志用功，","如种树然。","《传习录》","卷上 · 陆澄录（节选）","《王文成公全书》本（简体现代标点）","原文下文继言「方其根芽，犹未有干……只管培壅灌溉，勿忘勿助」。","确立志向、持续用功就像栽种树木一样，须按节候厚植根基、循序培护，不可急功拔苗。"],
    ["builtin.yangming.11","builtin.yangming","阳明选读 · 传习录与年谱","省察与存养","省察是有事时存养，","存养是无事时省察。","《传习录》","卷上 · 陆澄录","《王文成公全书》本（简体现代标点）","","动静功夫本是一贯：应事之际的觉察纠偏即是存养，平居无事时的涵养守静即是省察。"],
    ["builtin.yangming.12","builtin.yangming","阳明选读 · 传习录与年谱","真切笃实 · 明觉精察","知之真切笃实处即是行，","行之明觉精察处即是知。","《传习录》","卷中 · 答顾东桥书","《王文成公全书》本（简体现代标点）","","认知到了真切踏实处便已是行，行动到了明晰觉察处便已是知，知行功夫原不可割裂。"],
    ["builtin.yangming.13","builtin.yangming","阳明选读 · 传习录与年谱","见善即迁 · 有过即改","此心真切，见善即迁，","有过即改，方是真切工夫。","《传习录》","卷上 · 薛侃录","《王文成公全书》本（简体现代标点）","","发心真诚恳切，见到善法立刻效法迁进，察觉过错即刻改正，这才是踏实受用的真功夫。"],
    ["builtin.shanshui.01","builtin.shanshui","山林清读 · 经典偶得","竹里馆","独坐幽篁里，弹琴复长啸。","深林人不知，明月来相照。","《王右丞集笺注》","卷十三 · 辋川集 · 竹里馆","清赵殿成笺注本（简体现代标点）","「独坐」明刻部分本作「闲坐」；《全唐诗》卷一百二十八收录同此。","独自静坐于幽深竹林之中弹琴长啸，深林虽无人知晓，唯有明月清光静静相照。"],
    ["builtin.shanshui.02","builtin.shanshui","山林清读 · 经典偶得","终南别业（节选）","行到水穷处，坐看云起时。","偶然值林叟，谈笑无还期。","《王右丞集笺注》","卷三 · 终南别业（后四句节选）","清赵殿成笺注本（简体现代标点）","篇题又作〈初至山中〉、〈入山寄城中故人〉；「坐看」一作「卧看」，「林叟」一作「邻叟」。","漫步至溪水尽头，索性坐观山间云雾生起；偶遇林中老翁，相谈甚欢而忘却归期。"],
    ["builtin.shanshui.03","builtin.shanshui","山林清读 · 经典偶得","观书有感二首 · 其一","半亩方塘一鉴开，天光云影共徘徊。","问渠那得清如许？为有源头活水来。","《晦庵先生朱文公文集》","卷二 · 观书有感二首 · 其一","四部丛刊影明嘉靖本系统（简体现代标点）","「那得」通行白话选本或改作「哪得」，底本原作「那得」（读若 nǎ，疑问代词）。","以方塘明镜喻澄澈心境，以源头活水喻持续读书明理方能常保清明。"],
    ["builtin.shanshui.04","builtin.shanshui","山林清读 · 经典偶得","饮酒二十首 · 其五（节选）","采菊东篱下，悠然见南山。","山气日夕佳，飞鸟相与还。","《陶渊明集》","卷三 · 饮酒二十首 · 其五（中四句节选）","逯钦立校注本据宋刻递修本（简体现代标点）","「悠然见南山」苏轼《东坡题跋》辨「见」字为无意偶见，异于俗本作「望南山」。","东篱采菊时不经意抬眼望见南山，黄昏山岚清润宜人，倦鸟结伴归巢。"]
  ];
  function defaultReadingStateObj(){
    return {
      schemaVersion: 1, revision: 0, updatedUtcTicks: 0,
      prefs: { shanshuiStyleEnabled: true, dailyCap: 5, dailyLimitEnabled: true, intervalsDays: [1,3,7,14], miniCursorCardKey: '', academyCursorCardKey: '', pavilionCursorCardKey: '', activeGroupKey: 'builtin.sutra.prajna' },
      groups: [], cards: [], reviews: {}, undoStack: []
    };
  }
  function ensureReadingStateObj(env){
    if(!env.readingState || typeof env.readingState !== 'object') env.readingState = defaultReadingStateObj();
    const rs = env.readingState;
    if(!rs.prefs || typeof rs.prefs !== 'object') rs.prefs = defaultReadingStateObj().prefs;
    if(typeof rs.prefs.shanshuiStyleEnabled !== 'boolean') rs.prefs.shanshuiStyleEnabled = true;
    if(!Number.isInteger(rs.prefs.dailyCap) || rs.prefs.dailyCap < 1 || rs.prefs.dailyCap > 50) rs.prefs.dailyCap = 5;
    if(typeof rs.prefs.dailyLimitEnabled !== 'boolean') rs.prefs.dailyLimitEnabled = true;
    if(!Array.isArray(rs.prefs.intervalsDays) || !rs.prefs.intervalsDays.length) rs.prefs.intervalsDays = [1,3,7,14];
    for(const k of ['miniCursorCardKey','academyCursorCardKey','pavilionCursorCardKey']) if(typeof rs.prefs[k] !== 'string') rs.prefs[k] = '';
    if(typeof rs.prefs.activeGroupKey !== 'string' || !rs.prefs.activeGroupKey) rs.prefs.activeGroupKey = 'builtin.sutra.prajna';
    if(!Array.isArray(rs.groups)) rs.groups = [];
    if(!Array.isArray(rs.cards)) rs.cards = [];
    if(!rs.reviews || typeof rs.reviews !== 'object' || Array.isArray(rs.reviews)) rs.reviews = {};
    if(!Array.isArray(rs.undoStack)) rs.undoStack = [];
    if(!Number.isSafeInteger(rs.revision) || rs.revision < 0) rs.revision = 0;
    return rs;
  }
  function resolveStandaloneReading(env){
    const rs = ensureReadingStateObj(env);
    const today = todayKey();
    const groupMap = new Map(READ_BUILTIN_GROUPS.map(g => [g.groupKey, Object.assign({ cardCount: 0, favoriteCount: 0, dueCount: 0 }, g)]));
    for(const g of rs.groups){
      if(!g || g.deleted || typeof g.groupKey !== 'string') continue;
      if(groupMap.has(g.groupKey)){
        const ex = groupMap.get(g.groupKey);
        if(g.groupName) ex.groupName = g.groupName;
      } else {
        groupMap.set(g.groupKey, { groupKey: g.groupKey, groupName: g.groupName || '个人分组', isBuiltin: false, order: Number.isInteger(g.order) ? g.order : groupMap.size, cardCount: 0, favoriteCount: 0, dueCount: 0 });
      }
    }
    const ovByKey = new Map();
    for(const c of rs.cards) if(c && typeof c.cardKey === 'string') ovByKey.set(c.cardKey, c);
    const mkRev = ck => {
      const r = rs.reviews[ck];
      if(!r || typeof r !== 'object') return { lastReviewedDateKey: '', nextDueDateKey: '', intervalDays: 0, reviewCount: 0, lastChoice: '', dueToday: false, inSessionAgain: false };
      const inAgain = !!r.inSessionAgain && r.lastReviewedDateKey === today;
      const dueByDate = typeof r.nextDueDateKey === 'string' && isValidDayKey(r.nextDueDateKey) && r.nextDueDateKey <= today;
      return { lastReviewedDateKey: r.lastReviewedDateKey || '', nextDueDateKey: r.nextDueDateKey || '', intervalDays: r.intervalDays || 0, reviewCount: r.reviewCount || 0, lastChoice: r.lastChoice || '', dueToday: inAgain || dueByDate, inSessionAgain: inAgain };
    };
    const cards = [];
    const seen = new Set();
    for(const row of READ_BUILTIN_CARDS){
      const ck = row[0]; seen.add(ck);
      const ov = ovByKey.get(ck);
      if(ov && ov.deleted) continue;
      const ed = !!(ov && ov.userEdited);
      const gk = (ov && ov.groupKey && groupMap.has(ov.groupKey)) ? ov.groupKey : row[1];
      cards.push({
        cardKey: ck, textVersion: ed ? (ov.textVersion || 1) : 1, groupKey: gk, groupName: groupMap.get(gk)?.groupName || row[2],
        title: ed && ov.title ? ov.title : row[3], line1: ed ? (ov.line1 || '') : row[4], line2: ed ? (ov.line2 || '') : row[5],
        sourceBook: ed ? (ov.sourceBook || '') : row[6], juanChapter: ed ? (ov.juanChapter || '') : row[7], edition: ed ? (ov.edition || '') : row[8],
        variantNote: ed ? (ov.variantNote || '') : row[9], glossNote: ed ? (ov.glossNote || '') : row[10],
        isBuiltin: true, userEdited: ed, favorite: !!(ov && ov.favorite), review: mkRev(ck)
      });
    }
    for(const c of rs.cards){
      if(!c || c.deleted || c.isBuiltin || !c.cardKey || seen.has(c.cardKey)) continue;
      seen.add(c.cardKey);
      const gk = (c.groupKey && groupMap.has(c.groupKey)) ? c.groupKey : 'builtin.sutra.prajna';
      cards.push({
        cardKey: c.cardKey, textVersion: c.textVersion || 1, groupKey: gk, groupName: groupMap.get(gk)?.groupName || c.groupName || '个人分组',
        title: c.title || (c.line1 || '').slice(0, 14) || '个人卡片', line1: c.line1 || '', line2: c.line2 || '',
        sourceBook: c.sourceBook || '', juanChapter: c.juanChapter || '', edition: c.edition || '',
        variantNote: c.variantNote || '', glossNote: c.glossNote || '',
        isBuiltin: false, userEdited: true, favorite: !!c.favorite, review: mkRev(c.cardKey)
      });
    }
    // 与桌面一致，以分组、卡片顺序和稳定编号排序，不改变原始存档。
    const rank = new Map([...groupMap.values()].sort((a,b)=>a.order-b.order || (a.groupKey<b.groupKey?-1:1)).map((g,i)=>[g.groupKey,i]));
    const order = c => {
      const n = ovByKey.get(c.cardKey)?.sortOrder;
      if (Number.isInteger(n) && n > 0) return n;
      return c.isBuiltin ? Number(c.cardKey.split('.').pop())-1 : 0;
    };
    cards.sort((a,b) => rank.get(a.groupKey)-rank.get(b.groupKey) || order(a)-order(b)
      || (a.cardKey < b.cardKey ? -1 : a.cardKey === b.cardKey ? 0 : 1));
    let reviewedTodayCount = 0, dueCount = 0, inSessionAgainCount = 0;
    const dueCardKeys = [];
    for(const c of cards){
      const g = groupMap.get(c.groupKey);
      if(g){ g.cardCount++; if(c.favorite) g.favoriteCount++; if(c.review.dueToday) g.dueCount++; }
      if(c.review.lastReviewedDateKey === today) reviewedTodayCount++;
      if(c.review.dueToday){ dueCount++; dueCardKeys.push(c.cardKey); }
      if(c.review.inSessionAgain) inSessionAgainCount++;
    }
    const cap = rs.prefs.dailyCap, limitOn = !!rs.prefs.dailyLimitEnabled;
    const remainingToday = limitOn ? Math.max(0, cap - reviewedTodayCount) : -1;
    const todayQueueCardKeys = limitOn ? dueCardKeys.slice(0, remainingToday + inSessionAgainCount) : dueCardKeys.slice();
    return {
      rs, today, groups: [...groupMap.values()].sort((a,b) => a.order - b.order), cards, dueCardKeys, todayQueueCardKeys,
      dailySummary: { todayDateKey: today, reviewedTodayCount, dailyCap: cap, dailyLimitEnabled: limitOn, remainingToday, capReached: limitOn && reviewedTodayCount >= cap, dueCount, inSessionAgainCount }
    };
  }
  function buildStandaloneReadingState(session, seq){
    const env = readStandaloneHome();
    const res = resolveStandaloneReading(env);
    return {
      kind: 'reading-state', schema: 1, session, rev: res.rs.revision || 0, seq,
      sampleMode: false, readOnly: isHomeReadOnlyObj(env), readOnlyReason: '', photoMasked: false,
      todayDateKey: res.today, prefs: Object.assign({}, res.rs.prefs), dailySummary: res.dailySummary,
      canUndo: res.rs.undoStack.length > 0 && !isHomeReadOnlyObj(env),
      dueCardKeys: res.dueCardKeys, todayQueueCardKeys: res.todayQueueCardKeys,
      groups: res.groups, cards: res.cards,
      catalog: { defaultIntervalsDays: [1,3,7,14], minDailyCap: 1, maxDailyCap: 50, choices: READ_CHOICES.slice(), surfaces: READ_SURFACES.slice() }
    };
  }
  const PET_APPEARANCES = ['classic-tabby', 'ginger-cream', 'winter-scarf'];
  const PET_MODES = ['roam', 'follow', 'bed'];
  const PET_WILDLIFE_MODES = ['full', 'reduced', 'ambient-only', 'off'];
  const PET_OBS_SPECIES = ['orange-cat', 'deer', 'chickadee', 'squirrel', 'crane', 'koi', 'fox', 'firefly'];
  const PET_OBS_REGIONS = ['cabin', 'porch', 'valley', 'sakura', 'bamboo', 'autumn', 'hotspring', 'coast', 'wetland', 'clouds', 'underground', 'ruins', 'library', 'grove'];
  const PET_OBS_WEATHERS = ['clear', 'mist', 'rain', 'snow', 'after-rain'];
  const PET_OBS_TIMES = ['dawn', 'day', 'dusk', 'night'];
  const PET_CATALOG = {
    species: ['orange-cat'],
    appearances: PET_APPEARANCES.slice(),
    modes: PET_MODES.slice(),
    wildlifeModes: PET_WILDLIFE_MODES.slice(),
    observationSpecies: PET_OBS_SPECIES.slice(),
    regions: PET_OBS_REGIONS.slice(),
    weathers: PET_OBS_WEATHERS.slice(),
    timesOfDay: PET_OBS_TIMES.slice()
  };

  function cleanNoCtrl(raw, maxLen){
    if(typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    let out = '';
    for(let i = 0; i < trimmed.length && out.length < maxLen; i++){
      const c = trimmed.charCodeAt(i);
      if(c >= 0x20 && c !== 0x7f) out += trimmed[i];
    }
    return out;
  }
  function defaultCompanionPrefsObj(){
    return {
      schemaVersion: 1, enabled: true, speciesKey: 'orange-cat', nickname: '小橘',
      appearance: 'classic-tabby', mode: 'roam', quietMode: false,
      wildlifeMode: 'full', soundEnabled: true, revision: 0, updatedUtcTicks: 0,
      natureNotes: []
    };
  }
  function ensureCompanionPrefsObj(env){
    if(!env.companionPrefs || typeof env.companionPrefs !== 'object'){
      env.companionPrefs = defaultCompanionPrefsObj();
    }
    const cp = env.companionPrefs;
    if(typeof cp.enabled !== 'boolean') cp.enabled = true;
    if(typeof cp.speciesKey !== 'string' || !/^[A-Za-z0-9._-]{1,64}$/.test(cp.speciesKey)) cp.speciesKey = 'orange-cat';
    if(typeof cp.nickname !== 'string') cp.nickname = '小橘';
    else cp.nickname = cleanNoCtrl(cp.nickname, 24);
    if(!PET_APPEARANCES.includes(cp.appearance)) cp.appearance = 'classic-tabby';
    if(!PET_MODES.includes(cp.mode)) cp.mode = 'roam';
    if(typeof cp.quietMode !== 'boolean') cp.quietMode = false;
    if(!PET_WILDLIFE_MODES.includes(cp.wildlifeMode)) cp.wildlifeMode = 'full';
    if(typeof cp.soundEnabled !== 'boolean') cp.soundEnabled = true;
    if(!Number.isSafeInteger(cp.revision) || cp.revision < 0) cp.revision = 0;
    if(!Array.isArray(cp.natureNotes)) cp.natureNotes = [];
    return cp;
  }
  function buildCompanionPrefsPayload(cp){
    const speciesKnown = cp.speciesKey === 'orange-cat';
    const enabledEffective = !!cp.enabled && speciesKnown && !cp.quietMode;
    const soundEffective = !!cp.soundEnabled && !cp.quietMode;
    const fallbackReason = !speciesKnown ? 'unknown-species' : cp.quietMode ? 'quiet-mode' : !cp.enabled ? 'disabled' : '';
    return {
      schemaVersion: cp.schemaVersion || 1,
      enabled: !!cp.enabled,
      speciesKey: cp.speciesKey,
      speciesKnown,
      enabledEffective,
      nickname: cp.nickname,
      appearance: cp.appearance,
      mode: cp.mode,
      quietMode: !!cp.quietMode,
      wildlifeMode: cp.wildlifeMode,
      soundEnabled: !!cp.soundEnabled,
      soundEffective,
      fallbackReason,
      revision: cp.revision || 0,
      updatedUtcTicks: cp.updatedUtcTicks || 0
    };
  }
  function buildStandaloneCompanionState(session, seq){
    const env = readStandaloneHome();
    const cp = ensureCompanionPrefsObj(env);
    const today = todayKey();
    const notes = cp.natureNotes.slice();
    const observedToday = notes.filter(n => n && n.dateKey === today).map(n => n.speciesKey);
    return {
      kind: 'companion-state', schema: 1, session, rev: cp.revision || 0, seq,
      sampleMode: false, readOnly: isHomeReadOnlyObj(env), readOnlyReason: '',
      photoMasked: false, prefs: buildCompanionPrefsPayload(cp),
      natureNotes: notes, todayDateKey: today, observedToday, catalog: PET_CATALOG
    };
  }

  function defaultStandaloneHome(){
    return {
      schemaVersion: 1, revision: 0, updatedUtcTicks: 0,
      homeLayout: { schemaVersion: 1, roomKey: 'cabin-study', themeKey: 'morning-oak', slots: Object.assign({}, HOME_RECOMMENDED['morning-oak']), revision: 0, updatedUtcTicks: 0 },
      projectMilestones: { schemaVersion: 1, revision: 0, items: [] },
      companionPrefs: defaultCompanionPrefsObj()
    };
  }
  function isHomeReadOnlyObj(env){
    if(!env || typeof env !== 'object') return false;
    if((Number(env.schemaVersion) || 0) > 1) return true;
    for(const k of ['homeLayout','projectMilestones','companionPrefs','readingState','leisurePrefs']){
      if(env[k] && typeof env[k] === 'object' && (Number(env[k].schemaVersion) || 0) > 1) return true;
    }
    return false;
  }
  function readStandaloneHome(){
    try {
      const raw = localStorage.getItem(LS_HOME_STATE_KEY);
      if(!raw) return defaultStandaloneHome();
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object') ? parsed : defaultStandaloneHome();
    } catch { return defaultStandaloneHome(); }
  }
  function writeStandaloneHome(env){
    try { localStorage.setItem(LS_HOME_STATE_KEY, JSON.stringify(env)); return true; }
    catch { return false; }
  }
  // 与桌面一致，角度仅允许五个档位。仅向场景转发已知槽位和预设。
  function studioFields(hl) {
    const angle = n => Number.isInteger(n)&&Math.abs(n)<=30&&n%15===0?n:0;
    const presets={};
    for (const id of ['p1','p2','p3']) {
      const saved=hl.presets?.[id];
      if (!saved||!HOME_THEMES.includes(saved.themeKey)||!saved.slots) continue;
      const slots={};
      for(const slot of Object.keys(HOME_SLOTS)){
        const item=saved.slots[slot];
        if(typeof item==='string'&&/^[a-zA-Z0-9._-]{1,64}$/.test(item))slots[slot]=item;
      }
      presets[id]={themeKey:saved.themeKey,slots,deskLeftDeg:angle(saved.deskLeftDeg),deskRightDeg:angle(saved.deskRightDeg)};
    }
    return {presets,deskLeftDeg:angle(hl.deskLeftDeg),deskRightDeg:angle(hl.deskRightDeg),
      displaySpecies:PET_OBS_SPECIES.includes(hl.displaySpecies)?hl.displaySpecies:''};
  }
  function studioMutation(hl,parts) {
    if(parts.length===6||parts.length===7)return true;
    if(parts.length!==8||!/^(-?15|-?30|0),(-?15|-?30|0),[0-3]$/.test(parts[7]))return false;
    const [deskLeftDeg,deskRightDeg,slot]=parts[7].split(',').map(Number);
    Object.assign(hl,{deskLeftDeg,deskRightDeg});
    if(slot){
      hl.presets={...hl.presets,['p'+slot]:{themeKey:hl.themeKey,slots:{...hl.slots},deskLeftDeg,deskRightDeg}};
    }
    return true;
  }
  function buildLayoutPayload(env){
    const hl = env.homeLayout || defaultStandaloneHome().homeLayout;
    const themeKey = HOME_THEMES.includes(hl.themeKey) ? hl.themeKey : 'morning-oak';
    const rec = HOME_RECOMMENDED[themeKey];
    const slots = {}, visualSlots = {}, unknownSlots = [];
    for(const sk of Object.keys(HOME_SLOTS)){
      const raw = hl.slots && typeof hl.slots[sk] === 'string' ? hl.slots[sk] : rec[sk];
      slots[sk] = raw;
      if(HOME_SLOTS[sk].includes(raw)) visualSlots[sk] = raw;
      else { visualSlots[sk] = rec[sk]; if(raw) unknownSlots.push(sk); }
    }
    return {
      schemaVersion: hl.schemaVersion || 1, roomKey: 'cabin-study', themeKey,
      ...studioFields(hl),
      revision: hl.revision || 0, updatedUtcTicks: hl.updatedUtcTicks || 0,
      slots, visualSlots, unknownSlots
    };
  }
  function buildStandaloneHomeState(session, seq){
    const env = readStandaloneHome();
    const layout = buildLayoutPayload(env);
    const items = Array.isArray(env.projectMilestones?.items) ? env.projectMilestones.items : [];
    const milestones = items.map(m => ({
      id: m.id, projectToken: 0, projectName: '未归类', projectState: 'none',
      dateKey: m.dateKey, title: m.title, createdUtcTicks: m.createdUtcTicks || 0
    }));
    return {
      kind: 'home-state', schema: 1, session, rev: layout.revision, seq,
      sampleMode: false, readOnly: isHomeReadOnlyObj(env), readOnlyReason: '', photoPrivacyDefault: true,
      layout,
      catalog: { themes: HOME_THEMES.slice(), slots: HOME_SLOTS, recommended: HOME_RECOMMENDED },
      milestones, canUndoMilestone: Array.isArray(homeUndoItems),
      studyCard: { closedByDefault: true, mode: 'empty', dateKey: todayKey(), heading: '桌面手账', text: '', hasContent: false, canEdit: false, noteId: '' },
      activePreset: { hasPreset: false, hasPausedWork: false, pausedWorkSummary: '', pausedRemainingSec: 0, projectToken: 0, projectName: '', explicitNone: false, durationText: '', durationSec: 0, taskName: '', needsReplaceConfirm: false },
      sandtable: {
        kind: 'sandtable', schema: 1, session, seq, sampleMode: false, asOfDay: todayKey(),
        projectToken: null, projectName: '全部项目', grain: 'week', totalWeeks: 0, drillMonth: '',
        totalTrees: latestMeta.trees || 0, participatedTrees: latestMeta.trees || 0, coCultivatedTrees: 0,
        totalWorkSeconds: 0, carrySeconds: 0, currentWeekParticipated: 0, currentWeekLabel: '本周参与 0 棵',
        buckets: [], zeroTreeDays: [], hasAnonymousOrLegacy: false, baselineMismatch: false
      }
    };
  }
  const PERSISTABLE_FLIGHT_MODES = new Set(['free', 'glide', 'wind', 'sword']);
  const VALID_FLIGHT_MODES = new Set(['free', 'glide', 'wind', 'sword', 'cruise']);
  const STYLE_SPEC = [
    ['h', 90, 112, 100],
    ['b', 0, 2, 1],
    ['f', 0, 2, 1],
    ['hr', 0, 5, 0],
    ['os', 0, 3, 0],
    ['sc', 0, 1, 1],
    ['scc', 0, 5, 0],
    ['cl', 0, 1, 1],
    ['ht', 0, 3, 0],
    ['bp', 0, 1, 1],
    ['wg', 0, 3, 0],
    ['wgc', 0, 5, 0]
  ];
  const STYLE_BOUNDS = new Map(STYLE_SPEC.map(([k, min, max, def]) => [k, { min, max, def }]));

  function parseIntStrict(raw, allowSign){
    if(typeof raw !== 'string') return null;
    const re = allowSign ? /^[+-]?\d+$/ : /^\d+$/;
    if(!re.test(raw)) return null;
    const n = Number(raw);
    if(!Number.isSafeInteger(n) || n < -2147483648 || n > 2147483647) return null;
    return n === 0 ? 0 : n;
  }

  function isValidDayKey(day){
    if(typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
    const y = Number(day.slice(0, 4)), m = Number(day.slice(5, 7)), d = Number(day.slice(8, 10));
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function todayKey(){
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }

  function peelReqId(parts){
    if(parts.length > 0){
      const m = REQ_ID_RE.exec(parts[parts.length - 1]);
      if(m) return { body: parts.slice(0, -1), reqId: m[1] };
    }
    return { body: parts, reqId: null };
  }

  function tryParseAnchor(anchor, sky){
    if(typeof anchor !== 'string' || !anchor || anchor.length > 48) return null;
    const ap = anchor.split(':');
    const kind = ap[0];
    if(kind === 'd'){
      if(sky !== 0) return null;
      if(ap.length === 2){
        return isValidDayKey(ap[1]) ? { kind: 'd', normalized: `d:${ap[1]}` } : null;
      }
      if(ap.length === 4){
        if(!isValidDayKey(ap[1])) return null;
        const ds10 = parseIntStrict(ap[2], true);
        const dx10 = parseIntStrict(ap[3], true);
        if(ds10 === null || ds10 < -400 || ds10 > 400) return null;
        if(dx10 === null || dx10 < -550 || dx10 > 550) return null;
        return { kind: 'd', normalized: `d:${ap[1]}:${ds10}:${dx10}` };
      }
      return null;
    }
    if(kind === 'p'){
      if(ap.length === 2){
        const id = ap[1];
        if(sky !== 0 || (!GROUND_PLACES.has(id) && !VALID_HUBS.has(id))) return null;
        return { kind: 'p', normalized: `p:${id}` };
      }
      if(ap.length === 4){
        const id = ap[1];
        if(sky !== 0 || (!GROUND_PLACES.has(id) && !VALID_HUBS.has(id))) return null;
        const dx10 = parseIntStrict(ap[2], true);
        const dz10 = parseIntStrict(ap[3], true);
        if(dx10 === null || dx10 < -250 || dx10 > 250) return null;
        if(dz10 === null || dz10 < -250 || dz10 > 250) return null;
        return { kind: 'p', normalized: `p:${id}:${dx10}:${dz10}` };
      }
      return null;
    }
    if(kind === 's'){
      const id = ap[1];
      if(!(((id === 'skyisland' || id === 'cloudchain') && sky === 1) || (id === 'skybridge' && sky === 2))) return null;
      if(ap.length === 2) return { kind: 's', normalized: `s:${id}` };
      if(ap.length === 4){
        const dx10 = parseIntStrict(ap[2], true);
        const dz10 = parseIntStrict(ap[3], true);
        if(dx10 === null || dx10 < -120 || dx10 > 120) return null;
        if(dz10 === null || dz10 < -120 || dz10 > 120) return null;
        return { kind: 's', normalized: `s:${id}:${dx10}:${dz10}` };
      }
      return null;
    }
    if(kind === 'w'){
      if(sky !== 0 || ap.length !== 2) return null;
      const rid = ap[1];
      if(!VALID_REGIONS.has(rid)) return null;
      return { kind: 'w', normalized: `w:${rid}` };
    }
    return null;
  }

  function tryParseWaypoint(raw){
    if(typeof raw !== 'string' || !raw || raw.length > 96) return { ok: false };
    const parts = raw.split(',');
    if(parts.length !== 4 && parts.length !== 5) return { ok: false };
    const slot = parseIntStrict(parts[0], false);
    const x10 = parseIntStrict(parts[1], true);
    const z10 = parseIntStrict(parts[2], true);
    const sky = parseIntStrict(parts[3], false);
    if(slot === null || slot < 0 || slot > 2) return { ok: false };
    if(sky === null || sky < 0 || sky > 2) return { ok: false };
    if(parts.length === 4){
      if(x10 === null || x10 < -550 || x10 > 550) return { ok: false };
      if(z10 === null || z10 < -300000 || z10 > 100) return { ok: false };
      return { ok: true, slot, normalized: `${slot},${x10},${z10},${sky}` };
    }
    const anchor = tryParseAnchor(parts[4], sky);
    if(!anchor) return { ok: false };
    const isOpen = anchor.kind === 'p' || anchor.kind === 's' || anchor.kind === 'w';
    const minX10 = isOpen ? -2200 : -550;
    const maxX10 = isOpen ? 2200 : 550;
    const minZ10 = anchor.kind === 'd' ? -2000000 : -300000;
    const maxZ10 = isOpen ? 1600 : 100;
    if(x10 === null || x10 < minX10 || x10 > maxX10) return { ok: false };
    if(z10 === null || z10 < minZ10 || z10 > maxZ10) return { ok: false };
    const normalized = `${slot},${x10},${z10},${sky},${anchor.normalized}`;
    if(normalized.length > 96) return { ok: false };
    return { ok: true, slot, normalized };
  }

  function cleanWaypoints(list){
    const bySlot = [null, null, null];
    if(Array.isArray(list)){
      for(const item of list){
        const parsed = tryParseWaypoint(item);
        if(parsed.ok) bySlot[parsed.slot] = parsed.normalized;
      }
    }
    return bySlot.filter(Boolean);
  }

  function slotRaw(list, slot){
    const prefix = slot + ',';
    return (Array.isArray(list) ? list : []).find(w => typeof w === 'string' && w.startsWith(prefix)) || null;
  }

  function tryParseFavoriteSpot(raw){
    if(typeof raw !== 'string' || !raw || raw.length > 96) return { ok: false };
    if(raw.startsWith('v2|')){
      const parts = raw.split('|');
      const kind = parts[1];
      if(kind === 'd' && parts.length === 9){
        if(!isValidDayKey(parts[2])) return { ok: false };
        const ds10 = parseIntStrict(parts[3], true);
        const dx10 = parseIntStrict(parts[4], true);
        const y10 = parseIntStrict(parts[5], true);
        const yaw100 = parseIntStrict(parts[6], true);
        const pitch100 = parseIntStrict(parts[7], true);
        const layer = parseIntStrict(parts[8], false);
        if(ds10 === null || ds10 < -400 || ds10 > 400) return { ok: false };
        if(dx10 === null || dx10 < -550 || dx10 > 550) return { ok: false };
        if(y10 === null || y10 < -50 || y10 > 600) return { ok: false };
        if(yaw100 === null || yaw100 < -629 || yaw100 > 629) return { ok: false };
        if(pitch100 === null || pitch100 < -155 || pitch100 > 155) return { ok: false };
        if(layer !== 0) return { ok: false };
        return { ok: true, version: 2, normalized: `v2|d|${parts[2]}|${ds10}|${dx10}|${y10}|${yaw100}|${pitch100}|0` };
      }
      if(kind === 'p' && parts.length === 9){
        const id = parts[2];
        if(!GROUND_PLACES.has(id) && !VALID_HUBS.has(id)) return { ok: false };
        const dx10 = parseIntStrict(parts[3], true);
        const dz10 = parseIntStrict(parts[4], true);
        const y10 = parseIntStrict(parts[5], true);
        const yaw100 = parseIntStrict(parts[6], true);
        const pitch100 = parseIntStrict(parts[7], true);
        const layer = parseIntStrict(parts[8], false);
        if(dx10 === null || dx10 < -250 || dx10 > 250) return { ok: false };
        if(dz10 === null || dz10 < -250 || dz10 > 250) return { ok: false };
        if(y10 === null || y10 < -50 || y10 > 900) return { ok: false };
        if(yaw100 === null || yaw100 < -629 || yaw100 > 629) return { ok: false };
        if(pitch100 === null || pitch100 < -155 || pitch100 > 155) return { ok: false };
        if(layer !== 0) return { ok: false };
        return { ok: true, version: 2, normalized: `v2|p|${id}|${dx10}|${dz10}|${y10}|${yaw100}|${pitch100}|0` };
      }
      if(kind === 's' && parts.length === 9){
        const id = parts[2];
        const dx10 = parseIntStrict(parts[3], true);
        const dz10 = parseIntStrict(parts[4], true);
        const y10 = parseIntStrict(parts[5], true);
        const yaw100 = parseIntStrict(parts[6], true);
        const pitch100 = parseIntStrict(parts[7], true);
        const layer = parseIntStrict(parts[8], false);
        if(!(((id === 'skyisland' || id === 'cloudchain') && layer === 1) || (id === 'skybridge' && layer === 2))) return { ok: false };
        if(dx10 === null || dx10 < -120 || dx10 > 120) return { ok: false };
        if(dz10 === null || dz10 < -120 || dz10 > 120) return { ok: false };
        if(y10 === null || y10 < -50 || y10 > 900) return { ok: false };
        if(yaw100 === null || yaw100 < -629 || yaw100 > 629) return { ok: false };
        if(pitch100 === null || pitch100 < -155 || pitch100 > 155) return { ok: false };
        return { ok: true, version: 2, normalized: `v2|s|${id}|${dx10}|${dz10}|${y10}|${yaw100}|${pitch100}|${layer}` };
      }
      if(kind === 'g' && parts.length === 8){
        const x10 = parseIntStrict(parts[2], true);
        const y10 = parseIntStrict(parts[3], true);
        const z10 = parseIntStrict(parts[4], true);
        const yaw100 = parseIntStrict(parts[5], true);
        const pitch100 = parseIntStrict(parts[6], true);
        const layer = parseIntStrict(parts[7], false);
        if(x10 === null || x10 < -2200 || x10 > 2200) return { ok: false };
        if(y10 === null || y10 < -50 || y10 > 900) return { ok: false };
        if(z10 === null || z10 < -300000 || z10 > 1600) return { ok: false };
        if(yaw100 === null || yaw100 < -629 || yaw100 > 629) return { ok: false };
        if(pitch100 === null || pitch100 < -155 || pitch100 > 155) return { ok: false };
        if(layer === null || layer < 0 || layer > 2) return { ok: false };
        return { ok: true, version: 2, normalized: `v2|g|${x10}|${y10}|${z10}|${yaw100}|${pitch100}|${layer}` };
      }
      if(kind === 'w' && parts.length === 9){
        const rid = parts[2];
        if(!VALID_REGIONS.has(rid)) return { ok: false };
        const x10 = parseIntStrict(parts[3], true);
        const y10 = parseIntStrict(parts[4], true);
        const z10 = parseIntStrict(parts[5], true);
        const yaw100 = parseIntStrict(parts[6], true);
        const pitch100 = parseIntStrict(parts[7], true);
        const layer = parseIntStrict(parts[8], false);
        if(x10 === null || x10 < -2200 || x10 > 2200) return { ok: false };
        if(y10 === null || y10 < -50 || y10 > 900) return { ok: false };
        if(z10 === null || z10 < -300000 || z10 > 1600) return { ok: false };
        if(yaw100 === null || yaw100 < -629 || yaw100 > 629) return { ok: false };
        if(pitch100 === null || pitch100 < -155 || pitch100 > 155) return { ok: false };
        if(layer === null || layer < 0 || layer > 2) return { ok: false };
        const normalized = `v2|w|${rid}|${x10}|${y10}|${z10}|${yaw100}|${pitch100}|${layer}`;
        if(normalized.length > 96) return { ok: false };
        return { ok: true, version: 2, normalized };
      }
      return { ok: false };
    }
    if(raw.length > 56) return { ok: false };
    const parts = raw.split(',');
    if(parts.length !== 6) return { ok: false };
    const x10 = parseIntStrict(parts[0], true);
    const y10 = parseIntStrict(parts[1], true);
    const z10 = parseIntStrict(parts[2], true);
    const yaw100 = parseIntStrict(parts[3], true);
    const pitch100 = parseIntStrict(parts[4], true);
    const layer = parseIntStrict(parts[5], false);
    if(x10 === null || x10 < -550 || x10 > 550) return { ok: false };
    if(y10 === null || y10 < -50 || y10 > 600) return { ok: false };
    if(z10 === null || z10 < -300000 || z10 > 100) return { ok: false };
    if(yaw100 === null || yaw100 < -629 || yaw100 > 629) return { ok: false };
    if(pitch100 === null || pitch100 < -155 || pitch100 > 155) return { ok: false };
    if(layer === null || layer < 0 || layer > 2) return { ok: false };
    return { ok: true, version: 1, normalized: `${x10},${y10},${z10},${yaw100},${pitch100},${layer}` };
  }

  function readStoredWaypoints(){
    try {
      const parsed = JSON.parse(localStorage.getItem(LS_WAYPOINTS_KEY) || '[]');
      return cleanWaypoints(parsed);
    } catch {
      return [];
    }
  }

  function tryParseTravelerStyle(raw){
    if(typeof raw !== 'string' || !raw || raw.length > 180) return { ok: false };
    const parts = raw.split('|');
    if(parts.length < 3 || parts[0] !== 'style' || parts[1] !== 'v1') return { ok: false };
    const seen = new Set();
    const values = Object.create(null);
    for(const [k, , , def] of STYLE_SPEC) values[k] = def;
    for(let i = 2; i < parts.length; i++){
      const eq = parts[i].indexOf('=');
      if(eq <= 0) return { ok: false };
      const key = parts[i].slice(0, eq);
      const valStr = parts[i].slice(eq + 1);
      const spec = STYLE_BOUNDS.get(key);
      if(!spec || seen.has(key)) return { ok: false };
      const num = parseIntStrict(valStr, false);
      if(num === null || num < spec.min || num > spec.max) return { ok: false };
      seen.add(key);
      values[key] = num;
    }
    const normalized = 'style|v1|' + STYLE_SPEC.map(([k]) => `${k}=${values[k]}`).join('|');
    if(normalized.length > 180) return { ok: false };
    return { ok: true, normalized, values };
  }

  function readStoredTravelerStyle(){
    try {
      const stored = localStorage.getItem(LS_TRAVELER_STYLE_KEY);
      const chk = tryParseTravelerStyle(stored);
      return chk.ok ? chk.normalized : null;
    } catch {
      return null;
    }
  }

  function readStoredFlightMode(){
    try {
      const stored = localStorage.getItem(LS_FLIGHT_MODE_KEY);
      return typeof stored === 'string' && PERSISTABLE_FLIGHT_MODES.has(stored) ? stored : 'free';
    } catch {
      return 'free';
    }
  }

  function readStoredFavoriteSpot(){
    try {
      const stored = localStorage.getItem(LS_FAV_SPOT_KEY);
      const chk = tryParseFavoriteSpot(stored);
      return chk.ok ? chk.normalized : null;
    } catch {
      return null;
    }
  }

  let latestMeta = {
    trees: 0,
    motto: '',
    revision: 1,
    statsVersion: 1,
    today: todayKey(),
    recentDays: [],
    recentTotalSeconds: 0,
    favoriteSpot: null,
    travelerStyle: readStoredTravelerStyle(),
    flightMode: readStoredFlightMode()
  };

  function buildStandaloneStats(){
    const recentDays = Array.isArray(latestMeta.recentDays) ? latestMeta.recentDays.map(d => {
      const seconds = Math.max(0, Math.floor(Number(d?.seconds ?? (Number(d?.minutes || 0) * 60)) || 0));
      return {
        date: String(d?.date || ''),
        seconds,
        minutes: Math.floor(seconds / 60),
        trees: Math.max(0, Math.floor(Number(d?.trees || 0) || 0))
      };
    }).filter(d => isValidDayKey(d.date)) : [];
    const recentTotalSeconds = recentDays.reduce((sum, d) => sum + d.seconds, 0);
    return {
      kind: 'stats',
      revision: latestMeta.revision || 1,
      statsVersion: latestMeta.statsVersion || 1,
      today: isValidDayKey(latestMeta.today) ? latestMeta.today : todayKey(),
      recentTotalSeconds,
      recentDays
    };
  }

  function handleStandalonePersistence(str){
    const rawParts = str.split('|');
    const { body: parts, reqId } = peelReqId(rawParts);
    const reqPart = reqId ? { reqId } : {};
    const rev = latestMeta.revision || 1;

    if(parts[0] === 'stats' && parts[1] === 'refresh' && parts.length === 2){
      emitHost(buildStandaloneStats());
      return true;
    }
    if(parts[0] === 'wp' && parts[1] === 'set'){
      const prev = readStoredWaypoints();
      const badSlot = parseIntStrict(parts[2], false) ?? 0;
      if(parts.length !== 6 && parts.length !== 7){
        emitHost(Object.assign({ kind: 'wp-ack', ok: false, op: 'set', slot: badSlot, revision: rev, raw: slotRaw(prev, badSlot), waypoints: prev, reason: '坐标超出山谷范围或格式无效，未能保存归途风铃' }, reqPart));
        return true;
      }
      const wpFields = (parts.length === 7 && parts[6] === '') ? parts.slice(2, 6) : parts.slice(2);
      const parsed = tryParseWaypoint(wpFields.join(','));
      if(!parsed.ok){
        emitHost(Object.assign({ kind: 'wp-ack', ok: false, op: 'set', slot: badSlot, revision: rev, raw: slotRaw(prev, badSlot), waypoints: prev, reason: '坐标超出山谷范围或格式无效，未能保存归途风铃' }, reqPart));
        return true;
      }
      const next = cleanWaypoints([...prev, parsed.normalized]);
      try {
        localStorage.setItem(LS_WAYPOINTS_KEY, JSON.stringify(next));
        emitHost(Object.assign({ kind: 'wp-ack', ok: true, op: 'set', slot: parsed.slot, revision: rev, raw: parsed.normalized, waypoints: next, reason: '' }, reqPart));
      } catch(e) {
        emitHost(Object.assign({ kind: 'wp-ack', ok: false, op: 'set', slot: parsed.slot, revision: rev, raw: slotRaw(prev, parsed.slot), waypoints: prev, reason: '未能写入本地存储，归途风铃未保存' }, reqPart));
      }
      return true;
    }
    if(parts[0] === 'wp' && parts[1] === 'del' && parts.length === 3){
      const prev = readStoredWaypoints();
      const slot = parseIntStrict(parts[2], false);
      if(slot === null || slot < 0 || slot > 2){
        emitHost(Object.assign({ kind: 'wp-ack', ok: false, op: 'del', slot: 0, revision: rev, raw: null, waypoints: prev, reason: '风铃槽位无效，未能移除' }, reqPart));
        return true;
      }
      const next = prev.filter(w => !w.startsWith(slot + ','));
      try {
        localStorage.setItem(LS_WAYPOINTS_KEY, JSON.stringify(next));
        emitHost(Object.assign({ kind: 'wp-ack', ok: true, op: 'del', slot, revision: rev, raw: null, waypoints: next, reason: '' }, reqPart));
      } catch(e) {
        emitHost(Object.assign({ kind: 'wp-ack', ok: false, op: 'del', slot, revision: rev, raw: slotRaw(prev, slot), waypoints: prev, reason: '未能保存风铃移除' }, reqPart));
      }
      return true;
    }
    if(parts[0] === 'fav' && parts[1] === 'set'){
      const prev = readStoredFavoriteSpot();
      let candidate = null;
      if(parts[2] === 'v2'){
        candidate = parts.slice(2).join('|');
      } else if(parts.length === 8){
        candidate = parts.slice(2, 8).join(',');
      }
      const parsed = candidate ? tryParseFavoriteSpot(candidate) : { ok: false };
      if(!parsed.ok){
        emitHost(Object.assign({ kind: 'fav-ack', ok: false, op: 'set', revision: rev, raw: prev, reason: '视角坐标超出范围或格式无效，未能保存喜欢的视角' }, reqPart));
        return true;
      }
      try {
        localStorage.setItem(LS_FAV_SPOT_KEY, parsed.normalized);
        latestMeta.favoriteSpot = parsed.normalized;
        emitHost(Object.assign({ kind: 'fav-ack', ok: true, op: 'set', revision: rev, raw: parsed.normalized, reason: '' }, reqPart));
      } catch(e) {
        emitHost(Object.assign({ kind: 'fav-ack', ok: false, op: 'set', revision: rev, raw: prev, reason: '未能保存喜欢的视角' }, reqPart));
      }
      return true;
    }
    if(parts[0] === 'fav' && parts[1] === 'del' && parts.length === 2){
      const prev = readStoredFavoriteSpot();
      try {
        localStorage.setItem(LS_FAV_SPOT_KEY, '');
        latestMeta.favoriteSpot = null;
        emitHost(Object.assign({ kind: 'fav-ack', ok: true, op: 'del', revision: rev, raw: null, reason: '' }, reqPart));
      } catch(e) {
        emitHost(Object.assign({ kind: 'fav-ack', ok: false, op: 'del', revision: rev, raw: prev, reason: '未能清除喜欢的视角' }, reqPart));
      }
      return true;
    }
    if(parts[0] === 'style'){
      const prev = readStoredTravelerStyle();
      if(parts.length === 2 && parts[1] === 'reset'){
        try {
          localStorage.removeItem(LS_TRAVELER_STYLE_KEY);
          latestMeta.travelerStyle = null;
          emitHost(Object.assign({ kind: 'style-ack', ok: true, op: 'reset', revision: rev, raw: null, reason: '' }, reqPart));
        } catch(e) {
          emitHost(Object.assign({ kind: 'style-ack', ok: false, op: 'reset', revision: rev, raw: prev, reason: '未能重置旅人细部风貌，已恢复原样式' }, reqPart));
        }
        return true;
      }
      const parsed = tryParseTravelerStyle(parts.join('|'));
      if(!parsed.ok){
        emitHost(Object.assign({ kind: 'style-ack', ok: false, op: 'set', revision: rev, raw: prev, reason: '旅人风貌参数无效，未能保存' }, reqPart));
        return true;
      }
      try {
        localStorage.setItem(LS_TRAVELER_STYLE_KEY, parsed.normalized);
        latestMeta.travelerStyle = parsed.normalized;
        emitHost(Object.assign({ kind: 'style-ack', ok: true, op: 'set', revision: rev, raw: parsed.normalized, reason: '' }, reqPart));
      } catch(e) {
        emitHost(Object.assign({ kind: 'style-ack', ok: false, op: 'set', revision: rev, raw: prev, reason: '未能写入本地存储，旅人细部风貌未保存' }, reqPart));
      }
      return true;
    }
    if((parts[0] === 'flightmode' && parts.length === 2) || (parts[0] === 'flight' && parts[1] === 'mode' && parts.length === 3)){
      const mode = parts[parts.length - 1];
      if(PERSISTABLE_FLIGHT_MODES.has(mode)){
        try {
          localStorage.setItem(LS_FLIGHT_MODE_KEY, mode);
          latestMeta.flightMode = mode;
        } catch {}
      }
      return true;
    }
    if(parts[0] === 'grove' && (parts.length === 6 || parts.length === 7)){
      const sess = parseIntStrict(parts[1], false);
      const r = parseIntStrict(parts[2], false);
      const pRev = parseIntStrict(parts[3], false);
      const req = parseIntStrict(parts[4], false);
      const page = parseIntStrict(parts[5], false);
      if(sess !== null && r !== null && pRev !== null && req !== null && page === 0){
        emitHost({
          kind: 'grove', schema: 1, revision: rev, projectRev: 0, session: sess, request: req,
          canFilter: false, sample: false, page: 0, pages: 1,
          days: [isValidDayKey(latestMeta.today) ? latestMeta.today : todayKey()],
          rows: [], shares: [], dayWork: [],
          asOfDay: isValidDayKey(latestMeta.today) ? latestMeta.today : todayKey(),
          carryMs: 0, carryShares: [], midnightCarryDays: [],
          featureFlags: { growthStages: true, growthAnim: true, projectMarkers: true, replayUi: true, coachEnabled: true, coachPreviewUnreviewed: false }
        });
      }
      return true;
    }
    if(parts[0] === 'grovelabels' && parts.length === 5){
      const sess = parseIntStrict(parts[1], false);
      const req = parseIntStrict(parts[4], false);
      if(sess !== null && req !== null){
        emitHost({ kind: 'grove-labels', schema: 1, revision: rev, projectRev: 0, session: sess, request: req, items: [] });
      }
      return true;
    }
    if(parts[0] === 'grovenote' && parts.length === 7){
      const sess = parseIntStrict(parts[1], false);
      const req = parseIntStrict(parts[4], false);
      const treeIdx = parseIntStrict(parts[5], false);
      const tok = parseIntStrict(parts[6], true);
      if(sess !== null && req !== null && treeIdx !== null && tok !== null){
        emitHost({ kind: 'grove-note', schema: 1, revision: rev, projectRev: 0, session: sess, request: req, treeIndex: treeIdx, token: tok, available: false, items: [], notice: '当前环境未连接桌面记录库。' });
      }
      return true;
    }
    if(parts[0] === 'home' && parts.length >= 5){
      const sess = parseIntStrict(parts[1], false);
      const rev = parseIntStrict(parts[2], false);
      const seq = parseIntStrict(parts[3], false);
      const op = parts[4];
      if(sess === null || rev === null || seq === null) return true;
      if(op === 'sync'){
        const payload = buildStandaloneHomeState(sess, seq);
        emitHost(payload);
        return true;
      }
      const dKey = `${sess}:${rev}:${seq}`;
      if(seq > 0 && homeDedupe.has(dKey)){
        emitHost(Object.assign({}, homeDedupe.get(dKey), { duplicate: true }));
        return true;
      }
      const env = readStandaloneHome();
      const layout = buildLayoutPayload(env);
      if(isHomeReadOnlyObj(env)){
        emitHost({ kind: 'home-ack', schema: 1, session: sess, rev: layout.revision, seq, op, ok: false, code: 'readonly-schema', message: '书房扩展数据处于高版本只读保护。', duplicate: false, readOnly: true, layout });
        return true;
      }
      if(rev !== layout.revision){
        emitHost({ kind: 'home-ack', schema: 1, session: sess, rev: layout.revision, seq, op, ok: false, code: 'stale-rev', message: '书房布置已更新，请刷新后再试。', duplicate: false, readOnly: false, layout });
        return true;
      }
      const hl = env.homeLayout || (env.homeLayout = defaultStandaloneHome().homeLayout);
      if(!hl.slots || typeof hl.slots !== 'object') hl.slots = Object.assign({}, HOME_RECOMMENDED['morning-oak']);
      if(op === 'apply'){
        const theme = parts[5] || '';
        if(theme && !HOME_THEMES.includes(theme)){
          emitHost({ kind: 'home-ack', schema: 1, session: sess, rev: layout.revision, seq, op, ok: false, code: 'invalid-theme', message: '未识别的书房风格键。', duplicate: false, readOnly: false, layout });
          return true;
        }
        const updates = [];
        if(parts.length >= 7 && parts[6]){
          for(const pair of parts[6].split(',')){
            const eq = pair.indexOf('=');
            if(eq <= 0){ emitHost({ kind: 'home-ack', schema: 1, session: sess, rev: layout.revision, seq, op, ok: false, code: 'invalid-cmd', message: '命令格式无效。', duplicate: false, readOnly: false, layout }); return true; }
            const sk = pair.slice(0, eq), ik = pair.slice(eq + 1);
            if(!HOME_SLOTS[sk]){ emitHost({ kind: 'home-ack', schema: 1, session: sess, rev: layout.revision, seq, op, ok: false, code: 'invalid-slot', message: '未识别的槽位键。', duplicate: false, readOnly: false, layout }); return true; }
            if(!HOME_SLOTS[sk].includes(ik)){ emitHost({ kind: 'home-ack', schema: 1, session: sess, rev: layout.revision, seq, op, ok: false, code: 'invalid-item', message: '物件与槽位不匹配。', duplicate: false, readOnly: false, layout }); return true; }
            updates.push([sk, ik]);
          }
        }
        if(theme) hl.themeKey = theme;
        for(const [sk, ik] of updates) hl.slots[sk] = ik;
        if(!studioMutation(hl,parts)){
          emitHost({kind:'home-ack',schema:1,session:sess,rev:layout.revision,seq,op,ok:false,code:'invalid-preset',message:'预设编号或角度无效。',duplicate:false,readOnly:false,layout});
          return true;
        }
      } else if (op==='keepsake' && parts.length===6 && (parts[5]==='none'||PET_OBS_SPECIES.includes(parts[5]))) {
        hl.displaySpecies=parts[5]==='none'?'':parts[5];
      } else if(op === 'slot' && parts.length === 7){
        const sk = parts[5], ik = parts[6];
        if(!HOME_SLOTS[sk] || !HOME_SLOTS[sk].includes(ik)){
          emitHost({ kind: 'home-ack', schema: 1, session: sess, rev: layout.revision, seq, op, ok: false, code: !HOME_SLOTS[sk] ? 'invalid-slot' : 'invalid-item', message: '槽位或物件键无效。', duplicate: false, readOnly: false, layout });
          return true;
        }
        hl.slots[sk] = ik;
      } else if(op === 'reset'){
        const target = parts[5] || 'morning-oak';
        if(!HOME_THEMES.includes(target)){
          emitHost({ kind: 'home-ack', schema: 1, session: sess, rev: layout.revision, seq, op, ok: false, code: 'invalid-theme', message: '未识别的书房风格键。', duplicate: false, readOnly: false, layout });
          return true;
        }
        hl.themeKey = target;
        hl.deskLeftDeg=hl.deskRightDeg=0;
        Object.assign(hl.slots, HOME_RECOMMENDED[target]);
      } else {
        emitHost({ kind: 'home-ack', schema: 1, session: sess, rev: layout.revision, seq, op, ok: false, code: 'invalid-cmd', message: '不支持的布置命令。', duplicate: false, readOnly: false, layout });
        return true;
      }
      hl.revision = (hl.revision || 0) + 1;
      env.revision = (env.revision || 0) + 1;
      if(!writeStandaloneHome(env)){
        emitHost({ kind: 'home-ack', schema: 1, session: sess, rev: layout.revision, seq, op, ok: false, code: 'write-failed', message: '未能写入本地存储。', duplicate: false, readOnly: false, layout });
        return true;
      }
      const nextLayout = buildLayoutPayload(env);
      const ack = { kind: 'home-ack', schema: 1, session: sess, rev: nextLayout.revision, seq, op, ok: true, code: '', message: op === 'reset' ? '已恢复推荐书房布置。' : '已保存书房布置。', duplicate: false, readOnly: false, layout: nextLayout };
      if(seq > 0) homeDedupe.set(dKey, ack);
      emitHost(ack);
      return true;
    }
    if(parts[0] === 'study' && parts.length >= 4){
      const sess = parseIntStrict(parts[1], false);
      const seq = parseIntStrict(parts[2], false);
      const op = parts[3];
      if(sess === null || seq === null) return true;
      const st = buildStandaloneHomeState(sess, seq);
      if(op === 'sync'){
        emitHost(st);
        return true;
      }
      if(op === 'sandtable'){
        emitHost(st.sandtable);
        return true;
      }
      if(op === 'photo-privacy'){
        emitHost({ kind: 'study-ack', schema: 1, session: sess, rev: st.rev, seq, op, ok: true, code: '', message: '', milestones: st.milestones, canUndoMilestone: st.canUndoMilestone, studyCard: st.studyCard, activePreset: st.activePreset, jumpDateKey: '', jumpProjectToken: null });
        return true;
      }
      emitHost({ kind: 'study-ack', schema: 1, session: sess, rev: st.rev, seq, op, ok: false, code: 'offline-unavailable', message: '当前独立预览环境未连接宿主窗口。', milestones: st.milestones, canUndoMilestone: st.canUndoMilestone, studyCard: st.studyCard, activePreset: st.activePreset, jumpDateKey: '', jumpProjectToken: null });
      return true;
    }
    if(parts[0] === 'pet' && parts.length >= 5){
      const sess = parseIntStrict(parts[1], false);
      const rev = parseIntStrict(parts[2], false);
      const seq = parseIntStrict(parts[3], false);
      const op = parts[4];
      if(sess === null || rev === null || seq === null) return true;
      if(op === 'sync'){
        const payload = buildStandaloneCompanionState(sess, seq);
        emitHost(payload);
        return true;
      }
      const env = readStandaloneHome();
      const cp = ensureCompanionPrefsObj(env);
      const today = todayKey();
      const makeAck = (ok, code, message, extra) => {
        const notes = cp.natureNotes.slice();
        const observedToday = notes.filter(n => n && n.dateKey === today).map(n => n.speciesKey);
        return Object.assign({
          kind: 'companion-ack', schema: 1, session: sess, rev: cp.revision || 0, seq, op,
          ok, duplicate: false, readOnly: isHomeReadOnlyObj(env), pendingNative: false, noteAdded: false,
          code: code || '', message: message || '',
          prefs: buildCompanionPrefsPayload(cp), natureNotes: notes, todayDateKey: today, observedToday
        }, extra || {});
      };
      if(op === 'call'){
        const p = buildCompanionPrefsPayload(cp);
        emitHost(p.enabledEffective ? makeAck(true, '', '已呼唤伙伴来到身边。') : makeAck(false, 'companion-inactive', '伙伴当前未启用或处于安静模式。'));
        return true;
      }
      const dKey = `${sess}:${rev}:${seq}`;
      if(seq > 0 && petDedupe.has(dKey)){
        emitHost(Object.assign({}, petDedupe.get(dKey), { duplicate: true }));
        return true;
      }
      if(isHomeReadOnlyObj(env)){
        emitHost(makeAck(false, 'readonly-schema', '伙伴偏好来自更新版本，已开启只读保护。'));
        return true;
      }
      if(op !== 'note' && rev !== (cp.revision || 0)){
        emitHost(makeAck(false, 'stale-rev', '伙伴设置已更新，请以最新状态为准。'));
        return true;
      }
      let noteAdded = false;
      if(op === 'mode'){
        if(parts.length !== 6 || !PET_MODES.includes(parts[5])){
          emitHost(makeAck(false, 'invalid-mode', '无效的陪伴模式。')); return true;
        }
        cp.mode = parts[5];
      } else if(op === 'quiet'){
        if(parts.length !== 6 || (parts[5] !== '0' && parts[5] !== '1')){
          emitHost(makeAck(false, 'invalid-quiet', '无效的安静模式参数。')); return true;
        }
        cp.quietMode = parts[5] === '1';
      } else if(op === 'prefs'){
        if(parts.length !== 9 || (parts[5] !== '0' && parts[5] !== '1') || (parts[6] !== '0' && parts[6] !== '1') ||
           !PET_WILDLIFE_MODES.includes(parts[7]) || !PET_APPEARANCES.includes(parts[8])){
          emitHost(makeAck(false, 'invalid-prefs', '无效的伙伴偏好参数。')); return true;
        }
        cp.enabled = parts[5] === '1';
        cp.soundEnabled = parts[6] === '1';
        cp.wildlifeMode = parts[7];
        cp.appearance = parts[8];
      } else if(op === 'nickname'){
        let rawNick = parts.length >= 6 ? parts.slice(5).join('|') : null;
        if(rawNick === null){
          emitHost(makeAck(false, 'invalid-nickname', '当前独立预览环境未连接原生改名弹窗。'));
          return true;
        }
        const cleaned = cleanNoCtrl(rawNick, 24);
        if(rawNick.trim().length > 24){
          emitHost(makeAck(false, 'invalid-nickname', '昵称最多 24 个字符。')); return true;
        }
        cp.nickname = cleaned;
      } else if(op === 'note'){
        if(parts.length < 9 || !PET_OBS_SPECIES.includes(parts[5]) || !PET_OBS_REGIONS.includes(parts[6]) ||
           !PET_OBS_WEATHERS.includes(parts[7]) || !PET_OBS_TIMES.includes(parts[8])){
          emitHost(makeAck(false, 'invalid-note', '自然笔记参数无效。')); return true;
        }
        const sp = parts[5];
        const exists = cp.natureNotes.some(n => n && n.dateKey === today && n.speciesKey === sp);
        if(exists){
          const ack = makeAck(true, '', '', { noteAdded: false });
          if(seq > 0) petDedupe.set(dKey, ack);
          emitHost(ack);
          return true;
        }
        const noteText = parts.length >= 10 ? cleanNoCtrl(parts.slice(9).join('|'), 60) : '';
        if(cp.natureNotes.length >= 4096) cp.natureNotes.shift();
        cp.natureNotes.push({ dateKey: today, speciesKey: sp, regionKey: parts[6], weather: parts[7], timeOfDay: parts[8], note: noteText });
        noteAdded = true;
      } else {
        emitHost(makeAck(false, 'invalid-cmd', '不支持的伙伴命令。')); return true;
      }
      cp.revision = (cp.revision || 0) + 1;
      cp.updatedUtcTicks = Date.now() * 10000 + 621355968000000000;
      env.revision = (env.revision || 0) + 1;
      env.updatedUtcTicks = cp.updatedUtcTicks;
      if(!writeStandaloneHome(env)){
        emitHost(makeAck(false, 'write-failed', '未能写入本地存储。')); return true;
      }
      const ack = makeAck(true, '', op === 'quiet' ? (cp.quietMode ? '已开启安静模式。' : '已恢复伙伴陪伴。') : '已保存伙伴设置。', { noteAdded });
      if(seq > 0) petDedupe.set(dKey, ack);
      emitHost(ack);
      return true;
    }
    if(parts[0] === 'read' && parts.length >= 5){
      const sess = parseIntStrict(parts[1], false);
      const rev = parseIntStrict(parts[2], false);
      const seq = parseIntStrict(parts[3], false);
      const op = parts[4];
      if(sess === null || rev === null || seq === null) return true;
      if(op === 'sync'){
        const payload = buildStandaloneReadingState(sess, seq);
        emitHost(payload);
        return true;
      }
      const dKey = `${sess}:${rev}:${seq}`;
      if(seq > 0 && readingDedupe.has(dKey)){
        emitHost(Object.assign({}, readingDedupe.get(dKey), { duplicate: true }));
        return true;
      }
      const env = readStandaloneHome();
      const rs = ensureReadingStateObj(env);
      const makeReadAck = (ok, code, message, updatedCardKey, undoneCardKey) => {
        const cur = resolveStandaloneReading(env);
        const card = updatedCardKey ? (cur.cards.find(c => c.cardKey === updatedCardKey) || null) : null;
        return {
          kind: 'reading-ack', schema: 1, session: sess, rev: cur.rs.revision || 0, seq, op,
          ok, duplicate: false, readOnly: isHomeReadOnlyObj(env), pendingNative: op === 'open-editor' && ok,
          code: code || '', message: message || '', undoneCardKey: undoneCardKey || '',
          prefs: Object.assign({}, cur.rs.prefs), dailySummary: cur.dailySummary,
          canUndo: cur.rs.undoStack.length > 0 && !isHomeReadOnlyObj(env),
          dueCardKeys: cur.dueCardKeys, todayQueueCardKeys: cur.todayQueueCardKeys, updatedCard: card
        };
      };
      if(op === 'open-editor'){
        emitHost(makeReadAck(true, '', '离线预览模式请在桌面客户端打开座右铭与分组编辑器。', '', ''));
        return true;
      }
      if(isHomeReadOnlyObj(env)){
        emitHost(makeReadAck(false, 'readonly-schema', '书院扩展数据来自更新版本，已开启只读保护。', '', ''));
        return true;
      }
      if(rev !== (rs.revision || 0)){
        emitHost(makeReadAck(false, 'stale-rev', '书院阅读状态已更新，请以最新状态为准。', '', ''));
        return true;
      }
      const curRes = resolveStandaloneReading(env);
      let updatedKey = '', undoneKey = '', msgText = '已保存书院阅读记录。';
      if(op === 'select' && parts.length === 7 && READ_SURFACES.includes(parts[5])){
        const card = curRes.cards.find(c => c.cardKey === parts[6]);
        if(!card){ emitHost(makeReadAck(false, 'card-not-found', '未找到对应的背诵卡片。', '', '')); return true; }
        if(parts[5] === 'pavilion') rs.prefs.pavilionCursorCardKey = card.cardKey;
        else rs.prefs.academyCursorCardKey = card.cardKey;
        rs.prefs.activeGroupKey = card.groupKey;
        updatedKey = card.cardKey; msgText = '已切换当前阅读卡片。';
      } else if(op === 'group' && parts.length === 6){
        if(!curRes.groups.some(g => g.groupKey === parts[5])){ emitHost(makeReadAck(false, 'group-not-found', '未找到对应的阅读分组。', '', '')); return true; }
        rs.prefs.activeGroupKey = parts[5]; msgText = '已切换阅读分组。';
      } else if(op === 'favorite' && parts.length === 7 && (parts[6] === '0' || parts[6] === '1')){
        const card = curRes.cards.find(c => c.cardKey === parts[5]);
        if(!card){ emitHost(makeReadAck(false, 'card-not-found', '未找到对应的背诵卡片。', '', '')); return true; }
        const fav = parts[6] === '1';
        let rec = rs.cards.find(c => c && c.cardKey === card.cardKey);
        if(!rec){ rec = { cardKey: card.cardKey, textVersion: card.textVersion || 1, groupKey: card.groupKey, groupName: card.groupName, isBuiltin: card.isBuiltin, userEdited: card.userEdited, favorite: fav, deleted: false }; rs.cards.push(rec); }
        else rec.favorite = fav;
        updatedKey = card.cardKey; msgText = fav ? '已收藏此卡。' : '已取消收藏。';
      } else if(op === 'assess' && parts.length === 7 && READ_CHOICES.includes(parts[6])){
        const card = curRes.cards.find(c => c.cardKey === parts[5]);
        if(!card){ emitHost(makeReadAck(false, 'card-not-found', '未找到对应的背诵卡片。', '', '')); return true; }
        const today = curRes.today;
        const prev = rs.reviews[card.cardKey] ? Object.assign({}, rs.reviews[card.cardKey]) : null;
        rs.undoStack = [{ cardKey: card.cardKey, hadPreviousReview: !!prev, previousReview: prev, appliedChoice: parts[6], appliedDateKey: today }];
        const ivs = rs.prefs.intervalsDays || [1,3,7,14];
        let nextInterval = ivs[0], nextDue = addLocalDaysKey(today, 1), inAgain = false;
        if(parts[6] === 'remembered'){
          const prevIv = prev ? (prev.intervalDays || 0) : 0;
          nextInterval = (prev && prev.lastChoice === 'remembered' && prevIv > 0) ? (ivs.find(d => d > prevIv) || ivs[ivs.length - 1]) : ivs[0];
          nextDue = addLocalDaysKey(today, nextInterval);
          msgText = `已记下自评，建议 ${nextDue} 再回看。`;
        } else if(parts[6] === 'again-today'){
          nextInterval = 0; nextDue = today; inAgain = true; msgText = '已留在本次列表，稍后再看。';
        } else {
          msgText = `已安排明天（${nextDue}）再看。`;
        }
        rs.reviews[card.cardKey] = { lastReviewedDateKey: today, nextDueDateKey: nextDue, intervalDays: nextInterval, reviewCount: (prev ? (prev.reviewCount || 0) : 0) + 1, lastChoice: parts[6], inSessionAgain: inAgain };
        rs.prefs.academyCursorCardKey = card.cardKey; rs.prefs.activeGroupKey = card.groupKey;
        updatedKey = card.cardKey;
      } else if(op === 'undo' && parts.length === 5){
        if(!rs.undoStack.length){ emitHost(makeReadAck(false, 'nothing-to-undo', '当前没有可撤回的自评记录。', '', '')); return true; }
        const top = rs.undoStack.pop();
        undoneKey = top.cardKey || '';
        if(!top.hadPreviousReview || !top.previousReview) delete rs.reviews[undoneKey];
        else rs.reviews[undoneKey] = top.previousReview;
        updatedKey = undoneKey; msgText = '已撤回上次自评。';
      } else if(op === 'continue-mini' && parts.length === 6){
        const card = curRes.cards.find(c => c.cardKey === parts[5]);
        if(!card){ emitHost(makeReadAck(false, 'card-not-found', '未找到对应的背诵卡片。', '', '')); return true; }
        rs.prefs.miniCursorCardKey = card.cardKey; updatedKey = card.cardKey; msgText = '已标记在迷你窗继续此卡。';
      } else if(op === 'prefs' && parts.length === 8 && (parts[5] === '0' || parts[5] === '1') && (parts[6] === '0' || parts[6] === '1')){
        const cap = parseIntStrict(parts[7], false);
        if(cap === null || cap < 1 || cap > 50){ emitHost(makeReadAck(false, 'invalid-cap', '每日复习上限须在 1 至 50 之间。', '', '')); return true; }
        rs.prefs.shanshuiStyleEnabled = parts[5] === '1'; rs.prefs.dailyLimitEnabled = parts[6] === '1'; rs.prefs.dailyCap = cap;
        msgText = '已保存山水与复习偏好。';
      } else {
        emitHost(makeReadAck(false, 'invalid-cmd', '不支持的书院阅读命令。', '', '')); return true;
      }
      rs.revision = (rs.revision || 0) + 1;
      rs.updatedUtcTicks = Date.now() * 10000 + 621355968000000000;
      env.revision = (env.revision || 0) + 1;
      env.updatedUtcTicks = rs.updatedUtcTicks;
      if(!writeStandaloneHome(env)){
        emitHost(makeReadAck(false, 'write-failed', '未能写入本地存储。', '', '')); return true;
      }
      const ack = makeReadAck(true, '', msgText, updatedKey, undoneKey);
      if(seq > 0) readingDedupe.set(dKey, ack);
      emitHost(ack);
      return true;
    }
    if(parts[0] === 'leisure' && parts.length >= 5){
      const sess = parseIntStrict(parts[1], false);
      const rev = parseIntStrict(parts[2], false);
      const seq = parseIntStrict(parts[3], false);
      const op = parts[4];
      if(sess === null || rev === null || seq === null) return true;
      if(op === 'sync'){
        const payload = buildStandaloneLeisureState(sess, seq);
        emitHost(payload);
        return true;
      }
      const dKey = `${sess}:${rev}:${seq}`;
      if(seq > 0 && leisureDedupe.has(dKey)){
        emitHost(Object.assign({}, leisureDedupe.get(dKey), { duplicate: true }));
        return true;
      }
      const env = readStandaloneHome();
      const lp = ensureLeisurePrefsObj(env);
      const today = todayKey();
      const makeLeisureAck = (ok, code, message, entryAdded) => {
        const guide = lp.fieldGuide.slice();
        return {
          kind: 'leisure-ack', schema: 1, session: sess, rev: lp.revision || 0, seq, op,
          ok, duplicate: false, readOnly: isHomeReadOnlyObj(env), entryAdded: !!entryAdded,
          code: code || '', message: message || '',
          prefs: buildLeisurePrefsPayload(lp), fieldGuide: guide, fieldGuideCount: guide.length, todayDateKey: today
        };
      };
      if(isHomeReadOnlyObj(env)){
        emitHost(makeLeisureAck(false, 'readonly-schema', '活动扩展数据来自更新版本，已开启只读保护。', false));
        return true;
      }
      if((op === 'prefs' || op === 'reset') && rev !== (lp.revision || 0)){
        emitHost(makeLeisureAck(false, 'stale-rev', '轻度活动设置已更新，请以最新状态为准。', false));
        return true;
      }
      let entryAdded = false, msgText = '已保存活动设置。';
      if(op === 'prefs'){
        if(parts.length !== 12 ||
           (parts[5] !== '0' && parts[5] !== '1') || (parts[6] !== '0' && parts[6] !== '1') ||
           (parts[7] !== '0' && parts[7] !== '1') || (parts[8] !== '0' && parts[8] !== '1') ||
           !LEISURE_ANGLING_MODES.includes(parts[9]) || !LEISURE_BOAT_ROUTES.includes(parts[10]) || !LEISURE_BIKE_ROUTES.includes(parts[11])){
          emitHost(makeLeisureAck(false, 'invalid-prefs', '无效的活动偏好参数。', false)); return true;
        }
        lp.enabled = parts[5] === '1';
        lp.reducedMotion = parts[6] === '1';
        lp.autoCruiseDefault = parts[7] === '1';
        lp.soundEnabled = parts[8] === '1';
        lp.anglingMode = parts[9];
        lp.preferredBoatRoute = parts[10];
        lp.preferredBikeRoute = parts[11];
      } else if(op === 'guide'){
        if(!lp.enabled){
          emitHost(makeLeisureAck(false, 'leisure-disabled', '轻度活动当前已关闭。', false)); return true;
        }
        if(parts.length !== 9 || !LEISURE_KINDS.includes(parts[5]) ||
           !LEISURE_ENTRY_KEYS[parts[5]].includes(parts[6]) ||
           !LEISURE_REGIONS.includes(parts[7]) || !LEISURE_SEASONS.includes(parts[8])){
          emitHost(makeLeisureAck(false, 'invalid-guide', '无效的漫游图鉴记录参数。', false)); return true;
        }
        const ek = parts[6];
        if(lp.fieldGuide.some(g => g && g.entryKey === ek)){
          const ack = makeLeisureAck(true, '', '', false);
          if(seq > 0) leisureDedupe.set(dKey, ack);
          emitHost(ack); return true;
        }
        lp.fieldGuide.unshift({ entryKey: ek, kind: parts[5], dateKey: today, regionKey: parts[7], season: parts[8] });
        if(lp.fieldGuide.length > 256) lp.fieldGuide.length = 256;
        entryAdded = true;
        msgText = '已记入漫游图鉴。';
      } else if(op === 'safe'){
        if(parts.length !== 6 || !LEISURE_SAFE_SPOTS.includes(parts[5])){
          emitHost(makeLeisureAck(false, 'invalid-safe-spot', '无效的安全返回点键。', false)); return true;
        }
        if(lp.lastSafeSpot === parts[5]){
          const ack = makeLeisureAck(true, '', '', false);
          if(seq > 0) leisureDedupe.set(dKey, ack);
          emitHost(ack); return true;
        }
        lp.lastSafeSpot = parts[5];
        lp._safeSpotRecovered = false;
        msgText = '已记录最近安全落点。';
      } else if(op === 'reset'){
        lp.enabled = true;
        lp.reducedMotion = false;
        lp.autoCruiseDefault = false;
        lp.preferredBoatRoute = 'shore-loop';
        lp.preferredBikeRoute = 'cabin-bamboo-lake';
        lp.anglingMode = 'watch';
        lp.soundEnabled = true;
        lp.lastSafeSpot = 'cabin-porch';
        lp._safeSpotRecovered = false;
        msgText = '已恢复轻度活动默认设置。';
      } else {
        emitHost(makeLeisureAck(false, 'invalid-cmd', '不支持的轻度活动命令。', false)); return true;
      }
      lp.revision = (lp.revision || 0) + 1;
      lp.updatedUtcTicks = Date.now() * 10000 + 621355968000000000;
      env.revision = (env.revision || 0) + 1;
      env.updatedUtcTicks = lp.updatedUtcTicks;
      if(!writeStandaloneHome(env)){
        emitHost(makeLeisureAck(false, 'write-failed', '未能写入本地存储。', false)); return true;
      }
      const ack = makeLeisureAck(true, '', msgText, entryAdded);
      if(seq > 0) leisureDedupe.set(dKey, ack);
      emitHost(ack);
      return true;
    }
    if(parts[0] === 'coach' && parts.length >= 2){
      const sub = parts[1];
      const rs = parts.length >= 3 ? (parseIntStrict(parts[2], false) ?? 0) : 0;
      if(sub === 'ready' || sub === 'stop' || sub === 'plain' || sub === 'skip' || sub === 'fail'){
        emitHost({ kind: 'coach-state', restSession: rs, clockSeq: 1, mode: 'plain', clipId: '', remainingMs: 0, playheadMs: 0, hostPaused: false, alarms: 0, reason: '' });
      } else if(sub === 'start'){
        emitHost({ kind: 'coach-state', restSession: rs, clockSeq: 1, mode: 'plain', clipId: '', remainingMs: 0, playheadMs: 0, hostPaused: false, alarms: 0, reason: 'unreviewed-gated' });
      }
      return true;
    }
    return false;
  }

  function localMondayKey(ymd){
    const base = isValidDayKey(ymd) ? ymd : todayKey();
    const y = Number(base.slice(0, 4)), m = Number(base.slice(5, 7)), d = Number(base.slice(8, 10));
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
    const pad = n => String(n).padStart(2, '0');
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  }

  function addLocalDaysKey(ymd, delta){
    const base = isValidDayKey(ymd) ? ymd : todayKey();
    const y = Number(base.slice(0, 4)), m = Number(base.slice(5, 7)), d = Number(base.slice(8, 10));
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    dt.setDate(dt.getDate() + delta);
    const pad = n => String(n).padStart(2, '0');
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  }

  function composePostcard(canvas, season, light, meta, flags, scope){
    // W12/W30: 默认仅日期与光景 (flags = 1)；bit1=日期与光景, bit2=棵数, bit4=格言, bit8=本周范围；scope='clean' 输出无字净景
    if(scope === 'clean'){
      return canvas.toDataURL('image/png');
    }
    const baseFlags = Number.isInteger(flags) && flags >= 0 && flags <= 15 ? flags : 1;
    const isWeek = (baseFlags & 8) !== 0 || scope === 'week';
    const showDate = (baseFlags & 1) !== 0;
    const showTrees = (baseFlags & 2) !== 0;
    const showMotto = (baseFlags & 4) !== 0;
    const seasonNames = ['林间','春日','盛夏','金秋','冬雪'];
    const lightNames = ['光景','清晨','白天','黄昏','夜晚'];
    const sIdx = Number.isInteger(season) && season >= 1 && season <= 4 ? season : 0;
    const lIdx = Number.isInteger(light) && light >= 1 && light <= 4 ? light : 0;
    const mood = seasonNames[sIdx] + ' · ' + lightNames[lIdx];
    const now = new Date();
    const today = isValidDayKey(meta && meta.today) ? meta.today : todayKey();
    const weekStart = localMondayKey(today);
    const weekEnd = addLocalDaysKey(weekStart, 6);
    const fmtShort = ymd => `${Number(ymd.slice(5, 7))} 月 ${Number(ymd.slice(8, 10))} 日`;
    const dateStr = isWeek
      ? `${weekStart.slice(0, 4)} 年 ${fmtShort(weekStart)} – ${fmtShort(weekEnd)} · 一周林径`
      : `${now.getFullYear()} 年 ${now.getMonth()+1} 月 ${now.getDate()} 日`;
    const scopeTitle = isWeek ? '森时 · 本周林间明信片' : '森时 · 林间明信片';
    const rawMotto = (meta && meta.motto) ? String(meta.motto) : '按照自己的节奏，把今天慢慢走好。';
    const mottoClean = rawMotto.replace(/\r\n/g, '  ·  ').replace(/\n/g, '  ·  ').trim();
    const motto = mottoClean.length > 48 ? mottoClean.slice(0, 47) + '…' : mottoClean;
    let treeCount = (meta && meta.trees) ? meta.trees : 0;
    if(isWeek && Array.isArray(meta && meta.recentDays)){
      treeCount = meta.recentDays
        .filter(d => typeof d?.date === 'string' && d.date >= weekStart && d.date <= weekEnd)
        .reduce((sum, d) => sum + Math.max(0, Math.floor(Number(d?.trees) || 0)), 0);
    }
    const treesText = treeCount.toLocaleString('zh-CN') + ' 棵';
    const stampLabel = isWeek ? '本周种树' : '累计种树';

    const w = canvas.width, h = canvas.height;
    const padX = Math.max(34, Math.round(w / 28));
    const padTop = Math.max(30, Math.round(w / 34));
    const footH = Math.max(146, Math.round(h / 5));
    const out = document.createElement('canvas');
    out.width = w + padX * 2;
    out.height = h + padTop + footH;
    const ctx = out.getContext('2d');

    ctx.fillStyle = '#faf7ef';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.strokeStyle = '#d7e0ce'; ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, out.width - 20, out.height - 20);
    ctx.drawImage(canvas, padX, padTop, w, h);
    ctx.strokeStyle = '#c4d0bc'; ctx.lineWidth = 1.5;
    ctx.strokeRect(padX, padTop, w, h);

    const footTop = padTop + h + 20;
    const stampW = Math.max(180, Math.round(out.width / 6));
    const stampH = footH - 38;
    const stampX = out.width - padX - stampW;

    ctx.fillStyle = '#5b865c';
    ctx.beginPath(); ctx.arc(padX + 9, footTop + 11, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b4a3a';
    ctx.font = 'bold 18px "PingFang SC","Microsoft YaHei UI",system-ui,sans-serif';
    ctx.fillText(scopeTitle, padX + 26, footTop + 18);
    ctx.fillStyle = '#6e8270';
    ctx.font = '15px "PingFang SC","Microsoft YaHei UI",system-ui,sans-serif';
    ctx.fillText(showDate ? (dateStr + '   ·   ' + mood) : mood, padX + 26, footTop + 44);
    if(showMotto && motto){
      ctx.fillStyle = '#384e3f';
      ctx.font = '19px "PingFang SC","Microsoft YaHei UI",system-ui,sans-serif';
      const maxW = Math.max(200, stampX - padX - 32);
      ctx.fillText('「' + motto + '」', padX + 4, footTop + 88, maxW);
    }

    ctx.fillStyle = '#f1f5ea';
    ctx.fillRect(stampX, footTop, stampW, stampH);
    ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = '#b6c6ab'; ctx.lineWidth = 1.5;
    ctx.strokeRect(stampX, footTop, stampW, stampH); ctx.restore();
    if(showTrees){
      ctx.fillStyle = '#6b7f6c'; ctx.font = '13px "PingFang SC","Microsoft YaHei UI",sans-serif';
      ctx.fillText(stampLabel, stampX + 14, footTop + 26);
      ctx.fillStyle = '#2e543e'; ctx.font = 'bold 26px system-ui,sans-serif';
      ctx.fillText(treesText, stampX + 14, footTop + 62, stampW - 28);
    } else {
      ctx.fillStyle = '#6b7f6c'; ctx.font = '13px "PingFang SC","Microsoft YaHei UI",sans-serif';
      ctx.fillText('林间留念', stampX + 14, footTop + 26);
      ctx.fillStyle = '#2e543e'; ctx.font = '14px "PingFang SC","Microsoft YaHei UI",sans-serif';
      ctx.fillText(mood, stampX + 14, footTop + 56, stampW - 28);
    }
    ctx.save();
    ctx.strokeStyle = '#b07258'; ctx.fillStyle = '#b07258'; ctx.lineWidth = 1.6;
    const sx = stampX + stampW - 32, sy = footTop + stampH - 28;
    ctx.beginPath(); ctx.arc(sx, sy, 18, 0, Math.PI * 2); ctx.stroke();
    ctx.font = 'bold 12px "PingFang SC","Microsoft YaHei UI",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('森时', sx, sy + 4);
    ctx.restore();
    return out.toDataURL('image/png');
  }

  window.addEventListener('message', ev => {
    if(ev.origin !== window.location.origin) return;
    const msg = ev.data;
    if(!msg || !msg.__forestimeHost) return;
    if(msg.meta) latestMeta = Object.assign(latestMeta, msg.meta);
    if(msg.data && (msg.data.kind === 'atlas' || msg.data.kind === 'stats')){
      if(Number.isInteger(msg.data.revision)) latestMeta.revision = msg.data.revision;
      if(Number.isInteger(msg.data.statsVersion)) latestMeta.statsVersion = msg.data.statsVersion;
      if(typeof msg.data.today === 'string') latestMeta.today = msg.data.today;
      if(Array.isArray(msg.data.recentDays)) latestMeta.recentDays = msg.data.recentDays;
      if(Number.isInteger(msg.data.recentTotalSeconds)) latestMeta.recentTotalSeconds = msg.data.recentTotalSeconds;
      if('favoriteSpot' in msg.data) latestMeta.favoriteSpot = msg.data.favoriteSpot;
      if('travelerStyle' in msg.data){
        const chk = tryParseTravelerStyle(msg.data.travelerStyle);
        latestMeta.travelerStyle = chk.ok ? chk.normalized : null;
      }
      if('flightMode' in msg.data && PERSISTABLE_FLIGHT_MODES.has(msg.data.flightMode)){
        latestMeta.flightMode = msg.data.flightMode;
      }
    }
    // 仅由 walk.js 的 message 分发调用对应状态处理器。重复调用会使抽屉和场景重绘两次。
    if(msg.data && msg.data.kind === 'companion-revoke'){
      petDedupe.clear();
    }
    if(msg.data && msg.data.kind === 'reading-revoke'){
      readingDedupe.clear();
    }
    if(msg.data && msg.data.kind === 'leisure-revoke'){
      leisureDedupe.clear();
    }
    emitHost(msg.data);
  });

  window.chrome = window.chrome || {};
  window.chrome.webview = {
    addEventListener(type, fn){ if(type === 'message') listeners.add(fn); },
    removeEventListener(type, fn){ if(type === 'message') listeners.delete(fn); },
    postMessage(raw){
      const str = String(raw || '');
      if(!str || str.length > 240) return;
      if(str === 'photo' || str.startsWith('postcard|')){
        const canvas = document.getElementById('scene');
        const stamp = new Date().toISOString().replace(/[-:T]/g,'').slice(0,15);
        try {
          if(str === 'photo'){
            const dataUrl = canvas.toDataURL('image/png');
            emitHost({ kind: 'photo-captured' });
            downloadDataUrl(dataUrl, `森时-林间留影-${stamp}.png`);
            emitHost({ kind: 'photo', text: '已下载无界面林间留影' });
          } else {
            const parts = str.split('|');
            if(parts.length < 3 || parts.length > 5){
              emitHost({ kind: 'photo', text: '明信片参数无效，未能导出' });
              return;
            }
            const s = parseIntStrict(parts[1], false);
            const l = parseIntStrict(parts[2], false);
            const flags = parts.length >= 4 ? parseIntStrict(parts[3], false) : 1;
            const scope = parts.length === 5 ? parts[4] : 'day';
            if(s === null || s > 4 || l === null || l > 4 || flags === null || flags > 15 || !['day','week','clean'].includes(scope)){
              emitHost({ kind: 'photo', text: '明信片参数无效，未能导出' });
              return;
            }
            const url = composePostcard(canvas, s, l, latestMeta, flags, scope);
            emitHost({ kind: 'photo-captured' });
            const fname = scope === 'clean' ? `森时-林间净景-${stamp}.png` : `森时-林间明信片-${stamp}.png`;
            downloadDataUrl(url, fname);
            emitHost({ kind: 'photo', text: scope === 'clean' ? '已下载无字净景留影' : '已生成并下载林间明信片' });
          }
        } catch(e) {
          emitHost({ kind: 'photo', text: '留影导出失败：' + (e.message || '') });
        }
        return;
      }
      if(str === 'screen'){
        if(!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(()=>{});
        else document.exitFullscreen?.().catch(()=>{});
        emitHost({ kind: 'screen', full: !document.fullscreenElement });
        return;
      }
      if(window.parent && window.parent !== window){
        window.parent.postMessage({ __forestimeWalk: true, msg: str }, window.location.origin);
        return;
      }
      handleStandalonePersistence(str);
    }
  };
})();
